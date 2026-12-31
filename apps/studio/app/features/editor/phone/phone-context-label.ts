import { createTranslator, phone, studio, type Locale } from '@marea/i18n';
import type { Section } from '../../../lib/sections.ts';
import { freeName, type Free, type FreeRef } from '../free/index.ts';

const t = createTranslator(phone);
const shell = createTranslator(studio);

interface ContextInput {
  locale: Locale;
  selected: Section | undefined;
  freeElement: Free | undefined;
  freePicked: FreeRef | null;
  menuSelected: boolean;
}

function selectionName({ locale, selected, freeElement, freePicked, menuSelected }: ContextInput) {
  if (selected && freeElement && freePicked) return freeName(locale, freeElement);
  if (selected) return selected.name;
  return menuSelected ? shell(locale, 'navTitle') : null;
}

export function contextOf(input: ContextInput) {
  const label = selectionName(input);
  return label === null ? null : { label, settingsLabel: t(input.locale, 'settings') };
}
