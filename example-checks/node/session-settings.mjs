import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(/created with: .+, auto, low$/m),
    stdoutMatches(/updated to {2}: .+, auto, high$/m),
    stdoutMatches(/entered Spec: .+, spec, /m),
    stdoutMatches(/exited Spec : .+, auto, /m),
  ],
};
