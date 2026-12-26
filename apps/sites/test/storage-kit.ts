import { vi } from 'vitest';

interface Stores {
  BUCKET: R2Bucket;
  SITE_HOSTS: KVNamespace;
}

interface Kept {
  text: string;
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
          ? { text: await object.text(), customMetadata: object.customMetadata }
          : null;
        return [key, kept] as const;
      }),
    ),
  );
  const open = (key: string) => {
    const kept = objects.get(key);
    return kept
      ? { customMetadata: kept.customMetadata, text: () => Promise.resolve(kept.text) }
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
