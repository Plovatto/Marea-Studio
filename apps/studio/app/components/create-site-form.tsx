import { createTranslator, studio, translateError } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { Button, Field } from '@marea/ui';
import type { Failure } from '@marea/worker-kit';
import { useEffect, useRef, useState } from 'react';
import { Form, useFetcher } from 'react-router';
import { addressOf } from '@marea/schema';
import { slugError } from '../sites/address.ts';
import { useLocale } from './use-locale.ts';

interface CreateSiteState extends Failure {
  name: string;
  slug: string;
}

const t = createTranslator(studio);
const CHECK_DELAY_MS = 400;
const normalizeSlug = (value: string) => value.toLowerCase();

export function CreateSiteForm({ state }: Readonly<{ state: CreateSiteState | undefined }>) {
  const locale = useLocale();
  const [slug, setSlug] = useState(state?.slug ?? '');
  const slugInput = useRef<HTMLInputElement>(null);
  const { load, data } = useFetcher<{ slug: string; error: ReturnType<typeof slugError> | null }>();
  const invalid = slug.length >= LIMITS.slugMin ? slugError(slug) : undefined;
  const checkable = slug.length >= LIMITS.slugMin && !invalid;

  useEffect(() => {
    if (slugInput.current) setSlug(normalizeSlug(slugInput.current.value));
  }, []);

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
        ref={slugInput}
        value={slug}
        onChange={(event) => {
          setSlug(normalizeSlug(event.target.value));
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
