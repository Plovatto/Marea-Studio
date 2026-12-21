import type { ToolDeclaration } from '../model.ts';
import { z } from 'zod';
import type { Tool } from './define.ts';
import { addItem, removeItem, updateItem } from './item-tools.ts';
import { createCustomStyle, setAnimation, setBackground } from './look-tools.ts';
import { addSection, moveSection, setSectionHidden, updateText } from './section-tools.ts';
import { setMeta, setTheme } from './site-tools.ts';

export const TOOLS: readonly Tool[] = [
  setTheme,
  setMeta,
  updateText,
  addSection,
  moveSection,
  setSectionHidden,
  addItem,
  updateItem,
  removeItem,
  setBackground,
  setAnimation,
  createCustomStyle,
];

const BY_NAME = new Map(TOOLS.map((tool) => [tool.name, tool]));

export const findTool = (name: string) => BY_NAME.get(name);

function declare(schema: z.ZodObject): Record<string, unknown> {
  const declared = z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: 'any',
    override: ({ jsonSchema }) => {
      const { min, max } = jsonSchema;
      if (typeof min !== 'number' || typeof max !== 'number') return;
      jsonSchema.minLength = min;
      jsonSchema.maxLength = max;
      delete jsonSchema.min;
      delete jsonSchema.max;
      delete jsonSchema.multiline;
    },
  });
  delete declared.$schema;
  return declared;
}

let declared: readonly ToolDeclaration[] | undefined;

export const toolDeclarations = (): readonly ToolDeclaration[] =>
  (declared ??= TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parametersJsonSchema: declare(tool.args),
  })));
