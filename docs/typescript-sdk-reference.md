# Factory TypeScript SDK

The Factory TypeScript SDK lets applications run Droid, continue conversations,
stream work, control tools, and connect to a running Droid daemon.

The public npm package is `@factory/droid-sdk`.

This page is the single user-facing SDK guide. The package's exported
TypeScript declarations remain authoritative for its compile-time API surface.

## Overview

The SDK has two main runtimes.

| Runtime | Import                    | Use it for                                                      |
| ------- | ------------------------- | --------------------------------------------------------------- |
| Node    | `@factory/droid-sdk/node` | Scripts, CI, local tools, and apps that can start the Droid CLI |
| Daemon  | `@factory/droid-sdk`      | Browser or Node apps that connect to an existing Droid daemon   |

The Node runtime starts one `droid daemon` for the whole process and runs every
session on it. The daemon runtime connects to a daemon over WebSocket and can
manage several sessions through one connection. Both runtimes return the same
`DroidSession` handle.

The root import is browser-safe. The `/node` import adds the shared local
droid, `configure()`, `startDaemon()`, and SDK MCP tool APIs.

`@factory/droid-sdk/exec` is the frozen 0.11.0 API, which starts one
`droid exec` per session. It is deprecated and stays until at least March 1, 2027. Use it only for code that cannot move to `/node` yet.

## Requirements and installation

Install the package:

```bash
npm install @factory/droid-sdk
```

Use Node.js 20 or later. The SDK package declares Node.js 18, but version
0.10.0 needs the global Web Crypto API, which Node.js 18 provides only with the
`--experimental-global-webcrypto` flag.

By default, Node session APIs start the `droid` CLI from `PATH` as
`droid daemon --listen ipc`. SDK 0.12.0 needs `droid` 1.0.0 or newer; the SDK
refuses an older one with a `ConnectionError`:

```text
droid (`/usr/local/bin/droid`) is too old for @factory/droid-sdk 0.12.0,
which needs droid 1.0.0 or newer. Update droid
(https://docs.factory.ai/droid-cli/quickstart), or pass `execPath` to
`configure()` for a newer one.
```

The message names the `droid` version to install, so compare it with
`droid --version`. A droid the SDK starts from `PATH` or `execPath` never
updates itself. On Windows, point
`execPath` at `droid.exe`; the SDK refuses `.cmd` and `.bat` shims.

Some features need a newer `droid`, 1.28.0 at most. The `cwd` filter of
`listSessions()` and pages of more than 100 sessions need 1.26.0, a
non-blocking AskUser handler needs 1.25.0, and approving a spec into a new
session and `preloadToolIds` need 1.28.0. A feature the `droid` is too old for
is refused with the same error, which then names the feature and the version.

Set an API key:

```bash
export FACTORY_API_KEY="your-key"
```

To pass the key, executable, or environment in code, call `configure()` once,
before the first Node call starts the shared droid. It throws once that droid
is starting or running.

```ts
import { configure } from '@factory/droid-sdk/node';

configure({
  apiKey: process.env.MY_FACTORY_KEY,
  execPath: '/opt/droid/bin/droid',
  env: { HTTPS_PROXY: 'http://proxy:8080' },
  maxSessions: 8,
});
```

To use two API keys or two binaries in one process, call `startDaemon()` once
for each. Each call starts and owns a separate droid, and `disconnect()` stops
it:

```ts
import { startDaemon } from '@factory/droid-sdk/node';

const droid = await startDaemon({ apiKey: process.env.OTHER_FACTORY_KEY });
const session = await droid.sessions.create({ cwd: process.cwd() });
await session.close();
droid.disconnect();
```

### Browser security

The daemon client currently authenticates with a Factory API key. Use browser
examples only in trusted local tools. Do not ship a Factory API key in a public
website, commit it to source control, or put it in a URL.

An HTTPS page must connect with `wss://`. Local pages served over HTTP can use
`ws://`.

## Quick start

### Run one prompt

**Runtime: Node**

```ts
import { run } from '@factory/droid-sdk/node';

const result = await run('Summarize this repository.');

if (!result.success) {
  throw new Error(result.error?.message ?? 'The run did not complete.');
}

console.log(result.text);
```

`run()` creates a session, waits for its final result, and closes the session.
Use it for one-shot work.

### Continue a conversation

**Runtime: Node**

```ts
import { createSession, DroidMessageType } from '@factory/droid-sdk/node';

const session = await createSession();

try {
  for await (const message of session.stream('What does this project do?')) {
    if (message.type === DroidMessageType.Assistant) {
      console.log(message.text);
    }
  }

  for await (const message of session.stream('What should I test first?')) {
    if (message.type === DroidMessageType.Assistant) {
      console.log(message.text);
    }
  }
} finally {
  await session.close();
}
```

Use a session when later prompts need context from earlier turns.

### Connect to a daemon

**Runtime: Node or trusted local browser**

Set `FACTORY_API_KEY`, start a local daemon, and run the complete
[`daemon-session.ts`](../examples/node/daemon-session.ts) Node example:

```bash
FACTORY_API_KEY=... npx tsx examples/node/daemon-session.ts
```

```ts
import { connectToDaemon, DroidMessageType } from '@factory/droid-sdk';

async function runWithDaemon(apiKey: string, cwd: string) {
  const droid = await connectToDaemon({
    url: 'ws://127.0.0.1:37643',
    auth: { apiKey },
  });

  const session = await droid.sessions.create({ cwd });

  try {
    for await (const message of session.stream('Summarize this repository.')) {
      if (message.type === DroidMessageType.Assistant) {
        console.log(message.text);
      }
    }
  } finally {
    await Promise.allSettled([session.close()]);
    droid.disconnect();
  }
}
```

