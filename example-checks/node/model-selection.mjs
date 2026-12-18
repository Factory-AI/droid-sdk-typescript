import { readFile } from 'node:fs/promises';

import { exitZero } from '../helpers.mjs';

export default {
  needs: 'model-discovery',
  args: (state) => [state.modelId ?? 'missing-model-id'],
  checks: [
    exitZero(),
    {
      name: 'uses the model from model-discovery',
      test: (ctx) => ({
        ok:
          Boolean(ctx.state.modelId) &&
          ctx.stdout.includes(`model: ${ctx.state.modelId}`),
        detail: ctx.state.modelId,
      }),
    },
    {
      name: 'session settings record the model',
      test: async (ctx) => {
        for (const file of ctx.sessionFiles.filter((f) =>
          f.endsWith('.settings.json')
        )) {
          const settings = JSON.parse(await readFile(file, 'utf8'));
          if (settings.model === ctx.state.modelId) return { ok: true };
        }
        return { ok: false };
      },
    },
  ],
};
