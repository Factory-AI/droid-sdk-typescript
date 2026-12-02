/**
 * List sessions example.
 *
 * Lists the sessions this machine holds for the current directory, five per
 * page, following each page's cursor. Without `filter.cwd`, `listSessions()`
 * lists the sessions of every directory.
 *
 * Usage:
 *   npx tsx examples/node/list-sessions.ts
 */

import { listSessions } from '@factory/droid-sdk/node';

let listed = 0;
let cursor: string | null = null;
do {
  const { sessions, pagination } = await listSessions({
    filter: { cwd: process.cwd() },
    limit: 5,
    cursor,
  });
  for (const session of sessions) {
    console.log(`${session.id}: ${session.title || '(untitled)'}`);
  }
  listed += sessions.length;
  cursor = pagination.nextCursor;
} while (cursor !== null);

if (listed === 0) {
  console.log('No sessions found for this directory.');
}
