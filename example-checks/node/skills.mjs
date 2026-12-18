import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(
      /^release-notes \(project\): enabled$/m,
      'lists the project skill'
    ),
  ],
};
