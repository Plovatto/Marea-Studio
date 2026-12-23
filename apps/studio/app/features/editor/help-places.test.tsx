import { howToLines, PLACES, type PlaceKey } from '@marea/ai';
import { createTranslator, studio } from '@marea/i18n';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { found, open } from './render-editor.tsx';

const t = createTranslator(studio);

type Places = readonly (readonly [PlaceKey, readonly PlaceKey[]])[];

const label = (key: PlaceKey) => t('pt-BR', key);
const placesOf = (places: Partial<Record<PlaceKey, readonly PlaceKey[]>>) =>
  Object.entries(places) as unknown as Places;

const has = (panel: HTMLElement, key: PlaceKey) => {
  const names = [...panel.querySelectorAll('[aria-label]')].map((node) =>
    node.getAttribute('aria-label'),
  );
  return [panel.textContent, ...names].some((text) => text?.includes(label(key)));
};

const missingIn = (panel: HTMLElement, keys: readonly PlaceKey[]) =>
  keys.filter((key) => !has(panel, key));

const openPanel = () => found(screen.getAllByRole('tabpanel').at(-1));

async function openArea(area: keyof typeof PLACES) {
  const user = open();
  if (area === 'look') await user.click(screen.getByRole('tab', { name: 'Aparência' }));
  if (area === 'menu') await user.click(screen.getByRole('button', { name: 'Menu do topo' }));
  if (area === 'section') {
    const list = within(found(document.getElementById('left-panel')));
    await user.click(list.getByRole('button', { name: 'Benefícios' }));
  }
  return user;
}

afterEach(cleanup);

describe('places that the assistant teaches', () => {
  const TABS = [
    ...placesOf(PLACES.menu).map(([tab, things]) => ['menu', tab, things] as const),
    ...placesOf(PLACES.section).map(([tab, things]) => ['section', tab, things] as const),
  ];

  it.each(TABS)('finds in the %s, in the tab %s: %j', async (area, tab, things) => {
    const user = await openArea(area);
    await user.click(screen.getByRole('tab', { name: label(tab) }));

    expect(missingIn(openPanel(), things)).toEqual([]);
  });

  it.each(placesOf(PLACES.look))('finds in the group %s of the look: %j', async (group, things) => {
    const user = await openArea('look');
    const header = screen.getByRole('button', { name: label(group) });
    if (header.getAttribute('aria-expanded') !== 'true') await user.click(header);
    const body = found(document.getElementById(header.getAttribute('aria-controls') ?? ''));

    expect(missingIn(body, things)).toEqual([]);
  });

  it('does not find a thing of another tab', async () => {
    const user = await openArea('menu');
    await user.click(screen.getByRole('tab', { name: label('navTabLinks') }));

    expect(missingIn(openPanel(), ['navSocialSwitch'])).toEqual(['navSocialSwitch']);
  });

  it('teaches those same places', () => {
    const lines = howToLines('pt-BR').join(' ');

    expect(lines).toContain(
      '"Visual" (has "Arrumação", "Estilo", "Mostrar botão", "Ícones de redes sociais")',
    );
    expect(lines).not.toContain('"Ajustes da seção"');
  });
});
