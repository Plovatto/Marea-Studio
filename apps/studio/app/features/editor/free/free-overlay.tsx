import type { Locale } from '@marea/i18n';
import type { PointerEvent } from 'react';
import { MoveHandle, type Box, type Change, type CloseResult } from '../move/index.ts';
import type { FreeHandlers } from './free-handlers.ts';
import { updateFree, type Free, type FreeRef } from './free-ops.ts';
import { FreeTools, type FreeTyping, type ResizeHandlers } from './free-tools.tsx';
import { freeName } from './use-free-actions.ts';
import { DropHint } from './use-free-drop.tsx';
import { freeKey } from './use-free-edit.ts';

export const chooseImage = () => {
  document.querySelector<HTMLInputElement>('[data-free-upload] input[type="file"]')?.click();
};

interface FreeOverlayProps {
  locale: Locale;
  dropBox: Box | null;
  active: { ref: FreeRef; element: Free } | null;
  box: Box | null;
  typing: FreeTyping | null;
  resize: ResizeHandlers;
  grab: (event: PointerEvent<HTMLElement>, ref: FreeRef, target: Element) => void;
  free: FreeHandlers;
  change: Change;
  startTyping: () => boolean;
  finishTyping: (result: CloseResult, focusAfter: boolean) => void;
  compact: boolean;
  moving: boolean;
  width: number;
}

export function FreeOverlay({
  locale,
  dropBox,
  active,
  box,
  typing,
  resize,
  grab,
  free,
  change,
  startTyping,
  finishTyping,
  compact,
  moving,
  width,
}: Readonly<FreeOverlayProps>) {
  return (
    <>
      {dropBox ? <DropHint locale={locale} box={dropBox} /> : null}
      {active && box ? (
        <FreeTools
          locale={locale}
          element={active.element}
          name={freeName(locale, active.element)}
          box={box}
          typing={typing}
          resize={resize}
          onImage={chooseImage}
          onEdit={() => {
            startTyping();
          }}
          onStyle={free.onStyle}
          onAnimate={free.onAnimate}
          onDuplicate={() => {
            free.duplicate(active.ref);
          }}
          onRemove={() => {
            free.remove(active.ref);
          }}
          onText={(text) => {
            change((site) => updateFree(site, active.ref, { text }), freeKey(active.ref, 'text'));
          }}
          onClose={finishTyping}
          compact={compact}
        />
      ) : null}
      {compact && moving && active && box ? (
        <MoveHandle
          box={box}
          frameWidth={width}
          events={{
            onPointerDown: (event) => {
              if (event.button === 0) grab(event, active.ref, event.currentTarget);
            },
          }}
        />
      ) : null}
    </>
  );
}
