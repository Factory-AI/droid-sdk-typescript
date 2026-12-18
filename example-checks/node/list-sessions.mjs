import { exitZero } from '../helpers.mjs';

export default {
  needs: 'rename-session',
  checks: [
    exitZero(),
    {
      name: 'lists the renamed session with its new title',
      test: (ctx) => ({
        ok:
          Boolean(ctx.state.renamedId) &&
          ctx.stdout.includes(
            `${ctx.state.renamedId}: Quarterly report analysis`
          ),
        detail: ctx.state.renamedId,
      }),
    },
  ],
};
