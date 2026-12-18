import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/^Execute: false$/m, 'Execute is disabled'),
    stdoutMatches(/^Read: true$/m),
  ],
};
