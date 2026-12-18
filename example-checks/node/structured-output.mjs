import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(
      /^- line \d+ \[(low|medium|high)\] \S/m,
      'prints a validated finding'
    ),
  ],
};
