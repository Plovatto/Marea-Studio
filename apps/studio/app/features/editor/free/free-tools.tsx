import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { TextRule } from '@marea/schema';
import type { CSSProperties, PointerEvent } from 'react';
import { BarButton, FloatingBar, useBarSlots } from '../shared/index.ts';
import { typedFree, type Free } from './free-ops.ts';
import { PartOverlay, type CloseResult } from '../move/index.ts';
import type { Box } from '../move/index.ts';

const t = createTranslator(studio);

const REACH =
  "after:absolute after:top-1/2 after:left-1/2 after:size-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']";

type Handler = (event: PointerEvent<HTMLElement>) => void;

export interface ResizeHandlers {
  onPointerDown: Handler;
}

export interface FreeTyping {
  look: CSSProperties;
  rule: TextRule;
  box: Box;
}

interface FreeToolsProps {
  locale: Locale;
  element: Free;
  name: string;
  box: Box;
  typing: FreeTyping | null;
  resize: ResizeHandlers;
  onImage: () => void;
  onEdit: () => void;
  onStyle: () => void;
  onAnimate: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onText: (text: string) => void;
  onClose: (result: CloseResult, focusElement: boolean) => void;
  compact: boolean;
}

export function FreeTools({
  locale,
  element,
  name,
  box,
  typing,
  resize,
  onImage,
  onEdit,
  onStyle,
  onAnimate,
  onDuplicate,
  onRemove,
  onText,
  onClose,
  compact,
}: Readonly<FreeToolsProps>) {
  const typed = typedFree(element.kind);
  const image = element.kind === 'imagem';
  const slots = [
    ...(image ? ['image'] : []),
    ...(typed ? ['edit'] : []),
    'style',
    'animate',
    'duplicate',
    'remove',
  ];
  const slot = useBarSlots(slots);
  if (typing && 'text' in element) {
    return (
      <PartOverlay
        key={element.id}
        locale={locale}
        box={typing.box}
        look={typing.look}
        label={t(locale, 'partEditField', { part: name })}
        initial={element.text}
        rule={typing.rule}
        offset={4}
        docked={compact}
        onText={onText}
        onClose={onClose}
      />
    );
  }
  const imageLabel = t(locale, image && element.image ? 'imageReplace' : 'freeImageChoose');
  return (
    <>
      {compact ? null : (
        <FloatingBar
          label={t(locale, 'partBar', { part: name })}
          style={{ left: box.left, top: box.top, transform: 'translateY(calc(-100% - 8px))' }}
        >
          {image ? (
            <BarButton label={imageLabel} {...slot('image')} onClick={onImage}>
              {imageLabel}
            </BarButton>
          ) : null}
          {typed ? (
            <BarButton
              label={t(locale, 'partEdit')}
              shortcut="Enter F2"
              {...slot('edit')}
              onClick={onEdit}
            >
              {t(locale, 'partEdit')}
            </BarButton>
          ) : null}
          <BarButton label={t(locale, 'freeStyle')} {...slot('style')} onClick={onStyle}>
            {t(locale, 'freeStyle')}
          </BarButton>
          <BarButton label={t(locale, 'partAnimate')} {...slot('animate')} onClick={onAnimate}>
            {t(locale, 'partAnimate')}
          </BarButton>
          <BarButton
            label={t(locale, 'freeDuplicate')}
            {...slot('duplicate')}
            onClick={onDuplicate}
          >
            {t(locale, 'freeDuplicate')}
          </BarButton>
          <BarButton
            label={t(locale, 'freeRemoveNamed', { name })}
            title={t(locale, 'freeRemove')}
            shortcut="Delete"
            danger
            {...slot('remove')}
            onClick={onRemove}
          >
            <span aria-hidden="true">✕</span>
          </BarButton>
        </FloatingBar>
      )}
      <span
        aria-hidden="true"
        data-edit-ui
        data-resize
        title={t(locale, 'freeResizeHint')}
        {...resize}
        style={{ left: box.left + box.width - 7, top: box.top + box.height - 7 }}
        className={`absolute z-[14] size-4 cursor-nwse-resize touch-none rounded border-2 border-[#0e6e78] bg-white ${compact ? REACH : ''}`}
      />
    </>
  );
}
