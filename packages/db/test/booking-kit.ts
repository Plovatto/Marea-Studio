import { bookingCells, type BookingStatus } from '@marea/schema';
import { DB, request, rowId } from './setup.ts';

const HOUR = 60 * 60 * 1000;
const QUARTER = 15 * 60 * 1000;

export const SEED_NOW = Math.floor(Date.UTC(2026, 5, 10, 12) / QUARTER) * QUARTER;

interface BookingSeed {
  status?: BookingStatus;
  start?: number;
  createdAt?: number;
  minutes?: number;
  name?: string;
}

export async function seedBooking(
  siteId: string,
  index: number,
  {
    status = 'pending',
    start = SEED_NOW + 5 * HOUR,
    createdAt = SEED_NOW - HOUR,
    minutes = 60,
    name = `Guest ${String(index)}`,
  }: BookingSeed = {},
) {
  const id = rowId(index);
  const holds = status === 'pending' || status === 'confirmed';
  const insert = DB.prepare(
    `insert into bookings (id, site_id, request_id, service_id, service_name, minutes, start_at, status, name, phone, email, created_at, updated_at)
     values (?, ?, ?, 'service001a', 'Consulta', ?, ?, ?, ?, '+55 11 91234-5678', '', ?, ?)`,
  ).bind(id, siteId, request(index), minutes, start, status, name, createdAt, createdAt);
  const cells = holds ? bookingCells(start, minutes) : [];
  const slots = cells.map((cell) =>
    DB.prepare('insert into booking_slots (site_id, time, booking_id) values (?, ?, ?)').bind(
      siteId,
      cell,
      id,
    ),
  );
  await DB.batch([insert, ...slots]);
  return id;
}
