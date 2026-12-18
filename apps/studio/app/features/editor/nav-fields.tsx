import { SIZES, type Site } from '@marea/schema';
import { Segmented } from '@marea/ui';
import type { ReactNode } from 'react';
import { setNav } from './nav-ops.ts';
import type { NavPanelProps } from './nav-props.ts';
import { textError, TextInput } from './text-input.tsx';

type Size = Site['nav']['size'];

interface NavTextProps extends Pick<NavPanelProps, 'locale' | 'change' | 'onDone'> {
  label: string;
  value: string;
  editing: string;
  min: number;
  max: number;
  bare?: boolean;
  update: (text: string) => (site: Site) => Site;
  check?: (text: string) => string | undefined;
}

export function NavText({
  locale,
  label,
  value,
  editing,
  min,
  max,
  bare,
  update,
  check,
  change,
  onDone,
}: Readonly<NavTextProps>) {
  return (
    <TextInput
      label={label}
      value={value}
      bare={bare}
      onDone={onDone}
      onEdit={(text) => {
        change(update(text), editing);
        return textError(locale, text, { min, max }) ?? check?.(text);
      }}
    />
  );
}

export const textAt = (path: readonly string[]) => (text: string) => (site: Site) =>
  setNav(site, path, text);

export function SegmentedField<Value extends string>({
  label,
  value,
  options,
  onChange,
}: Readonly<{
  label: string;
  value: NoInfer<Value>;
  options: readonly { readonly value: Value; readonly label: string }[];
  onChange: (value: Value) => void;
}>) {
  return (
    <div className="grid gap-4">
      <span aria-hidden="true" className="text-xs font-semibold text-text-2">
        {label}
      </span>
      <Segmented<Value> label={label} value={value} options={options} onChange={onChange} />
    </div>
  );
}

export function SizeField({
  label,
  value,
  labels,
  onChange,
}: Readonly<{
  label: string;
  value: Size;
  labels: Record<Size, string>;
  onChange: (size: Size) => void;
}>) {
  return (
    <SegmentedField<Size>
      label={label}
      value={value}
      options={SIZES.map((size) => ({ value: size, label: labels[size] }))}
      onChange={onChange}
    />
  );
}

export const PANEL = 'grid content-start gap-4';

export function Hint({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="text-[12.5px] leading-normal text-muted">{children}</p>;
}
