import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/\[result\] success/),
    stdoutMatches(/todo/i, 'explains the fixture project'),
  ],
};
