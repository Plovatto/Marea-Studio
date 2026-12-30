import type { Locale } from '@marea/i18n';
import type { FormField } from '@marea/schema';
import type { Section } from '../../lib/sections.ts';
import type { Change } from './move/index.ts';
import { FormFields, setContent, setItem, type Item } from './shared/index.ts';

interface SectionFieldsProps {
  locale: Locale;
  section: Section;
  change: Change;
  onDone: () => void;
  fields: readonly FormField[];
  values: object;
  item?: Item;
}

export function SectionFields({
  locale,
  section,
  change,
  onDone,
  fields,
  values,
  item,
}: Readonly<SectionFieldsProps>) {
  return (
    <FormFields
      locale={locale}
      fields={fields}
      values={values}
      onDone={onDone}
      onEdit={(path, value) => {
        change(
          (site) =>
            item
              ? setItem(site, section.id, item.id, path, value)
              : setContent(site, section.id, path, value),
          [section.id, item?.id, ...path].join('.'),
        );
      }}
    />
  );
}
