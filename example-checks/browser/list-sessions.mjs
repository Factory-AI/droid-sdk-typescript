import { stdoutMatches } from '../helpers.mjs';

export default {
  checks: [stdoutMatches(/sessions found\n[1-9]\d*/)],
};
