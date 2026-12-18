import { exitZero, sessionFilesContain, stdoutMatches } from '../helpers.mjs';

export default {
  timeoutSec: 420,
  checks: [
    exitZero(),
    stdoutMatches(/^handed off: +false$/m, 'no handoff'),
    stdoutMatches(/Hello from Droid/, 'file has the expected text'),
    sessionFilesContain('ExitSpecMode', 'Droid proposed a spec (ExitSpecMode)'),
  ],
};
