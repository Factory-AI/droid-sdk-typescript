import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  daemon: true,
  checks: [
    exitZero(),
    stdoutMatches(
      /^Found \d+ personal custom models\.$/m,
      'reads the custom-model snapshot'
    ),
  ],
};
