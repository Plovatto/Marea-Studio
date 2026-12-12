import { z } from 'zod';

export function binding<T>(...methods: (keyof T & string)[]) {
  return z.custom<T>(
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      methods.every((method) => typeof (value as Record<string, unknown>)[method] === 'function'),
    `expected a binding with ${methods.join(', ')}`,
  );
}

export function envSchema<Shape extends z.ZodRawShape>(shape: Shape) {
  return z.preprocess(
    (source) =>
      typeof source === 'object' && source !== null
        ? Object.fromEntries(Object.entries(source).filter(([key]) => !key.startsWith('__')))
        : source,
    z.strictObject(shape),
  );
}
