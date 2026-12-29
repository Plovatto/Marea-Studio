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
      name: 'no-drizzle-in-apps',
      severity: 'error',
      from: { path: '^apps/' },
      to: { path: '(^|/)drizzle-orm(/|$)' },
    },
    {
      name: 'server-packages-only-from-server-side',
      severity: 'error',
      from: {
        path: '^apps/[^/]+/(app|client)/',
        pathNot: [
          '[.]server[.]tsx?$',
          '^apps/[^/]+/app/(routes|test)/',
          '^apps/[^/]+/app/entry[.]server[.]tsx?$',
          '[.](test|spec)[.]tsx?$',
        ],
      },
      to: { path: '^packages/(db|crypto|email)/|^@marea/(db|crypto|email)(/|$)' },
    },
    {
      name: 'client-code-never-imports-server-files',
      severity: 'error',
      from: {
        path: '^apps/[^/]+/(app/(components|lib|features)|client)/',
        pathNot: '[.](test|spec)[.]tsx?$',
      },
      to: { path: '[.]server[.]tsx?$' },
    },
    {
      name: 'sites-isolated',
      severity: 'error',
      from: { path: '^apps/sites/' },
      to: {
        path: '^apps/studio/|^packages/(db|ai|crypto)/|^@marea/(db|ai|crypto)(/|$)',
        pathNot: '[.](test|spec)[.]tsx?$',
      },
    },
    {
      name: 'db-not-to-ui-packages',
      severity: 'error',
      from: { path: '^packages/db/' },
      to: { path: '^packages/(blocks|effects|ui|ai)/|^@marea/(blocks|effects|ui|ai)(/|$)' },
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
    exclude: { path: '(^|/)(dist|build|coverage|[.]wrangler|[.]react-router|[.]turbo|[.]claude)/' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};
