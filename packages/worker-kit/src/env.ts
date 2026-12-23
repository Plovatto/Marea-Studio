import { z } from 'zod';

const isOrigin = (value: string) => {
  const url = URL.canParse(value) ? new URL(value) : undefined;
  const local = url?.protocol === 'http:' && url.hostname === 'localhost';
  return url?.origin === value && (url.protocol === 'https:' || local);
};

export const httpsOrigin = z.string().refine(isOrigin, 'expected an https origin without a path');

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

export function readEnv<Output>(schema: z.ZodType<Output>, source: unknown): Output {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.flatMap((issue) =>
    (issue.code === 'unrecognized_keys' ? issue.keys : [issue.path.join('.') || 'env']).map(
      (name) => `${name} (${issue.code})`,
    ),
  );
  throw new Error(`invalid environment: ${problems.join(', ')}`);
}

export function requireEnv(
  check: () => unknown,
  worker: { fetch: (request: Request) => Promise<Response> },
) {
  return {
    fetch: async (request: Request) => {
      check();
      return worker.fetch(request);
    },
  };
}
