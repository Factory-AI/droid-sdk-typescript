import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/status: available/, 'lists an available model'),
  ],
  provides: (ctx) => {
    const available = [
      ...ctx.stdout.matchAll(/\(([^()\s]+)\)\n {2}status: available/g),
    ].map((m) => m[1]);
    return {
      modelId:
        available.find((id) => /haiku|mini|flash/i.test(id)) ?? available[0],
    };
  },
};
