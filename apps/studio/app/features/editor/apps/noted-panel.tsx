import type { Locale } from '@marea/i18n';
import { AppSettings, HostedAppFrame, type HostedAppFrameProps } from '../shared/app-frame.tsx';

type NotedTexts = (
  locale: Locale,
  key: 'name' | 'summary' | 'step1' | 'step2' | 'step3' | 'note' | 'settings' | 'hint',
) => string;

type NotedPanelProps<Config extends { sectionId: string }> = Omit<
  HostedAppFrameProps<Config>,
  'children' | 'note' | 'texts'
> & { texts: NotedTexts };

export function NotedHostedPanel<Config extends { sectionId: string }>({
  locale,
  texts,
  ...frame
}: Readonly<NotedPanelProps<Config>>) {
  return (
    <HostedAppFrame locale={locale} texts={texts} note={texts(locale, 'note')} {...frame}>
      {(_config, hostName) => (
        <AppSettings locale={locale} title={texts(locale, 'settings')} hostName={hostName}>
          <p className="text-muted">{texts(locale, 'hint')}</p>
        </AppSettings>
      )}
    </HostedAppFrame>
  );
}
