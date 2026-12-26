import { useImageSrc } from '@marea/blocks';
import { createTranslator, seo, type Locale } from '@marea/i18n';
import { LIMITS, plainText, type Site } from '@marea/schema';
import { Button, Switch } from '@marea/ui';
import { useRef, useState } from 'react';
import { AccordionGroup } from './accordion-group.tsx';
import { ImageUploadField } from './image-upload-field.tsx';
import type { NavPanelProps } from './nav-props.ts';
import { setMetaText, setNoindex, setShareImage } from './seo-ops.ts';
import { textError, textLength, TextInput } from './text-input.tsx';

const t = createTranslator(seo);

type TextKey = 'title' | 'description';

const RULES = {
  title: { min: 1, max: LIMITS.metaTitle },
  description: { min: 0, max: LIMITS.metaDescription },
} as const satisfies Record<TextKey, { min: number; max: number }>;

const counterOf = (locale: Locale, key: TextKey, text: string) =>
  t(locale, 'counter', { count: textLength(plainText(text, false)), max: RULES[key].max });

interface MetaTextProps extends Pick<NavPanelProps, 'locale' | 'change' | 'onDone'> {
  site: Site;
  field: TextKey;
}

function MetaText({ locale, site, field, change, onDone }: Readonly<MetaTextProps>) {
  const multiline = field === 'description';
  return (
    <TextInput
      label={t(locale, field === 'title' ? 'titleLabel' : 'descriptionLabel')}
      value={site.meta[field]}
      multiline={multiline}
      hint={(text) =>
        multiline
          ? `${counterOf(locale, field, text)} ${t(locale, 'descriptionAdvice')}`
          : counterOf(locale, field, text)
      }
      onDone={onDone}
      onEdit={(text) => {
        change((current) => setMetaText(current, field, text), `meta.${field}`);
        return textError(locale, plainText(text, false), RULES[field]);
      }}
    />
  );
}

function Preview({ imageKey }: Readonly<{ imageKey: string }>) {
  const src = useImageSrc(imageKey);
  return (
    <img
      src={src}
      alt=""
      className="aspect-[1200/630] w-full rounded-[10px] border border-line object-cover"
    />
  );
}

export function SeoPanel({
  locale,
  site,
  change,
  onDone,
  announce,
  upload,
}: Readonly<NavPanelProps>) {
  const [open, setOpen] = useState(false);
  const group = useRef<HTMLDivElement>(null);
  const { ogImage, noindex } = site.meta;
  return (
    <AccordionGroup
      title={t(locale, 'panelTitle')}
      open={open}
      onToggle={() => {
        setOpen((current) => !current);
      }}
    >
      <p className="text-xs text-muted">{t(locale, 'panelHint')}</p>
      <MetaText locale={locale} site={site} field="title" change={change} onDone={onDone} />
      <MetaText locale={locale} site={site} field="description" change={change} onDone={onDone} />
      <div
        ref={group}
        role="group"
        tabIndex={-1}
        aria-label={t(locale, 'shareLabel')}
        className="grid gap-2 outline-none"
      >
        <p className="text-xs text-muted">{t(locale, 'shareHint')}</p>
        {ogImage === undefined ? null : <Preview imageKey={ogImage} />}
        <ImageUploadField
          locale={locale}
          label={t(locale, ogImage === undefined ? 'shareUpload' : 'shareReplace')}
          use="share"
          upload={upload}
          onUploaded={(key) => {
            change((current) => setShareImage(current, key));
          }}
          announce={announce}
        />
        {ogImage === undefined ? null : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              change((current) => setShareImage(current, undefined));
              announce(t(locale, 'shareRemoved'));
              group.current?.focus();
            }}
          >
            {t(locale, 'shareRemove')}
          </Button>
        )}
      </div>
      <Switch
        label={t(locale, 'noindexLabel')}
        hint={t(locale, 'noindexHint')}
        checked={noindex === true}
        onChange={(checked) => {
          change((current) => setNoindex(current, checked));
        }}
      />
    </AccordionGroup>
  );
}
