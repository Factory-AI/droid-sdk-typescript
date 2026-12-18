import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/todos\.js|src\//, 'cites a file of the fixture project'),
  ],
};
