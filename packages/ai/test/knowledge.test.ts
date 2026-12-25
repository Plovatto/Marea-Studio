import { SECTION_NAME_KEYS, createTranslator, templates } from '@marea/i18n';
import {
  APP_IDS,
  CUSTOM_ANIMATIONS,
  CUSTOM_STYLE_KINDS,
  LANGUAGES,
  LIMITS,
  sectionSchema,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  appLines,
  CANNOT_REASONS,
  howToLines,
  REASON_LINES,
  SECTION_USES,
  STYLE_WORDS,
  TRADE_LINES,
  TRADES,
  VARIANT_LOOKS,
} from '../src/knowledge/index.ts';
import { assistSystem } from '../src/prompts/assist.ts';
import { ownStyleSystem } from '../src/prompts/own-style.ts';
import { pageSystem } from '../src/prompts/page.ts';
import { SECTION_LINES } from '../src/prompts/vocabulary.ts';

const TYPES = sectionSchema.options.map(({ shape }) => shape.type.value);
const VARIANTS = sectionSchema.options.flatMap(({ shape }) => [...shape.variant.options]);
const sorted = (values: readonly string[]) =>
  [...new Set(values)].toSorted((a, b) => a.localeCompare(b));

describe('knowledge pack', () => {
  it('has one entry per section type and variant of the contract, and no other', () => {
    expect(sorted(Object.keys(SECTION_USES))).toEqual(sorted(TYPES));
    expect(sorted(Object.keys(VARIANT_LOOKS))).toEqual(sorted(VARIANTS));
    expect(SECTION_LINES).toHaveLength(TYPES.length);
  });

  it.each(LANGUAGES)('describes every app and names every section in %s', (locale) => {
    const lines = appLines(locale);
    const names = howToLines(locale).at(-1) ?? '';

    expect(lines.map((line) => line.split(',')[0])).toEqual([...APP_IDS]);
    for (const key of Object.values(SECTION_NAME_KEYS)) {
      expect(names).toContain(`"${createTranslator(templates)(locale, key)}"`);
    }
    for (const line of [...lines, ...howToLines(locale)]) {
      expect(line).not.toContain('""');
      expect(line).not.toContain('undefined');
      expect(line).not.toContain('{');
    }
  });

  it('uses the labels of the screen in the language of the owner', () => {
    expect(howToLines('pt-BR').join(' ')).toContain('"Página" > "Seções"');
    expect(howToLines('en').join(' ')).toContain('"Add section"');
  });

  it('plans every trade with real sections, from the hero to the call to action', () => {
    expect(TRADE_LINES).toHaveLength(TRADES.length - 1);
    for (const line of TRADE_LINES) {
      expect(line).toContain(': hero > ');
      expect(line).toContain(' > cta. ');
    }
  });

  it('explains each reason and each own style in its own words', () => {
    expect(REASON_LINES).toHaveLength(CANNOT_REASONS.length);
    for (const kind of CUSTOM_STYLE_KINDS) expect(STYLE_WORDS[kind].length).toBeGreaterThan(2);
    for (const animation of CUSTOM_ANIMATIONS) {
      expect(STYLE_WORDS.buttons.join(' ')).toContain(animation);
    }
    expect(STYLE_WORDS.buttons[0]).toContain(String(LIMITS.customRadius));
  });

  it('stays small', () => {
    const pack = [...appLines('pt-BR'), ...howToLines('pt-BR'), ...REASON_LINES, ...TRADE_LINES];
    expect(pack.join('\n').length).toBeLessThan(7300);
  });

  it('reaches the prompt of the task that needs it', () => {
    const assistant = assistSystem('en', 'pt-BR');

    for (const line of [...howToLines('pt-BR'), ...appLines('pt-BR'), ...REASON_LINES]) {
      expect(assistant).toContain(line);
    }
    for (const line of TRADE_LINES) expect(pageSystem('en')).toContain(line);
    for (const kind of CUSTOM_STYLE_KINDS) {
      for (const line of STYLE_WORDS[kind]) expect(ownStyleSystem(kind)).toContain(line);
    }
  });

  it('writes the page in one language and names the screen in the other', () => {
    const assistant = assistSystem('de', 'pt-BR');

    expect(assistant).toContain('Write every page text in German');
    expect(assistant).toContain('on the screen, in Brazilian Portuguese');
  });
});
