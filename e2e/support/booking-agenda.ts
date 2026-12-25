import type { Page } from '@playwright/test';
import { stubCheckFrame } from './check-frame.ts';

const CELL_MS = 15 * 60_000;

const CORS = { 'access-control-allow-origin': '*' };

const cellsOf = (start: number, minutes: number) =>
  Array.from({ length: minutes / 15 }, (_, index) => start + index * CELL_MS);

export async function stubAgenda(page: Page, minutes: number) {
  const taken = new Set<number>();
  const posted: Record<string, unknown>[] = [];
  const check = await stubCheckFrame(page);
  await page.route(/\/api\/agenda\/ocupados/u, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify({ busy: [...taken] }),
    }),
  );
  await page.route('**/api/agenda/reservar', (route) => {
    const request = route.request().postDataJSON() as { start: number };
    posted.push(request);
    const wanted = cellsOf(request.start, minutes);
    const clash = wanted.some((cell) => taken.has(cell));
    if (!clash) for (const cell of wanted) taken.add(cell);
    return route.fulfill({
      status: clash ? 409 : 201,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify(
        clash
          ? { error: 'booking.taken' }
          : { ok: true, status: 'pending', serviceName: 'Appointment' },
      ),
    });
  });
  return {
    posted,
    frames: check.frames,
    takeBehindBack: (start: number) => {
      for (const cell of cellsOf(start, minutes)) taken.add(cell);
    },
  };
}
