import type { Locale } from '@marea/i18n';
import type { ReactNode } from 'react';
import type { useUiTheme } from '../../components/use-ui-theme.ts';
import type { EditorCore } from './editor-core.ts';
import type { useMoveMode } from './move/index.ts';
import type { PhoneSheets, contextOf } from './phone/index.ts';
import { PhoneMenu } from './phone/phone-menu.tsx';
import { PhoneShell } from './phone/phone-shell.tsx';
import { PublishControls, statusText } from './publish/index.ts';
import type { useHints } from './shared/index.ts';
import type { EditorSession } from './use-editor-session.ts';

interface PhoneLayoutProps {
  locale: Locale;
  core: EditorCore;
  session: EditorSession;
  name: string;
  address: string;
  keyConnected: boolean;
  alerts: ReactNode;
  sheets: PhoneSheets;
  move: ReturnType<typeof useMoveMode>;
  hints: ReturnType<typeof useHints>;
  uiTheme: ReturnType<typeof useUiTheme>;
  canvas: ReactNode;
  context: ReturnType<typeof contextOf>;
  panels: Record<'page' | 'add' | 'apps' | 'appearance' | 'assistant', ReactNode>;
  settings: () => ReactNode;
}

export function PhoneLayout({
  locale,
  core,
  session,
  name,
  address,
  keyConnected,
  alerts,
  sheets,
  move,
  hints,
  uiTheme,
  canvas,
  context,
  panels,
  settings,
}: Readonly<PhoneLayoutProps>): ReactNode {
  const { site, select } = core;
  const { history, ai } = session;
  const idle = move.kind === null;
  return (
    <PhoneShell
      locale={locale}
      name={name}
      site={site}
      status={statusText(locale, session.status)}
      alerts={alerts}
      announcement={session.announcement}
      toast={session.toast.message}
      canUndo={history.pastStates.length > 0 && idle}
      canRedo={history.futureStates.length > 0 && idle}
      onUndo={() => {
        history.undo();
      }}
      onRedo={() => {
        history.redo();
      }}
      sheets={sheets}
      move={move}
      hints={hints}
      canvas={canvas}
      context={context}
      panels={{
        sections: panels.page,
        elements: panels.add,
        apps: panels.apps,
        style: panels.appearance,
        ai: panels.assistant,
        publish: (
          <PublishControls
            locale={locale}
            name={name}
            site={site}
            address={address}
            controls={session.publishState}
          />
        ),
        menu: (
          <PhoneMenu
            locale={locale}
            usage={ai.usage}
            keyConnected={keyConnected}
            theme={uiTheme.theme}
            onToggle={uiTheme.toggle}
            onHelp={() => {
              sheets.hide();
              select(null);
              hints.show();
            }}
          />
        ),
        settings,
      }}
    />
  );
}
