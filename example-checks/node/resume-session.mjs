import { readFile } from 'node:fs/promises';

import { exitZero } from '../helpers.mjs';

export default {
  needs: 'result-metadata',
  args: (state) => [state.savedId ?? 'missing-session-id'],
  checks: [
    exitZero(),
    {
      name: 'resumes in the original cwd',
      test: (ctx) => ({
        ok: ctx.stdout.includes(`cwd: ${ctx.project}`),
      }),
    },
    {
      name: 'the saved transcript grew',
      test: async (ctx) => {
        const file = ctx.sessionFiles.find((f) =>
          f.endsWith(`${ctx.state.savedId}.jsonl`)
        );
        if (!file) return { ok: false, detail: 'transcript not found' };
        const lines = (await readFile(file, 'utf8'))
          .split('\n')
          .filter(Boolean).length;
        return {
          ok: lines > (ctx.state.savedLines ?? Infinity),
          detail: `${ctx.state.savedLines} -> ${lines} lines`,
        };
      },
    },
  ],
};
