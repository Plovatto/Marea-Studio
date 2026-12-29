import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { Site } from '@marea/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { countdownTarget, createSection, type Section } from '../../../lib/sections.ts';
import { instantOf, localInput, targetRange } from './countdown-time.ts';
import { addSection } from '../shared/index.ts';
import { found, lightSystem, open, site } from '../render-editor.tsx';

const NOW = Date.parse('2027-01-01T10:30:58.000Z');

const blockIds = {
  scratch_card: 'play000001',
  prize_wheel: 'play000002',
  gravity_tags: 'play000003',
  before_after: 'play000004',
  countdown: 'play000005',
} as const;

function playSite(change: (section: Section) => Section = (section) => section): Site {
  return Object.entries(blockIds).reduce(
    (current, [type, id]) =>
      addSection(
        current,
        change(createSection(type as keyof typeof blockIds, id, 'pt-BR', NOW)),
        null,
      ),
    site,
  );
}

const canvas = () => within(screen.getByTestId('canvas'));
const said = () =>
  Array.from(document.querySelectorAll('.mb-live'), (live) => live.textContent).join('|');
const sectionEl = (type: keyof typeof blockIds) =>
  found(document.querySelector<HTMLElement>(`[data-type="${type}"]`));
const selectSection = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
};
const reduceMotion = (reduce: boolean) => {
  Object.assign(window, {
    matchMedia: (query: string) => ({ matches: reduce && query.includes('reduce'), media: query }),
  });
};

function boxAt(element: Element, width: number, height: number) {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({ left: 0, top: 0, right: width, bottom: height, width, height, x: 0, y: 0 }),
  });
}

beforeEach(() => {
  reduceMotion(true);
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn(() => 1),
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.assign(window, { matchMedia: lightSystem });
});

describe('prize wheel', () => {
  const spinButton = () => canvas().getByRole('button', { name: /Girar a roleta|Girando/u });
  const turnOf = () =>
    Number(
      /rotate\((?<turn>[\d.]+)deg\)/u.exec(
        sectionEl('prize_wheel').querySelector<HTMLElement>('.mb-wheel-disc')?.style.transform ??
          '',
      )?.groups?.turn,
    );

  const draw = (word: number) =>
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
      (array as Uint32Array)[0] = word;
      return array;
    });

  it('spins from the keyboard to the drawn prize and announces it', async () => {
    draw(2);
    const user = open({ site: playSite() });
    expect(spinButton().tabIndex).toBe(-1);
    selectSection('Roleta de prêmios');
    expect(spinButton().tabIndex).toBe(0);
    spinButton().focus();
    await user.keyboard('{Enter}');
    await vi.waitFor(() => {
      expect(said()).toContain('Você ganhou: 10% OFF!');
    });
    expect(sectionEl('prize_wheel').hasAttribute('data-selected')).toBe(true);
    const turn = turnOf();
    const slice = 360 / 6;
    const under = (((360 - (turn % 360)) % 360) + 360) % 360;
    expect(Math.floor(under / slice)).toBe(2);
    expect(turn).toBeGreaterThanOrEqual(1800);
  });

  it('turns for a while when motion is allowed and ignores clicks until it stops', () => {
    reduceMotion(false);
    vi.useFakeTimers();
    draw(5);
    open({ site: playSite() });
    fireEvent.click(spinButton());
    const turn = turnOf();
    expect(spinButton().textContent).toBe('Girando…');
    expect(spinButton().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(spinButton());
    expect(turnOf()).toBe(turn);
    expect(said()).not.toContain('Você ganhou');
    act(() => {
      vi.advanceTimersByTime(4300);
    });
    expect(said()).toContain('Você ganhou: Tente amanhã!');
    expect(spinButton().textContent).toBe('Girar a roleta');
  });

  it('clears the announcement before each result so the same prize is read again', () => {
    vi.useFakeTimers();
    draw(2);
    open({ site: playSite() });
    for (let round = 0; round < 2; round += 1) {
      fireEvent.click(spinButton());
      expect(said()).not.toContain('Você ganhou');
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(said()).toContain('Você ganhou: 10% OFF!');
    }
  });
});

