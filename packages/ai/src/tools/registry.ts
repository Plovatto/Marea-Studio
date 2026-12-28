import { CUSTOM_STYLE_KINDS, LIMITS, type Site } from '@marea/schema';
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
import { addDecoration, applyEffectTool, removeDecoration, setStyle } from './style-tools.ts';

const STYLE_TOOLS: readonly Tool[] = [applyEffectTool, setStyle, addDecoration, removeDecoration];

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
  ...STYLE_TOOLS,
];

const BY_NAME = new Map(TOOLS.map((tool) => [tool.name, tool]));

export const findTool = (name: string) => BY_NAME.get(name);

export const toolDeclarations = (): readonly ToolDeclaration[] => declarations;

export const pageToolDeclarations = (): readonly ToolDeclaration[] =>
  declarations.filter((entry) => !STYLE_TOOLS.some((tool) => tool.name === entry.name));

const WITHOUT_SECTION: ReadonlySet<string> = new Set([
  setTheme.name,
  setMeta.name,
  addSection.name,
  createCustomStyle.name,
]);

function refusedOnThisPage(site: Site, name: string) {
  const count = site.sections.length;
  if (name === addSection.name) return count >= LIMITS.sections;
  if (name === moveSection.name) return count < 2;
  if (name === createCustomStyle.name) {
    return CUSTOM_STYLE_KINDS.every(
      (kind) => site.customStyles[kind].length >= LIMITS.customStyles,
    );
  }
  return count === 0 && !WITHOUT_SECTION.has(name);
}

export const assistToolDeclarations = (site: Site): readonly ToolDeclaration[] =>
  declarations.filter((entry) => !refusedOnThisPage(site, entry.name));
