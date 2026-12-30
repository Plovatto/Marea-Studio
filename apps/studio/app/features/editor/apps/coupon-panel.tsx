import { coupon, createTranslator, formatDuration, type Locale } from '@marea/i18n';
import {
  COUPON_DELAY_SECONDS,
  COUPON_PERCENTS,
  COUPON_TRIGGERS,
  couponConfigSchema,
  LIMITS,
  normalizeCouponCode,
  type CouponConfig,
  type Site,
} from '@marea/schema';
import { Segmented } from '@marea/ui';
import { AppFrame } from '../shared/app-frame.tsx';
import { DraftText } from '../shared/draft-text.tsx';

const t = createTranslator(coupon);

const TRIGGER_LABELS = {
  delay: 'triggerDelay',
  exit: 'triggerExit',
  scroll: 'triggerScroll',
} as const;

const LENGTHS = { min: LIMITS.couponCodeMin, max: LIMITS.couponCodeMax };

const percentLabel = (locale: Locale, percent: number) =>
  new Intl.NumberFormat(locale, { style: 'percent' }).format(percent / 100);

interface CouponActions {
  onEnable: () => void;
  onDisable: () => void;
  onConfig: (config: CouponConfig, editing?: string) => void;
  onDone: () => void;
}

interface SettingsProps {
  locale: Locale;
  config: CouponConfig;
  actions: CouponActions;
}

function CouponSettings({ locale, config, actions }: Readonly<SettingsProps>) {
  const delay = { duration: formatDuration(locale, 'second', COUPON_DELAY_SECONDS) };
  return (
    <div className="grid gap-3">
      <h4 className="font-semibold">{t(locale, 'settings')}</h4>
      <Segmented
        label={t(locale, 'percentLabel')}
        showLabel
        value={String(config.percent)}
        options={COUPON_PERCENTS.map((percent) => ({
          value: String(percent),
          label: percentLabel(locale, percent),
        }))}
        onChange={(chosen) => {
          const percent = COUPON_PERCENTS.find((value) => String(value) === chosen);
          if (percent !== undefined) actions.onConfig({ ...config, percent });
        }}
      />
      <DraftText
        rule={couponConfigSchema.shape.code}
        multiline={false}
        label={t(locale, 'codeLabel')}
        hint={t(locale, 'codeHint', LENGTHS)}
        error={t(locale, 'codeInvalid', LENGTHS)}
        value={config.code}
        normalize={normalizeCouponCode}
        onCommit={(code) => {
          actions.onConfig({ ...config, code }, 'coupon:code');
        }}
        onDone={actions.onDone}
      />
      {config.code === '' ? (
        <p role="status" className="text-muted">
          {t(locale, 'noCode')}
        </p>
      ) : null}
      <Segmented
        label={t(locale, 'triggerLabel')}
        showLabel
        value={config.trigger}
        options={COUPON_TRIGGERS.map((value) => ({
          value,
          label: t(locale, TRIGGER_LABELS[value], delay),
        }))}
        onChange={(trigger) => {
          actions.onConfig({ ...config, trigger });
        }}
      />
      <p className="text-muted">{t(locale, 'triggerHint', delay)}</p>
      <p className="text-muted">{t(locale, 'displayOnly')}</p>
    </div>
  );
}

interface PanelProps {
  locale: Locale;
  entry: Site['apps']['coupon'];
  actions: CouponActions;
  onBack: () => void;
}

export function CouponPanel({ locale, entry, actions, onBack }: Readonly<PanelProps>) {
  return (
    <AppFrame locale={locale} texts={t} entry={entry} actions={actions} onBack={onBack}>
      {(config) => <CouponSettings locale={locale} config={config} actions={actions} />}
    </AppFrame>
  );
}
