import { runMailingAction } from '../admin/mailing-panel.server.ts';
import { moduleActionRoute } from '../admin/module-action.server.ts';

export const action = moduleActionRoute('lista', runMailingAction, undefined, 'recent');
