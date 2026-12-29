import { isAnyOf, moduleActionRoute } from '../admin/module-action.server.ts';
import { runTestimonialAction } from '../admin/testimonials-panel.server.ts';

const deletes = isAnyOf('delete');

export const action = moduleActionRoute(
  'depoimentos',
  runTestimonialAction,
  undefined,
  'authenticated',
  (fields) => deletes(fields) || (isAnyOf('refuse')(fields) && fields.live === 'yes'),
);
