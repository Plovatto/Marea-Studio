import { createTranslator, studio, type Locale } from '@marea/i18n';
import { sectionForm, type FormField, type Site } from '@marea/schema';
import type { Section } from '../../../lib/sections.ts';
import { isLabelled, LABELS } from '../shared/index.ts';
import { setContent, setItem, valueAt } from '../shared/index.ts';

const t = createTranslator(studio);

export interface PartRef {
  sectionId: string;
  itemId?: string | undefined;
  field: string;
  line?: number | undefined;
  hide?: string | undefined;
}

export const PART_SELECTOR = '[data-field]';

export type SectionTab = 'texts' | 'items' | 'animation';
type PartKind = 'text' | 'button' | 'items';

const TEXT_FIELDS = new Set(['title', 'subtitle', 'eyebrow']);

export function partKind(ref: PartRef): PartKind {
  if (ref.itemId !== undefined) return 'items';
  return TEXT_FIELDS.has(ref.field) ? 'text' : 'button';
}

export const partTab = (ref: PartRef): SectionTab =>
  partKind(ref) === 'items' ? 'items' : 'texts';

export function focusTarget(element: HTMLElement | null | undefined) {
  const target = element && (element.tabIndex >= 0 ? element : element.querySelector('a'));
  target?.focus({ preventScroll: true });
  return Boolean(target);
}

export const focusHidePart = (sectionId: string, hide: string) =>
  focusTarget(
    document.querySelector<HTMLElement>(`section[id="${sectionId}"] [data-part="${hide}"]`),
  );

export function readPart(element: Element): PartRef | undefined {
  const sectionId = element.closest('section.mb-section')?.id;
  const { field, item, line, part } = (element as HTMLElement).dataset;
  if (!sectionId || !field) return undefined;
  return {
    sectionId,
    itemId: item,
    field,
    line: line === undefined ? undefined : Number(line),
    hide: part,
  };
}

export const closestPart = (target: Element) =>
  target.closest(PART_SELECTOR) ??
  (target.tagName === 'SUMMARY' ? target.querySelector(PART_SELECTOR) : null);

export const samePart = (a: PartRef | null, b: PartRef | null) =>
  a !== null &&
  b !== null &&
  a.sectionId === b.sectionId &&
  a.itemId === b.itemId &&
  a.field === b.field &&
  a.line === b.line;

export const activePart = (picked: PartRef | null, section: Section | undefined) =>
  picked && section && !section.hidden && picked.sectionId === section.id ? picked : null;

export const partKey = ({ sectionId, itemId, field, line }: PartRef) =>
  [sectionId, itemId, field, line].filter((entry) => entry !== undefined).join('.');

export function partSelector({ sectionId, itemId, field, line }: PartRef) {
  const item = itemId === undefined ? '' : `[data-item="${itemId}"]`;
  const row = line === undefined ? '' : `[data-line="${String(line)}"]`;
  return `section[id="${sectionId}"] [data-field="${field}"]${item}${row}`;
}

export function partRule(site: Site, ref: PartRef): FormField | undefined {
  const section = site.sections.find((entry) => entry.id === ref.sectionId);
  if (!section) return undefined;
  const form = sectionForm(section.type);
  const fields = ref.itemId === undefined ? form.content : form.item;
  return fields.find((field) => field.path.join('.') === ref.field);
}

function source(site: Site, ref: PartRef) {
  const section = site.sections.find((entry) => entry.id === ref.sectionId);
  if (ref.itemId === undefined) return section?.content;
  return section?.items.find((entry) => entry.id === ref.itemId);
}

export function partText(site: Site, ref: PartRef): string | undefined {
  const holder = source(site, ref);
  if (!holder) return undefined;
  const value = valueAt(holder, ref.field.split('.')) as string | readonly string[] | undefined;
  if (typeof value === 'string') return value;
  return ref.line === undefined ? undefined : value?.[ref.line];
}

export function writePart(site: Site, ref: PartRef, text: string): Site {
  const holder = source(site, ref);
  if (!holder) return site;
  const path = ref.field.split('.');
  const current = valueAt(holder, path);
  const value = Array.isArray(current)
    ? current.map((entry: string, line) => (line === ref.line ? text : entry))
    : text;
  return ref.itemId === undefined
    ? setContent(site, ref.sectionId, path, value)
    : setItem(site, ref.sectionId, ref.itemId, path, value);
}

export function partName(locale: Locale, ref: PartRef, position?: number) {
  const label = isLabelled(ref.field) ? t(locale, LABELS[ref.field]) : ref.field;
  return position === undefined ? label : t(locale, 'partOfItem', { field: label, position });
}

export const itemPosition = (site: Site, ref: PartRef) => {
  const section = site.sections.find((entry) => entry.id === ref.sectionId);
  const index = section?.items.findIndex((entry) => entry.id === ref.itemId) ?? -1;
  return index === -1 ? undefined : index + 1;
};
