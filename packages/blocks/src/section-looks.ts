import { createContext, useContext } from 'react';
import type { Look } from './style-grounds.ts';

export type Looks = ReadonlyMap<string, Look>;

export const LooksContext = createContext<Looks>(new Map());

export const useLook = (id: string) => useContext(LooksContext).get(id);
