import {
  createElement,
  Suspense,
  use,
  useState,
  type ComponentType,
  type ReactElement,
} from 'react';
import type { Locale } from '@marea/i18n';
import { translate } from './labels.ts';

type Outcome<P> = { component: ComponentType<P> } | { failed: true };

export interface Deferred<P extends { lang: Locale }> {
  Part: (props: P) => ReactElement;
  preload: () => Promise<void>;
}

function PartFailed({ lang, onRetry }: Readonly<{ lang: Locale; onRetry: () => void }>) {
  return (
    <p className="mb-part-failed" role="alert">
      {translate(lang, 'part.failed')}{' '}
      <button type="button" onClick={onRetry}>
        {translate(lang, 'part.retry')}
      </button>
    </p>
  );
}

export function deferred<P extends { lang: Locale }>(
  load: () => Promise<ComponentType<P>>,
): Deferred<P> {
  let outcome: Outcome<P> | undefined;
  let loading: Promise<Outcome<P>> | undefined;

  const attempt = () =>
    load().then(
      (component): Outcome<P> => ({ component }),
      () => load().then((component): Outcome<P> => ({ component })),
    );

  const settle = (result: Outcome<P>) => {
    outcome = result;
    return result;
  };

  const fetchPart = () => {
    loading ??= attempt().then(settle, (error: unknown) => {
      console.error('a part of the page could not be loaded', error);
      return settle({ failed: true });
    });
    return loading;
  };

  const forget = () => {
    outcome = undefined;
    loading = undefined;
  };

  function Body({ props, onRetry }: Readonly<{ props: P; onRetry: () => void }>) {
    const result = outcome ?? use(fetchPart());
    if ('failed' in result) return <PartFailed lang={props.lang} onRetry={onRetry} />;
    return createElement(result.component, props);
  }

  function Part(props: P) {
    const [tries, setTries] = useState(0);
    const retry = () => {
      forget();
      setTries((count) => count + 1);
    };
    return (
      <Suspense fallback={null}>
        <Body key={tries} props={props} onRetry={retry} />
      </Suspense>
    );
  }

  return { Part, preload: () => fetchPart().then(() => undefined) };
}
