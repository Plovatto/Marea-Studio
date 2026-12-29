import { z } from 'zod';
import { postJson, type PostFailure } from '../../lib/post-json.ts';
import type { Purpose } from '../../lib/purpose.ts';

const startAnswerSchema = z.object({ siteId: z.string().min(1) });

export type StartResult = { type: 'created' } | PostFailure;

export type Start = (
  requestId: string,
  description: string,
  replace: boolean,
  purpose: Purpose,
) => Promise<StartResult>;

export const newRequestId = () => crypto.randomUUID().replaceAll('-', '');

export const sendStart =
  (url: string): Start =>
  async (requestId, description, replace, { goals, vibe }) => {
    const result = await postJson(
      url,
      {
        requestId,
        description,
        ...(goals.length > 0 && { goals }),
        ...(vibe !== undefined && { vibe }),
        ...(replace && { replace: true }),
      },
      startAnswerSchema,
    );
    return result.type === 'ok' ? { type: 'created' } : result;
  };
