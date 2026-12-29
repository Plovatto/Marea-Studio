import { expect, vi } from 'vitest';

const SHORT_KEY_BYTES = 1024;

export function expectShortDigests(digest: { mock: { calls: unknown[][] } }, count: number) {
  const sizes = digest.mock.calls.map(([, data]) => (data as ArrayBuffer).byteLength);
  expect(sizes).toHaveLength(count);
  for (const size of sizes) expect(size).toBeLessThan(SHORT_KEY_BYTES);
}

interface Stores {
  BUCKET: R2Bucket;
  SITE_HOSTS: KVNamespace;
}

interface Kept {
  text: string;
  etag: string;
  size: number;
  customMetadata: Record<string, string> | undefined;
}

export async function stillStorage(
  { BUCKET, SITE_HOSTS }: Stores,
  hostKeys: readonly string[],
  objectKeys: readonly string[],
) {
  const hosts = new Map(
    await Promise.all(hostKeys.map(async (key) => [key, await SITE_HOSTS.get(key)] as const)),
  );
  const objects = new Map<string, Kept | null>(
    await Promise.all(
      objectKeys.map(async (key) => {
        const object = await BUCKET.get(key);
        const kept = object
          ? {
              text: await object.text(),
              etag: object.etag,
              size: object.size,
              customMetadata: object.customMetadata,
            }
          : null;
        return [key, kept] as const;
      }),
    ),
  );
  const open = (key: string) => {
    const kept = objects.get(key);
    return kept
      ? {
          customMetadata: kept.customMetadata,
          etag: kept.etag,
          size: kept.size,
          text: () => Promise.resolve(kept.text),
        }
      : null;
  };
  return {
    hostReads: vi
      .spyOn(SITE_HOSTS, 'get')
      .mockImplementation(((key: string) => Promise.resolve(hosts.get(key) ?? null)) as never),
    objectReads: vi
      .spyOn(BUCKET, 'get')
      .mockImplementation(((key: string) => Promise.resolve(open(key))) as never),
    objectHeads: vi
      .spyOn(BUCKET, 'head')
      .mockImplementation(((key: string) => Promise.resolve(open(key))) as never),
  };
}

export const styleSourceOf = (response: Response) =>
  /(?:^|; )style-src ([^;]*)/u.exec(response.headers.get('content-security-policy') ?? '')?.[1];

export async function styleHashOf(html: string) {
  const css = /<style data-first-paint>(.*?)<\/style>/su.exec(html)?.[1];
  if (css === undefined) return undefined;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(css));
  return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`;
}
