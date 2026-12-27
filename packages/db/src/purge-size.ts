import { z } from 'zod';

const MAX_PURGE_BATCH = 500;

export const purgeSizeSchema = z.int().min(1).max(MAX_PURGE_BATCH);
