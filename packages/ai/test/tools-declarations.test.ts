import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { TOOLS, toolDeclarations } from '../src/index.ts';
import { talkTools } from '../src/talk/read.ts';
import { TALK_TOOLS } from '../src/talk/schemas.ts';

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

const built = (tools: readonly { name: string; description: string; args: z.ZodObject }[]) =>
  tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parametersJsonSchema: declare(tool.args),
  }));

const talk = Object.entries(TALK_TOOLS).map(([name, tool]) => ({ name, ...tool }));

const asFile = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

describe('precomputed tool declarations', () => {
  it('match the tool schemas (update with vitest -u)', async () => {
    await expect(asFile(built(TOOLS))).toMatchFileSnapshot('../src/tools/declarations.json');
  });

  it('match the schemas of the tools that only talk (update with vitest -u)', async () => {
    await expect(asFile(built(talk))).toMatchFileSnapshot('../src/talk/declarations.json');
  });

  it('are what the model receives', () => {
    expect(toolDeclarations()).toEqual(built(TOOLS));
    expect(talkTools('answer_help', 'cannot_do').map((tool) => tool.name)).toEqual([
      'answer_help',
      'cannot_do',
    ]);
  });
});
