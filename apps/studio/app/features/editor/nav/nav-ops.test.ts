import {
  LIMITS,
  LINK_STYLES,
  LOGO_FONTS,
  LOGO_ICONS,
  MOBILE_MENUS,
  NAV_LAYOUTS,
  NAV_STYLES,
  SIZES,
  siteSchema,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  addNavLink,
  clearSocial,
  setAnnouncementOn,
  moveNavLink,
  removeNavLink,
  setLogoType,
  setNav,
  setNavLinkTarget,
  setNavLinkText,
  setSocial,
} from './nav-ops.ts';
import { removeSection } from '../shared/index.ts';
import { createEditorStore } from '../shared/index.ts';
import { defaultSite } from '../../../sites/default-site.ts';

const site = defaultSite('Loja', 'pt-BR');
const full = () => {
  let current = site;
  while (current.nav.links.length < LIMITS.navLinks) current = addNavLink(current, 'Link');
  return current;
};

describe('closed choices', () => {
  it.each([
    ['layout', NAV_LAYOUTS],
    ['style', NAV_STYLES],
    ['size', SIZES],
    ['linkStyle', LINK_STYLES],
    ['mobile', MOBILE_MENUS],
  ] as const)('accepts every %s and rejects anything else', (key, values) => {
    for (const value of values) {
      expect(siteSchema.safeParse(setNav(site, [key], value)).success).toBe(true);
    }
    expect(setNav(site, [key], 'other')).toBe(site);
  });

  it('keeps the same site when a value does not change', () => {
    expect(setNav(site, ['layout'], site.nav.layout)).toBe(site);
    expect(setNav(site, ['sticky'], site.nav.sticky)).toBe(site);
    expect(setNav(site, ['brand'], site.nav.brand)).toBe(site);
    expect(setNav(site, ['logo', 'font'], site.nav.logo.font)).toBe(site);
  });

  it('toggles the booleans and ignores other types', () => {
    expect(setNav(site, ['sticky'], false).nav.sticky).toBe(false);
    expect(setNav(site, ['showButton'], false).nav.showButton).toBe(false);
    expect(setNav(site, ['sticky'], 'no')).toBe(site);
  });

  it('accepts every logo font and size and rejects unknown ones', () => {
    for (const font of LOGO_FONTS)
      expect(setNav(site, ['logo', 'font'], font).nav.logo.font).toBe(font);
    for (const size of SIZES) expect(setNav(site, ['logo', 'size'], size).nav.logo.size).toBe(size);
    expect(setNav(site, ['logo', 'font'], 'comic')).toBe(site);
  });

  it('cannot change fields outside the schema', () => {
    expect(setNav(site, ['hack'], 1)).toBe(site);
  });
});

describe('texts', () => {
  it('trims the brand and keeps accents and emoji', () => {
    expect(setNav(site, ['brand'], '  Café ☕  ').nav.brand).toBe('Café ☕');
  });

  it('refuses an empty brand and one past the limit, accepting the limit', () => {
    expect(setNav(site, ['brand'], '   ')).toBe(site);
    expect(setNav(site, ['brand'], 'a'.repeat(LIMITS.brand + 1))).toBe(site);
    expect(setNav(site, ['brand'], 'a'.repeat(LIMITS.brand)).nav.brand).toHaveLength(LIMITS.brand);
  });

  it('stores markup as plain text and refuses control characters', () => {
    expect(setNav(site, ['brand'], '<b>Loja</b>').nav.brand).toBe('<b>Loja</b>');
    expect(setNav(site, ['brand'], 'Lo\u0000ja')).toBe(site);
  });

  it('edits the button text within its limit', () => {
    expect(setNav(site, ['button', 'text'], 'Comprar').nav.button.text).toBe('Comprar');
    expect(setNav(site, ['button', 'text'], '')).toBe(site);
    expect(setNav(site, ['button', 'text'], 'a'.repeat(LIMITS.buttonText + 1))).toBe(site);
  });
});

describe('targets', () => {
  const first = site.sections[0];
  const id = first?.id ?? '';

  it('ignores a section that does not exist', () => {
    expect(setNavLinkTarget(site, 0, 'missing0001')).toBe(site);
  });

  it('keeps the same site when the target is already set', () => {
    expect(setNavLinkTarget(site, 0, site.nav.links[0]?.targetSectionId)).toBe(site);
  });

  it('clears a target', () => {
    const cleared = setNavLinkTarget(site, 0, undefined);
    expect('targetSectionId' in (cleared.nav.links[0] ?? {})).toBe(false);
  });

  it('retargets a link and ignores an index that does not exist', () => {
    expect(setNavLinkTarget(site, 0, id).nav.links[0]?.targetSectionId).toBe(id);
    expect(setNavLinkTarget(site, 5, id)).toBe(site);
  });
});

