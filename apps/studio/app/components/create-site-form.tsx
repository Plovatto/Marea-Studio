import { createTranslator, studio, translateError } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { Button, Field } from '@marea/ui';
import { useEffect, useState } from 'react';
import { Form, useFetcher } from 'react-router';
import { addressOf } from '@marea/schema';
import { slugError } from '../sites/address.ts';
import type { CreateSiteState } from '../sites/sites.server.ts';
import { useLocale } from './use-locale.ts';

const t = createTranslator(studio);
const CHECK_DELAY_MS = 400;

export function CreateSiteForm({ state }: Readonly<{ state: CreateSiteState | undefined }>) {
  const locale = useLocale();
  const [slug, setSlug] = useState(state?.slug ?? '');
  const { load, data } = useFetcher<{ slug: string; error: ReturnType<typeof slugError> | null }>();
  const invalid = slug.length >= LIMITS.slugMin ? slugError(slug) : undefined;
  const checkable = slug.length >= LIMITS.slugMin && !invalid;

  useEffect(() => {
    if (!checkable) return;
    const timer = setTimeout(() => {
      void load(`/endereco?slug=${encodeURIComponent(slug)}`);
    }, CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [checkable, slug, load]);

  const checked = checkable && data?.slug === slug ? data : undefined;
  const problem = invalid ?? checked?.error;

  return (
    <Form method="post" reloadDocument className="grid gap-3">
      <h2 className="font-display text-xl font-[560]">{t(locale, 'newSite')}</h2>
      {state ? (
        <p role="alert" data-error={state.error} className="font-semibold">
          {translateError(locale, state.error, state.params)}
        </p>
      ) : null}
      <Field
        label={t(locale, 'siteName')}
        name="name"
        defaultValue={state?.name}
        maxLength={LIMITS.siteName}
        required
      />
      <Field
        label={t(locale, 'siteAddress')}
        name="slug"
        value={slug}
        onChange={(event) => {
          setSlug(event.target.value.toLowerCase());
        }}
        error={problem ? translateError(locale, problem) : undefined}
        maxLength={LIMITS.slugMax}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        required
      />
      <p aria-live="polite" className="text-sm break-all">
        {checked && !checked.error
          ? t(locale, 'addressAvailable', { address: addressOf(slug) })
          : addressOf(slug || '…')}
      </p>
      <Button type="submit">{t(locale, 'createSite')}</Button>
    </Form>
  );
}
