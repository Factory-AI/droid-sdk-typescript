import { stdoutMatches } from '../helpers.mjs';

export default {
  checks: [stdoutMatches(/models found\n[1-9]\d*/), stdoutMatches(/reasoning/)],
};
