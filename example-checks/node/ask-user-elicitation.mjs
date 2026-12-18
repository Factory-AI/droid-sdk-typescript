import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/^\[asked\] .+/m, 'Droid asked a question'),
    stdoutMatches(/^\[options\] .+/m),
  ],
};
