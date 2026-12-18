import { exitZero, sessionFilesContain } from '../helpers.mjs';

export default {
  timeoutSec: 420,
  checks: [
    exitZero(),
    {
      name: 'file contains hello',
      test: (ctx) => ({
        ok: /^\s*"?hello"?\s*$/im.test(
          ctx.stdout.trim().split('\n').pop() ?? ''
        ),
      }),
    },
    sessionFilesContain('ExitSpecMode', 'Droid proposed a spec (ExitSpecMode)'),
  ],
};
