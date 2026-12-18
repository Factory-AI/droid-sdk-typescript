import { containsAnyWord, exitZero, sessionFilesContain } from '../helpers.mjs';

export default {
  timeoutSec: 420,
  checks: [
    exitZero(),
    // The proposed plan is printed first and may mention hello too, so check
    // only the note printed after the last marker.
    {
      name: 'the note says hello',
      test: (ctx) => {
        const marker = '\nhello.md:\n';
        const index = ctx.stdout.lastIndexOf(marker);
        return {
          ok:
            index !== -1 &&
            containsAnyWord(ctx.stdout.slice(index + marker.length), ['hello']),
        };
      },
    },
    sessionFilesContain('ExitSpecMode', 'Droid proposed a spec (ExitSpecMode)'),
  ],
};
