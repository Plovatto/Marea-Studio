import { bookingConfigSchema, type BookingConfig } from '@marea/schema';
import { z } from 'zod';
import { publishedHost } from './published-host.ts';

const bookingApp = z.object({
  apps: z.object({ booking: z.object({ config: bookingConfigSchema }) }),
});

export function publishedBookingConfig(published: unknown): BookingConfig | undefined {
  if (publishedHost(published, 'booking', 'booking', true) === undefined) return undefined;
  const parsed = bookingApp.safeParse(published);
  const config = parsed.success ? parsed.data.apps.booking.config : undefined;
  return config?.ownerSaved === true ? config : undefined;
}
