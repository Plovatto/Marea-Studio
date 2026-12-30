import { afterEach, describe, vi } from 'vitest';
import { itChecksTheAnswer } from '../../lib/answer-kit.ts';
import { sendRename } from './rename.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('rename answer', () => {
  itChecksTheAnswer(
    () => sendRename('/x')('Novo nome'),
    [[{ name: 'Novo nome' }, { type: 'renamed', name: 'Novo nome' }]],
    [{ name: 5 }, {}, null, 'text', { name: '' }],
  );
});
