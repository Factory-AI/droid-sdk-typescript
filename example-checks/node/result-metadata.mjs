import { readFile } from 'node:fs/promises';

import { exitZero, stdoutMatches, UUID } from '../helpers.mjs';

export default {
  checks: [
    exitZero(),
    stdoutMatches(new RegExp(`session:  ${UUID}`)),
    stdoutMatches(/success:  true/),
    stdoutMatches(/turns:    [1-9]/),
  ],
  provides: async (ctx) => {
    const savedId = new RegExp(`session:  (${UUID})`).exec(ctx.stdout)?.[1];
    const file = ctx.sessionFiles.find((f) => f.endsWith(`${savedId}.jsonl`));
    return {
      savedId,
      savedLines: file
        ? (await readFile(file, 'utf8')).split('\n').filter(Boolean).length
        : undefined,
    };
  },
};
