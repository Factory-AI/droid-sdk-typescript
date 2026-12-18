import { exitZero, stdoutMatches, UUID } from '../helpers.mjs';

export default {
  optIn: true,
  daemon: true,
  timeoutSec: 600,
  args: () => ['Reply with one short sentence. Start no agents.'],
  checks: [
    exitZero(),
    stdoutMatches(
      new RegExp(`^Workstream ${UUID} started\\.$`, 'm'),
      'the workstream started'
    ),
    stdoutMatches(/keeps running in the daemon\.$/m),
  ],
};
