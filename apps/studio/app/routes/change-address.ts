import { type ActionFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { changeAddressFromRequest } from '../sites/change-address.server.ts';

export const action = guarded('recent', ({ request, params }: ActionFunctionArgs, session) =>
  changeAddressFromRequest(request, session.user.id, params.siteId),
);
