import type { SiteWideTexts } from '@marea/apps-kit';
import { createTranslator, whatsapp, type Locale } from '@marea/i18n';
import {
  LIMITS,
  phoneDigits,
  plainText,
  WHATSAPP_POSITIONS,
  whatsappConfigSchema,
  type Language,
  type Site,
  type WhatsappConfig,
} from '@marea/schema';
import { Field, Segmented, TextArea } from '@marea/ui';
import { useState } from 'react';
import { AppFrame } from './app-frame.tsx';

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

interface TextProps {
  label: string;
  hint?: string | undefined;
  value: string;
  max: number;
  multiline: boolean;
  onCommit: (text: string) => void;
  onDone: () => void;
}

function DraftText({ label, hint, value, max, multiline, onCommit, onDone }: Readonly<TextProps>) {
  const [draft, setDraft] = useState<string | null>(null);
  const shared = {
    label,
    hint,
    maxLength: max,
    value: draft ?? value,
    onChange: (event: { target: { value: string } }) => {
      setDraft(event.target.value);
      onCommit(plainText(event.target.value, multiline));
    },
    onBlur: () => {
      setDraft(null);
      onDone();
    },
  };
  return multiline ? <TextArea {...shared} rows={4} /> : <Field {...shared} />;
}

interface PhoneProps {
  locale: Locale;
  config: WhatsappConfig;
  onConfig: WhatsappActions['onConfig'];
  onDone: () => void;
}

function PhoneField({ locale, config, onConfig, onDone }: Readonly<PhoneProps>) {
  const [draft, setDraft] = useState<string | null>(null);
  const accepts = (typed: string) =>
    TYPED_PHONE.test(typed) &&
    whatsappConfigSchema.safeParse({ ...config, phone: phoneDigits(typed) }).success;
  const invalid = draft !== null && !accepts(draft);
  return (
    <Field
      label={t(locale, 'phoneLabel')}
      hint={t(locale, 'phoneHint', {
        min: LIMITS.whatsappPhoneMin,
        max: LIMITS.whatsappPhoneMax,
      })}
      error={
        invalid
          ? t(locale, 'phoneInvalid', {
              min: LIMITS.whatsappPhoneMin,
              max: LIMITS.whatsappPhoneMax,
            })
          : undefined
      }
      type="tel"
      inputMode="tel"
      autoComplete="off"
      value={draft ?? config.phone}
      onChange={(event) => {
        setDraft(event.target.value);
        const typed = event.target.value;
        const phone = accepts(typed) ? phoneDigits(typed) : '';
        onConfig({ ...config, phone }, 'whatsapp:phone');
      }}
      onBlur={() => {
        if (!invalid) setDraft(null);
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
        label={t(locale, 'labelLabel')}
        value={config.label}
        max={LIMITS.whatsappLabel}
        multiline={false}
        onCommit={(label) => {
          onConfig({ ...config, label }, 'whatsapp:label');
        }}
        onDone={onDone}
      />
      <DraftText
        label={t(locale, 'messageLabel')}
        hint={t(locale, 'messageHint', { max: LIMITS.whatsappMessage })}
        value={config.message}
        max={LIMITS.whatsappMessage}
        multiline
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
