import { z } from 'zod';
import { LANGUAGES, SWITCHERS } from './enums.ts';
import { hasUniqueValues, paragraph } from './fields.ts';
import { LIMITS } from './limits.ts';

const override = paragraph(1, LIMITS.overrideText);

const dictionary = z
  .record(override, override)
  .refine((entries) => Object.keys(entries).length <= LIMITS.overrides, 'has too many entries');

export const i18n = z
  .strictObject({
    main: z.enum(LANGUAGES),
    enabled: z
      .array(z.enum(LANGUAGES))
      .min(1)
      .max(LANGUAGES.length)
      .refine(hasUniqueValues, 'repeats a language'),
    switcher: z.enum(SWITCHERS),
    autoDetect: z.boolean(),
    overrides: z.partialRecord(z.enum(LANGUAGES), dictionary),
  })
  .refine((value) => value.enabled.includes(value.main), {
    path: ['enabled'],
    error: 'must contain the main language',
  })
  .refine(
    (value) =>
      LANGUAGES.every(
        (language) =>
          value.overrides[language] === undefined ||
          (language !== value.main && value.enabled.includes(language)),
      ),
    { path: ['overrides'], error: 'only translates enabled, non-main languages' },
  );
