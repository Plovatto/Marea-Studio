import { act, cleanup, render, screen, within } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppearancePanel } from './appearance-panel.tsx';
import {
  APPEARANCE_GROUPS,
  DEFAULT_GROUPS,
  GROUPS_KEY,
  parseGroups,
  type OpenGroups,
} from './layout-prefs.ts';
import { open, site } from './render-editor.tsx';
import type { OwnCatalog } from './style-catalog.tsx';
import { useOpenGroups } from './use-layout.ts';

const catalog: OwnCatalog = {
  keyConnected: false,
  onRemove: () => undefined,
  ai: {
    busy: false,
    status: '',
    reply: null,
    talk: null,
    request: '',
    notes: [],
    steps: [],
    applied: null,
    style: null,
    error: null,
    message: '',
    setMessage: () => undefined,
    depth: 'tweak',
    setDepth: () => undefined,
    usage: { used: 0, quota: 30 },
    start: () => Promise.resolve(false),
    pick: () => undefined,
    cancel: () => undefined,
    undoAll: () => undefined,
  },
};

const panelProps = {
  locale: 'pt-BR',
  theme: site.theme,
  customStyles: site.customStyles,
  catalog,
  i18n: site.i18n,
  groups: DEFAULT_GROUPS,
  onChange: () => undefined,
  onReadyStyle: () => undefined,
  onStyle: () => undefined,
  onFonts: () => undefined,
  onDone: () => undefined,
} as const;

const header = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const group = (name: string) => screen.getByRole('group', { name });
const style = () =>
  document.querySelector('[data-testid="canvas"] .mb-site')?.getAttribute('style') ?? '';
const canvasCase = () =>
  document.querySelector('[data-testid="canvas"] .mb-site')?.getAttribute('data-title-case');
const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' });

