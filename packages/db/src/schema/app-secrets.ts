import { sql } from 'drizzle-orm';
import { check, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { sealedSecretColumns } from './sealed-secret.ts';
import { siteReference } from './site-reference.ts';

export const appSecrets = sqliteTable(
  'app_secrets',
  {
    siteId: siteReference(),
    appId: text('app_id').notNull(),
    environment: text('environment').notNull(),
    ...sealedSecretColumns(),
  },
  (table) => [
    primaryKey({ columns: [table.siteId, table.appId] }),
    check('app_secrets_last4_check', sql`length(${table.last4}) = 4`),
    check('app_secrets_cipher_check', sql`${table.ciphertext} glob 'v1.*.*'`),
    check('app_secrets_env_check', sql`${table.environment} in ('sandbox', 'production')`),
    check('app_secrets_app_check', sql`length(${table.appId}) between 1 and 32`),
  ],
);
