import { translateError, type Locale } from '@marea/i18n';
import { Component, Suspense, use, useEffect, type ComponentType, type ReactNode } from 'react';

interface PanelProps {
  locale: Locale;
}

interface BoundaryProps extends PanelProps {
  children: ReactNode;
}

interface BoundaryState {
  error: Error | undefined;
}

class PanelLoadError extends Error {
  constructor(cause: unknown) {
    super('editor panel failed to load', { cause });
    this.name = 'PanelLoadError';
  }
}

class PanelBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { error: undefined };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  override render() {
    const { error } = this.state;
    if (error !== undefined && !(error instanceof PanelLoadError)) throw error;
    return error === undefined ? (
      this.props.children
    ) : (
      <p role="alert" className="rounded-[14px] border border-line bg-s2 p-3 text-sm">
        {translateError(this.props.locale, 'error.unexpected')}
      </p>
    );
  }
}

function PanelFallback() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="h-28 animate-pulse rounded-[14px] bg-s2 motion-reduce:animate-none"
    />
  );
}

export function lazyPanel<Props extends PanelProps>(load: () => Promise<ComponentType<Props>>) {
  let loaded: ComponentType<Props> | undefined;
  let pending: Promise<ComponentType<Props>> | undefined;
  let failed = false;

  const preload = () => {
    pending ??= load().then(
      (panel) => {
        loaded = panel;
        return panel;
      },
      (cause: unknown) => {
        failed = true;
        throw new PanelLoadError(cause);
      },
    );
    return pending;
  };

  const forgetFailure = () => {
    if (!failed) return;
    failed = false;
    pending = undefined;
  };

  function Resolved(props: Props) {
    const Panel = loaded ?? use(preload());
    return <Panel {...props} />;
  }

  function LazyPanel(props: Props) {
    useEffect(() => forgetFailure, []);
    return (
      <PanelBoundary locale={props.locale}>
        <Suspense fallback={<PanelFallback />}>
          <Resolved {...props} />
        </Suspense>
      </PanelBoundary>
    );
  }

  return { Panel: LazyPanel, preload };
}
