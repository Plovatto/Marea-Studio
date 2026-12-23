import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { TOOLS, toolDeclarations } from '../src/index.ts';

function declare(schema: z.ZodObject): Record<string, unknown> {
  const declared = z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: 'any',
    override: ({ jsonSchema }) => {
      if (typeof jsonSchema.const === 'string') {
        jsonSchema.enum = [jsonSchema.const];
        delete jsonSchema.const;
      }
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

const built = () =>
  TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parametersJsonSchema: declare(tool.args),
  }));

describe('precomputed tool declarations', () => {
  it('match the tool schemas (update with vitest -u)', async () => {
    const expected = `${JSON.stringify(built(), null, 2)}\n`;
    await expect(expected).toMatchFileSnapshot('../src/tools/declarations.json');
  });

  it('are what the model receives', () => {
    expect(toolDeclarations()).toEqual(built());
  });
});
