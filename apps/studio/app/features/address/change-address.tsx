import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import { addressOf, LIMITS } from '@marea/schema';
import { InlineEdit, type SaveResult } from '../../components/inline-edit.tsx';
import { slugError } from '../../sites/address.ts';
import type { ChangeSlug } from './send-address.ts';

const t = createTranslator(studio);

const REAUTH_PATH = '/entrar?reauth=1';

interface ChangeAddressProps {
  locale: Locale;
  slug: string;
  change: ChangeSlug;
}

export function ChangeAddress({ locale, slug, change }: Readonly<ChangeAddressProps>) {
  const text = {
    label: t(locale, 'siteAddress'),
    open: t(locale, 'changeAddress'),
    save: t(locale, 'saveAddress'),
    cancel: t(locale, 'cancelRename'),
    saved: t(locale, 'addressChanged'),
  };

  const check = (draft: string) => {
    const error = slugError(draft);
    return error ? { error: translateError(locale, error) } : { value: draft };
  };

  const save = async (value: string): Promise<SaveResult> => {
    const result = await change(value);
    if (result.type === 'changed') return { type: 'saved', value: result.slug };
    if (result.type === 'refused') {
      return { type: 'failed', message: translateError(locale, result.error, result.params) };
    }
    return {
      type: 'failed',
      message: t(locale, 'addressNeedsSignIn'),
      link: { href: REAUTH_PATH, label: t(locale, 'signInAgain') },
    };
  };

  return (
    <InlineEdit
      value={slug}
      text={text}
      input={{
        maxLength: LIMITS.slugMax,
        autoCapitalize: 'none',
        autoComplete: 'off',
        spellCheck: false,
      }}
      normalize={(typed) => typed.toLowerCase()}
      show={(value) => <span className="text-sm break-all">{addressOf(value)}</span>}
      check={check}
      save={save}
    >
      <p className="text-sm">{t(locale, 'addressChangeRule')}</p>
    </InlineEdit>
  );
}
