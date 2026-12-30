import type { FreeKind } from '@marea/schema';
import type { RefObject } from 'react';
import type { Free, FreeRef, FreeSpot, LayerMove } from './free-ops.ts';

export interface FreeHandlers {
  picked: FreeRef | null;
  element: Free | undefined;
  pick: (ref: FreeRef | null) => void;
  add: (
    kind: FreeKind,
    sectionId?: string,
    spot?: FreeSpot,
    editing?: string,
  ) => FreeRef | undefined;
  addPhotos: (
    files: readonly File[],
    sectionId: string,
    spot: FreeSpot,
    editing: string,
  ) => Promise<readonly FreeRef[]>;
  duplicate: (ref: FreeRef) => void;
  remove: (ref: FreeRef) => void;
  layer: (ref: FreeRef, move: LayerMove) => void;
  quiet: RefObject<boolean>;
  onStyle: () => void;
  onAnimate: () => void;
}
