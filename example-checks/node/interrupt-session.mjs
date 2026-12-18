import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/Turn was interrupted\./, 'the turn was interrupted'),
    stdoutMatches(/^next turn: .*ready/im, 'the session works after it'),
  ],
};
