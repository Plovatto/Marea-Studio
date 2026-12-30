import { ERROR_CODES } from '@marea/i18n';
import { LANGUAGES, translationsSchema } from '@marea/schema';
import { z } from 'zod';
import { postJson, type PostFailure } from '../../../lib/post-json.ts';

export type Publication = 'never' | 'changed' | 'published';

const languageStatus = z.object({
  state: z.enum(['public', 'offline', 'pending']),
  reason: z.enum(ERROR_CODES).catch('error.unexpected').optional(),
  done: z.int().min(0),
  total: z.int().min(0),
});

const translatedSchema = z.object({
  rev: z.int().positive(),
  languages: z.partialRecord(z.enum(LANGUAGES), languageStatus),
  translations: translationsSchema.optional(),
});

const publishedSchema = z.looseObject({ published: z.literal(true) });
const unpublishedSchema = z.object({ unpublished: z.literal(true) });
const deletedSchema = z.object({ deleted: z.boolean() });

export type Translated = z.infer<typeof translatedSchema>;

export type PublishResult = { type: 'published'; translated?: Translated } | PostFailure;

export type Publish = (rev: number) => Promise<PublishResult>;

type UnpublishResult = PostFailure | { type: 'unpublished' };

export type Unpublish = () => Promise<UnpublishResult>;

type DeleteResult = PostFailure | { type: 'deleted' };

export type DeleteSite = (
  confirmation: string,
  acknowledgeSubscribers: boolean,
) => Promise<DeleteResult>;

const DELETE_ATTEMPTS = 4;

async function post(
  url: string,
  payload: object,
  answer: z.ZodType,
): Promise<PostFailure | { type: 'ok'; unfinished: boolean }> {
  const result = await postJson(url, payload, answer);
  return result.type === 'ok' ? { type: 'ok', unfinished: result.status === 202 } : result;
}

export const sendPublish =
  (url: string): Publish =>
  async (rev) => {
    const result = await postJson(url, { rev }, publishedSchema);
    if (result.type !== 'ok') return result;
    const translated = translatedSchema.safeParse(result.body);
    return translated.success
      ? { type: 'published', translated: translated.data }
      : { type: 'published' };
  };

export const sendUnpublish =
  (url: string): Unpublish =>
  async () => {
    const result = await post(url, {}, unpublishedSchema);
    return result.type === 'ok' ? { type: 'unpublished' } : result;
  };

export const sendDelete =
  (url: string): DeleteSite =>
  async (confirm, acknowledgeSubscribers) => {
    for (let attempt = 0; attempt < DELETE_ATTEMPTS; attempt += 1) {
      const result = await post(url, { confirm, acknowledgeSubscribers }, deletedSchema);
      if (result.type !== 'ok') return result;
      if (!result.unfinished) return { type: 'deleted' };
    }
    return { type: 'refused', error: 'delete.incomplete' };
  };
