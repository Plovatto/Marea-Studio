import type { Plugin } from 'vite';

const VIRTUAL = 'virtual:site-build';
const RESOLVED = `\0${VIRTUAL}`;

export function siteBuildPlugin(id = process.env.GITHUB_SHA ?? String(Date.now())): Plugin {
  return {
    name: 'sites:build',
    resolveId: (name) => (name === VIRTUAL ? RESOLVED : undefined),
    load: (name) => (name === RESOLVED ? `export default ${JSON.stringify(id)};` : undefined),
  };
}
