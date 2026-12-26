const feature = '^apps/[^/]+/app/features/';

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true, pathNot: '^(cloudflare|virtual):|^[.]/[+]types/' },
    },
    {
      name: 'no-orphans',
      severity: 'error',
      from: {
        orphan: true,
        pathNot: [
          '(^|/)[.][^/]+[.](c|m)?(j|t)s$',
          '[.]d[.]ts$',
          '(^|/)[^/]+[.]config[.](c|m)?(j|t)s$',
          '[.](test|spec)[.]tsx?$',
          '^e2e/support/warm-up[.]ts$',
          '^apps/[^/]+/(app/(root|routes|entry[.](client|server))|workers/app)[.]tsx?$',
          '^apps/[^/]+/app/routes/',
        ],
      },
      to: {},
    },
    {
      name: 'packages-not-to-apps',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^apps/' },
    },
    {
      name: 'blocks-isolated',
      severity: 'error',
      from: { path: '^packages/blocks/' },
      to: { path: '^packages/(db|ai|crypto)/|^@marea/(db|ai|crypto)(/|$)' },
    },
    {
      name: 'blocks-never-import-effects',
      severity: 'error',
      from: { path: '^packages/blocks/src/' },
      to: { path: '^packages/effects/|^@marea/effects(/|$)' },
    },
    {
      name: 'puck-only-through-adapter',
      severity: 'error',
      from: { pathNot: '^apps/studio/app/editor/puck-adapter/' },
      to: { path: '(^|/)@puckeditor/' },
    },
    {
      name: 'feature-only-through-index',
      severity: 'error',
      from: { path: `(${feature}[^/]+)/` },
      to: { path: feature, pathNot: ['^$1/', `${feature}[^/]+/index[.]tsx?$`] },
    },
    {
      name: 'outside-only-through-feature-index',
      severity: 'error',
      from: { pathNot: feature },
      to: { path: feature, pathNot: `${feature}[^/]+/index[.]tsx?$` },
    },
    {
      name: 'lib-not-to-features',
      severity: 'error',
      from: { path: '^apps/[^/]+/app/lib/' },
      to: { path: feature },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(dist|build|coverage|[.]wrangler|[.]react-router|[.]turbo)/' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};