describe('links', () => {
  it('adds up to the limit and refuses one more', () => {
    const list = full();
    expect(list.nav.links).toHaveLength(LIMITS.navLinks);
    expect(addNavLink(list, 'One more')).toBe(list);
  });

  it('refuses an empty or too long link text', () => {
    expect(addNavLink(site, ' ')).toBe(site);
    expect(addNavLink(site, 'a'.repeat(LIMITS.buttonText + 1))).toBe(site);
    expect(setNavLinkText(site, 0, '')).toBe(site);
  });

  it('edits and trims a link text, ignoring a missing index', () => {
    expect(setNavLinkText(site, 0, '  Dúvidas  ').nav.links[0]?.text).toBe('Dúvidas');
    expect(setNavLinkText(site, 3, 'x')).toBe(site);
    expect(setNavLinkText(site, 0, site.nav.links[0]?.text ?? '')).toBe(site);
  });

  it('removes a link and ignores a missing index', () => {
    expect(removeNavLink(site, 0).nav.links).toHaveLength(0);
    expect(removeNavLink(site, 4)).toBe(site);
  });

  it('moves a link, clamps the target and leaves a no-op alone', () => {
    const list = addNavLink(addNavLink(site, 'B'), 'C');
    const texts = (value: typeof site) => value.nav.links.map((link) => link.text);
    const [a] = texts(list);
    expect(texts(moveNavLink(list, 0, 2))).toEqual(['B', 'C', a]);
    expect(texts(moveNavLink(list, 2, -5))[0]).toBe('C');
    expect(moveNavLink(list, 1, 1)).toBe(list);
    expect(moveNavLink(list, 0, 0)).toBe(list);
    expect(moveNavLink(list, 9, 0)).toBe(list);
  });

  it('keeps the links consistent when a targeted section is removed', () => {
    const id = site.nav.links[0]?.targetSectionId ?? '';
    const removed = removeSection(site, id);
    expect(removed.nav.links.some((link) => link.targetSectionId === id)).toBe(false);
    expect(setNavLinkTarget(removed, 0, id)).toBe(removed);
    expect(siteSchema.safeParse(removed).success).toBe(true);
  });
});

describe('social links', () => {
  const instagram = 'https://instagram.com/loja';

  it('adds, replaces and removes a network keeping the others', () => {
    const added = setSocial(site, 'instagram', instagram);
    expect(added.nav.social).toEqual([{ network: 'instagram', url: instagram }]);
    const both = setSocial(added, 'whatsapp', 'https://wa.me/5511999999999');
    const replaced = setSocial(both, 'instagram', 'https://www.instagram.com/outra');
    expect(replaced.nav.social.map((entry) => entry.network)).toEqual(['instagram', 'whatsapp']);
    expect(replaced.nav.social[0]?.url).toBe('https://www.instagram.com/outra');
    expect(setSocial(replaced, 'instagram', '  ').nav.social.map((e) => e.network)).toEqual([
      'whatsapp',
    ]);
  });

  it('refuses addresses that are not https or not from the network', () => {
    expect(setSocial(site, 'instagram', ['http', '//instagram.com/loja'].join(':'))).toBe(site);
    expect(setSocial(site, 'instagram', 'https://example.com/loja')).toBe(site);
    expect(setSocial(site, 'instagram', 'https://wa.me/1')).toBe(site);
    expect(setSocial(site, 'instagram', 'javascript:alert(1)')).toBe(site);
    expect(setSocial(site, 'instagram', 'https://user@instagram.com/x')).toBe(site);
    expect(setSocial(site, 'instagram', `https://instagram.com/${'a'.repeat(LIMITS.url)}`)).toBe(
      site,
    );
  });

  it('keeps the same site when nothing changes', () => {
    const added = setSocial(site, 'instagram', instagram);
    expect(setSocial(added, 'instagram', instagram)).toBe(added);
    expect(setSocial(site, 'linkedin', '')).toBe(site);
  });
});

describe('logo', () => {
  it('switches between text, dot and icon, keeping size and font', () => {
    const dot = setLogoType(site, 'ponto');
    expect(dot.nav.logo).toEqual({ type: 'ponto', size: 'm', font: 'titulos' });
    const icon = setLogoType(dot, 'icone');
    expect(icon.nav.logo.icon).toBe('onda');
    expect(setLogoType(icon, 'texto').nav.logo.icon).toBeUndefined();
  });

  it('keeps the same site for the current type', () => {
    expect(setLogoType(site, 'icone')).toBe(site);
  });

  it('accepts every icon only for an icon logo', () => {
    for (const icon of LOGO_ICONS) {
      expect(setNav(site, ['logo', 'icon'], icon).nav.logo.icon).toBe(icon);
    }
    expect(
      setNav(setLogoType(site, 'texto'), ['logo', 'icon'], 'onda').nav.logo.icon,
    ).toBeUndefined();
    expect(setNav(site, ['logo', 'icon'], 'dragon')).toBe(site);
  });

  it('cannot become an image logo without a key', () => {
    expect(setNav(site, ['logo', 'type'], 'imagem')).toBe(site);
  });
});

