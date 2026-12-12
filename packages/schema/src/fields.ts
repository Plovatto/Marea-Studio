import { z } from 'zod';

const SINGLE_LINE_FORBIDDEN = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u;
const MULTI_LINE_FORBIDDEN = /[^\P{Cc}\n]|[\p{Cs}\p{Zl}\p{Zp}]/u;

function textField(min: number, max: number, forbidden: RegExp) {
  return z
    .string()
    .normalize('NFC')
    .trim()
    .refine(
      (value) => {
        const length = Array.from(value).length;
        return length >= min && length <= max;
      },
      `must have ${String(min)} to ${String(max)} characters`,
    )
    .refine((value) => !forbidden.test(value), 'has a forbidden character');
}

export const line = (min: number, max: number) => textField(min, max, SINGLE_LINE_FORBIDDEN);

export const paragraph = (min: number, max: number) => textField(min, max, MULTI_LINE_FORBIDDEN);

export const id = z.string().regex(/^[a-z0-9]{10,24}$/);

export const imageKey = z
  .string()
  .regex(/^sites\/[a-z0-9-]{1,36}\/img\/[a-z0-9]{10,24}\.(webp|png|jpg)$/);

export const color = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .transform((value) => value.toUpperCase());

export const hasUniqueValues = (values: readonly string[]) =>
  new Set(values).size === values.length;

export const uniqueIds = (list: readonly { id: string }[]) =>
  hasUniqueValues(list.map((entry) => entry.id));
