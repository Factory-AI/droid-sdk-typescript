import { stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    stdoutMatches(/forked session/),
    stdoutMatches(/compacted session/),
    stdoutMatches(/rewound session/),
    stdoutMatches(/Lifecycle operations completed\./),
  ],
};
