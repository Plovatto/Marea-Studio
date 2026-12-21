import { paragraphSchema } from '@marea/schema';

export const MESSAGE_MIN = 3;
export const MESSAGE_MAX = 500;

export const messageSchema = paragraphSchema(MESSAGE_MIN, MESSAGE_MAX);
