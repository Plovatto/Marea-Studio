import { colorSchema } from '@marea/schema';
import { useEffect, useRef } from 'react';

const FOCUS =
  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink';

interface NativeColorProps {
  label: string;
  value: string;
  onPick: (value: string) => void;
  onCommit: () => void;
}

function useCommit(onCommit: () => void) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const node = input.current;
    if (!node) return;
    node.addEventListener('change', onCommit);
    return () => {
      node.removeEventListener('change', onCommit);
    };
  }, [onCommit]);

  return input;
}

function pickHex(raw: string, onPick: (value: string) => void) {
  const parsed = colorSchema.safeParse(raw);
  if (parsed.success) onPick(parsed.data);
}

function NativeColor({ label, value, onPick, onCommit }: Readonly<NativeColorProps>) {
  const input = useCommit(onCommit);
  return (
    <input
      ref={input}
      type="color"
      aria-label={label}
      className="absolute inset-0 size-full cursor-pointer opacity-0"
      value={value.toLowerCase()}
      onChange={(event) => {
        pickHex(event.target.value, onPick);
      }}
    />
  );
}

export function ColorBox({ label, value, onPick, onCommit }: Readonly<NativeColorProps>) {
  const input = useCommit(onCommit);
  return (
    <input
      ref={input}
      type="color"
      aria-label={label}
      className="h-[34px] w-11 cursor-pointer rounded-[9px] border border-line bg-surface p-0.5 focus-visible:outline-2 focus-visible:outline-ink"
      value={value.toLowerCase()}
      onChange={(event) => {
        pickHex(event.target.value, onPick);
      }}
    />
  );
}

interface OtherColorTileProps {
  text: string;
  label: string;
  value: string;
  onPick: (value: string) => void;
  onCommit: () => void;
}

export function OtherColorTile({
  text,
  label,
  value,
  onPick,
  onCommit,
}: Readonly<OtherColorTileProps>) {
  return (
    <label
      className={`relative flex cursor-pointer flex-col items-center gap-[5px] overflow-hidden rounded-[11px] border-[1.5px] border-dashed border-line-strong px-1 py-2 text-[11px] text-muted ${FOCUS}`}
    >
      <span
        aria-hidden="true"
        className="block size-[26px] rounded-full"
        style={{
          background: 'conic-gradient(#ff5f5f,#ffd25a,#5fe07a,#5fb8ff,#a06bff,#ff5f5f)',
        }}
      />
      <span aria-hidden="true">{text}</span>
      <NativeColor label={label} value={value} onPick={onPick} onCommit={onCommit} />
    </label>
  );
}

interface ColorSwatchesProps {
  label: string;
  note?: string | undefined;
  value: string;
  options: readonly {
    readonly value: string;
    readonly label: string;
    readonly swatch?: string;
  }[];
  pick: { readonly title: string; readonly label: string };
  onChange: (value: string) => void;
  onFree: (value: string) => void;
  onFreeDone: () => void;
}

export function ColorSwatches({
  label,
  note,
  value,
  options,
  pick,
  onChange,
  onFree,
  onFreeDone,
}: Readonly<ColorSwatchesProps>) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-xs font-semibold text-text-2">
        {label}
        {note ? <span className="font-normal text-muted"> {note}</span> : null}
      </legend>
      <div className="flex flex-wrap items-center gap-2">
        {options.map((option) => {
          const on = option.value.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              aria-label={option.label}
              title={option.label}
              className={`size-[30px] rounded-full border-0 ${on ? 'shadow-[0_0_0_2px_var(--marea-panel),0_0_0_4px_var(--marea-ink)]' : 'shadow-[inset_0_0_0_1px_rgba(127,127,127,0.35)]'}`}
              style={{ background: option.swatch ?? option.value }}
              onClick={() => {
                onChange(option.value);
              }}
            />
          );
        })}
        <label
          title={pick.title}
          className={`relative grid size-[30px] cursor-pointer place-items-center overflow-hidden rounded-full border-[1.5px] border-dashed border-line-strong text-base text-muted ${FOCUS}`}
        >
          <span aria-hidden="true">+</span>
          <NativeColor label={pick.label} value={value} onPick={onFree} onCommit={onFreeDone} />
        </label>
      </div>
    </fieldset>
  );
}
