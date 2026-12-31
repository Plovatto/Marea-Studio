import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { FormField } from '@marea/schema';
import type { CSSProperties } from 'react';
import { PartBar } from './part-bar.tsx';
import { partKey, partKind, type PartRef } from './part-edit.ts';
import { PartOverlay, type CloseResult } from './part-overlay.tsx';
import type { Box } from './use-part-box.ts';
import type { PartMove } from './use-part-move.ts';

const t = createTranslator(studio);

interface PartLayerProps {
  locale: Locale;
  part: PartRef;
  name: string;
  box: Box | null;
  text: string | undefined;
  rule: FormField | undefined;
  look: CSSProperties | null;
  onEdit: () => void;
  onTexts: () => void;
  onAnimate: (() => void) | undefined;
  move: PartMove | undefined;
  onRemove: () => void;
  onText: (value: string) => void;
  onClose: (result: CloseResult, focusPart: boolean) => void;
  compact: boolean;
}

export function PartLayer({
  locale,
  part,
  name,
  box,
  text,
  rule,
  look,
  onEdit,
  onTexts,
  onAnimate,
  move,
  onRemove,
  onText,
  onClose,
  compact,
}: Readonly<PartLayerProps>) {
  if (!box || text === undefined) return null;
  if (look) {
    return rule ? (
      <PartOverlay
        key={partKey(part)}
        locale={locale}
        box={box}
        look={look}
        label={t(locale, 'partEditField', { part: name })}
        initial={text}
        rule={rule}
        offset={part.field === 'eyebrow' ? 4 : 6}
        docked={compact}
        onText={onText}
        onClose={onClose}
      />
    ) : null;
  }
  if (!text || partKind(part) === 'items' || compact) return null;
  const isText = partKind(part) === 'text';
  return (
    <PartBar
      locale={locale}
      box={box}
      name={name}
      primary={{
        label: t(locale, isText ? 'partEdit' : 'navTabTexts'),
        shortcut: 'Enter F2',
        onClick: isText ? onEdit : onTexts,
      }}
      onAnimate={onAnimate}
      move={move}
      onRemove={part.hide ? onRemove : undefined}
    />
  );
}
