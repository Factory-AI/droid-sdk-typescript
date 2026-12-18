import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/Hello, World!/, 'file has the expected text'),
  ],
};
