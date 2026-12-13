import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  route('_health', 'routes/health.ts'),
  route('_fonts.css', 'routes/fonts.ts'),
  index('routes/site.ts', { id: 'home' }),
  route('*', 'routes/site.ts'),
] satisfies RouteConfig;
