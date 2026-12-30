import type { Offset } from '@marea/schema';

export const layerOf = (offset: Offset) => offset.layer ?? 0;

export const isMoved = (offset: Offset | undefined): offset is Offset =>
  offset !== undefined && (offset.x !== 0 || offset.y !== 0 || layerOf(offset) !== 0);