describe('scratch card', () => {
  const key = () => canvas().getByRole('button', { name: /Raspe para revelar|Prêmio revelado/u });
  const prize = () => found(sectionEl('scratch_card').querySelector('.mb-scratch-prize'));

  it('reveals the prize from the keyboard and tells screen readers', async () => {
    const user = open({ site: playSite() });
    expect(prize().getAttribute('aria-hidden')).toBe('true');
    selectSection('Raspadinha');
    key().focus();
    await user.keyboard('{Enter}');
    expect(prize().hasAttribute('aria-hidden')).toBe(false);
    expect(said()).toContain('Prêmio revelado: 10% OFF · BEMVINDO10');
    expect(key().getAttribute('aria-label')).toBe('Prêmio revelado');
    expect(key().getAttribute('aria-disabled')).toBe('true');
    expect(sectionEl('scratch_card').textContent).toContain('Parabéns! Use o código no pagamento.');
  });

  it('reveals the prize once half of the cover is scratched away, and not before', () => {
    let cleared = false;
    const context = {
      createLinearGradient: () => ({ addColorStop: vi.fn() }),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      getImageData: vi.fn(() => ({
        data: new Uint8ClampedArray(1600).fill(cleared ? 0 : 255),
      })),
    };
    const brush = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(context as unknown as CanvasRenderingContext2D);
    open({ site: playSite() });
    expect(brush).toHaveBeenCalledWith('2d', { willReadFrequently: true });
    const cover = found(sectionEl('scratch_card').querySelector<HTMLCanvasElement>('canvas'));
    boxAt(cover, 400, 200);
    const scratch = () => {
      fireEvent.pointerDown(cover, { button: 0, buttons: 1, clientX: 10, clientY: 10 });
      for (let step = 1; step < 12; step += 1) {
        fireEvent.pointerMove(cover, { buttons: 1, clientX: 10 + step * 10, clientY: 20 });
      }
      fireEvent.pointerUp(cover, { clientX: 120, clientY: 20 });
    };
    scratch();
    expect(brush).not.toHaveBeenCalledWith('2d');
    expect(context.arc).toHaveBeenCalledTimes(12);
    expect(context.getImageData).toHaveBeenCalledTimes(1);
    expect(prize().getAttribute('aria-hidden')).toBe('true');
    cleared = true;
    scratch();
    expect(prize().hasAttribute('aria-hidden')).toBe(false);
    fireEvent.click(cover);
    expect(document.querySelector('[data-picked]')).toBeNull();
  });
});

describe('before and after', () => {
  const slider = () => canvas().getByRole('slider', { name: 'Comparar Antes e Depois' });
  const at = () => slider().getAttribute('aria-valuenow');

  it('moves the line with the arrows, Page keys, Home and End', async () => {
    const user = open({ site: playSite() });
    expect(slider().hasAttribute('tabindex')).toBe(false);
    selectSection('Antes e depois');
    slider().focus();
    await user.keyboard('{ArrowRight}');
    expect(at()).toBe('55');
    await user.keyboard('{PageDown}');
    expect(at()).toBe('35');
    await user.keyboard('{End}');
    expect(at()).toBe('100');
    expect(slider().getAttribute('aria-valuetext')).toBe('100%');
    await user.keyboard('{Home}');
    expect(at()).toBe('0');
  });

  it('follows the pointer and starts again where the owner puts the line', () => {
    open({ site: playSite() });
    const box = found(sectionEl('before_after').querySelector<HTMLElement>('.mb-compare'));
    boxAt(box, 400, 225);
    fireEvent.pointerDown(box, { button: 0, buttons: 1, clientX: 100, clientY: 50 });
    expect(at()).toBe('25');
    fireEvent.pointerMove(box, { buttons: 1, clientX: 300, clientY: 50 });
    expect(at()).toBe('75');
    fireEvent.pointerUp(box, { clientX: 300, clientY: 50 });
    selectSection('Antes e depois');
    fireEvent.change(screen.getByLabelText('Posição inicial da linha'), {
      target: { value: '30' },
    });
    expect(at()).toBe('30');
  });

  it('shows uploaded images with a description that can be changed and removed', async () => {
    const upload = vi.fn(() =>
      Promise.resolve({ type: 'uploaded' as const, key: 'sites/site-1/img/beforephoto1.webp' }),
    );
    const user = open({ site: playSite(), upload });
    selectSection('Antes e depois');
    const file = new File(['photo'], 'antes.webp', { type: 'image/webp' });
    const [beforeField] = screen.getAllByLabelText('Enviar imagem do computador');
    await user.upload(found(beforeField), file);
    expect(upload).toHaveBeenCalledWith(file, 'compare');
    const image = () => sectionEl('before_after').querySelector('img');
    expect(found(image()).getAttribute('src')).toBe('/editar/site-1/imagens/beforephoto1.webp');
    expect(found(image()).getAttribute('alt')).toBe('Antes');
    const alt = screen.getByLabelText('Descrição da imagem');
    await user.clear(alt);
    await user.type(alt, 'Sala antiga');
    expect(found(image()).getAttribute('alt')).toBe('Sala antiga');
    await user.click(screen.getByRole('button', { name: 'Tirar imagem' }));
    expect(image()).toBeNull();
  });
});

