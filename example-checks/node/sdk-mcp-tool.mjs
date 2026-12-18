import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/\[tool call\] .*favorite_number/),
    stdoutMatches(/\b42\b/, 'answer uses the tool result'),
  ],
};
