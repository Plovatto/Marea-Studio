import { Marea, paletteFrom } from '@marea/blocks/mare-library';
import { MARE_LIBRARY } from './mare-key.ts';

Object.assign(globalThis, { [MARE_LIBRARY]: { Marea, paletteFrom } });
