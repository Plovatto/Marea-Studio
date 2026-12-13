import { createSite, DbError, isSlugFree, listSites, openContext } from '@marea/db';
import type { ErrorCode, Locale } from '@marea/i18n';
import { siteNameSchema } from '@marea/schema';
import { failure, type Failure } from '@marea/worker-kit';
import { redirect } from 'react-router';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { resolveLocale } from '../i18n/locale.server.ts';
import { slugError } from './address.ts';
import { defaultSite } from './default-site.ts';

const form = z.strictObject({ name: z.string().max(500), slug: z.string().max(500) });

export interface CreateSiteState extends Failure {
  name: string;
  slug: string;
}

const contextFor = (userId: string) => openContext({ d1: appEnv().DB, userId });

export const sitesOf = (userId: string) => listSites(contextFor(userId));

export async function slugProblem(userId: string, slug: string): Promise<ErrorCode | undefined> {
  const invalid = slugError(slug);
  if (invalid) return invalid;
  return (await isSlugFree(contextFor(userId), slug)) ? undefined : 'slug.taken';
}

const DB_ERRORS: Partial<Record<DbError['code'], ErrorCode>> = {
  SLUG_TAKEN: 'slug.taken',
  LIMIT_REACHED: 'site.limit_reached',
};

async function create(userId: string, name: string, slug: string, locale: Locale) {
  const maxSitesPerOwner = appEnv().MAX_SITES_PER_OWNER;
  const site = defaultSite(name, locale);
  try {
    await createSite(contextFor(userId), { name, slug, site, maxSitesPerOwner });
    return redirect('/');
  } catch (error) {
    const code = error instanceof DbError ? DB_ERRORS[error.code] : undefined;
    if (!code) console.error('site creation failed');
    const status = code ? 409 : 500;
    const params = code === 'site.limit_reached' ? { params: { max: maxSitesPerOwner } } : {};
    return failure(status, { error: code ?? 'error.unexpected', ...params, name, slug });
  }
}

export async function createFromForm(request: Request, userId: string) {
  const parsed = form.safeParse(Object.fromEntries(await request.formData()));
  if (!parsed.success) {
    return failure(400, { error: 'request.invalid' as const, name: '', slug: '' });
  }
  const { name, slug } = parsed.data;
  const validName = siteNameSchema.safeParse(name);
  const invalid = validName.success ? slugError(slug) : 'name.invalid';
  if (!validName.success || invalid) {
    return failure(400, { error: invalid ?? 'name.invalid', name, slug });
  }
  const locale = await resolveLocale(request, { id: userId });
  return create(userId, validName.data, slug, locale);
}
