import { INVITE_ROLES, MEMBER_ROLES } from '@marea/schema';
import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sites } from './sites.ts';
import { user } from './users.ts';

export const INVITATION_STATUSES = ['pending', 'accepted', 'rejected', 'canceled'] as const;
export const EMAIL_KINDS = ['login_code', 'invitation'] as const;

const moment = (name: string) => integer(name, { mode: 'timestamp_ms' });

const inList = (values: readonly string[]) =>
  sql.raw(values.map((value) => `'${value}'`).join(', '));

export const organization = sqliteTable(
  'organization',
  {
    id: text('id')
      .primaryKey()
      .references(() => sites.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    logo: text('logo'),
    metadata: text('metadata'),
    createdAt: moment('created_at').notNull(),
  },
  (table) => [check('organization_slug_check', sql`${table.slug} = ${table.id}`)],
);

export const member = sqliteTable(
  'member',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('equipe'),
    createdAt: moment('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('member_org_user_unique').on(table.organizationId, table.userId),
    index('member_user_idx').on(table.userId),
    check('member_role_check', sql`${table.role} in (${inList(MEMBER_ROLES)})`),
  ],
);

export const invitation = sqliteTable(
  'invitation',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: text('role'),
    status: text('status').notNull().default('pending'),
    expiresAt: moment('expires_at').notNull(),
    createdAt: moment('created_at').notNull(),
    inviterId: text('inviter_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [
    uniqueIndex('invitation_pending_unique')
      .on(table.organizationId, table.email)
      .where(sql`${table.status} = 'pending'`),
    index('invitation_email_idx').on(table.email),
    check('invitation_status_check', sql`${table.status} in (${inList(INVITATION_STATUSES)})`),
    check('invitation_role_check', sql`${table.role} in (${inList(INVITE_ROLES)})`),
  ],
);

export const emailLog = sqliteTable(
  'email_log',
  {
    id: text('id').primaryKey(),
    kind: text('kind', { enum: EMAIL_KINDS }).notNull(),
    sentAt: moment('sent_at').notNull(),
  },
  (table) => [
    index('email_log_sent_idx').on(table.sentAt),
    check('email_log_kind_check', sql`${table.kind} in (${inList(EMAIL_KINDS)})`),
  ],
);
