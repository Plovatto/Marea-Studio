import { servePage } from '../page/serve.ts';
import type { Route } from './+types/site';

export const loader = ({ request }: Route.LoaderArgs) => servePage(request);

export const action = () => new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
