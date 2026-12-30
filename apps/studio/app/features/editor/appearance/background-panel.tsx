import { BackgroundPreview, mareOverlay } from '@marea/blocks';
import { assistant, createTranslator, studio, type Locale } from '@marea/i18n';
import { LIMITS, type Site } from '@marea/schema';
import { ChoiceGrid } from '@marea/ui';
import { useState } from 'react';
import type { Section } from '../../../lib/sections.ts';
import {
  BACKGROUND_TYPES,
  backgroundOf,
  editMare,
  presetInUse,
  setBackground,
  setPhoto,
  swatches,
  TYPE_KEYS,
  type Background,
  type BackgroundType,
  type MareEdit,
} from './background.ts';
import { ColorSwatches } from '../shared/index.ts';
import { ImageUploadField } from '../shared/index.ts';
import type { UploadImage } from '../shared/index.ts';
import { GradientFields, ImageFields, OverlayField, PatternField } from './background-fields.tsx';
import { MareFields } from './mare-fields.tsx';
import { PANEL } from '../nav/index.ts';
import { StyleCatalog, type OwnCatalog } from './style-catalog.tsx';

const t = createTranslator(studio);
const tAssistant = createTranslator(assistant);

const NO_IMAGE = {
  height: 34,
  borderRadius: 7,
  border: '1px solid rgba(0,0,0,.06)',
  background:
    'repeating-linear-gradient(135deg,var(--color-line-strong) 0 5px,var(--color-dot) 5px 10px)',
};

interface BackgroundPanelProps {
  locale: Locale;
  theme: Site['theme'];
  section: Section;
  change: (operation: (site: Site) => Site, editing?: string) => boolean;
  mareFull: boolean;
  own: Site['customStyles']['backgrounds'];
  catalog: OwnCatalog;
  onDone: () => void;
  flash: (message: string) => void;
  announce: (message: string) => void;
  upload: UploadImage;
}

export function BackgroundPanel({
  locale,
  theme,
  section,
  change,
  mareFull,
  own,
  catalog,
  onDone,
  flash,
  announce,
  upload,
}: Readonly<BackgroundPanelProps>) {
  const { background } = section;
  const [picking, setPicking] = useState(false);
  const shown = picking ? 'imagem' : background.type;
  const previewOf = (type: BackgroundType) => {
    if (type === background.type)
      return <BackgroundPreview background={background} theme={theme} />;
    if (type === 'imagem') return <span className="block" style={NO_IMAGE} />;
    return <BackgroundPreview background={backgroundOf(type, theme)} theme={theme} />;
  };
  const editingKey = (field?: string) => (field ? `${section.id}.background.${field}` : undefined);
  const set = (next: Background, editing?: string) => {
    change((current) => setBackground(current, section.id, next), editingKey(editing));
  };
  const editBackground: MareEdit = (update, editing) =>
    change((current) => editMare(current, section.id, update), editingKey(editing));
  const mareLocked = mareFull && background.type !== 'mare';
  const mareLimit = t(locale, 'bgMareLimit', { max: LIMITS.mareSections });
  const presetOf = (id: string) => own.find((preset) => preset.id === id)?.background;
  const suffixOf = (type: BackgroundType) => {
    if (type === shown && type !== 'tema') {
      return (
        <>
          <span aria-hidden="true">{'  ×'}</span>
          <span className="sr-only">
            {', '}
            {t(locale, 'bgPickedHint', { plain: t(locale, TYPE_KEYS.tema) })}
          </span>
        </>
      );
    }
    if (type !== 'mare' || !mareLocked) return undefined;
    return (
      <span className="sr-only">
        {', '}
        {mareLimit}
      </span>
    );
  };
  const plain = () => {
    set(backgroundOf('tema', theme));
    announce(t(locale, 'bgBackToPlain', { plain: t(locale, TYPE_KEYS.tema) }));
  };

  return (
    <div className={PANEL} onBlur={onDone}>
      <ChoiceGrid<BackgroundType>
        look="fill"
        showLabel
        label={t(locale, 'bgType')}
        value={shown}
        options={BACKGROUND_TYPES.map((type) => ({
          value: type,
          label: t(locale, TYPE_KEYS[type]),
          disabled: type === 'mare' && mareLocked,
          suffix: suffixOf(type),
          preview: previewOf(type),
        }))}
        onChange={(type) => {
          setPicking(type === 'imagem');
          if (type !== 'imagem') set(backgroundOf(type, theme));
        }}
        onReselect={() => {
          if (picking) setPicking(false);
          else plain();
        }}
      />
      {mareLocked ? <p className="text-xs text-muted">{mareLimit}</p> : null}
      {shown === 'imagem' ? (
        <ImageUploadField
          locale={locale}
          label={t(locale, background.type === 'imagem' ? 'imageReplace' : 'imageUpload')}
          use="background"
          upload={upload}
          onUploaded={(key) => {
            setPicking(false);
            change((current) => setPhoto(current, section.id, key));
          }}
          announce={announce}
        />
      ) : null}
      {background.type === 'imagem' ? (
        <ImageFields locale={locale} background={background} set={set} />
      ) : null}
      {background.type === 'mare' ? (
        <>
          <MareFields
            locale={locale}
            theme={theme}
            mare={background}
            edit={editBackground}
            onDone={onDone}
            flash={flash}
            announce={announce}
          />
          <OverlayField
            locale={locale}
            value={background.overlay}
            hint={
              mareOverlay(background, theme.accent) > background.overlay
                ? t(locale, 'bgOverlayRaised')
                : undefined
            }
            onChange={(overlay) => {
              editBackground((mare) => ({ ...mare, overlay }));
            }}
          />
        </>
      ) : null}
      {background.type === 'cor' ? (
        <ColorSwatches
          label={t(locale, 'bgColor')}
          value={background.color}
          options={swatches(theme.accent).map((value) => ({ value, label: value }))}
          pick={{ title: t(locale, 'colorOtherTitle'), label: t(locale, 'colorOtherTitle') }}
          onChange={(color) => {
            set({ type: 'cor', color });
          }}
          onFree={(color) => {
            set({ type: 'cor', color }, 'color');
          }}
          onFreeDone={onDone}
        />
      ) : null}
      {background.type === 'degrade' ? (
        <GradientFields locale={locale} background={background} set={set} onDone={onDone} />
      ) : null}
      {background.type === 'efeito' ? (
        <PatternField locale={locale} theme={theme} background={background} set={set} />
      ) : null}
      <StyleCatalog
        locale={locale}
        kind="backgrounds"
        styles={own}
        chosen={presetInUse(own, background)}
        catalog={catalog}
        label={tAssistant(locale, 'ownBackgrounds')}
        showLabel
        look="fill"
        target={section.id}
        locked={(id) => (mareLocked && presetOf(id)?.type === 'mare' ? mareLimit : undefined)}
        preview={(id) => {
          const preset = presetOf(id);
          return preset ? <BackgroundPreview background={preset} theme={theme} /> : null;
        }}
        onPickOwn={(id) => {
          const preset = presetOf(id);
          if (!preset) return;
          setPicking(false);
          set(preset);
        }}
      />
    </div>
  );
}
