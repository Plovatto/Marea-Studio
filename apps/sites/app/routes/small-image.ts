import { serveImage } from '../page/image.ts';
import type { Route } from './+types/small-image';

export { action } from './site.ts';

export const loader = ({ request, params }: Route.LoaderArgs) =>
  serveImage(request, params.file, true);
