import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import { LIMITS, siteNameSchema } from '@marea/schema';
import { InlineEdit, type SaveResult } from '../../components/inline-edit.tsx';
import type { Rename } from './rename.ts';

const t = createTranslator(studio);

export interface RenameSiteProps {
  locale: Locale;
  name: string;
  rename: Rename;
}

export function RenameSite({ locale, name, rename }: Readonly<RenameSiteProps>) {
  const text = {
    label: t(locale, 'siteName'),
    open: t(locale, 'renameSite'),
    save: t(locale, 'saveName'),
    cancel: t(locale, 'cancelRename'),
    saved: t(locale, 'siteRenamed'),
  };

  const check = (draft: string) => {
    const parsed = siteNameSchema.safeParse(draft);
    return parsed.success
      ? { value: parsed.data }
      : { error: translateError(locale, 'name.invalid') };
  };

  const save = async (value: string): Promise<SaveResult> => {
    const result = await rename(value);
    if (result.type === 'renamed') return { type: 'saved', value: result.name };
    const message =
      result.type === 'refused'
        ? translateError(locale, result.error)
        : t(locale, 'signedOutNotice');
    return { type: 'failed', message };
  };

  return (
    <InlineEdit
      value={name}
      text={text}
      input={{ maxLength: LIMITS.siteName }}
      show={(value) => <strong className="wrap-anywhere">{value}</strong>}
      check={check}
      save={save}
    />
  );
}
