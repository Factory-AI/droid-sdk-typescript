import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [exitZero(), stdoutMatches(/\S/)],
};
