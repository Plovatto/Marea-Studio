import { createSite, DbError, discardSite, isSlugFree, listSites, type Context } from '@marea/db';
import type { ErrorCode, Locale } from '@marea/i18n';
import { addressOf, hostKey, LIMITS, siteNameSchema } from '@marea/schema';
import { failure, logFailure, type Failure } from '@marea/worker-kit';
import { redirect } from 'react-router';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { resolveLocale } from '../i18n/locale.server.ts';
import { readFormUpTo } from '../lib/read-form.ts';
import { slugError } from './address.ts';
import { contextFor } from './context.server.ts';
import { defaultSite } from './default-site.ts';

const field = z.string().max(LIMITS.siteFormField);

const form = z.strictObject({ name: field, slug: field });

export interface CreateSiteState extends Failure {
  name: string;
  slug: string;
}

export const sitesOf = (userId: string) => listSites(contextFor(userId));

export async function slugProblem(userId: string, slug: string): Promise<ErrorCode | undefined> {
  const invalid = slugError(slug);
  if (invalid) return invalid;
  return (await isSlugFree(contextFor(userId), slug)) ? undefined : 'slug.taken';
}

const DB_ERRORS: Partial<Record<DbError['code'], ErrorCode>> = {
  SLUG_TAKEN: 'slug.taken',
  LIMIT_REACHED: 'site.limit_reached',
  ADDRESS_DAILY_LIMIT: 'address.daily_limit',
};

async function claimAddress(context: Context, { id, slug }: { id: string; slug: string }) {
  try {
    await appEnv().SITE_HOSTS.put(hostKey(addressOf(slug)), id);
  } catch (error) {
    await discardSite(context, id);
    throw error;
  }
}

async function create(userId: string, name: string, slug: string, locale: Locale) {
  const { MAX_SITES_PER_OWNER: maxSitesPerOwner, KV_DAILY_WRITE_LIMIT: kvDailyLimit } = appEnv();
  const context = contextFor(userId);
  const site = defaultSite(name, locale);
  try {
    const input = { name, slug, site, maxSitesPerOwner, kvDailyLimit };
    await claimAddress(context, await createSite(context, input));
    return redirect('/');
  } catch (error) {
    const code = error instanceof DbError ? DB_ERRORS[error.code] : undefined;
    if (!code) logFailure('site creation failed', error, userId);
    const status = code ? 409 : 500;
    const params = code === 'site.limit_reached' ? { params: { max: maxSitesPerOwner } } : {};
    return failure(status, { error: code ?? 'error.unexpected', ...params, name, slug });
  }
}

const invalidForm = (status: number) =>
  failure(status, { error: 'request.invalid' as const, name: '', slug: '' });

export async function createFromForm(request: Request, userId: string) {
  const fields = await readFormUpTo(request, LIMITS.siteFormBytes);
  if (!fields) return invalidForm(413);
  const parsed = form.safeParse(fields);
  if (!parsed.success) return invalidForm(400);
  const { name, slug } = parsed.data;
  const validName = siteNameSchema.safeParse(name);
  const invalid = validName.success ? slugError(slug) : 'name.invalid';
  if (!validName.success || invalid) {
    return failure(400, { error: invalid ?? 'name.invalid', name, slug });
  }
  const locale = await resolveLocale(request, { id: userId });
  return create(userId, validName.data, slug, locale);
}
