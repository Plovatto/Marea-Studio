import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { user } from './users.ts';

export const aiUserKey = sqliteTable(
  'ai_user_key',
  {
    userId: text('user_id')
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    ciphertext: text('ciphertext').notNull(),
    last4: text('last4').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    check('ai_user_key_last4_check', sql`length(${table.last4}) = 4`),
    check('ai_user_key_cipher_check', sql`${table.ciphertext} glob 'v1.*.*'`),
  ],
);

export const aiKeyInvite = sqliteTable('ai_key_invite', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  seenAt: integer('seen_at').notNull(),
});
