# Migration Guide

## Migrating from 0.11.0 to 0.12.0

### 1. Upgrade the package and the CLI

```bash
npm install @factory/droid-sdk@^0.12.0
droid update
```

Sessions from `@factory/droid-sdk/node` now run on one shared
`droid daemon --listen ipc` per process instead of one `droid exec` per
session. SDK 0.12.0 needs `droid` 1.0.0 or newer; the SDK refuses an older one
with a `ConnectionError` that names the version it needs:
`droid (...) is too old for @factory/droid-sdk 0.12.0, which needs droid 1.0.0
or newer`. Some features need a newer `droid`, 1.28.0 at most: the `cwd`
filter of `listSessions()` needs 1.26.0, for example. The same error then
names the feature and the version. Update that droid, or point `execPath` at a
newer one. A droid the SDK starts from `PATH` or `execPath` never updates
itself.

Code that cannot move yet can import everything from `@factory/droid-sdk/exec`
instead, which is the frozen 0.11.0 API. It is deprecated, prints a
`FACTORY_DROID_SDK_EXEC` warning once, and stays until at least March 1, 2027.
Import its error classes from `/exec` too.

### 2. Move process options to `configure()`

`apiKey`, `execPath`, and `env` leave the session options and `listModels()`.
Set them once, before the first call:

```ts
import { configure, listModels } from '@factory/droid-sdk/node';

configure({ apiKey: process.env.MY_FACTORY_KEY });
const models = await listModels({ includeDisabled: true });
```

`configure()` throws once the shared droid is starting or running. To use two
API keys or binaries at once, call `startDaemon()` once for each. Computer
sessions, `createSession({ environment, apiKey })`, still take `apiKey`.

`execArgs` is refused with a `DroidClientError`. For
`execArgs: ['--settings', file]`, pass `runtimeSettingsPath: file`.
`transport`, `machineId`, and `sessionSource` are removed with no replacement.
`observability` is removed as a session option. To set logging, metrics, and
tracing sinks for the whole process, call `configureDaemonCoreDeps()`.

### 3. Page through `listSessions()`

`listSessions()` asks the shared droid and resolves with one page,
`{ sessions, pagination }`. Without `filter.cwd` it lists every directory.
`sessionsDir`, `fetchOutsideCWD`, and the top-level `cwd` are removed.

```ts
import { listSessions } from '@factory/droid-sdk/node';

let cursor: string | null = null;
do {
  const { sessions, pagination } = await listSessions({
    filter: { cwd: process.cwd() },
    cursor,
  });
  for (const session of sessions) console.log(session.id);
  cursor = pagination.nextCursor;
} while (cursor !== null);
```

`droid.sessions.list()` resolves with the same page.

### 4. Close both handles after fork, rewind, and handoff

`fork()`, `rewind()`, and `handoff()` return a new session and leave the
source attached, on Node and daemon sessions alike. Close both.
`SessionReplacedError` is removed. `compact()` resolves with
`{ removedCount }` and keeps the session.

```ts
const fork = await session.fork();
try {
  // session and fork both work here.
} finally {
  await fork.close();
  await session.close();
}
```

Daemon code that resumed `newSessionId` uses the returned handle instead.

### 5. Read notifications without the envelope

`onNotification()` receives the notification itself. Read
`notification.type`, not `notification.params`. To detect a new-session spec
handoff, watch for `agent_turn_completed` with the reason `spec_handoff`; see
[`examples/node/spec-mode-new-session.ts`](./examples/node/spec-mode-new-session.ts).

### 6. Rename daemon types and options

- `ConnectedDroidSession` is now `DroidSession`, and `rename(title)` is
  `rename({ title })`.
- `ConnectToDaemonOptions.onError` is removed. Use `onAuthenticationError`.
- A refused API key rejects with `AuthenticationError`.

### 7. Replace low-level exec clients

