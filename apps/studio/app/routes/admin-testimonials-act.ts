import { moduleActionRoute } from '../admin/module-action.server.ts';
import { runTestimonialAction } from '../admin/testimonials-panel.server.ts';

export const action = moduleActionRoute('depoimentos', runTestimonialAction);
