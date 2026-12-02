/**
 * Lists model metadata through a daemon connection.
 *
 * The browser counterpart of examples/node/model-discovery.ts: the same
 * catalog, read with `droid.models.list()` over the daemon WebSocket.
 *
 * Bundle this file with `platform: 'browser'`, serve it with index.html, and
 * click "List models".
 * Never commit a real API key or deploy it in browser code.
 */

import { connectToDaemon } from '@factory/droid-sdk';

import { readConfig, report, requireConfigValue } from './config.js';

const config = readConfig();
const daemonUrl = config.daemonUrl ?? 'ws://127.0.0.1:37643';
const apiKey = requireConfigValue(config.apiKey, 'apiKey');

report('status', `Connecting to ${daemonUrl}`);
const droid = await connectToDaemon({
  url: daemonUrl,
  auth: { apiKey },
});

try {
  const models = await droid.models.list({ includeDisabled: true });
  report('models found', models.length);

  for (const model of models) {
    report(`${model.displayName} (${model.id})`, {
      status: model.disabled
        ? `disabled: ${model.disabledReason}`
        : 'available',
      reasoning: model.supportedReasoningEfforts.join(', '),
    });
  }
} finally {
  droid.disconnect();
}
