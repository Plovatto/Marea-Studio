import type { ErrorCode } from '@marea/i18n';

type RenameResult =
  { type: 'renamed'; name: string } | { type: 'signedOut' } | { type: 'refused'; error: ErrorCode };

export type Rename = (name: string) => Promise<RenameResult>;

export const sendRename =
  (url: string): Rename =>
  async (name) => {
    try {
      const response = await fetch(url, {
        method: 'POST',
        redirect: 'manual',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (response.type === 'opaqueredirect') return { type: 'signedOut' };
      if (response.ok) return { type: 'renamed', ...(await response.json<{ name: string }>()) };
      const { error } = await response.json<{ error: ErrorCode }>();
      return { type: 'refused', error };
    } catch {
      return { type: 'refused', error: 'error.unexpected' };
    }
  };
