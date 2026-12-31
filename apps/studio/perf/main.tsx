import { mareEngineFrom, MareLoader } from '@marea/blocks';
import { blocksStylesUrl } from '@marea/blocks/assets';
import { provideAllSiteMessages } from '@marea/i18n/site';
import { themeUrl } from '@marea/ui/assets';
import { createRoot } from 'react-dom/client';
import { Editor } from '../app/features/editor/index.ts';
import { perfSite } from './site.ts';

provideAllSiteMessages();

const loadMare = () => import('@marea/blocks/mare-library').then(mareEngineFrom);
const refused = { type: 'refused', error: 'error.unexpected' } as const;

const root = document.getElementById('root');
if (!root) throw new Error('missing root');

createRoot(root).render(
  <MareLoader value={loadMare}>
    <link rel="stylesheet" href={themeUrl} precedence="default" />
    <link rel="stylesheet" href={blocksStylesUrl} precedence="default" />
    <Editor
      locale="en"
      uiTheme={null}
      name="Typing benchmark"
      site={perfSite()}
      rev={1}
      send={(_site, rev) => Promise.resolve({ type: 'saved', rev: rev + 1 })}
      address="benchmark.plovatto.dev"
      publication="never"
      aiUsage={{ used: 0, quota: 10 }}
      aiKeyConnected={false}
      siteId="benchmark"
      assist={() => Promise.resolve(refused)}
      publish={() => Promise.resolve(refused)}
      unpublish={() => Promise.resolve(refused)}
      deleteSite={() => Promise.resolve(refused)}
      onDeleted={() => undefined}
      upload={() => Promise.resolve(refused)}
      imageRoot="/"
      imageOrigin=""
    />
  </MareLoader>,
);
