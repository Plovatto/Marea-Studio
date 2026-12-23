import type { CustomStyleKind, Site } from '@marea/schema';
import { z } from 'zod';
import type { ToolDeclaration } from './model.ts';
import { cachedBy } from './prompts/build.ts';
import { createCustomStyle } from './tools/look-tools.ts';
import { toolDeclarations } from './tools/registry.ts';

export const OWN_STYLE_TOOL = createCustomStyle.name;

const propertiesSchema = z.record(z.string(), z.unknown());

export const ownStyleTools = cachedBy((kind: CustomStyleKind): readonly ToolDeclaration[] =>
  toolDeclarations()
    .filter((tool) => tool.name === OWN_STYLE_TOOL)
    .map((tool) => {
      const properties = propertiesSchema.parse(tool.parametersJsonSchema.properties);
      const field = kind === 'backgrounds' ? 'preset' : 'style';
      return {
        ...tool,
        parametersJsonSchema: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: [kind] },
            [field]: properties[field],
          },
          required: ['kind', field],
          additionalProperties: false,
        },
      };
    }),
);

export const lookForModel = ({ theme, i18n, customStyles }: Site, kind: CustomStyleKind) =>
  JSON.stringify({
    language: i18n.main,
    theme,
    ownStyles: customStyles[kind].map((style) => style.name),
  });