In browser code, obtain both arguments from trusted local configuration. This
does not make an API key secret from browser JavaScript, so keep this pattern
restricted to trusted local pages.

## Core concepts

### Session

A session holds conversation history, settings, and a working directory.

Node sessions are created with `createSession()` or loaded with
`resumeSession()`. Daemon sessions are created or resumed through
`droid.sessions`.

### Turn

A turn starts when you send one prompt with `session.stream()`. A session can
run one turn at a time. Different daemon sessions can run turns concurrently.

### Stream message

`session.stream()` yields a discriminated message union. The default stream
contains complete user, assistant, tool, hook, error, and result messages.

### Result

Every normally completed stream ends with a result message. A result reports
success, interruption, or failure and includes final text, messages, duration,
turn count, and token usage when available.

### Lifecycle behavior

Node and daemon sessions are the same `DroidSession` class, so replacement
operations behave the same in both runtimes.

| Operation   | Returns                                 | Source handle                |
| ----------- | --------------------------------------- | ---------------------------- |
| `fork()`    | The fork, attached                      | Stays attached; close it too |
| `rewind()`  | `{ session, ...file counts }`           | Stays attached; close it too |
| `handoff()` | `{ session, removedCount }`             | Stays attached; close it too |
| `compact()` | `{ removedCount }`, compacting in place | Is the compacted session     |

