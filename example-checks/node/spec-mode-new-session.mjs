import { exitZero, minSessions, stdoutMatches } from '../helpers.mjs';

export default {
  timeoutSec: 420,
  checks: [
    exitZero(),
    stdoutMatches(
      /^handed off: +true$/m,
      'the planning turn ended with spec_handoff'
    ),
    stdoutMatches(/Hello from Droid/, 'file has the expected text'),
    minSessions(2),
  ],
};
