import { integer, text } from 'drizzle-orm/sqlite-core';

export const sealedSecretColumns = () => ({
  ciphertext: text('ciphertext').notNull(),
  last4: text('last4').notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});