`DroidClient`, `ProcessTransport`, `withJsonRpcCodec`, and the exec error
classes (`SessionNotFoundError`, `ProcessExitError`,
`DroidConnectionEndedError`, `InvalidSessionCwdError`, `SessionError`,
`RequestCancelledError`, `PickOptionsUnavailableError`) leave `/node`. Use the
session functions, `startDaemon()`, or `connectToDaemon()`, or import the
client from `@factory/droid-sdk/exec`. Catch `JsonRpcRequestError`,
`ConnectionClosedError`, or `ConnectionError` instead.

### 8. Scope crons to a session

`droid.unstable.crons.create()` takes only `kind: 'session_prompt'`, with a
`session` scope (`sessionId` and `sessionCwd`) and a `same_session` target.
Root-scoped crons and `new_session` targets are removed.

### 9. Verify the migration

```bash
npm run typecheck
npm run lint
npm run format:check
npx tsx examples/node/list-sessions.ts
```

## Migrating from 0.10.0 to 0.11.0

### 1. Upgrade the package

```bash
npm install @factory/droid-sdk@^0.11.0
```

Applications that use `run()`, `createSession()`, `resumeSession()`, or
`connectToDaemon()` sessions need no changes. Two unstable daemon resources
lost methods.

### 2. Remove Software Factory calls

`droid.unstable.softwareFactory` is gone, with its `workstreams`, `signals`,
`changes`, `activities`, and `events` resources and their types
(`SoftwareFactoryResource`, `SoftwareFactoryWorkstreamsResource`,
`SoftwareFactorySignalsResource`, `SoftwareFactoryChangesResource`,
`SoftwareFactoryActivitiesResource`, `SoftwareFactoryEventsResource`, and
`SoftwareFactoryWorkstreamEntry`). Daemons no longer serve them.

### 3. Remove held cron sessions

`droid.unstable.crons.holdSession()` and `resumeSession()` are gone, with the
`CronOperationsResource` type. A loop tick now reaches its session as a steering
message, so there is no held state to set or clear. `list`, `create`, `update`,
and `delete` are unchanged.

### 4. New in 0.11.0

- `droid.unstable.workstreams` starts, lists, and updates workstreams on a
  daemon. See
  [`examples/node/start-workstream.ts`](./examples/node/start-workstream.ts).
- `@factory/droid-sdk/api` exports a client generated from the public Factory
  API spec. See [`examples/node/rest-api.ts`](./examples/node/rest-api.ts).
- The root entry point adds `listEnvironments`, `listRemoteSessionElicitations`,
  and `answerRemoteSessionElicitation`.
- `@factory/droid-sdk/node` adds `DroidConnectionEndedError`,
  `RequestCancelledError`, and `isDroidConnectionEnded`.

### 5. Verify the migration

```bash
npm run typecheck
npm run lint
npm run format:check
npx tsx examples/node/list-sessions.ts
```

## Migrating from 0.9.x to 0.10.0

### 1. Upgrade the package

```bash
npm install @factory/droid-sdk@^0.10.0
```

Applications that use only `run()`, `createSession()`, `resumeSession()`, or
`connectToDaemon()` with built-in transports need no transport changes.

Version 0.10.0 fails at import on Node.js 18 with
`globalThis.crypto.getRandomValues is not available`. Upgrade to Node.js 20 or
later, or start Node.js 18 with `--experimental-global-webcrypto`.

### 2. Update custom Node transports

- `DroidClientOptions.transport` and the `transport` session option now require
  a `DroidClientTransport`. Its `send` and `onMessage` methods exchange
  `JsonRpcMessage` objects instead of strings.
- `ProcessTransport` owns its stdio JSON codec. Direct callers of its `send` and
  `onMessage` methods must pass and receive objects.
- To keep an existing `StringFramedDroidClientTransport`, wrap it with
  `withJsonRpcCodec()` from `@factory/droid-sdk/node`. Do not wrap a transport
  that already exchanges objects.

<!-- snippet-skip -->

```ts
import { createSession, withJsonRpcCodec } from '@factory/droid-sdk/node';

const session = await createSession({
  transport: withJsonRpcCodec(stringTransport),
});
```

### 3. Update daemon client transports

