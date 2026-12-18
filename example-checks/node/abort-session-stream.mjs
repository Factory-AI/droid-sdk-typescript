import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(
      /Stopped by AbortController/,
      'the abort signal stopped the stream'
    ),
  ],
};
