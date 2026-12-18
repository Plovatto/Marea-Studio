import { createTranslator, studio } from '@marea/i18n';
import { SIZES, type Site } from '@marea/schema';
import { Segmented, Select } from '@marea/ui';
import { setNav } from './nav-ops.ts';
import type { NavPanelProps } from './nav-props.ts';
import { textError, TextInput } from './text-input.tsx';

const t = createTranslator(studio);

interface NavTextProps extends Pick<NavPanelProps, 'locale' | 'change' | 'onDone'> {
  label: string;
  value: string;
  editing: string;
  min: number;
  max: number;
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
  update,
  check,
  change,
  onDone,
}: Readonly<NavTextProps>) {
  return (
    <TextInput
      label={label}
      value={value}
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

export function TargetSelect({
  locale,
  label,
  site,
  value,
  onChange,
}: Readonly<{
  locale: NavPanelProps['locale'];
  label: string;
  site: Site;
  value: string | undefined;
  onChange: (id: string | undefined) => void;
}>) {
  return (
    <Select<string>
      label={label}
      value={value ?? ''}
      options={[
        { value: '', label: t(locale, 'navNoTarget') },
        ...site.sections.map((section) => ({ value: section.id, label: section.name })),
      ]}
      onChange={(id) => {
        onChange(id === '' ? undefined : id);
      }}
    />
  );
}

export function SizeSegmented({
  label,
  value,
  labels,
  onChange,
}: Readonly<{
  label: string;
  value: Site['nav']['size'];
  labels: Record<Site['nav']['size'], string>;
  onChange: (size: Site['nav']['size']) => void;
}>) {
  return (
    <Segmented<Site['nav']['size']>
      label={label}
      value={value}
      options={SIZES.map((size) => ({ value: size, label: labels[size] }))}
      onChange={onChange}
    />
  );
}
