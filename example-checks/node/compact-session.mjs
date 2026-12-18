import {
  containsAnyWord,
  exitZero,
  segmentAfter,
  stdoutMatches,
  UUID,
} from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/messages removed: +[1-9]\d*/, 'compaction removed messages'),
    {
      name: 'compacted session recalls one, two, three',
      test: (ctx) => {
        const answer = segmentAfter('continued:', ctx);
        return {
          ok:
            containsAnyWord(answer, ['1', 'one']) &&
            containsAnyWord(answer, ['2', 'two']) &&
            containsAnyWord(answer, ['3', 'three']),
        };
      },
    },
    stdoutMatches(
      new RegExp(`compacted session: ${UUID}`),
      'reports the compacted session'
    ),
  ],
};
