import { admin, createTranslator, studio, translateError } from '@marea/i18n';
import { adminPath, INVITE_ROLES, LIMITS } from '@marea/schema';
import { Button, Field } from '@marea/ui';
import {
  data,
  Form,
  Link,
  redirect,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import {
  cancelTeamInvitation,
  inviteToTeam,
  removeFromTeam,
  teamOverview,
} from '../admin/team.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { Page } from '../components/page.tsx';
import { useLocale } from '../components/use-locale.ts';
import { ownedSiteId } from '../sites/json.server.ts';
import { pageTitle } from '../lib/page-title.ts';
import { readFormUpTo, refuseLargeForm } from '../lib/read-form.ts';
import type { Route } from './+types/team.ts';

const t = createTranslator(admin);
const tStudio = createTranslator(studio);

const ROLE_LABELS = {
  owner: 'roleOwner',
  equipe: 'roleEquipe',
  financeiro: 'roleFinanceiro',
} as const;

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  teamOverview(session.user.id, params.siteId),
);

type Fields = Record<string, FormDataEntryValue>;

function runIntent(
  request: Request,
  user: Parameters<typeof inviteToTeam>[1],
  siteId: string | undefined,
  fields: Fields,
) {
  if (fields.intent === 'cancel') return cancelTeamInvitation(request, user.id, siteId, fields.id);
  if (fields.intent === 'remove') return removeFromTeam(user.id, siteId, fields.id);
  return inviteToTeam(request, user, siteId, { email: fields.email, role: fields.role });
}

export const action = guarded(
  'authenticated',
  async ({ request, params }: ActionFunctionArgs, session) => {
    const fields = await readFormUpTo(request, LIMITS.teamFormBytes);
    if (!fields) return refuseLargeForm();
    const back = `/editar/${ownedSiteId(params.siteId)}/equipe`;
    const result = await runIntent(request, session.user, params.siteId, fields);
    if (result.ok) return redirect(back);
    return data(
      { error: result.error },
      { status: result.error === 'request.rate_limited' ? 429 : 400 },
    );
  },
);

export const meta = ({ matches }: Route.MetaArgs) =>
  pageTitle(matches, (locale) => tStudio(locale, 'titleTeam'));

export default function Team({ loaderData, actionData }: Route.ComponentProps) {
  const locale = useLocale();
  const label = (role: string | null) => t(locale, ROLE_LABELS[role as keyof typeof ROLE_LABELS]);

  return (
    <Page>
      <h1 className="font-display text-2xl font-[560]">{t(locale, 'teamTitle')}</h1>
      <p>{t(locale, 'teamIntro')}</p>
      {actionData?.error ? (
        <p role="alert" data-error={actionData.error} className="font-semibold">
          {translateError(locale, actionData.error)}
        </p>
      ) : null}
      <Form method="post" reloadDocument className="grid gap-3">
        <Field
          label={t(locale, 'teamEmailLabel')}
          name="email"
          type="email"
          autoComplete="off"
          maxLength={254}
          required
        />
        <label className="grid gap-1">
          {t(locale, 'teamRoleLabel')}
          <select name="role" className="rounded border border-line p-2">
            {INVITE_ROLES.map((role) => (
              <option key={role} value={role}>
                {label(role)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">{t(locale, 'teamInviteButton')}</Button>
      </Form>
      <section className="grid gap-2">
        <h2 className="font-display text-xl font-[560]">{t(locale, 'teamMembersTitle')}</h2>
        <ul className="grid gap-2">
          {loaderData.members.map((person) => (
            <li key={person.id} className="grid gap-1 wrap-anywhere">
              <span>
                {person.name} ({person.email}), {label(person.role)}
              </span>
              {person.role === 'owner' ? null : (
                <Form method="post" reloadDocument>
                  <input type="hidden" name="intent" value="remove" />
                  <input type="hidden" name="id" value={person.id} />
                  <Button type="submit" variant="secondary">
                    {t(locale, 'teamRemove')}
                  </Button>
                </Form>
              )}
            </li>
          ))}
        </ul>
      </section>
      {loaderData.invitations.length === 0 ? null : (
        <section className="grid gap-2">
          <h2 className="font-display text-xl font-[560]">{t(locale, 'teamPendingTitle')}</h2>
          <ul className="grid gap-2">
            {loaderData.invitations.map((invite) => (
              <li key={invite.id} className="grid gap-1 wrap-anywhere">
                <span>
                  {invite.email}, {label(invite.role)}
                </span>
                <Form method="post" reloadDocument>
                  <input type="hidden" name="intent" value="cancel" />
                  <input type="hidden" name="id" value={invite.id} />
                  <Button type="submit" variant="secondary">
                    {t(locale, 'teamCancel')}
                  </Button>
                </Form>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link to={adminPath(loaderData.siteId)} className="underline">
        {t(locale, 'teamOpenPanel')}
      </Link>
    </Page>
  );
}
