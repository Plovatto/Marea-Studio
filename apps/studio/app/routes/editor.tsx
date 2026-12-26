import { mareEngineFrom, MareLoader } from '@marea/blocks';
import { blocksStylesUrl } from '@marea/blocks/assets';
import { createTranslator, studio, translateError } from '@marea/i18n';
import { useEffect, useMemo, useState } from 'react';
import {
  isRouteErrorResponse,
  Link,
  useNavigate,
  useRouteError,
  type LoaderFunctionArgs,
} from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { Page } from '../components/page.tsx';
import { useLocale } from '../components/use-locale.ts';
import { useUiThemeChoice } from '../components/use-ui-theme.ts';
import {
  Editor,
  sendAssist,
  sendDelete,
  sendDraft,
  sendImage,
  sendPublish,
  sendUnpublish,
  uploadWith,
} from '../features/editor/index.ts';
import { pageTitle } from '../lib/page-title.ts';
import { keepOnSamePage } from '../lib/same-page.ts';
import { loadEditor } from '../sites/draft.server.ts';
import type { Route } from './+types/editor.ts';

const t = createTranslator(studio);

export const meta = ({ matches }: Route.MetaArgs) =>
  pageTitle(matches, (locale) => t(locale, 'titleEditor'));

export const links = () => [
  { rel: 'stylesheet', href: blocksStylesUrl },
  { rel: 'stylesheet', href: '/fontes.css' },
];

const loadMare = () => import('@marea/blocks/mare-library').then(mareEngineFrom);

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  loadEditor(session.user.id, params.siteId),
);

export const shouldRevalidate = keepOnSamePage;

export function ErrorBoundary() {
  const error = useRouteError();
  const locale = useLocale();
  const outdated = isRouteErrorResponse(error) && error.status === 409;
  return (
    <Page>
      <p role="alert">
        {translateError(locale, outdated ? 'site.update_required' : 'error.unexpected')}
      </p>
      <Link to="/" className="underline">
        {t(locale, 'mySites')}
      </Link>
    </Page>
  );
}

export default function EditSite({ loaderData }: Route.ComponentProps) {
  const locale = useLocale();
  const navigate = useNavigate();
  const uiTheme = useUiThemeChoice();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  const upload = useMemo(
    () => uploadWith(sendImage(`/editar/${loaderData.id}/imagens`)),
    [loaderData.id],
  );
  if (!mounted) {
    return (
      <Page>
        <p role="status">{t(locale, 'editorLoading')}</p>
      </Page>
    );
  }
  const { id, name, site, rev, address, publication, aiUsage, aiKeyConnected } = loaderData;
  return (
    <MareLoader value={loadMare}>
      <Editor
        key={id}
        locale={locale}
        uiTheme={uiTheme}
        name={name}
        site={site}
        rev={rev}
        send={sendDraft(`/editar/${id}/rascunho`)}
        address={address}
        publication={publication}
        aiUsage={aiUsage}
        aiKeyConnected={aiKeyConnected}
        siteId={id}
        assist={sendAssist(`/editar/${id}/assistente`)}
        publish={sendPublish(`/editar/${id}/publicar`)}
        unpublish={sendUnpublish(`/editar/${id}/despublicar`)}
        deleteSite={sendDelete(`/editar/${id}/apagar`)}
        onDeleted={() => void navigate('/')}
        upload={upload}
        imageRoot={`/editar/${id}/imagens/`}
        imageOrigin={loaderData.imageOrigin}
      />
    </MareLoader>
  );
}
