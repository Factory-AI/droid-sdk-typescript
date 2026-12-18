import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(
      /2\.4\.0|document input|ready/i,
      'summary mentions the document'
    ),
  ],
};
