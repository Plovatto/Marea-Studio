import type { ErrorCode } from '@marea/i18n';

export type Publication = 'never' | 'changed' | 'published';

export type PublishResult =
  | { type: 'published' | 'signedOut' }
  | { type: 'refused'; error: ErrorCode; params?: Record<string, number> };

export type Publish = (rev: number) => Promise<PublishResult>;

export const sendPublish =
  (url: string): Publish =>
  async (rev) => {
    try {
      const response = await fetch(url, {
        method: 'POST',
        redirect: 'manual',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rev }),
      });
      if (response.type === 'opaqueredirect') return { type: 'signedOut' };
      if (response.ok) return { type: 'published' };
      const { error, params } = await response.json<{
        error: ErrorCode;
        params?: Record<string, number>;
      }>();
      return { type: 'refused', error, ...(params && { params }) };
    } catch {
      return { type: 'refused', error: 'error.unexpected' };
    }
  };
