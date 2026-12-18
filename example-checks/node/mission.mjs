import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  optIn: true,
  timeoutSec: 1800,
  checks: [
    exitZero(),
    stdoutMatches(/\[worker started\]/),
    stdoutMatches(/\[result\] success/),
    {
      name: 'CONTRIBUTING.md exists',
      test: (ctx) => ({
        ok: existsSync(join(ctx.project, 'CONTRIBUTING.md')),
      }),
    },
  ],
};
