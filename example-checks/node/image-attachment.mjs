import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/purple|violet/i, 'names the color'),
    stdoutMatches(/square/i, 'names the shape'),
  ],
};
