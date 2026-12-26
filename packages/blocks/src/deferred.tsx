import {
  createElement,
  Suspense,
  use,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactElement,
} from 'react';
import type { Locale } from '@marea/i18n';
import { FOCUSABLE } from './overlay-host.tsx';
import { translate } from './labels.ts';

type Outcome<P> = { component: ComponentType<P> } | { failed: true };

export interface Deferred<P extends { lang: Locale }> {
  Part: (props: P) => ReactElement;
  preload: () => Promise<void>;
}

interface PartFailedProps {
  lang: Locale;
  retried: boolean;
  onRetry: () => void;
}

function PartFailed({ lang, retried, onRetry }: Readonly<PartFailedProps>) {
  const retry = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (retried) retry.current?.focus();
  }, [retried]);
  return (
    <p className="mb-part-failed" role="alert">
      {translate(lang, 'part.failed')}
      <button ref={retry} type="button" onClick={onRetry}>
        {translate(lang, 'part.retry')}
      </button>
    </p>
  );
}

function FocusAfterRetry({ children }: Readonly<{ children: ReactElement }>) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = box.current?.querySelector<HTMLElement>(FOCUSABLE) ?? box.current;
    target?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={box} className="mb-part-retried" tabIndex={-1}>
      {children}
    </div>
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

  function Body({
    props,
    retried,
    onRetry,
  }: Readonly<{ props: P; retried: boolean; onRetry: () => void }>) {
    const result = outcome ?? use(fetchPart());
    if ('failed' in result)
      return <PartFailed lang={props.lang} retried={retried} onRetry={onRetry} />;
    const part = createElement(result.component, props);
    return retried ? <FocusAfterRetry>{part}</FocusAfterRetry> : part;
  }

  function Part(props: P) {
    const [tries, setTries] = useState(0);
    const retry = () => {
      forget();
      setTries((count) => count + 1);
    };
    return (
      <Suspense fallback={null}>
        <Body key={tries} props={props} retried={tries > 0} onRetry={retry} />
      </Suspense>
    );
  }

  return { Part, preload: () => fetchPart().then(() => undefined) };
}
