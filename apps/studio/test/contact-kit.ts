import { publishedKey } from '@marea/schema';
import { env } from 'cloudflare:workers';
import { DB } from './setup.ts';

const BUCKET = (env as unknown as { BUCKET: R2Bucket }).BUCKET;

export const NAME_FIELD = 'field000001';
export const NOTE_FIELD = 'field000002';

export const publishedContact = (enabled = true) =>
  JSON.stringify({
    apps: { contact_form: { enabled, config: { sectionId: 'contactsec1', notify: true } } },
    sections: [
      {
        id: 'contactsec1',
        type: 'contact',
        hidden: false,
        hide: {},
        items: [
          { id: NAME_FIELD, label: 'Your name', type: 'name', required: true },
          { id: NOTE_FIELD, label: 'Your note', type: 'long_text', required: false },
        ],
      },
    ],
  });

export const publish = (siteId: string, json = publishedContact()) =>
  BUCKET.put(publishedKey(siteId), json);

export const messageId = (index: number, time = 1_000_000) => {
  const hex = time.toString(16).padStart(12, '0');
  return `${hex.slice(0, 8)}-${hex.slice(8)}-7000-8000-${String(index).padStart(12, '0')}`;
};

export const seedMessage = (
  siteId: string,
  index: number,
  {
    time = 1_000_000,
    status = 'new',
    answers = { [NAME_FIELD]: 'Ana', [NOTE_FIELD]: 'Hello' },
  }: { time?: number; status?: string; answers?: Record<string, string> } = {},
) =>
  DB.prepare(
    `insert into form_messages (id, site_id, request_id, status, answers, size, created_at, updated_at)
     values (?, ?, ?, ?, ?, 10, ?, ?)`,
  )
    .bind(
      messageId(index, time),
      siteId,
      `request-${String(index).padStart(8, '0')}`,
      status,
      JSON.stringify(answers),
      time,
      time,
    )
    .run();

export const messageStatuses = async (siteId?: string) =>
  (
    await DB.prepare(
      `select id, status from form_messages ${siteId ? 'where site_id = ?' : ''} order by id`,
    )
      .bind(...(siteId ? [siteId] : []))
      .all<{ id: string; status: string }>()
  ).results;
