import { cookieNotice, createTranslator, type Locale } from '@marea/i18n';
import {
  COOKIE_NOTICE_POSITIONS,
  cookieNoticeConfigSchema,
  LIMITS,
  type CookieNoticeConfig,
  type Site,
} from '@marea/schema';
import { Segmented } from '@marea/ui';
import { AppFrame } from '../shared/app-frame.tsx';
import { DraftText } from '../shared/draft-text.tsx';

const t = createTranslator(cookieNotice);

const POSITION_LABELS = { bar: 'positionBar', corner: 'positionCorner' } as const;

interface CookieNoticeActions {
  onEnable: () => void;
  onDisable: () => void;
  onConfig: (config: CookieNoticeConfig, editing?: string) => void;
  onDone: () => void;
}

interface SettingsProps {
  locale: Locale;
  config: CookieNoticeConfig;
  actions: CookieNoticeActions;
}

function CookieNoticeSettings({ locale, config, actions }: Readonly<SettingsProps>) {
  const { onConfig, onDone } = actions;
  return (
    <div className="grid gap-3">
      <h4 className="font-semibold">{t(locale, 'settings')}</h4>
      <Segmented
        label={t(locale, 'positionLabel')}
        showLabel
        value={config.position}
        options={COOKIE_NOTICE_POSITIONS.map((value) => ({
          value,
          label: t(locale, POSITION_LABELS[value]),
        }))}
        onChange={(position) => {
          onConfig({ ...config, position });
        }}
      />
      <DraftText
        rule={cookieNoticeConfigSchema.shape.privacyUrl}
        multiline={false}
        label={t(locale, 'privacyLabel')}
        hint={t(locale, 'privacyHint', { max: LIMITS.url })}
        error={t(locale, 'privacyInvalid')}
        value={config.privacyUrl}
        onCommit={(privacyUrl) => {
          onConfig({ ...config, privacyUrl }, 'cookie_notice:privacy');
        }}
        onDone={onDone}
      />
      {config.privacyUrl === '' ? (
        <p role="status" className="text-muted">
          {t(locale, 'noPrivacy')}
        </p>
      ) : null}
    </div>
  );
}

interface PanelProps {
  locale: Locale;
  entry: Site['apps']['cookie_notice'];
  actions: CookieNoticeActions;
  onBack: () => void;
}

export function CookieNoticePanel({ locale, entry, actions, onBack }: Readonly<PanelProps>) {
  return (
    <AppFrame locale={locale} texts={t} entry={entry} actions={actions} onBack={onBack}>
      {(config) => <CookieNoticeSettings locale={locale} config={config} actions={actions} />}
    </AppFrame>
  );
}
