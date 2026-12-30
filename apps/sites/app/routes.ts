import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  route('_health', 'routes/health.ts'),
  route('_img/:file', 'routes/image.ts'),
  route('_img/s/:file', 'routes/small-image.ts'),
  index('routes/site.ts', { id: 'home' }),
  route('*', 'routes/site.ts'),
] satisfies RouteConfig;
