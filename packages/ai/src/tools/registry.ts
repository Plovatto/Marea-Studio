import type { ToolDeclaration } from '../model.ts';
import declarations from './declarations.json';
import type { Tool } from './define.ts';
import { addItem, removeItem, updateItem } from './item-tools.ts';
import { createCustomStyle, setAnimation, setBackground } from './look-tools.ts';
import {
  addSection,
  moveSection,
  setSectionHidden,
  setVariant,
  updateText,
} from './section-tools.ts';
import { setMeta, setTheme } from './site-tools.ts';

export const TOOLS: readonly Tool[] = [
  setTheme,
  setMeta,
  updateText,
  addSection,
  moveSection,
  setSectionHidden,
  setVariant,
  addItem,
  updateItem,
  removeItem,
  setBackground,
  setAnimation,
  createCustomStyle,
];

const BY_NAME = new Map(TOOLS.map((tool) => [tool.name, tool]));

export const findTool = (name: string) => BY_NAME.get(name);

export const toolDeclarations = (): readonly ToolDeclaration[] => declarations;
