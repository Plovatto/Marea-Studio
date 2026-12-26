import { createElement, Suspense, use, type ComponentType, type ReactElement } from 'react';

export interface Deferred<P extends object> {
  Part: (props: P) => ReactElement;
  preload: () => Promise<void>;
}

export function deferred<P extends object>(load: () => Promise<ComponentType<P>>): Deferred<P> {
  let ready: ComponentType<P> | undefined;
  let loading: Promise<ComponentType<P> | undefined> | undefined;

  const fetchPart = () => {
    loading ??= load().then(
      (component) => {
        ready = component;
        return component;
      },
      (error: unknown) => {
        console.error('a part of the page could not be loaded', error);
        return undefined;
      },
    );
    return loading;
  };

  function Body(props: P) {
    const component = ready ?? use(fetchPart());
    return component ? createElement(component, props) : null;
  }

  function Part(props: P) {
    return (
      <Suspense fallback={null}>
        <Body {...props} />
      </Suspense>
    );
  }

  return { Part, preload: () => fetchPart().then(() => undefined) };
}
