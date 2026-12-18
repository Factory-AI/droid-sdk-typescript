import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  optIn: true,
  daemon: true,
  timeoutSec: 600,
  checks: [
    exitZero(),
    stdoutMatches(/^\[asked, non-blocking\] .+/m, 'held a non-blocking set'),
    stdoutMatches(/^\[recorded\] \S+/m, 'the answers were recorded'),
  ],
};
