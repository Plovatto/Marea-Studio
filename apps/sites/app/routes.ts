import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  route('_health', 'routes/health.ts'),
  route('_fonts.css', 'routes/fonts.ts'),
  route('_img/:file', 'routes/image.ts'),
  route('_apps/plans/subscribe', 'routes/plans-subscribe.ts'),
  route('_apps/plans/webhook/:siteId', 'routes/plans-webhook.ts'),
  index('routes/site.ts', { id: 'home' }),
  route('*', 'routes/site.ts'),
] satisfies RouteConfig;