describe('countdown', () => {
  const numbers = () =>
    Array.from(
      sectionEl('countdown').querySelectorAll('.mb-count-num'),
      (cell) => cell.textContent,
    );
  const soon = (section: Section): Section =>
    section.type === 'countdown'
      ? {
          ...section,
          content: { ...section.content, target: '2027-01-01T10:31:00.000Z', ended: 'message' },
        }
      : section;

  it('counts down every second and reads the time left by the minute', () => {
    vi.useFakeTimers({ now: NOW });
    open({ site: playSite() });
    expect(numbers()).toEqual(['07', '00', '29', '02']);
    const timer = canvas().getByRole('timer');
    expect(timer.getAttribute('aria-label')).toMatch(/^Faltam 7 dias, 0 hora e 29 minutos$/u);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(numbers()).toEqual(['07', '00', '28', '59']);
    expect(said()).not.toMatch(/terminou|começou/u);
  });

  it('shows the end text once the time is up and announces it a single time', () => {
    vi.useFakeTimers({ now: NOW });
    open({ site: playSite(soon) });
    expect(numbers()).toEqual(['00', '00', '00', '02']);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(sectionEl('countdown').querySelector('.mb-countdown-end')?.textContent).toBe(
      'Já começou!',
    );
    expect(said().match(/Já começou!/gu)).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(said().match(/Já começou!/gu)).toHaveLength(1);
  });

  it('edits the date in the owner time zone, keeps what is being typed and stores only valid dates', () => {
    vi.useFakeTimers({ now: NOW });
    open({ site: playSite() });
    selectSection('Contagem regressiva');
    const field = screen.getByLabelText<HTMLInputElement>('Data e hora do evento');
    const range = 'Escolha uma data entre 2020 e 2099.';
    const type = (value: string) => {
      fireEvent.change(field, { target: { value } });
      expect(field.value).toBe(value);
    };
    expect(field.value).toBe(localInput(countdownTarget(NOW)));
    expect([field.min, field.max]).toEqual([
      localInput('2020-01-01T00:00:00.000Z'),
      localInput('2099-12-31T23:59:00.000Z'),
    ]);
    expect(screen.getByText(/^Horário de /u)).toBeTruthy();
    const stored = numbers();
    for (const year of ['0002', '0020', '0202']) {
      type(`${year}-02-01T09:15`);
      expect(screen.getByText(range)).toBeTruthy();
      expect(numbers()).toEqual(stored);
    }
    type('2028-02-01T09:15');
    expect(screen.queryByText(range)).toBeNull();
    expect(numbers()).not.toEqual(stored);
    const typed = numbers();
    type('2101-01-01T00:00');
    expect(screen.getByText(range)).toBeTruthy();
    type('');
    expect(screen.getByText('Preencha este campo.')).toBeTruthy();
    expect(numbers()).toEqual(typed);
  });

  it('shows the saved date again after undo and redo, whatever was being typed', () => {
    vi.useFakeTimers({ now: NOW });
    open({ site: playSite() });
    selectSection('Contagem regressiva');
    const field = () => screen.getByLabelText<HTMLInputElement>('Data e hora do evento');
    const press = (name: string) => {
      fireEvent.click(screen.getByRole('button', { name }));
    };
    const original = localInput(countdownTarget(NOW));
    const typed = '2028-02-01T09:15';
    fireEvent.change(field(), { target: { value: typed } });
    press('Desfazer');
    expect(field().value).toBe(original);
    press('Refazer');
    expect(field().value).toBe(typed);
    for (const value of ['0002-02-01T09:15', '']) {
      fireEvent.change(field(), { target: { value } });
      expect(field().value).toBe(value);
      press('Desfazer');
      expect(field().value).toBe(original);
      expect(screen.queryByText(/^(Escolha uma data|Preencha este campo)/u)).toBeNull();
      press('Refazer');
      expect(field().value).toBe(typed);
    }
  });

  it('does not announce an end caused by moving the date into the past', () => {
    vi.useFakeTimers({ now: NOW });
    open({ site: playSite(soon) });
    selectSection('Contagem regressiva');
    const field = screen.getByLabelText('Data e hora do evento');
    fireEvent.change(field, { target: { value: localInput('2026-06-01T10:00:00.000Z') } });
    expect(sectionEl('countdown').querySelector('.mb-countdown-end')?.textContent).toBe(
      'Já começou!',
    );
    expect(said()).not.toContain('Já começou!');
    fireEvent.change(field, { target: { value: localInput('2027-01-01T10:32:00.000Z') } });
    act(() => {
      vi.advanceTimersByTime(62_000);
    });
    expect(said().match(/Já começou!/gu)).toHaveLength(1);
  });

  it.each([
    [
      'America/Sao_Paulo',
      '2019-12-31T20:59',
      '2019-12-31T21:00',
      '2099-12-31T20:59',
      '2099-12-31T21:00',
    ],
    ['Asia/Tokyo', '2020-01-01T08:59', '2020-01-01T09:00', '2100-01-01T08:59', '2100-01-01T09:00'],
  ])('offers and accepts the same local range in %s', (zone, early, min, max, late) => {
    const saved = process.env.TZ;
    process.env.TZ = zone;
    try {
      expect(targetRange()).toEqual({ min, max, from: '2020', until: '2099' });
      expect(instantOf(min)).toBe('2020-01-01T00:00:00.000Z');
      expect(instantOf(max)).toBe('2099-12-31T23:59:00.000Z');
      expect(instantOf(early)).toBeUndefined();
      expect(instantOf(late)).toBeUndefined();
    } finally {
      if (saved === undefined) delete process.env.TZ;
      else process.env.TZ = saved;
    }
  });

  it('turns local minutes into UTC instants inside 2020 to 2099 and back', () => {
    expect(countdownTarget(NOW)).toBe('2027-01-08T11:00:00.000Z');
    expect(instantOf('2027-02-01T09:15')).toBe(new Date('2027-02-01T09:15').toISOString());
    expect(localInput(instantOf('2027-02-01T09:15') ?? '')).toBe('2027-02-01T09:15');
    for (const text of [
      '',
      '2027-02-01',
      '2027-02-01T09:15:30',
      '27-02-01T09:15',
      '0002-02-01T09:15',
      '2101-01-01T00:00',
    ]) {
      expect(instantOf(text)).toBeUndefined();
    }
  });
});

