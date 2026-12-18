import { exitZero, stdoutMatches, UUID } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(new RegExp(`renamed session: ${UUID}`)),
    stdoutMatches(/^saved title: +Quarterly report analysis$/m),
  ],
  provides: (ctx) => ({
    renamedId: new RegExp(`renamed session: (${UUID})`).exec(ctx.stdout)?.[1],
  }),
};
