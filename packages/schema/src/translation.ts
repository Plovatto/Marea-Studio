import { z } from 'zod';
import { LANGUAGES } from './enums.ts';
import { hasUniqueValues, line, paragraph } from './fields.ts';
import { LIMITS } from './limits.ts';

export const TRANSLATION_SWITCHERS = ['top', 'footer'] as const;

export const TRANSLATION_STATUSES = ['translated', 'manual', 'stale', 'reviewed'] as const;

export type TranslationStatus = (typeof TRANSLATION_STATUSES)[number];

export const translationConfig = z.strictObject({
  languages: z
    .array(z.enum(LANGUAGES))
    .min(1)
    .max(LIMITS.translationLanguages)
    .refine(hasUniqueValues, 'repeats a language'),
  switcher: z.enum(TRANSLATION_SWITCHERS),
  doNotTranslate: z
    .array(line(1, LIMITS.glossaryTerm))
    .max(LIMITS.glossary)
    .refine(hasUniqueValues, 'repeats a term'),
});

export type TranslationConfig = z.infer<typeof translationConfig>;

export const fieldId = z.string().regex(/^[A-Za-z0-9_.:-]{1,120}$/);

export const sourceHash = z.string().regex(/^[0-9a-f]{16}$/);

const translationEntry = z.strictObject({
  text: paragraph(1, LIMITS.translationText),
  sourceHash,
  status: z.enum(TRANSLATION_STATUSES),
});

export type TranslationEntry = z.infer<typeof translationEntry>;

export const translations = z.partialRecord(
  z.enum(LANGUAGES),
  z
    .record(fieldId, translationEntry)
    .refine(
      (fields) => Object.keys(fields).length <= LIMITS.translationFields,
      'has too many fields',
    ),
);

export type Translations = z.infer<typeof translations>;

interface Translated {
  apps: { translation?: { config: TranslationConfig } | undefined };
  i18n: { main: (typeof LANGUAGES)[number] };
  translations?: Translations | undefined;
}

export const misplacedTranslations = (site: Translated): (string | number)[][] => {
  const languages = site.apps.translation?.config.languages ?? [];
  const mainPaths = languages.includes(site.i18n.main)
    ? [['apps', 'translation', 'config', 'languages']]
    : [];
  const stored = Object.keys(site.translations ?? {});
  const strayPaths = stored
    .filter((language) => !languages.some((allowed) => allowed === language))
    .map((language) => ['translations', language]);
  return [...mainPaths, ...strayPaths];
};

export const LANGUAGE_STATES = ['public', 'offline', 'pending'] as const;

export type LanguageState = (typeof LANGUAGE_STATES)[number];

export const languageStatus = z.strictObject({
  state: z.enum(LANGUAGE_STATES),
  reason: z
    .string()
    .regex(/^[a-z_]+\.[a-z_]+$/)
    .optional(),
  done: z.int().min(0),
  total: z.int().min(0),
});

export type LanguageStatus = z.infer<typeof languageStatus>;

export const languageStatuses = z.partialRecord(z.enum(LANGUAGES), languageStatus);

export type LanguageStatuses = z.infer<typeof languageStatuses>;
