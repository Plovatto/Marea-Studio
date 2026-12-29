import { runMessageAction } from '../admin/messages-panel.server.ts';
import { isAnyOf, moduleActionRoute } from '../admin/module-action.server.ts';

export const action = moduleActionRoute(
  'mensagens',
  runMessageAction,
  undefined,
  'authenticated',
  isAnyOf('delete'),
);
