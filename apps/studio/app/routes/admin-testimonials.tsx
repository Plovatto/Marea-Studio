import { adminPath } from '@marea/schema';
import type { LoaderFunctionArgs } from 'react-router';
import { Link, redirect } from 'react-router';
import { Item, ItemList, NOTE_CLASS, Pill, type PillTone } from '../admin/panel-kit.tsx';
import {
  ActionForm,
  AdminErrorBoundary,
  adminMeta,
  Confirm,
  label,
  t,
  usePageCursor,
  utcStamp,
} from '../admin/panel-ui.tsx';
import { PanelShell } from '../admin/panel-shell.tsx';
import { panelTestimonials } from '../admin/testimonials-panel.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { useLocale } from '../components/use-locale.ts';
import type { Route } from './+types/admin-testimonials.ts';

export const loader = guarded(
  'authenticated',
  async ({ params, request }: LoaderFunctionArgs, session) => {
    const page = await panelTestimonials(
      session.user.id,
      params.siteId,
      new URL(request.url).searchParams.get('antes'),
    );
    if (page.paged && page.testimonials.length === 0) {
      throw redirect(`${adminPath(page.siteId)}/depoimentos`);
    }
    return page;
  },
);

const STATUS_LABELS = {
  pending: 'testimonialPending',
  approved: 'testimonialApproved',
  refused: 'testimonialRefused',
} as const;

const STATUS_TONES = {
  pending: 'alert',
  approved: 'ok',
  refused: 'neutral',
} as const satisfies Record<keyof typeof STATUS_LABELS, PillTone>;

export const meta = adminMeta;
export const ErrorBoundary = AdminErrorBoundary;

export default function AdminTestimonials({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const { siteId, name, modules, testimonials, next, counts } = loaderData;
  const stamp = utcStamp(locale);
  const cursor = usePageCursor();
  const act = { siteId, to: '/depoimentos/acao' } as const;

  return (
    <PanelShell siteId={siteId} name={name} modules={modules}>
      <p className={NOTE_CLASS}>{t(locale, 'testimonialsNote')}</p>
      <p className="font-semibold">
        {`${t(locale, 'homeTestimonialsPending')}: ${String(counts.pending)} · ${t(locale, 'homeTestimonialsApproved')}: ${String(counts.approved)}`}
      </p>
      {testimonials.length === 0 ? (
        <p className={NOTE_CLASS}>{t(locale, 'testimonialsEmpty')}</p>
      ) : null}
      <ItemList>
        {testimonials.map((entry) => {
          const keep = { testimonialId: entry.id, ...(cursor ? { antes: cursor } : {}) };
          return (
            <Item key={entry.id}>
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <Pill tone={label(STATUS_TONES, entry.status)}>
                  {t(locale, label(STATUS_LABELS, entry.status))}
                </Pill>{' '}
                · {t(locale, 'testimonialReceived')} {stamp.format(entry.createdAt)}
              </p>
              <p className="whitespace-pre-wrap wrap-anywhere">{entry.text}</p>
              <p className="font-semibold wrap-anywhere">
                {entry.author}
                {entry.role === '' ? '' : `, ${entry.role}`}
              </p>
              <p className={NOTE_CLASS}>
                {t(locale, entry.showName ? 'testimonialNameShown' : 'testimonialNameHidden')}
              </p>
              <div className="grid gap-2">
                {entry.status === 'pending' ? (
                  <ActionForm
                    {...act}
                    fields={{ ...keep, action: 'approve' }}
                    submit="testimonialApprove"
                  />
                ) : null}
                {entry.status === 'refused' ? null : (
                  <ActionForm
                    {...act}
                    fields={{ ...keep, action: 'refuse' }}
                    submit="testimonialRefuse"
                  >
                    {entry.status === 'approved' ? (
                      <Confirm text="actConfirmRefuseLive" field="live" />
                    ) : null}
                  </ActionForm>
                )}
                <ActionForm
                  {...act}
                  fields={{ ...keep, action: 'delete' }}
                  submit="testimonialDelete"
                >
                  {entry.status === 'pending' ? (
                    <Confirm text="actConfirmDelete" />
                  ) : (
                    <Confirm text="actConfirmRefuseLive" field="live" />
                  )}
                </ActionForm>
              </div>
            </Item>
          );
        })}
      </ItemList>
      {next ? (
        <Link
          to={`${adminPath(siteId)}/depoimentos?antes=${next}`}
          className="inline-flex min-h-11 items-center font-semibold underline"
        >
          {t(locale, 'testimonialOlder')}
        </Link>
      ) : null}
    </PanelShell>
  );
}
