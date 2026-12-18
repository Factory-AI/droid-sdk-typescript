import { stdoutMatches } from '../helpers.mjs';

export default {
  checks: [stdoutMatches(/Both sessions were created successfully\./)],
};
