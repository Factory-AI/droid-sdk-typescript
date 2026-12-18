import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  timeoutSec: 300,
  checks: [
    exitZero(),
    stdoutMatches(/\[hook started\] PreToolUse: echo hook-from-sdk-example/),
    stdoutMatches(
      /\[hook \w+\] exit code 0: hook-from-sdk-example/,
      'hook completed with its output'
    ),
  ],
};
