import { stdoutMatches } from '../helpers.mjs';

export default {
  checks: [
    stdoutMatches(/Approved the echo command\./),
    stdoutMatches(/hello from the browser example/),
    stdoutMatches(/Turn completed\./),
  ],
};