- Replace `DaemonClient.onMessage` with `DaemonClient.onTransportMessage`, and
  remove `JSON.parse` from those handlers.
- Custom `DaemonClientTransport.send` implementations and `message` listeners
  now exchange `JsonRpcMessage` objects. Encode and decode messages inside
  transports that cross a serialized boundary.

The wire format between the SDK, the CLI, and the daemon does not change.

### 4. Handle Script permission requests

Current CLI releases can batch several tool calls into one permission request
with `ToolConfirmationType.Script`. Inspect each entry in `details.calls` and
approve the request only when every call is allowed:

```ts
const confirmations = request.toolUses.flatMap((use) =>
  use.details.type === ToolConfirmationType.Script
    ? use.details.calls.map((call) => call.confirmation)
    : [use.details]
);
```

A handler that checks only the top-level `details.type` cancels these requests.

### 5. Verify the migration

```bash
npm run typecheck
npm run lint
npm run format:check
npx tsx examples/node/list-sessions.ts
```

## Migrating from 0.6.0 to 0.7.0

### 1. Upgrade the package

```bash
npm install @factory/droid-sdk@^0.7.0
```

### 2. Use the Node entrypoint for local Droid sessions

The package root is now browser-safe. APIs that spawn the Droid CLI, access the
filesystem, or create local sessions moved to `@factory/droid-sdk/node`.

Before:

<!-- snippet-skip -->

```ts
import { DroidMessageType, createSession, run } from '@factory/droid-sdk';
```

After:

```ts
import { DroidMessageType, createSession, run } from '@factory/droid-sdk/node';
```

The Node entrypoint re-exports the browser-safe root surface, so Node
applications can use one import path for the complete SDK.

Keep importing daemon WebSocket clients, schemas, and protocol types from the
root when the code must run in a browser:

```ts
import {
  ClientUiSurface,
  MachineType,
  createWebSocketDaemonClient,
} from '@factory/droid-sdk';
```

Do not import `@factory/droid-sdk/node` into browser bundles.

### 3. Update example paths

Node examples moved from `examples/*.ts` to `examples/node/*.ts`. Browser
daemon examples live under `examples/browser/`.

```bash
npx tsx examples/node/run.ts
npx tsx examples/node/session-stream.ts
```

Browser examples must be bundled with `platform: 'browser'` and loaded from a
page. They do not rely on Node globals such as `process`.

### 4. Update low-level client integrations

Applications using only `run()`, `createSession()`, or `resumeSession()` usually
need only the import-path change. Applications that construct `DroidClient`,
`ProcessTransport`, or a custom transport must also migrate the following:

- RPC methods now return complete JSON-RPC response envelopes. Read successful
  payloads from `response.result`.
- Custom transports implement `StringFramedDroidClientTransport` and exchange
  newline-delimited JSON-RPC strings instead of object-framed messages.
- Rename `DroidClientOptions.defaultTimeout` to `requestTimeout`.
- Rename `ProcessTransport` option `execPath` to `droidExecPath`.
- Rename `ProcessTransport` option `execArgs` to `droidExecExtraArgs`.
- Remove uses of the retired `gracePeriod` and `spawnRetry` transport options.
- Direct `DroidClient` permission and ask-user handlers now receive complete
  request events. High-level session handlers continue to receive request
  parameters.
- Treat failed writes as `ProtocolError`. Unexpected subprocess exits now
  propagate `ProcessExitError` directly.
- Expect incoming session notifications to be validated as complete
  notification envelopes.

The following exports were removed:

- `ProtocolEngine`
- `dispatchNotification`
- `DroidClientTransport`
- `TransportMessage`
- `MessageCallback`
- `ErrorCallback`
- `PermissionHandler`
- `AskUserHandler`
- `NotificationCallback`
- `NotificationFilter`
- `NotificationListener`

Use `DroidClient`, the current handler types, and
`StringFramedDroidClientTransport` instead.

### 5. Verify the migration

```bash
npm run typecheck
npm run lint
npm run format:check
```

For a runtime check that does not create an agent session:

```bash
npx tsx examples/node/list-sessions.ts
```
