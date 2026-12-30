import {
  ensureSiteOrganization,
  INVITATION_DAILY_LIMIT,
  readMemberInvitationSite,
  readMembership,
  readTeam,
  releaseEmail,
  removeTeamMember,
  reserveEmail,
} from '@marea/db';
import { invitationEmail } from '@marea/email';
import { hasWebAddress, INVITE_ROLES, visibleText } from '@marea/schema';
import type { ErrorCode } from '@marea/i18n';
import { logFailure } from '@marea/worker-kit';
import { APIError } from 'better-auth/api';
import { z } from 'zod';
import { allowInvitation, allowInvitationFrom, allowInvitationTo } from '../ai/limits.server.ts';
import { createTeamInvitation, getAuth } from '../auth/auth.server.ts';
import { appEnv, emailSender } from '../auth/services.server.ts';
import { resolveLocale } from '../i18n/locale.server.ts';
import { contextFor } from '../sites/context.server.ts';
import { orNotFound, ownedSiteId } from '../sites/json.server.ts';

const inviteSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  role: z.enum(INVITE_ROLES),
});

const refused = (error: ErrorCode) => ({ ok: false, error }) as const;

const ADDRESSEE_CODES: Readonly<Record<string, ErrorCode>> = {
  USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: 'team.already_member',
};

const apiErrorCode = (error: unknown): ErrorCode => {
  if (!(error instanceof APIError)) throw error;
  const code = (error.body as { code?: string } | undefined)?.code ?? '';
  return ADDRESSEE_CODES[code] ?? 'team.invitation_invalid';
};

const invitationUrl = (invitationId: string) =>
  new URL(`/admin/convite/${invitationId}`, appEnv().BETTER_AUTH_URL).href;

interface Inviter {
  id: string;
  name: string;
  email: string;
}

const inviterName = (name: string) =>
  visibleText(name).trim() && !hasWebAddress(name) ? name : null;

export async function inviteToTeam(
  request: Request,
  inviter: Inviter,
  rawSiteId: string | undefined,
  input: unknown,
) {
  const siteId = ownedSiteId(rawSiteId);
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return refused('request.invalid');
  if (parsed.data.email === inviter.email.toLowerCase()) return refused('team.already_member');
  const context = contextFor(inviter.id);
  const { DB } = appEnv();
  const site = await orNotFound(async () => {
    await ensureSiteOrganization(context, siteId);
    return readMembership(DB, siteId, inviter.id);
  });
  if (site?.role !== 'owner') throw new Response(null, { status: 404 });
  if (hasWebAddress(site.name)) return refused('team.name_has_link');
  if (!(await allowInvitation(siteId))) return refused('request.rate_limited');
  if (
    !(await allowInvitationFrom(inviter.id)) ||
    !(await allowInvitationTo(inviter.id, parsed.data.email))
  )
    return refused('team.daily_limit');
  const slot = await reserveEmail(DB, {
    kind: 'invitation',
    max: INVITATION_DAILY_LIMIT,
    now: Date.now(),
  });
  if (!slot) return refused('team.daily_limit');

  let invitationId: string;
  try {
    invitationId = await createTeamInvitation(request.headers, {
      ...parsed.data,
      organizationId: siteId,
    });
  } catch (error) {
    await releaseEmail(DB, slot);
    return refused(apiErrorCode(error));
  }

  const locale = await resolveLocale(request, { id: inviter.id });
  try {
    await emailSender()({
      to: parsed.data.email,
      ...invitationEmail(locale, {
        inviter: inviterName(inviter.name),
        site: site.name,
        role: parsed.data.role,
        url: invitationUrl(invitationId),
      }),
    });
  } catch (error) {
    logFailure('invitation e-mail was not sent', error, siteId);
    await releaseEmail(DB, slot);
    await getAuth().api.cancelInvitation({ body: { invitationId }, headers: request.headers });
    return refused('team.send_failed');
  }
  return { ok: true } as const;
}

export async function cancelTeamInvitation(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
  invitationId: unknown,
) {
  const siteId = ownedSiteId(rawSiteId);
  const parsed = z.string().min(1).max(64).safeParse(invitationId);
  if (!parsed.success) return refused('request.invalid');
  const { invitations } = await orNotFound(() => readTeam(contextFor(userId), siteId));
  if (!invitations.some((item) => item.id === parsed.data)) return { ok: true } as const;
  await getAuth().api.cancelInvitation({
    body: { invitationId: parsed.data },
    headers: request.headers,
  });
  return { ok: true } as const;
}

export async function removeFromTeam(
  userId: string,
  rawSiteId: string | undefined,
  memberId: unknown,
) {
  const siteId = ownedSiteId(rawSiteId);
  const parsed = z.string().min(1).max(64).safeParse(memberId);
  if (!parsed.success) return refused('request.invalid');
  await orNotFound(() => removeTeamMember(contextFor(userId), siteId, parsed.data));
  return { ok: true } as const;
}

export async function teamOverview(userId: string, rawSiteId: string | undefined) {
  const siteId = ownedSiteId(rawSiteId);
  const team = await orNotFound(() => readTeam(contextFor(userId), siteId));
  return { siteId, ...team };
}

export async function acceptInvitation(
  request: Request,
  user: { id: string; email: string },
  invitationId: string,
) {
  const parsed = z.string().min(1).max(64).safeParse(invitationId);
  if (!parsed.success) throw new Response(null, { status: 404 });
  const joined = await readMemberInvitationSite(appEnv().DB, parsed.data, user);
  if (joined) return joined;
  const auth = getAuth();
  try {
    const found = await auth.api.getInvitation({
      query: { id: parsed.data },
      headers: request.headers,
    });
    await auth.api.acceptInvitation({
      body: { invitationId: parsed.data },
      headers: request.headers,
    });
    return found.organizationId;
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    throw new Response(null, { status: 404 });
  }
}