async function openAppearance() {
  const user = open();
  await user.click(screen.getByRole('tab', { name: 'Aparência' }));
  return user;
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(cleanup);

describe('stored open groups', () => {
  it('uses the mockup defaults when nothing is stored', () => {
    expect(parseGroups(null)).toEqual({
      kits: true,
      colors: true,
      fonts: true,
      buttons: false,
      cards: false,
      corners: false,
      purpose: false,
    });
  });

  it.each(['{', 'null', '[]', '"open"', '7', '{"kits":"no","buttons":1}'])(
    'falls back to the defaults for corrupt value %s',
    (raw) => {
      expect(parseGroups(raw)).toEqual(DEFAULT_GROUPS);
    },
  );

  it('keeps valid entries, ignores unknown keys and fixes only the invalid ones', () => {
    expect(parseGroups('{"kits":false,"buttons":true,"cards":"x","extra":true}')).toEqual({
      ...DEFAULT_GROUPS,
      kits: false,
      buttons: true,
    });
  });

  it('lists every group exactly once', () => {
    expect(new Set(APPEARANCE_GROUPS).size).toBe(Object.keys(DEFAULT_GROUPS).length);
  });
});

describe('accordion groups', () => {
  it('opens the three first groups and keeps the others closed', async () => {
    await openAppearance();

    for (const name of ['Estilos prontos', 'Cores', 'Letras']) {
      expect(header(name).getAttribute('aria-expanded')).toBe('true');
    }
    for (const name of ['Botões', 'Cartões', 'Cantos e ritmo']) {
      expect(header(name).getAttribute('aria-expanded')).toBe('false');
    }
    expect(screen.queryByRole('group', { name: 'Estilo do botão' })).toBeNull();
  });

  it('shows the hint under the title without adding it to the name', async () => {
    await openAppearance();

    expect(header('Estilos prontos').getAttribute('aria-describedby')).not.toBeNull();
    expect(screen.getByText('um clique muda a página inteira')).toBeTruthy();
    expect(header('Letras').textContent).toContain('Space Grotesk + Inter');
  });

  it('opens and closes with the mouse and links the header to its body', async () => {
    const user = await openAppearance();

    await user.click(header('Botões'));
    const controls = header('Botões').getAttribute('aria-controls') ?? '';
    expect(header('Botões').getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(controls)?.contains(group('Estilo do botão'))).toBe(true);

    await user.click(header('Botões'));
    expect(header('Botões').getAttribute('aria-expanded')).toBe('false');
    expect(header('Botões').hasAttribute('aria-controls')).toBe(false);
    expect(screen.queryByRole('group', { name: 'Estilo do botão' })).toBeNull();
  });

  it('works with Enter and Space', async () => {
    const user = await openAppearance();

    header('Cartões').focus();
    await user.keyboard('{Enter}');
    expect(header('Cartões').getAttribute('aria-expanded')).toBe('true');
    await user.keyboard(' ');
    expect(header('Cartões').getAttribute('aria-expanded')).toBe('false');
  });

  it('remembers what was opened and closed after the editor is mounted again', async () => {
    const user = await openAppearance();

    await user.click(header('Cartões'));
    await user.click(header('Cores'));
    expect(JSON.parse(window.localStorage.getItem(GROUPS_KEY) ?? '{}')).toEqual({
      ...DEFAULT_GROUPS,
      cards: true,
      colors: false,
    });

    cleanup();
    const again = open();
    await again.click(screen.getByRole('tab', { name: 'Aparência' }));

    expect(header('Cartões').getAttribute('aria-expanded')).toBe('true');
    expect(header('Cores').getAttribute('aria-expanded')).toBe('false');
  });

  it('ignores a corrupt stored value and keeps working', async () => {
    window.localStorage.setItem(GROUPS_KEY, '{"kits":');
    const user = await openAppearance();

    expect(header('Estilos prontos').getAttribute('aria-expanded')).toBe('true');
    await user.click(header('Estilos prontos'));
    expect(header('Estilos prontos').getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps the groups when switching tabs and coming back', async () => {
    const user = await openAppearance();

    await user.click(header('Cantos e ritmo'));
    await user.click(screen.getByRole('tab', { name: 'Página' }));
    await user.click(screen.getByRole('tab', { name: 'Aparência' }));

    expect(header('Cantos e ritmo').getAttribute('aria-expanded')).toBe('true');
  });
});

describe('server rendering', () => {
  function Probe() {
    const { groups } = useOpenGroups();
    return <p data-testid="probe">{JSON.stringify(groups)}</p>;
  }

  const stored: OpenGroups = { ...DEFAULT_GROUPS, kits: false, corners: true };

  it('renders the defaults even when something else is stored, then hydrates without a mismatch', async () => {
    window.localStorage.setItem(GROUPS_KEY, JSON.stringify(stored));
    const markup = renderToString(<Probe />);
    expect(markup).toContain(JSON.stringify(DEFAULT_GROUPS).replaceAll('"', '&quot;'));

    const container = document.createElement('div');
    container.innerHTML = markup;
    document.body.appendChild(container);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await act(async () => {
      hydrateRoot(container, <Probe />);
      await Promise.resolve();
    });

    expect(errors).not.toHaveBeenCalled();
    expect(container.textContent).toBe(JSON.stringify(stored));
    errors.mockRestore();
    container.remove();
  });

  it('renders the panel on the server with the closed groups left out', () => {
    const markup = renderToString(
      <AppearancePanel {...panelProps} onToggleGroup={() => undefined} />,
    );

    expect(markup).toContain('Estilos prontos');
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).not.toContain('Estilo do botão');
  });
});

describe('title personality', () => {
  it('lists the sizes, weights and writing of the titles with the current ones selected', async () => {
    await openAppearance();
    const checked = (name: string) =>
      within(group(name))
        .getAllByRole<HTMLInputElement>('radio')
        .filter((radio) => radio.checked)
        .map((radio) => radio.value);

    expect(within(group('Tamanho dos títulos')).getAllByRole('radio')).toHaveLength(4);
    expect(within(group('Grossura dos títulos')).getAllByRole('radio')).toHaveLength(4);
    expect(within(group('Títulos escritos em')).getAllByRole('radio')).toHaveLength(2);
    expect(checked('Tamanho dos títulos')).toEqual(['m']);
    expect(checked('Grossura dos títulos')).toEqual(['600']);
    expect(checked('Títulos escritos em')).toEqual(['normal']);
  });

  it('writes the title size, weight and capitals to the theme and undoes each change alone', async () => {
    const user = await openAppearance();
    const pick = (name: string, label: string) =>
      user.click(within(group(name)).getByRole('radio', { name: label }));

    await pick('Tamanho dos títulos', 'GG');
    expect(style()).toContain('--mb-title-scale: 1.32');
    await pick('Grossura dos títulos', 'Extra');
    expect(style()).toContain('--mb-heading-weight: 800');
    await pick('Títulos escritos em', 'MAIÚSCULAS');
    expect(canvasCase()).toBe('upper');

    await user.click(undo());
    expect(canvasCase()).toBe('normal');
    expect(style()).toContain('--mb-heading-weight: 800');
    await user.click(undo());
    expect(style()).toContain('--mb-heading-weight: 600');
    expect(style()).toContain('--mb-title-scale: 1.32');
    await user.click(undo());
    expect(style()).toMatch(/--mb-title-scale: 1(;|$)/);
    expect(undo().disabled).toBe(true);
  });
});

describe('render of the panel in isolation', () => {
  it('asks the parent to toggle the clicked group', () => {
    const onToggleGroup = vi.fn();
    render(<AppearancePanel {...panelProps} onToggleGroup={onToggleGroup} />);

    header('Cantos e ritmo').click();

    expect(onToggleGroup).toHaveBeenCalledExactlyOnceWith('corners');
  });
});
