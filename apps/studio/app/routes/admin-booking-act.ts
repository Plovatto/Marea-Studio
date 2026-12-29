import { dayParam, runBookingAction } from '../admin/booking-panel.server.ts';
import { isAnyOf, moduleActionRoute } from '../admin/module-action.server.ts';

export const action = moduleActionRoute(
  'agenda',
  runBookingAction,
  { dia: dayParam },
  'authenticated',
  isAnyOf('decline', 'cancel'),
);
