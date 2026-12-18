import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/^Computers \(\d+\):$/m, 'listed Computers'),
    stdoutMatches(/^Recent sessions \(\d+\):$/m, 'listed sessions'),
  ],
};
