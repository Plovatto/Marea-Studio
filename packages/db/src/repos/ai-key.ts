import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Context } from '../context.ts';
import { aiKeyInvite, aiUserKey } from '../schema/index.ts';

const keySchema = z.strictObject({
  ciphertext: z
    .string()
    .regex(/^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
    .max(512),
  last4: z.string().length(4),
});

export async function saveAiKey(context: Context, input: z.input<typeof keySchema>) {
  const { ciphertext, last4 } = keySchema.parse(input);
  const now = context.now();
  await context.db
    .insert(aiUserKey)
    .values({ userId: context.userId, ciphertext, last4, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: aiUserKey.userId,
      set: { ciphertext, last4, updatedAt: now },
    });
}

export async function readAiKey(context: Context) {
  return context.db
    .select({
      ciphertext: aiUserKey.ciphertext,
      last4: aiUserKey.last4,
      updatedAt: aiUserKey.updatedAt,
    })
    .from(aiUserKey)
    .where(eq(aiUserKey.userId, context.userId))
    .get();
}

export async function removeAiKey(context: Context) {
  const removed = await context.db
    .delete(aiUserKey)
    .where(eq(aiUserKey.userId, context.userId))
    .returning({ userId: aiUserKey.userId });
  return removed.length > 0;
}

export async function hasSeenKeyInvite(context: Context) {
  const row = await context.db
    .select({ seenAt: aiKeyInvite.seenAt })
    .from(aiKeyInvite)
    .where(eq(aiKeyInvite.userId, context.userId))
    .get();
  return row !== undefined;
}

export async function markKeyInviteSeen(context: Context) {
  await context.db
    .insert(aiKeyInvite)
    .values({ userId: context.userId, seenAt: context.now() })
    .onConflictDoNothing();
}
