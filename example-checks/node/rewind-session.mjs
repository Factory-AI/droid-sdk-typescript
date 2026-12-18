import { exitZero, segmentAfter, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/rewind would restore \d+ file\(s\) and delete \d+/),
    {
      name: 'the rewound session recalls mango sunrise, not cobalt harbor',
      test: (ctx) => {
        const s = segmentAfter('rewound into session:', ctx)
          .split('\n')
          .slice(1)
          .join('\n');
        return {
          ok: /mango sunrise/i.test(s) && !/cobalt harbor/i.test(s),
          detail: s.trim().slice(0, 160),
        };
      },
    },
  ],
};
