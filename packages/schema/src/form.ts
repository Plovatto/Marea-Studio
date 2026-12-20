import { z } from 'zod';
import type { TextRule } from './fields.ts';
import { freeElement } from './free.ts';
import { sectionSchema } from './section.ts';

export interface FormField extends TextRule {
  path: readonly string[];
  maxLines?: number;
}

export interface SectionForm {
  content: readonly FormField[];
  item: readonly FormField[];
  minItems: number;
  maxItems: number;
  parts: readonly string[];
}

interface Meta extends Partial<TextRule> {
  minItems?: number;
  maxItems?: number;
}

const metaOf = (schema: z.core.$ZodType) => (z.globalRegistry.get(schema) ?? {}) as Meta;

function textFields(schema: z.core.$ZodType, path: readonly string[]): FormField[] {
  if (schema instanceof z.ZodOptional) return textFields(schema.unwrap(), path);
  const { min, max, multiline, maxItems } = metaOf(schema);
  if (max !== undefined) return [{ path, min: min ?? 0, max, multiline: multiline ?? false }];
  if (schema instanceof z.ZodObject) {
    return Object.entries(schema.shape as Record<string, z.core.$ZodType>).flatMap(([key, value]) =>
      textFields(value, [...path, key]),
    );
  }
  if (schema instanceof z.ZodArray && maxItems !== undefined) {
    return textFields(schema.element, path).map((field) => ({ ...field, maxLines: maxItems }));
  }
  return [];
}

function cached<Key, Value>(build: (key: Key) => Value) {
  const known = new Map<Key, Value>();
  return (key: Key) => {
    const hit = known.get(key);
    if (hit !== undefined) return hit;
    const value = build(key);
    known.set(key, value);
    return value;
  };
}

export const sectionForm = cached((type: z.infer<typeof sectionSchema>['type']): SectionForm => {
  const option = sectionSchema.options.find((entry) => entry.shape.type.value === type);
  if (!option) throw new Error(`unknown section type ${type}`);
  const items: z.ZodArray = option.shape.items;
  const { minItems = 0, maxItems = 0 } = metaOf(items);
  return {
    content: textFields(option.shape.content, []),
    item: textFields(items.element, []),
    minItems,
    maxItems,
    parts: Object.keys(option.shape.hide.shape),
  };
});

export type FreeKind = z.infer<typeof freeElement>['kind'];

export const freeForm = cached((kind: FreeKind): readonly FormField[] => {
  const option = freeElement.options.find((entry) => entry.shape.kind.value === kind);
  if (!option) throw new Error(`unknown free element kind ${kind}`);
  return textFields(option, []);
});
