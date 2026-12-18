import { containsAnyWord, exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    {
      name: 'answers 2 + 2 = 4',
      test: (ctx) => {
        const answer = ctx.stdout.split('\nmessages: ')[0];
        return { ok: containsAnyWord(answer, ['4', 'four']) };
      },
    },
    stdoutMatches(/messages: \d+/),
  ],
};
