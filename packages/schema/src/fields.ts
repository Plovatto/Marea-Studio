import { z } from 'zod';
import { IMAGE_FORMATS, IMAGE_TYPES } from './enums.ts';
import { HEX_COLOR, ID_PATTERN } from './style-rules.ts';

const SINGLE_LINE_FORBIDDEN = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u;
const MULTI_LINE_FORBIDDEN = /[^\P{Cc}\n]|[\p{Cs}\p{Zl}\p{Zp}]/u;
const SURROGATE_PAIR = /[\uD800-\uDBFF][\uDC00-\uDFFF]/g;

const LINE_BREAKS = /\r\n?/g;

export function plainText(text: string, multiline: boolean) {
  const unified = text.replaceAll(LINE_BREAKS, '\n').replaceAll('\t', ' ');
  const flat = multiline ? unified : unified.replaceAll('\n', ' ');
  const forbidden = multiline ? MULTI_LINE_FORBIDDEN : SINGLE_LINE_FORBIDDEN;
  return flat.replaceAll(new RegExp(forbidden.source, 'gu'), '');
}

export interface TextRule {
  min: number;
  max: number;
  multiline: boolean;
}

function textField(min: number, max: number, multiline: boolean) {
  const forbidden = multiline ? MULTI_LINE_FORBIDDEN : SINGLE_LINE_FORBIDDEN;
  return z
    .string()
    .normalize('NFC')
    .trim()
    .refine(
      (value) => {
        const length = value.length - (value.match(SURROGATE_PAIR)?.length ?? 0);
        return length >= min && length <= max;
      },
      `must have ${String(min)} to ${String(max)} characters`,
    )
    .refine((value) => !forbidden.test(value), 'has a forbidden character')
    .meta({ min, max, multiline } satisfies TextRule);
}

export const line = (min: number, max: number) => textField(min, max, false);

export const paragraph = (min: number, max: number) => textField(min, max, true);

export const isObjectLike = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const id = z.string().regex(ID_PATTERN);

const IMAGE_NAME = String.raw`[a-z0-9]{10,24}\.(?:${IMAGE_FORMATS.join('|')})`;

export const imageName = z.string().regex(new RegExp(`^${IMAGE_NAME}$`));

export const imageTypeOf = (name: string) =>
  IMAGE_TYPES[IMAGE_FORMATS.find((format) => name.endsWith(`.${format}`)) ?? 'webp'];

const IMAGE_KEY = `sites/[a-z0-9-]{1,36}/(?:img|pub)/${IMAGE_NAME}`;

export const imageKey = z.string().regex(new RegExp(`^${IMAGE_KEY}$`));

const PUBLIC_IMAGE_KEY = new RegExp(`^sites/[a-z0-9-]{1,36}/pub/${IMAGE_NAME}$`);

export const isPublicImageKey = (key: string) => PUBLIC_IMAGE_KEY.test(key);

export const imageKeysIn = (text: string) =>
  Array.from(text.matchAll(new RegExp(IMAGE_KEY, 'g')), (match) => match[0]);

const MINUTE_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/;

export const minuteInstant = (from: string, until: string) =>
  z
    .string()
    .regex(MINUTE_INSTANT)
    .refine((value) => {
      const time = Date.parse(value);
      return Number.isFinite(time) && new Date(time).toISOString() === value;
    }, 'is not a real instant')
    .refine((value) => value >= from && value < until, 'is out of range');

export const color = z
  .string()
  .regex(HEX_COLOR)
  .transform((value) => value.toUpperCase());

export const hasUniqueValues = (values: readonly string[]) =>
  new Set(values).size === values.length;

export const uniqueIds = (list: readonly { id: string }[]) =>
  hasUniqueValues(list.map((entry) => entry.id));
