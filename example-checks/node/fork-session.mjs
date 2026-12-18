import { exitZero, segmentAfter } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    {
      name: 'fork recalls mango sunrise',
      test: (ctx) => ({
        ok: /mango sunrise/i.test(segmentAfter('fork recalls:', ctx)),
      }),
    },
    {
      name: 'fork has a new ID',
      test: (ctx) => {
        const a = /original session: (\S+)/.exec(ctx.stdout)?.[1];
        const b = /forked session:\s+(\S+)/.exec(ctx.stdout)?.[1];
        return { ok: Boolean(a && b && a !== b) };
      },
    },
  ],
};
