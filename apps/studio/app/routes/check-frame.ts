import type { LoaderFunctionArgs } from 'react-router';
import { checkFrame } from '../apps/check-frame.server.tsx';
import checkScript from '../apps/check-frame-entry.ts?worker&url';
import checkStyle from '../apps/check-frame.css?url';
import { guarded } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';

export const loader = guarded('public', ({ request, params }: LoaderFunctionArgs) =>
  checkFrame(
    request,
    params.siteId ?? '',
    { env: appEnv(), allowLocalhost: import.meta.env.MODE === 'development' },
    { script: checkScript, style: checkStyle },
  ),
);
