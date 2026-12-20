import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('entrar', 'routes/sign-in.tsx'),
  route('sair', 'routes/sign-out.ts'),
  route('idioma', 'routes/language.ts'),
  route('endereco', 'routes/address.ts'),
  route('ia/chave', 'routes/ai-key.tsx'),
  route('ia/convite', 'routes/ai-key-invite.ts'),
  route('renomear/:siteId', 'routes/rename.ts'),
  route('editar/:siteId', 'routes/editor.tsx'),
  route('editar/:siteId/rascunho', 'routes/draft.ts'),
  route('editar/:siteId/publicar', 'routes/publish.ts'),
  route('editar/:siteId/despublicar', 'routes/unpublish.ts'),
  route('editar/:siteId/apagar', 'routes/delete.ts'),
  route('editar/:siteId/imagens', 'routes/images.ts'),
  route('editar/:siteId/imagens/:file', 'routes/image.ts'),
  route('editar/:siteId/endereco', 'routes/change-address.ts'),
  route('api/auth/callback/google', 'routes/google-callback.ts'),
  route('fontes.css', 'routes/fonts.ts'),
  route('_health', 'routes/health.ts'),
] satisfies RouteConfig;
