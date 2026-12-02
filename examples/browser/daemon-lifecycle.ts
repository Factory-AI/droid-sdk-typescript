/**
 * Forks, compacts, and rewinds a daemon session.
 *
 * Fork and rewind return the new session attached, and leave the source
 * attached and usable, so the example closes every handle. Compaction stays
 * in the source session. Use handoff() to create a new session with a summary.
 *
 * Bundle this file with `platform: 'browser'`, serve it with index.html, and
 * click "Run lifecycle operations".
 */

import {
  connectToDaemon,
  DroidMessageType,
  type DroidSession,
} from '@factory/droid-sdk';

import { readConfig, report, requireConfigValue } from './config.js';

const config = readConfig();
const daemonUrl = config.daemonUrl ?? 'ws://127.0.0.1:37643';
const apiKey = requireConfigValue(config.apiKey, 'apiKey');
const cwd = requireConfigValue(config.cwd, 'cwd');

report('status', `Connecting to ${daemonUrl}`);
const droid = await connectToDaemon({
  url: daemonUrl,
  auth: { apiKey },
});

async function send(session: DroidSession, prompt: string): Promise<string> {
  let messageId: string | undefined;
  let sawAssistantText = false;

  for await (const message of session.stream(prompt)) {
    if (
      message.type === DroidMessageType.User &&
      message.message.visibility !== 'llm_only'
    ) {
      messageId ??= message.message.id;
    }
    if (message.type === DroidMessageType.Assistant) {
      sawAssistantText ||= message.text.trim().length > 0;
      report('assistant', message.text);
    }
    if (message.type === DroidMessageType.Result && !message.success) {
      throw new Error(
        message.error?.message ?? `Turn ended: ${message.subtype}`
      );
    }
  }

  if (!messageId) throw new Error('The turn produced no user message ID.');
  if (!sawAssistantText) {
    throw new Error(
      'No assistant text arrived. Check SDK and CLI compatibility.'
    );
  }
  return messageId;
}

const sessions: DroidSession[] = [];

try {
  const source = await droid.sessions.create({ cwd });
  sessions.push(source);
  report('source session', source.id);

  await send(source, 'Remember this phrase exactly: mango sunrise');
  const secondTurn = await send(
    source,
    'Now forget it and remember: cobalt harbor'
  );

  const forked = await source.fork();
  sessions.push(forked);
  report('forked session', forked.id);

  const { removedCount } = await source.compact();
  report('compacted session', `${source.id} (${removedCount} removed)`);

  const { session: rewound } = await source.rewind({
    messageId: secondTurn,
    filesToRestore: [],
    filesToDelete: [],
    forkTitle: 'Before the second phrase',
  });
  sessions.push(rewound);
  report('rewound session', rewound.id);

  await send(source, 'Say "source still works" and nothing else.');
  report('status', 'Lifecycle operations completed.');
} finally {
  await Promise.allSettled(sessions.map((session) => session.close()));
  droid.disconnect();
}
