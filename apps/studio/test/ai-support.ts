import { expect } from 'vitest';
import { DB, userId, withSetting } from './setup.ts';

export const PLATFORM_KEY = 'platform-test-key';
export const OWN_KEY = `AIza${'c'.repeat(31)}c3D4`;

export async function expectRefundedRefusal(response: Response, status: number, error: string) {
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ error, params: { refunded: 1 } });
}

export const creditsUsed = async (email = 'ana@example.com') =>
  (
    await DB.prepare(
      'select coalesce(sum(credits_used), 0) as total from ai_usage where user_id = ?',
    )
      .bind(await userId(email))
      .first<{ total: number }>()
  )?.total;

export const runCount = async () =>
  (await DB.prepare('select count(*) as total from ai_page_runs').first<{ total: number }>())
    ?.total;

export const withPlatformKey = (run: () => Promise<void>) =>
  withSetting('GEMINI_API_KEY', PLATFORM_KEY, run);
