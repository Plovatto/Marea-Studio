import { createTranslator, testimonials, translateError, type Locale } from '@marea/i18n';
import { Component, Suspense, use, type ComponentType, type ReactNode } from 'react';
import { ReloadAlert } from './publish/index.ts';

const t = createTranslator(testimonials);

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
      <ReloadAlert
        locale={this.props.locale}
        text={translateError(this.props.locale, 'error.unexpected')}
      />
    );
  }
}

function PanelFallback({ locale }: Readonly<PanelProps>) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t(locale, 'loading')}
      className="h-28 animate-pulse rounded-[14px] bg-s2 motion-reduce:animate-none"
    />
  );
}

export function lazyPanel<Props extends PanelProps>(load: () => Promise<ComponentType<Props>>) {
  let loaded: ComponentType<Props> | undefined;
  let pending: Promise<ComponentType<Props>> | undefined;

  const preload = () => {
    pending ??= load().then(
      (panel) => {
        loaded = panel;
        return panel;
      },
      (cause: unknown) => {
        throw new PanelLoadError(cause);
      },
    );
    return pending;
  };

  function Resolved(props: Props) {
    const Panel = loaded ?? use(preload());
    return <Panel {...props} />;
  }

  function LazyPanel(props: Props) {
    return (
      <PanelBoundary locale={props.locale}>
        <Suspense fallback={<PanelFallback locale={props.locale} />}>
          <Resolved {...props} />
        </Suspense>
      </PanelBoundary>
    );
  }

  return { Panel: LazyPanel, preload };
}
