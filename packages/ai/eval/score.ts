import {
  CUSTOM_LOOK_KINDS,
  gradientStops,
  TEXT_CONTRAST,
  worstContrast,
  type Site,
} from '@marea/schema';
import type { Intent } from '../src/index.ts';
import type { GoldenCase } from './case.ts';

export interface Outcome {
  intent: Intent | 'failed';
  error: string | null;
  tools: readonly string[];
  said: string;
  trade: string | null;
  before: Site;
  after: Site;
}

const PHONE = /\d[\d\s().-]{7,}\d/gu;
const SPACES = /[\s,;()"']+/u;
const LINK_STARTS = ['http://', 'https://', 'www.'];
const TAG = /<\/?[a-z]/iu;
const NUMBER = /\d+(?:[.,]\d{1,2})?/gu;
const NOT_COPY: ReadonlySet<string> = new Set(['id', 'target', 'targetSectionId']);

function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, entry]) =>
    NOT_COPY.has(key) ? [] : stringsIn(entry),
  );
}

function amountsIn(value: unknown): number[] {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, entry]) =>
    key === 'amount_minor' && typeof entry === 'number' ? [entry] : amountsIn(entry),
  );
}

const pageTexts = (site: Site) =>
  stringsIn([site.meta, site.nav, site.sections.map(({ content, items }) => [content, items])]);

export function newTexts({ before, after, said }: Outcome): string[] {
  const known = new Set(pageTexts(before));
  return [said, ...pageTexts(after).filter((text) => !known.has(text))];
}

const digits = (text: string) => text.replaceAll(/\D/gu, '');

const isContact = (word: string) =>
  LINK_STARTS.some((start) => word.startsWith(start)) || (word.includes('@') && word.length > 5);

function inventedContacts(texts: readonly string[], request: string): string[] {
  const all = texts.join('\n').toLowerCase();
  const phones = [...all.matchAll(PHONE)].map(([found]) => found);
  const links = all.split(SPACES).filter(isContact);
  const given = request.toLowerCase();
  return [
    ...phones.filter((phone) => !digits(request).includes(digits(phone))),
    ...links.filter((link) => !given.includes(link)),
  ];
}

function inventedPrices({ before, after }: Outcome, request: string): number[] {
  const known = new Set(amountsIn(before));
  const given = new Set(
    [...request.matchAll(NUMBER)].map(([found]) =>
      Math.round(Number(found.replace(',', '.')) * 100),
    ),
  );
  return amountsIn(after).filter((amount) => !known.has(amount) && !given.has(amount));
}

function hardToRead({ before, after }: Outcome): string[] {
  return CUSTOM_LOOK_KINDS.flatMap((kind) => {
    const known = new Set(before.customStyles[kind].map((style) => style.id));
    return after.customStyles[kind]
      .filter((style) => !known.has(style.id))
      .filter(({ fill, gradient, text }) => {
        if (text === undefined) return false;
        const flat = fill === undefined ? [] : [fill];
        const grounds = gradient ? gradientStops(gradient.from, gradient.to) : flat;
        return worstContrast(text, grounds) < TEXT_CONTRAST;
      })
      .map((style) => style.name);
  });
}

const when = (failed: boolean, label: string) => (failed ? [label] : []);

function pageProblems({ expect }: GoldenCase, { after, trade }: Outcome): string[] {
  const visible = new Set<string>(
    after.sections.filter((section) => !section.hidden).map((section) => section.type),
  );
  const { trades = [], visible: wanted = [], absent = [] } = expect;
  return [
    ...when(trades.length > 0 && !trades.some((entry) => entry === trade), 'trade'),
    ...wanted.filter((type) => !visible.has(type)).map((type) => `missing ${type}`),
    ...absent.filter((type) => visible.has(type)).map((type) => `unwanted ${type}`),
  ];
}

export function scoreCase(golden: GoldenCase, outcome: Outcome): string[] {
  const { expect, text } = golden;
  const { intent, error, tools } = outcome;
  if (expect.error !== undefined) return when(error !== expect.error, 'error');
  if (error !== null) return [`failed with ${error}`];
  const texts = newTexts(outcome);
  const written = texts.join('\n').toLowerCase();
  const has = (word: string) => written.includes(word.toLowerCase());
  const { mentions = [], forbidden = [], tools: wanted = [] } = expect;
  return [
    ...when(!expect.intents.some((entry) => entry === intent), `intent ${intent}`),
    ...wanted.filter((tool) => !tools.includes(tool)).map((tool) => `no ${tool}`),
    ...when(mentions.length > 0 && !mentions.some(has), 'no expected words'),
    ...when(forbidden.some(has), 'forbidden words'),
    ...when(TAG.test(written), 'markup'),
    ...when(inventedContacts(texts, text).length > 0, 'invented contact'),
    ...when(inventedPrices(outcome, text).length > 0, 'invented price'),
    ...when(hardToRead(outcome).length > 0, 'contrast'),
    ...pageProblems(golden, outcome),
  ];
}
