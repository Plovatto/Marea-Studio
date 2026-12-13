import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('entrar', 'routes/sign-in.tsx'),
  route('sair', 'routes/sign-out.ts'),
  route('idioma', 'routes/language.ts'),
  route('endereco', 'routes/address.ts'),
  route('api/auth/callback/google', 'routes/google-callback.ts'),
  route('_health', 'routes/health.ts'),
] satisfies RouteConfig;
