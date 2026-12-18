/**
 * Checks that the example-checks modules share. A check is `{ name, test }`:
 * `test(ctx)` returns `{ ok, detail?, outcome? }`, or a promise of it.
 *
 * For a Node example, `ctx` has `stdout`, `stderr`, `exitCode`, `timedOut`,
 * `project` (the fixture project the example ran in), `sessionFiles` (the
 * session files Droid has written), `state` (what earlier examples in the
 * chain provided) and `mcpStats`. For a browser example, `ctx` has `stdout`:
 * the text of the page's #output element.
 */

import { readFile } from 'node:fs/promises';

export const UUID =
  '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

// Match complete words, ignoring case and surrounding punctuation.
export function containsAnyWord(text, alternatives) {
  const words = text.toLowerCase().match(/\w+/g) ?? [];
  return alternatives.some((word) => words.includes(word.toLowerCase()));
}

export function exitZero() {
  return {
    name: 'exit code 0',
    test: (ctx) => ({
      ok: ctx.exitCode === 0 && !ctx.timedOut,
      detail: ctx.timedOut ? 'timed out' : `exit ${ctx.exitCode}`,
    }),
  };
}

export function stdoutMatches(re, name = `stdout matches ${re}`) {
  return { name, test: (ctx) => ({ ok: re.test(ctx.stdout) }) };
}

export function sessionFilesContain(needle, name) {
  return {
    name: name ?? `a session transcript contains ${needle}`,
    test: async (ctx) => {
      for (const file of ctx.sessionFiles.filter((f) => f.endsWith('.jsonl'))) {
        if ((await readFile(file, 'utf8')).includes(needle))
          return { ok: true };
      }
      return { ok: false, detail: `${ctx.sessionFiles.length} session files` };
    },
  };
}

export function minSessions(count) {
  return {
    name: `at least ${count} session(s) saved`,
    test: (ctx) => {
      const n = ctx.sessionFiles.filter((f) =>
        f.endsWith('.settings.json')
      ).length;
      return { ok: n >= count, detail: `${n} session(s)` };
    },
  };
}

export function segmentAfter(marker, ctx) {
  const index = ctx.stdout.indexOf(marker);
  return index === -1 ? '' : ctx.stdout.slice(index + marker.length);
}
