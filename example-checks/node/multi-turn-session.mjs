import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [exitZero(), stdoutMatches(/todo/i, 'describes the fixture project')],
};
