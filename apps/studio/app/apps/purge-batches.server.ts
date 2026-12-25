export const PURGE_BATCH = 100;
export const PURGE_BATCHES_PER_RUN = 3;

export async function purgeInBatches(purge: (size: number) => Promise<number>): Promise<number> {
  let removed = 0;
  for (let run = 0; run < PURGE_BATCHES_PER_RUN; run += 1) {
    const count = await purge(PURGE_BATCH);
    removed += count;
    if (count < PURGE_BATCH) break;
  }
  return removed;
}
