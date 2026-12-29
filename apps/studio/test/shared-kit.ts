import { vi } from 'vitest';

export const SITE_ID = '01890000-0000-7000-8000-000000000001';

export const later = (ms: number) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + ms);
};
