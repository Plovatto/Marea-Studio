import type { Locale } from '@marea/i18n';
import { plainText, type FormField } from '@marea/schema';
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { textError } from './text-input.tsx';
import { useAfterPaint } from './use-after-paint.ts';
import type { Box } from './use-part-box.ts';

const COMPOSITION_GRACE_MS = 50;

export type CloseResult = 'commit' | 'cancel';

interface PartOverlayProps {
  locale: Locale;
  box: Box;
  look: CSSProperties;
  label: string;
  initial: string;
  rule: FormField;
  offset: number;
  onText: (text: string) => void;
  onClose: (result: CloseResult, focusPart: boolean) => void;
}

export function PartOverlay({
  locale,
  box,
  look,
  label,
  initial,
  rule,
  offset,
  onText,
  onClose,
}: Readonly<PartOverlayProps>) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | undefined>();
  const field = useRef<HTMLTextAreaElement>(null);
  const finished = useRef(false);
  const composing = useRef(false);
  const composedAt = useRef(Number.NEGATIVE_INFINITY);
  const queue = useAfterPaint(onText);
  const errorId = useId();

  useEffect(() => {
    const element = field.current;
    if (!element) return;
    element.focus();
    element.setSelectionRange(element.value.length, element.value.length);
  }, []);

  const close = (result: CloseResult, focusPart: boolean) => {
    if (finished.current) return;
    finished.current = true;
    if (result === 'commit') queue.flush();
    else queue.cancel();
    onClose(result, focusPart);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const composition =
      event.nativeEvent.isComposing ||
      composing.current ||
      event.key === 'Process' ||
      event.timeStamp - composedAt.current < COMPOSITION_GRACE_MS;
    if (composition) {
      event.stopPropagation();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close('cancel', true);
    } else if (event.key === 'Enter' && !(rule.multiline && event.shiftKey)) {
      event.preventDefault();
      event.stopPropagation();
      close('commit', true);
    }
  };

  return (
    <>
      <textarea
        ref={field}
        rows={1}
        data-edit-ui
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        value={text}
        onChange={(event) => {
          const next = plainText(event.target.value, rule.multiline);
          const message = textError(locale, next, rule);
          setText(next);
          setError(message);
          if (message) queue.cancel();
          else queue.schedule(next);
        }}
        onBlur={() => {
          close('commit', false);
        }}
        onKeyDown={onKeyDown}
        onCompositionStart={() => {
          composing.current = true;
        }}
        onCompositionEnd={(event) => {
          composing.current = false;
          composedAt.current = event.timeStamp;
        }}
        style={{
          ...look,
          left: box.left,
          top: box.top,
          width: box.width,
          outlineOffset: offset,
        }}
        className="absolute z-[13] m-0 box-border block min-h-[1lh] resize-none overflow-hidden border-0 [field-sizing:content] outline-2 outline-[#0e6e78] outline-dashed"
      />
      {error ? (
        <p
          id={errorId}
          role="alert"
          data-edit-ui
          style={{ left: box.left, top: box.top + box.height + 10 }}
          className="absolute z-[14] max-w-[320px] rounded-lg bg-[#1b1a1f] px-2.5 py-1.5 font-[Figtree,sans-serif] text-xs font-medium text-white shadow-[0_10px_24px_rgba(0,0,0,0.3)]"
        >
          {error}
        </p>
      ) : null}
    </>
  );
}
