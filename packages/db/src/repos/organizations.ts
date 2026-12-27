import { and, desc, eq, ne } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import type { Context } from '../context.ts';
import { uuidv7 } from '../ids.ts';
import { invitation, member, organization, user } from '../schema/index.ts';
import { forgetAssistantNotice } from './panel-assistant.ts';
import { getSite } from './sites.ts';

export async function ensureSiteOrganization(context: Context, siteId: string) {
  const site = await getSite(context, siteId);
  const now = context.now();
  const createdAt = new Date(now);
  await context.db.batch([
    context.db
      .insert(organization)
      .values({ id: site.id, name: site.name, slug: site.id, createdAt })
      .onConflictDoUpdate({ target: organization.id, set: { name: site.name } }),
    context.db
      .insert(member)
      .values({
        id: uuidv7(now),
        organizationId: site.id,
        userId: context.userId,
        role: 'owner',
        createdAt,
      })
      .onConflictDoNothing(),
  ]);
  return site.id;
}

export async function readMembership(d1: D1Database, siteId: string, userId: string) {
  const row = await drizzle(d1)
    .select({ role: member.role, name: organization.name })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(and(eq(member.organizationId, siteId), eq(member.userId, userId)))
    .get();
  return row ?? null;
}

export async function listMemberships(d1: D1Database, userId: string) {
  return drizzle(d1)
    .select({ siteId: organization.id, name: organization.name, role: member.role })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(eq(member.userId, userId))
    .orderBy(organization.name);
}

export async function readTeam(context: Context, siteId: string) {
  await getSite(context, siteId);
  const members = await context.db
    .select({ id: member.id, role: member.role, name: user.name, email: user.email })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.organizationId, siteId))
    .orderBy(desc(eq(member.role, 'owner')), member.createdAt, member.id);
  const invitations = await context.db
    .select({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
    })
    .from(invitation)
    .where(and(eq(invitation.organizationId, siteId), eq(invitation.status, 'pending')))
    .orderBy(invitation.createdAt);
  return { members, invitations };
}

export async function removeTeamMember(context: Context, siteId: string, memberId: string) {
  await getSite(context, siteId);
  const removed = await context.db
    .delete(member)
    .where(
      and(eq(member.organizationId, siteId), eq(member.id, memberId), ne(member.role, 'owner')),
    )
    .returning({ id: member.id, userId: member.userId });
  const [gone] = removed;
  if (gone) await forgetAssistantNotice(context, siteId, gone.userId);
  return removed.length > 0;
}

export async function readMemberInvitationSite(
  d1: D1Database,
  invitationId: string,
  user: { id: string; email: string },
) {
  const row = await drizzle(d1)
    .select({ siteId: invitation.organizationId })
    .from(invitation)
    .innerJoin(
      member,
      and(eq(member.organizationId, invitation.organizationId), eq(member.userId, user.id)),
    )
    .where(and(eq(invitation.id, invitationId), eq(invitation.email, user.email.toLowerCase())))
    .get();
  return row?.siteId ?? null;
}