describe('announcement', () => {
  const lit = setNav(
    setNav(site, ['announcement', 'text'], 'Frete grátis'),
    ['announcement', 'on'],
    true,
  );

  it('refuses to turn on without text and to clear the text while on', () => {
    expect(setNav(site, ['announcement', 'on'], true)).toBe(site);
    expect(lit.nav.announcement.on).toBe(true);
    expect(setNav(lit, ['announcement', 'text'], '  ')).toBe(lit);
  });

  it('allows empty text while off and trims the text', () => {
    expect(setNav(site, ['announcement', 'text'], '').nav.announcement.text).toBe('');
    expect(setNav(lit, ['announcement', 'text'], '  Oi  ').nav.announcement.text).toBe('Oi');
  });

  it('keeps the text within the limit', () => {
    const edge = 'a'.repeat(LIMITS.announcement);
    expect(setNav(lit, ['announcement', 'text'], edge).nav.announcement.text).toBe(edge);
    expect(setNav(lit, ['announcement', 'text'], `${edge}a`)).toBe(lit);
  });

  it('accepts a hex colour only, normalised to upper case', () => {
    expect(setNav(lit, ['announcement', 'color'], '#111111').nav.announcement.color).toBe(
      '#111111',
    );
    expect(setNav(lit, ['announcement', 'color'], '#abcdef').nav.announcement.color).toBe(
      '#ABCDEF',
    );
    expect(setNav(lit, ['announcement', 'color'], 'red')).toBe(lit);
  });

  it('toggles closable and marquee', () => {
    expect(setNav(lit, ['announcement', 'marquee'], true).nav.announcement.marquee).toBe(true);
    expect(setNav(lit, ['announcement', 'closable'], false).nav.announcement.closable).toBe(false);
  });
});

describe('turning the notice bar on', () => {
  it('fills a default text only when the text is empty', () => {
    const lit = setAnnouncementOn(site, true, 'Novidade');
    expect(lit.nav.announcement).toMatchObject({ on: true, text: 'Novidade' });
    const typed = setNav(site, ['announcement', 'text'], 'Frete');
    expect(setAnnouncementOn(typed, true, 'Novidade').nav.announcement.text).toBe('Frete');
    expect(setAnnouncementOn(lit, false, 'Novidade').nav.announcement.on).toBe(false);
  });

  it('keeps the same site when already in that state and refuses an empty default', () => {
    expect(setAnnouncementOn(site, false, 'x')).toBe(site);
    expect(setAnnouncementOn(site, true, '')).toBe(site);
  });
});

describe('clearing social links', () => {
  it('removes them all and is a no-op when there are none', () => {
    const added = setSocial(site, 'instagram', 'https://instagram.com/loja');
    expect(clearSocial(added).nav.social).toEqual([]);
    expect(clearSocial(site)).toBe(site);
  });
});

describe('size limit', () => {
  it('reports a refused change and keeps the site', () => {
    const store = createEditorStore(site);
    const huge = { ...site, pad: 'a'.repeat(LIMITS.siteBytes) };

    expect(store.getState().change(() => huge)).toBe(false);
    expect(store.getState()).toMatchObject({ site, full: true });
    expect(store.getState().change((current) => addNavLink(current, 'Novo'))).toBe(true);
    expect(store.getState().full).toBe(false);
    expect(store.getState().change((current) => addNavLink(current, ''))).toBe(false);
  });
});

describe('history', () => {
  it('makes one undo step per field edit while typing', () => {
    const store = createEditorStore(site);
    const { change } = store.getState();
    for (const text of ['L', 'Lo', 'Loj', 'Loja X']) {
      change((current) => setNav(current, ['brand'], text), 'nav.brand');
    }
    store.getState().endEdit();
    change((current) => setNav(current, ['sticky'], false));

    store.temporal.getState().undo();
    expect(store.getState().site.nav.sticky).toBe(true);
    expect(store.getState().site.nav.brand).toBe('Loja X');
    store.temporal.getState().undo();
    expect(store.getState().site.nav.brand).toBe('Loja');
    store.temporal.getState().redo();
    expect(store.getState().site.nav.brand).toBe('Loja X');
  });

  it('records nothing for a no-op', () => {
    const store = createEditorStore(site);
    store.getState().change((current) => setNav(current, ['layout'], 'classico'));
    expect(store.temporal.getState().pastStates).toHaveLength(0);
  });
});
