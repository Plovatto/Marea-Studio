const WARM_UP_MS = 150_000;

const PAGES = ['http://localhost:5173/', 'http://localhost:5173/entrar'];

export default async function warmUp() {
  for (const address of PAGES) {
    const response = await fetch(address, { signal: AbortSignal.timeout(WARM_UP_MS) });
    await response.arrayBuffer();
    if (!response.ok) throw new Error(`warm-up of ${address} answered ${String(response.status)}`);
  }
}
