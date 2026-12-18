import { exitZero, stdoutMatches, UUID } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(new RegExp(`session:\\s+${UUID}`)),
    stdoutMatches(/model:\s+(?!undefined)\S+/, 'reports a model'),
    {
      name: 'cwd is the project directory',
      test: (ctx) => ({
        ok: ctx.stdout.includes(`cwd:              ${ctx.project}`),
      }),
    },
  ],
};
