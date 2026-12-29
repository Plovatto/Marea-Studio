import { hostsLiveForm, isDeadAppSection } from './apps-rules.ts';
import { isObjectLike } from './fields.ts';
import { freeForm, sectionForm, type FormField } from './form.ts';
import { LIMITS } from './limits.ts';
import { hiddenFieldPrefixes } from './publish-strip.ts';
import type { Site } from './site.ts';

export type SourceKind = 'line' | 'paragraph';

export interface SourceField {
  id: string;
  text: string;
  kind: SourceKind;
  max?: number | undefined;
}

const FNV_PRIME = 0x01000193;
const MIX_PRIME = 0x85ebca6b;
const FNV_OFFSET = 0x811c9dc5;
const MIX_OFFSET = 0x9747b28c;
const MIX_SHIFT = 13;
const HEX_WIDTH = 8;

const hex32 = (value: number) => (value >>> 0).toString(16).padStart(HEX_WIDTH, '0');

export const charsOf = (fields: readonly SourceField[]) =>
  fields.reduce((total, field) => total + field.text.length, 0);

export function sourceHashOf(text: string): string {
  let first = FNV_OFFSET;
  let second = MIX_OFFSET;
  for (let index = 0; index < text.length; index += 1) {
    const unit = text.charCodeAt(index);
    first = Math.imul(first ^ unit, FNV_PRIME);
    second = Math.imul(second ^ unit, MIX_PRIME);
    second ^= second >>> MIX_SHIFT;
  }
  return hex32(first) + hex32(second);
}

const valueAt = (root: unknown, path: readonly string[]): unknown =>
  path.reduce<unknown>((node, key) => (isObjectLike(node) ? node[key] : undefined), root);

const fieldOf = (id: string, text: unknown, kind: SourceKind, max?: number): SourceField[] =>
  typeof text === 'string' && text !== ''
    ? [{ id, text, kind, ...(max === undefined ? {} : { max }) }]
    : [];

function fieldsOf(base: string, root: unknown, rules: readonly FormField[]): SourceField[] {
  return rules.flatMap((rule) => {
    const id = `${base}.${rule.path.join('.')}`;
    const kind = rule.multiline ? 'paragraph' : 'line';
    const value = valueAt(root, rule.path);
    if (!Array.isArray(value)) return fieldOf(id, value, kind);
    return value.flatMap((entry: unknown, index) => fieldOf(`${id}.${String(index)}`, entry, kind));
  });
}

function sectionFields(site: Site): SourceField[] {
  return site.sections.flatMap((section) => {
    if (isDeadAppSection(site.apps, section)) return [];
    const form = sectionForm(section.type);
    const items: readonly { id: string }[] = section.items;
    return [
      ...fieldsOf(`s.${section.id}.c`, section.content, form.content),
      ...items.flatMap((item) => fieldsOf(`s.${section.id}.i.${item.id}`, item, form.item)),
      ...section.free.flatMap((element) =>
        fieldsOf(`s.${section.id}.f.${element.id}`, element, freeForm(element.kind)),
      ),
    ];
  });
}

function whatsappFields(site: Site): SourceField[] {
  const whatsapp = site.apps.whatsapp;
  if (!whatsapp?.enabled) return [];
  const { label, message } = whatsapp.config;
  return [
    ...fieldOf('apps.whatsapp.config.label', label, 'line', LIMITS.whatsappLabel),
    ...fieldOf('apps.whatsapp.config.message', message, 'paragraph', LIMITS.whatsappMessage),
  ];
}

function locationFields(site: Site): SourceField[] {
  const location = site.apps.location;
  if (!location?.enabled) return [];
  return fieldOf(
    'apps.location.config.hours',
    location.config.hours,
    'paragraph',
    LIMITS.locationHours,
  );
}

function bookingFields(site: Site): SourceField[] {
  const booking = site.apps.booking;
  if (booking === undefined || !hostsLiveForm(site, 'booking')) return [];
  return booking.config.services.flatMap((service, index) =>
    fieldOf(
      `apps.booking.config.services.${String(index)}.name`,
      service.name,
      'line',
      LIMITS.bookingServiceName,
    ),
  );
}

const appFields = (site: Site): SourceField[] => [
  ...whatsappFields(site),
  ...locationFields(site),
  ...bookingFields(site),
];

function pageFields(site: Site): SourceField[] {
  const { nav, meta } = site;
  return [
    ...fieldOf('meta.title', meta.title, 'line'),
    ...fieldOf('meta.description', meta.description, 'line'),
    ...fieldOf('nav.button.text', nav.button.text, 'line'),
    ...nav.links.flatMap((link, index) =>
      fieldOf(`nav.links.${String(index)}.text`, link.text, 'line'),
    ),
    ...(nav.announcement.on ? fieldOf('nav.announcement.text', nav.announcement.text, 'line') : []),
    ...appFields(site),
  ];
}

export function collectAllFields(site: Site, doNotTranslate: readonly string[]): SourceField[] {
  const skipped = new Set(doNotTranslate);
  return [...pageFields(site), ...sectionFields(site)].filter((field) => !skipped.has(field.text));
}

export function collectFields(site: Site, doNotTranslate: readonly string[]): SourceField[] {
  const hidden = hiddenFieldPrefixes(site);
  return collectAllFields(site, doNotTranslate).filter(
    (field) => !hidden.some((prefix) => field.id.startsWith(prefix)),
  );
}

const PLACEHOLDER = String.raw`\{[^{}\s]{1,40}\}|%\d{0,2}\$?[sd]`;
const LINK = String.raw`https?://\S+`;
const EMAIL = String.raw`[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,4}`;
const PHONE = String.raw`\+\d[\d ()-]{6,}\d|\(\d{2,4}\)[\d -]{6,}\d`;
const PROTECTED = new RegExp(`${PLACEHOLDER}|${LINK}|${EMAIL}|${PHONE}`, 'gu');
const MARKUP = /<\/?[A-Za-z][^>]*>|<!--|<\?/g;

const TRAILING = '.,;:!?)]';

function trimmed(token: string) {
  let end = token.length;
  while (end > 0 && TRAILING.includes(token.charAt(end - 1))) end -= 1;
  return token.slice(0, end);
}

export function protectedTokens(text: string, terms: readonly string[]): string[] {
  const found = Array.from(text.matchAll(PROTECTED), (match) => trimmed(match[0]));
  return [...new Set([...found, ...terms.filter((term) => text.includes(term))])];
}

export const markupCount = (text: string) => text.match(MARKUP)?.length ?? 0;