describe('gravity tags', () => {
  const list = () => found(sectionEl('gravity_tags').querySelector<HTMLElement>('.mb-tags'));

  it('stays a still pile of text when motion is reduced', () => {
    const frame = vi.fn(() => 1);
    vi.stubGlobal('requestAnimationFrame', frame);
    open({ site: playSite() });
    expect(list().hasAttribute('data-physics')).toBe(false);
    expect(frame).not.toHaveBeenCalled();
    expect(within(list()).getAllByRole('listitem')).toHaveLength(8);
    expect(sectionEl('gravity_tags').querySelector('.mb-hint')).toBeNull();
    const pill = found(list().querySelector<HTMLElement>('.mb-tag'));
    fireEvent.pointerDown(pill, { button: 0, buttons: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(pill, { buttons: 1, clientX: 40, clientY: 0 });
    fireEvent.pointerUp(pill, { clientX: 40, clientY: 0 });
    expect(pill.hasAttribute('data-dragged')).toBe(false);
  });

  it('lets go of a tag released anywhere, even after a tiny move, and then comes to rest', () => {
    reduceMotion(false);
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    const capture = vi.spyOn(Element.prototype, 'setPointerCapture');
    open({ site: playSite() });
    expect(sectionEl('gravity_tags').querySelector('.mb-hint')?.textContent).toContain(
      'Pegue, jogue e empilhe as etiquetas',
    );
    const pill = found(list().querySelector<HTMLElement>('.mb-tag'));
    let ran = 0;
    const stopsWithin = (count: number) => {
      const until = ran + count;
      act(() => {
        for (; ran < frames.length && ran < until; ran += 1) frames[ran]?.(ran * 17);
      });
      return ran < until;
    };
    expect(stopsWithin(1300)).toBe(true);
    for (const [pointerId, release] of [
      [7, 'pointerUp'],
      [8, 'lostPointerCapture'],
    ] as const) {
      fireEvent.pointerDown(pill, { button: 0, buttons: 1, pointerId, clientX: 0, clientY: 0 });
      expect(capture).toHaveBeenLastCalledWith(pointerId);
      fireEvent.pointerMove(pill, { buttons: 1, pointerId, clientX: 2, clientY: 0 });
      expect(stopsWithin(1300)).toBe(false);
      fireEvent[release](pill, { pointerId, clientX: 2, clientY: 0 });
      expect(stopsWithin(1300)).toBe(true);
    }
  });

  it('runs the fall frame by frame while shown and stops it on unmount', () => {
    reduceMotion(false);
    const frames: FrameRequestCallback[] = [];
    const cancel = vi.fn();
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    vi.stubGlobal('cancelAnimationFrame', cancel);
    open({ site: playSite() });
    expect(list().hasAttribute('data-physics')).toBe(true);
    expect(frames).toHaveLength(1);
    act(() => {
      frames[0]?.(16);
    });
    const pill = found(list().querySelector<HTMLElement>('.mb-tag'));
    expect(pill.style.transform).toMatch(/^translate\(.+px, .+px\) rotate\(.+deg\)$/u);
    expect(frames).toHaveLength(2);
    fireEvent.pointerDown(pill, { button: 0, buttons: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(pill, { buttons: 1, clientX: 40, clientY: 0 });
    fireEvent.pointerUp(pill, { clientX: 40, clientY: 0 });
    expect(pill.hasAttribute('data-dragged')).toBe(true);
    cleanup();
    expect(cancel).toHaveBeenCalled();
  });
});
