const WARM_UP_MS = 150_000;

const PAGES = [
  'http://localhost:5173/',
  'http://localhost:5173/entrar',
  'http://localhost:5174/_health',
];

export default async function warmUp() {
  for (const address of PAGES) {
    const response = await fetch(address, { signal: AbortSignal.timeout(WARM_UP_MS) });
    await response.arrayBuffer();
  }
}
