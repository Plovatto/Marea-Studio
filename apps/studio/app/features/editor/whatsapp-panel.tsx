import type { SiteWideTexts } from '@marea/apps-kit';
import { createTranslator, whatsapp, type Locale } from '@marea/i18n';
import {
  LIMITS,
  phoneDigits,
  WHATSAPP_POSITIONS,
  whatsappConfigSchema,
  type Language,
  type Site,
  type WhatsappConfig,
} from '@marea/schema';
import { Field, Segmented } from '@marea/ui';
import { AppFrame } from './app-frame.tsx';
import { DraftText, useDraft } from './draft-text.tsx';

const t = createTranslator(whatsapp);

export const whatsappTexts = (language: Language): SiteWideTexts => ({
  label: t(language, 'defaultLabel'),
  message: t(language, 'defaultMessage'),
});

const TYPED_PHONE = /^[\d\s()+.-]*$/u;

const POSITION_LABELS = { right: 'positionRight', left: 'positionLeft' } as const;

interface WhatsappActions {
  onEnable: () => void;
  onDisable: () => void;
  onConfig: (config: WhatsappConfig, editing?: string) => void;
  onDone: () => void;
}

interface PhoneProps {
  locale: Locale;
  config: WhatsappConfig;
  onConfig: WhatsappActions['onConfig'];
  onDone: () => void;
}

function PhoneField({ locale, config, onConfig, onDone }: Readonly<PhoneProps>) {
  const { draft, type, clear } = useDraft(config.phone);
  const limits = { min: LIMITS.whatsappPhoneMin, max: LIMITS.whatsappPhoneMax };
  const cleaned = (typed: string) => typed.replaceAll(/\p{Cf}/gu, '');
  const accepts = (typed: string) =>
    TYPED_PHONE.test(cleaned(typed)) &&
    whatsappConfigSchema.safeParse({ ...config, phone: phoneDigits(typed) }).success;
  const invalid = draft !== null && !accepts(draft);
  return (
    <Field
      label={t(locale, 'phoneLabel')}
      hint={t(locale, 'phoneHint', limits)}
      error={invalid ? t(locale, 'phoneInvalid', limits) : undefined}
      type="tel"
      inputMode="tel"
      autoComplete="off"
      value={draft ?? config.phone}
      onChange={(event) => {
        const typed = event.target.value;
        const phone = accepts(typed) ? phoneDigits(typed) : '';
        type(typed, phone);
        onConfig({ ...config, phone }, 'whatsapp:phone');
      }}
      onBlur={() => {
        if (!invalid) clear();
        onDone();
      }}
    />
  );
}

interface SettingsProps {
  locale: Locale;
  config: WhatsappConfig;
  actions: WhatsappActions;
}

function WhatsappSettings({ locale, config, actions }: Readonly<SettingsProps>) {
  const { onConfig, onDone } = actions;
  return (
    <div className="grid gap-3">
      <h4 className="font-semibold">{t(locale, 'settings')}</h4>
      <PhoneField locale={locale} config={config} onConfig={onConfig} onDone={onDone} />
      {config.phone === '' ? (
        <p role="status" className="text-muted">
          {t(locale, 'phoneMissing')}
        </p>
      ) : null}
      <DraftText
        rule={whatsappConfigSchema.shape.label}
        multiline={false}
        error={t(locale, 'textInvalid', { max: LIMITS.whatsappLabel })}
        label={t(locale, 'labelLabel')}
        value={config.label}
        onCommit={(label) => {
          onConfig({ ...config, label }, 'whatsapp:label');
        }}
        onDone={onDone}
      />
      <DraftText
        rule={whatsappConfigSchema.shape.message}
        multiline
        error={t(locale, 'textInvalid', { max: LIMITS.whatsappMessage })}
        label={t(locale, 'messageLabel')}
        hint={t(locale, 'messageHint', { max: LIMITS.whatsappMessage })}
        value={config.message}
        onCommit={(message) => {
          onConfig({ ...config, message }, 'whatsapp:message');
        }}
        onDone={onDone}
      />
      <Segmented
        label={t(locale, 'positionLabel')}
        showLabel
        value={config.position}
        options={WHATSAPP_POSITIONS.map((value) => ({
          value,
          label: t(locale, POSITION_LABELS[value]),
        }))}
        onChange={(position) => {
          onConfig({ ...config, position });
        }}
      />
    </div>
  );
}

interface PanelProps {
  locale: Locale;
  entry: Site['apps']['whatsapp'];
  actions: WhatsappActions;
  onBack: () => void;
}

export function WhatsappPanel({ locale, entry, actions, onBack }: Readonly<PanelProps>) {
  return (
    <AppFrame locale={locale} texts={t} entry={entry} actions={actions} onBack={onBack}>
      {(config) => <WhatsappSettings locale={locale} config={config} actions={actions} />}
    </AppFrame>
  );
}
