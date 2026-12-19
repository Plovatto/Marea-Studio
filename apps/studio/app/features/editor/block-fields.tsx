import { createTranslator, studio, type Locale } from '@marea/i18n';
import { COUNTDOWN_ENDS, LIMITS, type Site } from '@marea/schema';
import { Button, Field, Segmented } from '@marea/ui';
import { useState } from 'react';
import type { Section } from '../../lib/sections.ts';
import { Slider } from './animation-panel.tsx';
import { editorTimeZone, instantOf, localInput, targetRange } from './countdown-time.ts';
import { ImageUploadField } from './image-upload-field.tsx';
import type { UploadImage } from './image-upload.ts';
import { setContent } from './items.ts';
import { textError, TextInput } from './text-input.tsx';

const t = createTranslator(studio);

type Change = (operation: (site: Site) => Site, editing?: string) => void;

interface BlockFieldsProps {
  locale: Locale;
  section: Section;
  change: Change;
  onDone: () => void;
  announce: (message: string) => void;
  upload: UploadImage;
}

type Compare = Extract<Section, { type: 'before_after' }>;
type Countdown = Extract<Section, { type: 'countdown' }>;

const SIDES = [
  { side: 'before', image: 'beforeImage', label: 'fieldBeforeImage' },
  { side: 'after', image: 'afterImage', label: 'fieldAfterImage' },
] as const;

const ENDED_KEYS = { zeros: 'endedZeros', message: 'endedMessage' } as const;

const LEGEND = 'mb-1 text-xs font-semibold text-text-2';

function CompareFields({
  locale,
  section,
  change,
  onDone,
  announce,
  upload,
}: Readonly<BlockFieldsProps & { section: Compare }>) {
  const { content } = section;
  const set = (path: readonly string[], value: unknown, editing?: string) => {
    change((site) => setContent(site, section.id, path, value), editing);
  };
  return (
    <>
      {SIDES.map(({ side, image, label }) => {
        const current = content[image];
        return (
          <fieldset key={side} className="grid gap-2">
            <legend className={LEGEND}>{t(locale, label)}</legend>
            <ImageUploadField
              locale={locale}
              label={t(locale, current ? 'imageReplace' : 'imageUpload')}
              use="background"
              upload={upload}
              announce={announce}
              onUploaded={(key) => {
                set([image], { key, alt: current?.alt ?? content[side] });
              }}
            />
            {current ? (
              <>
                <TextInput
                  label={t(locale, 'fieldImageAlt')}
                  value={current.alt}
                  onDone={onDone}
                  onEdit={(text) => {
                    set([image, 'alt'], text, [section.id, image, 'alt'].join('.'));
                    return textError(locale, text, { min: 1, max: LIMITS.imageAlt });
                  }}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    set([image], undefined);
                    announce(t(locale, 'imageRemoved'));
                  }}
                >
                  {t(locale, 'removeImage')}
                </Button>
              </>
            ) : null}
          </fieldset>
        );
      })}
      <Slider
        label={t(locale, 'fieldStartPosition')}
        value={content.position}
        min={0}
        max={LIMITS.comparePosition}
        step={1}
        shown={new Intl.NumberFormat(locale, { style: 'percent' }).format(
          content.position / LIMITS.comparePosition,
        )}
        onChange={(value) => {
          set(['position'], value, `${section.id}.position`);
        }}
        onCommit={onDone}
      />
    </>
  );
}

function CountdownFields({
  locale,
  section,
  change,
}: Readonly<BlockFieldsProps & { section: Countdown }>) {
  const { content } = section;
  const { target, ended } = content;
  const [draft, setDraft] = useState<string | null>(null);
  const [seen, setSeen] = useState(content);
  if (seen !== content) {
    setSeen(content);
    setDraft(null);
  }
  const set = (key: string, value: unknown) => {
    change((site) => setContent(site, section.id, [key], value));
  };
  const text = seen === content && draft !== null ? draft : localInput(target);
  const { min, max, from, until } = targetRange();
  let error: string | undefined;
  if (text === '') error = t(locale, 'errorRequired');
  else if (!instantOf(text)) error = t(locale, 'errorDateRange', { from, until });
  return (
    <>
      <Field
        type="datetime-local"
        step={60}
        min={min}
        max={max}
        label={t(locale, 'fieldTarget')}
        hint={t(locale, 'targetZone', { zone: editorTimeZone() })}
        error={error}
        value={text}
        onChange={(event) => {
          const typed = event.target.value;
          const instant = instantOf(typed);
          setDraft(instant ? null : typed);
          if (instant) set('target', instant);
        }}
      />
      <Segmented
        label={t(locale, 'fieldEnded')}
        showLabel
        value={ended}
        options={COUNTDOWN_ENDS.map((value) => ({ value, label: t(locale, ENDED_KEYS[value]) }))}
        onChange={(value) => {
          set('ended', value);
        }}
      />
    </>
  );
}

export function BlockFields(props: Readonly<BlockFieldsProps>) {
  const { section } = props;
  if (section.type === 'before_after') return <CompareFields {...props} section={section} />;
  if (section.type === 'countdown') return <CountdownFields {...props} section={section} />;
  return null;
}
