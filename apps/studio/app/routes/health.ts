import { health } from '@marea/worker-kit';
import { guarded } from '../auth/guard.server.ts';

export const loader = guarded('public', health);
