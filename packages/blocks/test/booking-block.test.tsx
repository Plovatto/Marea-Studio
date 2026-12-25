import { presetAnimation, sectionSchema, siteSchema, LANGUAGES, type Site } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderSite, SubscribeFrame } from '../src/index.ts';
import { expectEscaped, faq, inEditor, previewNotes, sectionMarkup, site } from './fixtures.ts';

const HOSTILE = '<script>alert(1)</script><img src=x onerror=alert(1)>';

const parsed = sectionSchema.parse({
  ...faq,
  id: 'bookingsec2',
  type: 'booking',
  content: { title: 'Book a time', button: 'Book' },
  items: [],
  hide: {},
  offsets: {},
  animation: presetAnimation('booking', 'padrao'),
});

if (parsed.type !== 'booking') throw new Error('fixture');

const agenda = parsed;

const config = (name = 'Haircut', ownerSaved = true) => ({
  sectionId: agenda.id,
  services: [{ id: 'service0001', name, minutes: 90, price: { type: 'on_request' } }],
  days: [1, 2, 3, 4, 5],
  opens: 540,
  closes: 1080,
  step: 30,
  timeZone: 'America/Sao_Paulo',
  confirm: 'approval',
  ownerSaved,
});

const withAgenda = (section = agenda, enabled = true, name?: string, ownerSaved = true): Site =>
  siteSchema.parse({
    ...site,
    sections: [...site.sections, section],
    apps: { booking: { enabled, config: config(name, ownerSaved) } },
  });

const sectionOf = (markup: string) => sectionMarkup(markup, agenda.id);

const published = (target: Site) =>
  renderToStaticMarkup(
    <SubscribeFrame value="https://check.example/frame">{renderSite(target, 'en')}</SubscribeFrame>,
  );

describe('booking block in the editor with the app on', () => {
  const markup = sectionOf(inEditor(withAgenda(), 'en'));

  it('lists each service with its length and draws a button that does nothing', () => {
    expect(markup).toContain('Book a time');
    expect(markup).toContain('Haircut');
    expect(markup).toContain('90 min');
    expect(markup).toContain('Book');
    expect(markup).not.toContain('<form');
    expect(markup).not.toContain('type="submit"');
    expect(markup).not.toContain('action=');
  });

  it('says that it is a preview, in the page language, in all 12 languages', () => {
    const notes = previewNotes((lang) => sectionOf(inEditor(withAgenda(), lang)));

    expect(notes.every(Boolean)).toBe(true);
    expect(new Set(notes).size).toBe(LANGUAGES.length);
  });
});

describe('booking block that nobody hosts', () => {
  it.each([
    ['the app is off', withAgenda(agenda, false)],
    [
      'the app is not on the site',
      siteSchema.parse({ ...site, sections: [...site.sections, agenda] }),
    ],
  ])('draws only the heading when %s', (_label, target) => {
    const markup = sectionOf(inEditor(target, 'en'));

    expect(markup).toContain('Book a time');
    expect(markup).not.toContain('Haircut');
    expect(markup).not.toContain('mb-contact-note');
  });

  it('draws only the heading when the items part is hidden', () => {
    const markup = sectionOf(inEditor(withAgenda({ ...agenda, hide: { itens: true } }), 'en'));

    expect(markup).toContain('Book a time');
    expect(markup).not.toContain('Haircut');
  });
});

describe('booking block on the published page', () => {
  it('draws the booking form with the service and its length', () => {
    const markup = sectionOf(published(withAgenda()));

    expect(markup).toContain('Book a time');
    expect(markup).toContain('Haircut');
    expect(markup).toContain('<form');
    expect(markup).toContain('type="submit"');
  });

  it('leaves the page out while the app is off', () => {
    expect(sectionOf(published(withAgenda(agenda, false)))).toBe('');
  });

  it('leaves the page out, heading included, while the owner has not saved the agenda', () => {
    expect(sectionOf(published(withAgenda(agenda, true, undefined, false)))).toBe('');
  });

  it('keeps the preview when the page has no check frame', () => {
    const markup = sectionOf(renderToStaticMarkup(renderSite(withAgenda(), 'en')));

    expect(markup).toContain('Haircut');
    expect(markup).not.toContain('<form');
  });
});

describe('texts of the owner', () => {
  it('escapes hostile text in the title, the button and the service name', () => {
    const hostile = {
      ...agenda,
      content: { title: HOSTILE, button: HOSTILE.slice(0, 29) },
    };

    const markup = sectionOf(inEditor(withAgenda(hostile, true, HOSTILE.slice(0, 60)), 'en'));

    expectEscaped(markup);
  });

  it('keeps accents and emoji', () => {
    const markup = sectionOf(inEditor(withAgenda(agenda, true, 'Corte 💇 — ação'), 'pt-BR'));

    expect(markup).toContain('Corte 💇 — ação');
  });
});
