import { text } from 'drizzle-orm/sqlite-core';
import { sites } from './sites.ts';

export const siteReference = () =>
  text('site_id')
    .notNull()
    .references(() => sites.id, { onDelete: 'cascade' });
