import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { inOwnedSite, type Context, type SiteScope } from '../context.ts';
import { siteIdSchema } from '../ids.ts';
import { appSecrets } from '../schema/index.ts';
import { getSite } from './sites.ts';

export const SECRET_ENVIRONMENTS = ['sandbox', 'production'] as const;

const appIdSchema = z.string().regex(/^[a-z][a-z0-9-]{0,31}$/);

const secretSchema = z.strictObject({
  environment: z.enum(SECRET_ENVIRONMENTS),
  ciphertext: z
    .string()
    .regex(/^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
    .max(1024),
  last4: z.string().length(4),
});

const scoped = (context: Context, siteId: string, appId: string) =>
  and(
    eq(appSecrets.siteId, siteIdSchema.parse(siteId)),
    eq(appSecrets.appId, appIdSchema.parse(appId)),
    inOwnedSite(context, siteId, appSecrets.siteId),
  );

export async function saveAppSecret(
  context: Context,
  siteId: string,
  appId: string,
  input: z.input<typeof secretSchema>,
) {
  const values = secretSchema.parse(input);
  const app = appIdSchema.parse(appId);
  await getSite(context, siteId);
  const now = context.now();
  await context.db
    .insert(appSecrets)
    .values({ siteId, appId: app, ...values, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: [appSecrets.siteId, appSecrets.appId],
      set: { ...values, updatedAt: now },
    });
}

export async function readAppSecret(context: Context, siteId: string, appId: string) {
  return context.db
    .select({
      environment: appSecrets.environment,
      ciphertext: appSecrets.ciphertext,
      last4: appSecrets.last4,
      updatedAt: appSecrets.updatedAt,
    })
    .from(appSecrets)
    .where(scoped(context, siteId, appId))
    .get();
}

export async function readSiteAppSecret(scope: SiteScope, siteId: string, appId: string) {
  return scope.db
    .select({
      environment: appSecrets.environment,
      ciphertext: appSecrets.ciphertext,
      last4: appSecrets.last4,
    })
    .from(appSecrets)
    .where(
      and(
        eq(appSecrets.siteId, siteIdSchema.parse(siteId)),
        eq(appSecrets.appId, appIdSchema.parse(appId)),
      ),
    )
    .get();
}

export async function removeAppSecret(context: Context, siteId: string, appId: string) {
  const removed = await context.db
    .delete(appSecrets)
    .where(scoped(context, siteId, appId))
    .returning({ siteId: appSecrets.siteId });
  return removed.length > 0;
}
