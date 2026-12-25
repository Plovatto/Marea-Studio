import { dayParam, runBookingAction } from '../admin/booking-panel.server.ts';
import { moduleActionRoute } from '../admin/module-action.server.ts';

export const action = moduleActionRoute('agenda', runBookingAction, { dia: dayParam });
