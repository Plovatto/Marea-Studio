import { createTranslator, translation, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { useDeferredValue, useMemo } from 'react';
import { estimateTranslation, totalOf } from './translation-model.ts';

const t = createTranslator(translation);

interface EstimateProps {
  locale: Locale;
  site: Site;
}

export function PublishEstimate({ locale, site }: Readonly<EstimateProps>) {
  const deferred = useDeferredValue(site);
  const { chars, credits } = useMemo(() => totalOf(estimateTranslation(deferred)), [deferred]);
  return chars > 0 ? <p>{t(locale, 'publishEstimate', { chars, credits })}</p> : null;
}