See [Session lifecycle](#session-lifecycle) for examples.

## One-shot runs

**Runtime: Node**

```ts
declare function run(
  prompt: string,
  options?: RunOptions
): Promise<DroidResult>;
```

`run()` supports the same creation and message options as a Node session,
except partial stream events.

```ts
const result = await run('Review the authentication middleware.', {
  cwd: '/path/to/repository',
  modelId: 'model-id',
  reasoningEffort: ReasoningEffort.High,
  disabledToolIds: ['Execute'],
});
```

Common options:

| Option                         | Purpose                                        |
| ------------------------------ | ---------------------------------------------- |
| `cwd`                          | Working directory. Defaults to `process.cwd()` |
| `modelId`                      | Model selection                                |
| `reasoningEffort`              | Model reasoning level                          |
| `autonomyLevel`                | Permission policy level                        |
| `interactionMode`              | Auto, spec, or mission mode. AGI is deprecated |
| `specModeModelId`              | Model used in spec mode                        |
| `specModeReasoningEffort`      | Reasoning level used in spec mode              |
| `disabledToolIds`              | Tools that Droid cannot use                    |
| `autoRejectPermissionRequests` | Reject all permission requests automatically   |
| `disableBuiltinSkills`         | Hide Factory-provided built-in skills          |
| `permissionHandler`            | Handles permission requests                    |
| `askUserHandler`               | Answers AskUser requests                       |
| `tags`                         | Session attribution tags                       |
| `images`                       | Base64 image attachments                       |
| `files`                        | Text or PDF attachments                        |
| `outputFormat`                 | JSON schema for structured output              |
| `abortSignal`                  | Cancels the run                                |
| `mcpServers`                   | MCP servers available to the session           |
| `runtimeSettingsPath`          | Absolute path of a `--settings` file           |

`apiKey`, `execPath`, and `env` belong to the shared droid, so set them with
`configure()`. A Computer session, `run(prompt, { environment, apiKey })`,
still takes `apiKey`. `execArgs` is refused with a `DroidClientError`; pass
a `--settings` file as `runtimeSettingsPath` instead. `transport`,
`machineId`, and `sessionSource` have no replacement. `observability` has a
process-wide one; see [Observability](#observability).

## Sessions

### Create a Node session

```ts
import { createSession } from '@factory/droid-sdk/node';

const session = await createSession({
  cwd: process.cwd(),
  modelId: 'model-id',
});
```

When omitted, `cwd` defaults to `process.cwd()`. Model and reasoning defaults
come from Droid settings.

### Resume a Node session

```ts
import { resumeSession } from '@factory/droid-sdk/node';

const session = await resumeSession('session-id');
```

The saved session owns its working directory and settings. Resume options can
change handlers, disabled tools, and MCP servers, but cannot replace saved
model or working-directory settings. `resumeSession()` reopens sessions on
this process's shared droid only.

### Session state

```ts
console.log(session.id);
console.log(session.cwd);
console.log(session.settings.modelId);
```

`settings` and `cwd` update when the running session reports changes.

### Update settings

```ts
await session.updateSettings({
  modelId: 'model-id',
  reasoningEffort: ReasoningEffort.High,
  autonomyLevel: AutonomyLevel.Low,
  disabledToolIds: ['Execute'],
});
```

Public settings include model, reasoning, interaction mode, autonomy, spec
mode settings, tags, mission settings, compaction settings, and disabled tools.

### Rename a session

```ts
await session.rename({ title: 'Authentication review' });
```

### Discover saved Node sessions

```ts
import { listSessions } from '@factory/droid-sdk/node';

const { sessions, pagination } = await listSessions({
  filter: { cwd: process.cwd() },
  limit: 10,
});
const next = await listSessions({
  filter: { cwd: process.cwd() },
  cursor: pagination.nextCursor,
});
```

`listSessions()` asks the shared droid and resolves with one page, newest
first: 20 sessions by default, at most 1000. Pass `pagination.nextCursor` as
`cursor` for the next page; it is `null` on the last one. Pass only a
`nextCursor` value or `null` as `cursor`. Without
`filter.cwd`, it lists the sessions of every directory. A relative
`filter.cwd` resolves against `process.cwd()`.

### Close a session

Call `close()` in `finally` when your code owns a Node session.

```ts
const session = await createSession();

try {
  // Use the session.
} finally {
  await session.close();
}
```

## Streaming

### Complete messages

Complete messages are the default.

```ts
for await (const message of session.stream('Find the failing test.')) {
  switch (message.type) {
    case DroidMessageType.Assistant:
      console.log(message.text);
      break;
    case DroidMessageType.ToolCall:
      console.log(`Tool: ${message.name}`);
      break;
    case DroidMessageType.Result:
      console.log(message.subtype);
      break;
  }
}
```

Default message types:

| Type          | Purpose                              |
| ------------- | ------------------------------------ |
| `assistant`   | Complete assistant message           |
| `user`        | User message recorded by the session |
| `tool_call`   | Complete tool request                |
| `tool_result` | Complete tool result                 |
| `hook`        | Hook execution                       |
| `error`       | Runtime error event                  |
| `result`      | Final turn result                    |

### Partial events

Use partial events only when the application needs live text, thinking, tool
progress, usage, or state updates.

```ts
for await (const event of session.stream('Explain the test failure.', {
  includePartialMessages: true,
})) {
  if (event.type === DroidMessageType.AssistantTextDelta) {
    process.stdout.write(event.text);
  }
}
```

Partial streams can also include thinking deltas, tool-call deltas, tool
progress, token updates, permission results, settings changes, working-state
changes, MCP status, and mission events.

### Stream concurrency

One session handle can have one active stream. Starting another active stream
throws `ConcurrentStreamError`.

Daemon sessions on the same connection may stream concurrently.

### Stop consuming a stream

Breaking out of a stream early interrupts the active server turn.

## Inputs and outputs

### Images

```ts
const result = await run('Describe this image.', {
  images: [
    {
      type: 'base64',
      data: base64Png,
      mediaType: 'image/png',
    },
  ],
});
```

Supported image types are JPEG, PNG, GIF, and WebP.

### Documents

```ts
for await (const _message of session.stream('Summarize this document.', {
  files: [
    {
      type: 'text',
      mediaType: 'text/plain',
      data: report,
      name: 'report.txt',
    },
  ],
})) {
  // Consume messages.
}
```

Document inputs support plain text and base64 PDF data.

### Structured output

Use structured output when another system needs a predictable result.

```ts
import { OutputFormatType, run } from '@factory/droid-sdk/node';

const result = await run('Review this function for correctness issues.', {
  outputFormat: {
    type: OutputFormatType.JsonSchema,
    schema: {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              line: { type: 'number' },
              severity: {
                type: 'string',
                enum: ['low', 'medium', 'high'],
              },
              message: { type: 'string' },
            },
            required: ['line', 'severity', 'message'],
          },
        },
      },
      required: ['summary', 'findings'],
    },
  },
});

if (!result.success) {
  throw new Error(
    result.structuredOutputError?.message ??
      result.error?.message ??
      'Structured output failed.'
  );
}

console.log(result.structuredOutput);
```

`structuredOutput` is typed as `unknown`. Validate or narrow it before passing
it to another system. A successful result can omit structured output.

### Result metadata

```ts
console.log(result.sessionId);
console.log(result.durationMs);
console.log(result.turnCount);
console.log(result.tokenUsage);
console.log(result.messages);
```

`tokenUsage` is `null` when usage is unavailable.

## Cancellation and interruption

### Abort one turn

```ts
const controller = new AbortController();

setTimeout(() => controller.abort(), 5_000);

for await (const message of session.stream('Perform a long review.', {
  abortSignal: controller.signal,
})) {
  // Handle messages.
}
```

The stream throws the abort reason after interrupting the active turn.

### Interrupt and keep the session

```ts
await session.interrupt();
```

`interrupt()` stops the active turn on the server. The stream continues to its
terminal result, normally with subtype `interrupted`. The session remains
usable for later prompts.

A session-level abort signal passed to `createSession()` closes the whole
session when aborted.

## Permissions and user input

### Autonomy

```ts
import { AutonomyLevel } from '@factory/droid-sdk/node';

const session = await createSession({
  autonomyLevel: AutonomyLevel.Off,
});
```

Levels are `Off`, `Low`, `Medium`, and `High`. When omitted, Droid settings
choose the default.

### Permission handler

```ts
import {
  AutonomyLevel,
  ToolConfirmationOutcome,
  ToolConfirmationType,
  createSession,
} from '@factory/droid-sdk/node';

const session = await createSession({
  autonomyLevel: AutonomyLevel.Off,
  permissionHandler(request) {
    const confirmations = request.toolUses.flatMap((use) =>
      use.details.type === ToolConfirmationType.Script
        ? use.details.calls.map((call) => call.confirmation)
        : [use.details]
    );
    const safe =
      confirmations.length > 0 &&
      confirmations.every(
        (details) => details.type === ToolConfirmationType.Create
      );

    return safe
      ? ToolConfirmationOutcome.ProceedOnce
      : ToolConfirmationOutcome.Cancel;
  },
});
```

A `Script` request batches several tool calls into one confirmation. Inspect
each entry in `details.calls` and approve the request only when every call is
allowed.

The tool that Droid uses for a task depends on the model. For example, some
models create files with `ApplyPatch` instead of `Create`. Each
`ApplyPatch` request lists its files in `details.files`; see
`examples/node/permission-handler.ts`.

The handler must return an outcome supplied by the request. Invalid results and
handler errors cancel the request.

Without a handler, permission requests are cancelled.

### AskUser handler

```ts
const result = await run('Ask me which environment to deploy.', {
  askUserHandler(request) {
    return {
      answers: request.questions.map((question) => ({
        index: question.index,
        question: question.question,
        answer: question.options[0] ?? 'none',
      })),
    };
  },
});
```

To decline:

<!-- snippet-skip -->

```ts
return { cancelled: true, answers: [] };
```

Without a handler, AskUser requests are declined.

### Disable tools

```ts
const session = await createSession({
  disabledToolIds: ['Execute'],
});
```

Tool IDs are strings. Use `listTools()` to inspect the tools available to the
current session.

```ts
const tools = await session.listTools();

for (const tool of tools) {
  console.log(tool.id, tool.allowed);
}
```

The public SDK provides subtractive `disabledToolIds`. It does not expose a
restrictive allowlist.

## Tools and extensions

### Skills

```ts
import { SettingsLevel } from '@factory/droid-sdk/node';

const { skills } = await session.listSkills();

await session.setSkillDisabled({
  skillName: 'skill-name',
  disabled: true,
  settingsLevel: SettingsLevel.Project,
});
```

Skills may come from project, personal, built-in, or automation settings.

### SDK MCP tools

**Runtime: Node**

Use an SDK MCP server to define an in-process tool with a typed Zod input.

```ts
import { z } from 'zod';
import {
  createSdkMcpServer,
  createSession,
  tool,
} from '@factory/droid-sdk/node';

const tools = createSdkMcpServer({
  name: 'review-tools',
  tools: [
    tool(
      'lookup_owner',
      'Returns the owner of a file',
      { path: z.string() },
      ({ path }) => `Owner for ${path}: platform-team`
    ),
  ],
});

const session = await createSession({
  mcpServers: [tools],
});
```

The SDK starts an authenticated loopback MCP server and closes it with the
session.

### External MCP servers

Node sessions can add, remove, toggle, list, and authenticate MCP servers.

```ts
await session.addMcpServer({
  name: 'docs',
  type: 'http',
  url: 'https://example.com/mcp',
});

const servers = await session.listMcpServers();
const tools = await session.listMcpTools();
```

The daemon client exposes the complete MCP management API through `droid.mcp`.

### Hooks

Hooks are configured in `.factory/hooks.json`. They can run before or after
tools, when prompts are submitted, when notifications arrive, during
compaction, and when sessions or subagents stop.

Hook events are available in the stream:

```ts
for await (const message of session.stream('Run the tests.')) {
  if (message.type === DroidMessageType.Hook) {
    console.log(message.status, message.command);
  }
}
```

The SDK exposes hook schemas and types, but does not provide a programmatic
hook-registration API.

### Raw notifications

**Runtime: Node**

```ts
const unsubscribe = session.onNotification(
  (notification) => console.log(notification),
  { type: SessionNotificationType.SETTINGS_UPDATED }
);

unsubscribe();
```

The callback receives the notification itself, such as
`{ type: 'settings_updated', ... }`, not a JSON-RPC envelope. Use raw
notifications only when the typed stream does not expose the event you need.

## Session lifecycle

### Replacement handles

`fork()` returns the fork, attached. `rewind()` and `handoff()` return the new
session in `session`. The source stays attached and usable, so close every
handle you get. Each new session counts toward the shared droid's session
limit.

`compact()` summarizes history in place and resolves with `{ removedCount }`.
Keep using the same handle.

```ts
const forked = await session.fork();

const { removedCount } = await forked.compact();

const {
  session: rewound,
  restoredCount,
  deletedCount,
} = await forked.rewind({
  messageId,
  filesToRestore,
  filesToDelete,
  forkTitle: 'Before the failed change',
});

const { session: successor } = await session.handoff();

await Promise.all([
  session.close(),
  forked.close(),
  rewound.close(),
  successor.close(),
]);
```

Until the daemon has created the new session, the source refuses other calls.
Do not replace a session while it has an active stream.

Daemon replacement locking is local to one client handle. Avoid replacing or
streaming the same session through several daemon clients at once.

## Spec mode

Create a session in spec mode:

```ts
import {
  createSession,
  DroidInteractionMode,
  ReasoningEffort,
} from '@factory/droid-sdk/node';

const session = await createSession({
  interactionMode: DroidInteractionMode.Spec,
  specModeReasoningEffort: ReasoningEffort.High,
});
```

Enter spec mode later:

```ts
await session.enterSpecMode({
  specModeReasoningEffort: ReasoningEffort.High,
});
```

When Droid asks to leave spec mode, a permission handler can approve
implementation in the same session or hand it to a new session.

| Outcome                 | Behavior                                            |
| ----------------------- | --------------------------------------------------- |
| `ProceedOnce`           | Continue in the same session                        |
| `ProceedNewSessionHigh` | Start implementation in a new high-autonomy session |

After a `ProceedNewSessionHigh` handoff, the planning turn's
`agent_turn_completed` notification carries the reason `spec_handoff`. When
droid reports the session that implemented the spec, the notification names it
in `newSessionId`.

## Daemon and browser applications

### Connect

```ts
const droid = await connectToDaemon({
  url: 'ws://127.0.0.1:37643',
  auth: { apiKey },
  permissionHandler,
  askUserHandler,
  onAuthenticationError(error) {
    console.error(error);
  },
});
```

Connection-level handlers become defaults for created and resumed sessions.
Per-session handlers override them.

### Create and resume

```ts
const created = await droid.sessions.create({
  cwd: '/path/to/repository',
});

const resumed = await droid.sessions.resume('session-id');
```

### List and inspect history

```ts
const { sessions } = await droid.sessions.list({ limit: 20 });

const messages = await droid.sessions.getMessages(sessions[0].id, {
  limit: 50,
});

const matches = await droid.sessions.search({
  query: 'authentication failure',
});
```

The daemon session resource also supports opened-session listing,
archive/unarchive, rename, settings, context information, and queued-message
operations.

### Concurrent sessions

Different daemon sessions can stream over one connection at the same time.

```ts
await Promise.all([
  consume(first.stream('Review the API.')),
  consume(second.stream('Review the tests.')),
]);
```

### Cleanup

| Operation            | Daemon session | Local handle           | Connection |
| -------------------- | -------------- | ---------------------- | ---------- |
| `session.detach()`   | Keeps running  | Detached               | Retained   |
| `session.close()`    | Ends           | Detached after success | Retained   |
| `droid.disconnect()` | Keeps running  | All detached           | Destroyed  |

Detached handles cannot be reused. Resume the session to obtain a new handle.

### Stable daemon resources

| Namespace      | Main methods                                                                                                                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sessions`     | `list`, `listOpened`, `create`, `resume`, `getMessages`, `search`, `archive`, `unarchive`, `rename`, `updateSettings`, `resolveQueuedMessage`, `killWorker`, `getRewindInfo`, `rewind`, `compact`, `fork`, `getContextBreakdown` |
| `workspace`    | `changeDirectory`, `validateDirectory`, `checkTrust`, `trust`, `listFiles`, `searchFiles`, `getFileContent`                                                                                                                      |
| `settings`     | `getDefaults`, `updateDefaults`                                                                                                                                                                                                  |
| `customModels` | `list`, `upsert`, `delete`                                                                                                                                                                                                       |
| `ssh`          | `installKey`                                                                                                                                                                                                                     |
| `updates`      | `trigger`                                                                                                                                                                                                                        |
| `relay`        | `start`, `stop`, `status`                                                                                                                                                                                                        |
| `terminals`    | `create`, `write`, `resize`, `close`, `list`                                                                                                                                                                                     |
| `mcp`          | `getConfig`, `updateConfig`, `addServer`, `removeServer`, `toggleServer`, authentication, registry, and tool methods                                                                                                             |
| `skills`       | `list`, `setDisabled`                                                                                                                                                                                                            |
| `commands`     | `list`                                                                                                                                                                                                                           |
| `plugins`      | `listAvailable`, `listInstalled`, `install`, `uninstall`, `setEnabled`, `update`                                                                                                                                                 |
| `marketplaces` | `list`, `add`, `remove`, `update`                                                                                                                                                                                                |
| `automations`  | `list`, `run`, `pause`, `resume`, history, visual, create, update, rename, delete, fork, and config methods                                                                                                                      |
| `git`          | `getDiff`, `listBranches`, `checkoutBranch`, `push`, `commit`, `createPullRequest`, `resolvePullRequestStatuses`                                                                                                                 |
| `feedback`     | `submitBugReport`                                                                                                                                                                                                                |

### Facade return shapes

The namespaced daemon facade normalizes common collection results:

- `sessions.list()` returns one page, `{ sessions, pagination }`, of session
  summaries with `id`, `messageCount`, and `modifiedTime`.
- `sessions.getMessages()` returns the message array directly.
- Collection methods such as `customModels.list()`, `terminals.list()`,
  `mcp.listRegistry()`, `mcp.listTools()`, `commands.list()`, and the plugin,
  marketplace, and automation list methods return arrays.
- Methods whose protocol result includes additional metadata retain the result
  object. This includes `sessions.search()`, `mcp.listServers()`, and
  `skills.list()`.

The low-level `DaemonClient` returns canonical protocol response types instead
of these normalized facade shapes.

## Observability

**Runtime: Node**

SDK 0.12 removed the `observability` session option and the
`DroidObservability` types from the root and `/node` entry points. To set
logging, metrics, and tracing sinks for the whole process, call
`configureDaemonCoreDeps()` (see
[Low-level daemon integration](#low-level-daemon-integration)). Nothing
replaces the option for a single session. The deprecated
`@factory/droid-sdk/exec` entry point keeps the 0.11.0 option, so code that
needs per-session sinks can keep using it there:

<!-- snippet-prelude: import { createSession } from '@factory/droid-sdk/exec'; -->

```ts
const session = await createSession({
  observability: {
    logger: {
      log(event) {
        console.log(event.level, event.message);
      },
    },
    metrics: {
      record(event) {
        console.log(event.name, event.value);
      },
    },
    tracing: {
      inject(carrier) {
        carrier.traceparent = currentTraceparent;
      },
    },
  },
});
```

Observability sinks must not throw into SDK operations. The SDK avoids sending
prompt text, message content, tool inputs, raw output, and stack traces through
its observability contracts.

## Advanced resources

### Low-level daemon integration

Most applications should use `connectToDaemon()`. The root entrypoint also
exports `DaemonClient`, `DaemonSessionController`, `MultiSessionStateManager`,
`MultiMissionStateManager`, `WebSocketDaemonTransport`, daemon events, and
canonical protocol types for hosts that need custom connection or state
ownership.

Node-only IPC and in-process transports come from the `/node` entrypoint:

```ts
import { DaemonClient, MachineType } from '@factory/droid-sdk';
import {
  InProcessDaemonClientTransport,
  type InProcessDaemonClientTransportOptions,
  type InProcessMessageHandler,
} from '@factory/droid-sdk/node';

function createInProcessClient(
  sendMessage: InProcessMessageHandler,
  onMessage: NonNullable<InProcessDaemonClientTransportOptions['onMessage']>
) {
  const transport = new InProcessDaemonClientTransport({
    sendMessage,
    onMessage,
  });

  return new DaemonClient({
    machineType: MachineType.Local,
    transport,
  });
}
```

In-process transports exchange `JsonRpcMessage` objects directly, so the
handlers do not parse or stringify messages. The root also exports
`WebSocketDaemonTransport`; the `/node` entrypoint exports
`IpcDaemonClientTransport`.

To observe raw daemon traffic, register a handler with
`DaemonClient.onTransportMessage()`. The handler receives `JsonRpcMessage`
objects.

Hosts can inject daemon-core logging, metrics, tracing, and domain helpers once
at startup:

```ts
import { configureDaemonCoreDeps } from '@factory/droid-sdk';

configureDaemonCoreDeps({
  logger: {
    info: (message, metadata) => logger.info(message, metadata),
    error: (message, metadata) => logger.error(message, metadata),
  },
});
```

Unspecified dependencies keep their standalone defaults.

### Low-level Node integration

Most Node applications should use `run()`, `DroidSession`, `startDaemon()`, or
`connectToDaemon()`. SDK 0.12 removed `DroidClient`, `ProcessTransport`,
`DroidProcessManager`, `withJsonRpcCodec`, and the other `droid exec`
transport exports from `/node`.

To drive a `droid exec` child over stream-jsonrpc yourself, write to the
protocol as
[Build custom flows on raw JSON-RPC](https://docs.factory.ai/droid-exec/overview#build-custom-flows-on-raw-json-rpc)
describes, or import `DroidClient` and `ProcessTransport` from the deprecated
`@factory/droid-sdk/exec` entry point, which still exports the 0.11.0 client.

### Context and token usage

Read the current context-window estimate:

```ts
const stats = await session.getContextStats();

console.log(stats.used, stats.remaining, stats.limit, stats.accuracy);
```

Enable partial messages to receive live token updates:

```ts
for await (const message of session.stream('Summarize this repository.', {
  includePartialMessages: true,
})) {
  if (message.type === DroidMessageType.TokenUsageUpdate) {
    console.log(message.inputTokens, message.outputTokens);
  }
}
```

The final result's `tokenUsage` contains the last observed totals or `null`.

### Factory REST API

The browser-safe root exports REST helpers for Factory computers, machine
templates, metrics, dependency installation, and remote-session listing.

```ts
import { listComputers, listRemoteSessions } from '@factory/droid-sdk';

const options = { apiKey: process.env.FACTORY_API_KEY! };

const computers = await listComputers(options);
const sessions = await listRemoteSessions(options);
```

REST calls use `https://api.factory.ai` by default. Pass `baseUrl` to target a
different Factory API host.

| Resource            | Functions                                                                                                                                       |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Machine templates   | `listMachineTemplates`, `getMachineTemplate`                                                                                                    |
| Environments        | `listEnvironments`                                                                                                                              |
| Computers           | `listComputers`, `getComputer`, `getComputerByName`, `createComputer`, `updateComputer`, `deleteComputer`, `restartComputer`, `refreshComputer` |
| Computer operations | `getComputerMetrics`, `retryInstallDeps`                                                                                                        |
| Remote sessions     | `listRemoteSessions`, `listRemoteSessionElicitations`, `answerRemoteSessionElicitation`                                                         |

The `@factory/droid-sdk/api` entry point exports a client generated from the
public Factory API spec, with one function per operation. Each operation takes
`{ client }` from `createFactoryClient()` and resolves `{ data, error }`,
where `error` holds the body of an HTTP error response. A network failure, an
abort, or a response that cannot be parsed rejects the call instead, and
`throwOnError: true` makes HTTP errors reject too. Several names, such as
`listComputers`, exist on both entry points with different contracts, so a
file that imports both should alias the shared names.

```ts
import { createFactoryClient, listComputers } from '@factory/droid-sdk/api';

const client = createFactoryClient({ apiKey: process.env.FACTORY_API_KEY! });
const { data, error } = await listComputers({ client });
```

See [`examples/node/rest-api.ts`](../examples/node/rest-api.ts).

### Unstable daemon resources

APIs under `droid.unstable` may change between SDK releases.

| Namespace       | Main methods or resources                         |
| --------------- | ------------------------------------------------- |
| `crons`         | `list`, `create`, `update`, `delete`              |
| `missions`      | `inspectReadiness`, `acknowledgeReadinessWarning` |
| `workstreams`   | `start`, `list`, `updateSettings`                 |
| `semanticDiff`  | `getCache`, `saveCache`, `generate`               |
| `fileTransfers` | `push`, `pull`                                    |
| `proxy`         | `getToken`                                        |

See [`examples/node/start-workstream.ts`](../examples/node/start-workstream.ts)
for `workstreams.start()`.

Keep unstable API use behind an application-owned adapter.

For example, schedule a prompt in an open session through the unstable cron
resource. A cron belongs to one session and sends its prompt to that session:

```ts
const cron = await droid.unstable.crons.create({
  kind: 'session_prompt',
  scope: { type: 'session', sessionId: session.id, sessionCwd: '/workspace' },
  schedule: { expression: '0 * * * *', recurring: true },
  payload: {
    type: 'prompt',
    prompt: 'Check repository health',
    target: { type: 'same_session' },
  },
});

await droid.unstable.crons.update(cron.id, { status: 'paused' });
await droid.unstable.crons.delete(cron.id);
```

## API reference

### Node functions

| API                                  | Returns                              |
| ------------------------------------ | ------------------------------------ |
| `run(prompt, options?)`              | `Promise<DroidResult>`               |
| `createSession(options?)`            | `Promise<DroidSession>`              |
| `resumeSession(sessionId, options?)` | `Promise<DroidSession>`              |
| `listSessions(options?)`             | `Promise<DaemonSessionListResponse>` |
| `listModels(options?)`               | `Promise<ModelInfo[]>`               |
| `configure(config)`                  | `void`                               |
| `startDaemon(config?)`               | `Promise<ConnectedDroid>`            |
| `createSdkMcpServer(options)`        | `SdkMcpServer`                       |
| `tool(...)`                          | `DroidTool`                          |

### `DroidSession`

| Member                    | Purpose                                  |
| ------------------------- | ---------------------------------------- |
| `id`                      | Session ID                               |
| `cwd`                     | Live working directory                   |
| `settings`                | Live read-only settings                  |
| `stream()`                | Run one turn                             |
| `interrupt()`             | Stop the active turn                     |
| `updateSettings()`        | Update session settings                  |
| `enterSpecMode()`         | Change to spec mode                      |
| `listTools()`             | List normalized tools                    |
| `listSkills()`            | List skills                              |
| `setSkillDisabled()`      | Enable or disable a skill                |
| `addMcpServer()`          | Add an MCP server                        |
| `removeMcpServer()`       | Remove an MCP server                     |
| `toggleMcpServer()`       | Enable or disable an MCP server          |
| `listMcpServers()`        | List MCP servers                         |
| `listMcpTools()`          | List MCP tools                           |
| `authenticateMcpServer()` | Start MCP authentication                 |
| `getContextStats()`       | Read context usage                       |
| `getRewindInfo()`         | Inspect rewindable file changes          |
| `rewind()`                | Open a rewound session; keep this one    |
| `compact()`               | Summarize history in place               |
| `handoff()`               | Open a summarized session; keep this one |
| `fork()`                  | Open a fork; keep this one               |
| `rename()`                | Change the session title                 |
| `onNotification()`        | Subscribe to raw notifications           |
| `detach()`                | Stop receiving events; keep it running   |
| `close()`                 | Close the session and owned resources    |

### Result states

| Subtype                   | `success` | `interrupted` | Meaning                   |
| ------------------------- | --------- | ------------- | ------------------------- |
| `success`                 | `true`    | `false`       | Turn completed            |
| `interrupted`             | `false`   | `true`        | Turn was stopped          |
| `error_during_execution`  | `false`   | `false`       | Runtime failure           |
| `error_structured_output` | `false`   | `false`       | Structured-output failure |

Common result fields:

```ts
interface DroidResultFields {
  type: 'result';
  subtype:
    | 'success'
    | 'interrupted'
    | 'error_during_execution'
    | 'error_structured_output';
  sessionId: string;
  durationMs: number;
  tokenUsage: TokenUsage | null;
  messages: DroidStreamEvent[];
  text: string;
  turnCount: number;
  success: boolean;
  interrupted: boolean;
  structuredOutput?: unknown;
  structuredOutputError?: StructuredOutputError | null;
  error: ErrorEvent | null;
}
```

### Main enums

| Enum                   | Values                                                                           |
| ---------------------- | -------------------------------------------------------------------------------- |
| `AutonomyLevel`        | `Off`, `Low`, `Medium`, `High`                                                   |
| `DroidInteractionMode` | `Auto`, `Spec`, `Mission`; `AGI` is deprecated                                   |
| `ReasoningEffort`      | `None`, `Dynamic`, `Off`, `Minimal`, `Low`, `Medium`, `High`, `ExtraHigh`, `Max` |
| `OutputFormatType`     | `JsonSchema`                                                                     |

Model IDs and tool IDs are strings. Discover available models and tools at
runtime instead of treating them as closed enums.

### Main errors

Universal errors:

| Error                      | Meaning                                       |
| -------------------------- | --------------------------------------------- |
| `ConcurrentStreamError`    | A session handle already has an active stream |
| `SessionReplacementError`  | The new session could not be opened           |
| `AuthenticationError`      | Droid refused the API key                     |
| `AbortError`               | A daemon operation was aborted                |
| `ConnectionClosedError`    | Daemon connection closed                      |
| `JsonRpcRequestError`      | Daemon JSON-RPC request failed                |
| `RelayConnectionError`     | Relay connection failed                       |
| `WebSocketConnectionError` | WebSocket connection failed                   |

Errors from Node sessions, exported from the root and `/node` entry points:

| Error              | Meaning                                                     |
| ------------------ | ----------------------------------------------------------- |
| `DroidClientError` | Base Node client error; also a refused option               |
| `ConnectionError`  | Droid connection failed, a detached handle, or an old droid |
| `TimeoutError`     | A request timed out                                         |
| `ProtocolError`    | Protocol or API response failed                             |

SDK 0.12 removed `SessionReplacedError`, `SessionNotFoundError`,
`ProcessExitError`, `DroidConnectionEndedError`, `InvalidSessionCwdError`,
`SessionError`, `RequestCancelledError`, and `PickOptionsUnavailableError`.
Catch `JsonRpcRequestError` for a request droid answers with an error,
`ConnectionClosedError` for a connection that closes before a request is
answered, and `ConnectionError` for a detached handle or a session whose host
ends during a turn.

### Custom transports

**Runtime: Node, advanced**

SDK 0.12 removed the `transport` session option. Node sessions always run on a
droid that the SDK starts or that `connectToDaemon()` reaches. To connect
through your own channel, give `DaemonClient` a custom daemon transport; see
[Low-level daemon integration](#low-level-daemon-integration).

## Errors and limitations

### Handle results explicitly

```ts
const result = await run('Run the test suite.');

switch (result.subtype) {
  case 'success':
    console.log(result.text);
    break;
  case 'interrupted':
    console.log('The run was interrupted.');
    break;
  case 'error_during_execution':
  case 'error_structured_output':
    console.error(
      result.structuredOutputError?.message ??
        result.error?.message ??
        'Unknown error'
    );
    break;
}
```

### Known limitations

- Daemon replacement locking does not coordinate separate clients.
- Browser daemon authentication currently requires an API key.
- After a new-session spec handoff, the implementation streams on the same
  handle. The planning turn's `agent_turn_completed` notification carries the
  reason `spec_handoff`.
- A blank or non-numeric `cursor` throws a `ZodError` before the request is
  sent, not a `DroidClientError`.
- `interrupt()` resolves when the turn ends and has no time limit of its own.
- A Computer session ends if its relay connection drops, and the SDK cannot
  reattach to it.
- `@factory/droid-sdk/exec` is deprecated and frozen at 0.11.0.

## Runnable examples

The package includes runnable examples for one-shot runs, streaming, partial
events, sessions, resume, model selection, permissions, AskUser, image and
document attachments, structured output, SDK and external MCP tools, skills,
hooks, observability, spec mode, replacement lifecycle, daemon sessions,
concurrent browser sessions, daemon lifecycle operations, missions,
workstreams, and the Factory REST API.

All examples are under:

```text
examples/node/
examples/browser/
```

Run a Node example directly:

```bash
npx tsx examples/node/run.ts
```

Set `FACTORY_API_KEY` and put `droid` on `PATH` before you run the examples.
Use an API key for the same environment as the CLI.
The examples inherit your CLI settings, hooks, and MCP configuration.
Use a test project for examples that inspect or change files.

Some examples need additional input:

- `resume-session.ts`: pass an ID from a session you can safely continue.
- `model-selection.ts`: pass an ID from `model-discovery.ts`.
- `document-input.ts`: optionally pass a text or PDF path.
- `external-mcp.ts`: set `MCP_SERVER_URL` and, if necessary, `MCP_SERVER_TOKEN`.
- `daemon-session.ts`: start a daemon first. Set `DROID_DAEMON_URL` for a non-default address.
- `start-workstream.ts`: pass the workstream goal, and set `DROID_DAEMON_URL` for a running daemon whose account has access to workstreams.
- `non-blocking-ask-user.ts`: set `DROID_DAEMON_URL` for a running daemon whose account has access to workstreams. It starts a workstream and closes it.
- `custom-model-editing.ts`: set `DROID_DAEMON_URL`. Pass a raw index and a display name to rename one of your custom models; without them it only reads.
- `rest-api.ts`: optionally pass the API base URL.

Use compatible SDK and CLI versions. SDK 0.12.0 needs `droid` 1.0.0 or newer,
and refuses an older one with a `ConnectionError`. Some features need a newer
`droid`, 1.28.0 at most.
SDK 0.9.1 and earlier can reject newer protocol messages, including model
providers and Script permission requests.
A successful result without assistant text does not prove that streaming works.
Do not remove permission checks to bypass a protocol mismatch.

| Topic                             | Node examples                                                                                                                    |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Runs and results                  | `run.ts`, `result-metadata.ts`, `custom-system-prompt.ts`                                                                        |
| Sessions                          | `multi-turn-session.ts`, `resume-session.ts`, `list-sessions.ts`, `rename-session.ts`, `init-metadata.ts`, `session-settings.ts` |
| Streaming and cancellation        | `session-stream.ts`, `partial-stream.ts`, `abort-session-stream.ts`, `interrupt-session.ts`                                      |
| Models                            | `model-discovery.ts`, `model-selection.ts`, `custom-model-editing.ts`                                                            |
| Inputs and outputs                | `image-attachment.ts`, `document-input.ts`, `structured-output.ts`                                                               |
| Permissions and user input        | `permission-handler.ts`, `ask-user-elicitation.ts`, `non-blocking-ask-user.ts`, `tool-controls.ts`                               |
| Extensions                        | `sdk-mcp-tool.ts`, `external-mcp.ts`, `skills.ts`, `hook-execution.ts`                                                           |
| Session lifecycle                 | `fork-session.ts`, `compact-session.ts`, `rewind-session.ts`                                                                     |
| Spec mode                         | `enter-spec-mode.ts`, `spec-mode-same-session.ts`, `spec-mode-new-session.ts`                                                    |
| Daemon, missions, and workstreams | `daemon-session.ts`, `mission.ts`, `start-workstream.ts`                                                                         |
| Factory REST API                  | `rest-api.ts`                                                                                                                    |
| Observability (`/exec` only)      | `observability.ts`                                                                                                               |

Start a mission in a test project and print orchestrator and worker progress.
`interactionMode: DroidInteractionMode.Mission` alone does not give the session
the mission tools. The example also passes a `mission-session` tag with
`role: DecompSessionType.Orchestrator` and a `missionId`, which makes the
session a mission orchestrator.
The default prompt asks the mission to create `CONTRIBUTING.md`.
The example fails if no worker starts.

```bash
npx tsx examples/node/mission.ts
```

Browser examples use an interactive local launcher. Start a daemon and the
example server in separate terminals:

```bash
droid daemon --host 127.0.0.1 --port 37643
npm run serve:browser-example
```

Open `http://127.0.0.1:8420/`, then enter the daemon WebSocket URL, Factory API
key, and working directory. The values stay in page memory and are not stored,
logged, added to the URL, or sent to the example server. The launcher includes
session streaming, concurrent sessions, session lifecycle operations, model
listing, and session listing examples.
