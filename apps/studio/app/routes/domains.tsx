import { admin, createTranslator, domains, translateError } from '@marea/i18n';
import { DOMAIN_LIMITS, LIMITS } from '@marea/schema';
import { Button, Field } from '@marea/ui';
import {
  data,
  Form,
  Link,
  redirect,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { Page } from '../components/page.tsx';
import { useLocale } from '../components/use-locale.ts';
import {
  checkDomain,
  connectDomain,
  disconnectDomain,
  domainDeps,
  domainsOverview,
  type DomainResult,
} from '../domains/domains.server.ts';
import { pageTitle } from '../lib/page-title.ts';
import { readFormUpTo, refuseLargeForm } from '../lib/read-form.ts';
import { orNotFound, ownedSiteId } from '../sites/json.server.ts';
import type { Route } from './+types/domains.ts';

const t = createTranslator(domains);
const tAdmin = createTranslator(admin);

const text = (value: FormDataEntryValue | undefined) => (typeof value === 'string' ? value : '');

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  orNotFound(() => domainsOverview(session.user.id, ownedSiteId(params.siteId))),
);

function runIntent(
  userId: string,
  siteId: string,
  fields: Record<string, FormDataEntryValue>,
): Promise<DomainResult> {
  const deps = domainDeps();
  if (fields.intent === 'connect') {
    return connectDomain(userId, deps, siteId, text(fields.hostname));
  }
  if (fields.intent === 'check') return checkDomain(userId, deps, siteId, text(fields.id));
  if (fields.intent === 'remove') return disconnectDomain(userId, deps, siteId, text(fields.id));
  return Promise.resolve({ ok: false, status: 400, error: 'request.invalid' });
}

export const action = guarded(
  'recent',
  async ({ request, params }: ActionFunctionArgs, session) => {
    const siteId = ownedSiteId(params.siteId);
    const fields = await readFormUpTo(request, LIMITS.domainFormBytes);
    if (!fields) return refuseLargeForm();
    const result = await runIntent(session.user.id, siteId, fields);
    if (result.ok) return redirect(`/editar/${siteId}/dominios`);
    return data({ error: result.error, params: result.params }, { status: result.status });
  },
);

export const meta = ({ matches }: Route.MetaArgs) =>
  pageTitle(matches, (locale) => t(locale, 'title'));

const STATE_KEYS = {
  pending: 'statePending',
  active: 'stateActive',
  error: 'stateError',
} as const;

const REASON_KEYS = { dns: 'reasonDns', ssl: 'reasonSsl', provider: 'reasonProvider' } as const;

export default function Domains({ loaderData, actionData }: Route.ComponentProps) {
  const locale = useLocale();
  const closed = !loaderData.available || loaderData.full || loaderData.siteFull;

  return (
    <Page>
      <h1 className="font-display text-2xl font-[560]">{t(locale, 'title')}</h1>
      <p>{t(locale, 'intro', { max: DOMAIN_LIMITS.perSite })}</p>
      {loaderData.available ? null : <p role="status">{t(locale, 'unavailable')}</p>}
      {loaderData.full ? <p role="status">{t(locale, 'full')}</p> : null}
      {actionData?.error ? (
        <p role="alert" data-error={actionData.error} className="font-semibold">
          {translateError(
            locale,
            actionData.error,
            'params' in actionData ? actionData.params : undefined,
          )}
        </p>
      ) : null}
      <Form method="post" reloadDocument className="grid gap-3">
        <input type="hidden" name="intent" value="connect" />
        <Field
          label={t(locale, 'hostnameLabel')}
          name="hostname"
          type="text"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={DOMAIN_LIMITS.hostnameMax}
          disabled={closed}
          required
        />
        <Button type="submit" disabled={closed}>
          {t(locale, 'connect')}
        </Button>
      </Form>
      {loaderData.domains.length === 0 ? (
        <p>{t(locale, 'none')}</p>
      ) : (
        <ul className="grid gap-4">
          {loaderData.domains.map((domain) => (
            <li key={domain.id} className="grid gap-2 wrap-anywhere" data-state={domain.state}>
              <span className="font-semibold">{domain.hostname}</span>
              <span>{t(locale, STATE_KEYS[domain.state])}</span>
              {domain.reason ? <span>{t(locale, REASON_KEYS[domain.reason])}</span> : null}
              <p>{t(locale, 'txtStep', { name: domain.challengeName, value: domain.challenge })}</p>
              {domain.state === 'active' ? null : (
                <p>
                  {t(locale, 'dnsStep', {
                    host: domain.hostname,
                    target: loaderData.cnameTarget,
                  })}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {domain.state === 'active' ? null : (
                  <Form method="post" reloadDocument>
                    <input type="hidden" name="intent" value="check" />
                    <input type="hidden" name="id" value={domain.id} />
                    <Button type="submit" variant="secondary">
                      {t(locale, 'check')}
                    </Button>
                  </Form>
                )}
                <Form method="post" reloadDocument>
                  <input type="hidden" name="intent" value="remove" />
                  <input type="hidden" name="id" value={domain.id} />
                  <Button type="submit" variant="secondary">
                    {t(locale, 'remove')}
                  </Button>
                </Form>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link to="/" className="underline">
        {tAdmin(locale, 'adminBack')}
      </Link>
    </Page>
  );
}
