import { exitZero, minSessions, stdoutMatches } from '../helpers.mjs';

export default {
  daemon: true,
  checks: [
    exitZero(),
    stdoutMatches(/todo/i, 'summarizes the fixture project'),
    minSessions(1),
  ],
};
