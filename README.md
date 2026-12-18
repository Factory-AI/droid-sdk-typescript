# @factory/droid-sdk

The Factory TypeScript SDK lets applications run Droid, continue conversations,
stream work, control tools, and connect to a running Droid daemon.

## Installation

```bash
npm install @factory/droid-sdk
```

Use Node.js 20 or later. The SDK package declares Node.js 18, but version
0.10.0 needs the global Web Crypto API, which Node.js 18 provides only with the
`--experimental-global-webcrypto` flag.

## Entrypoints

| Import                    | Runtime         | Purpose                                                                                   |
| ------------------------- | --------------- | ----------------------------------------------------------------------------------------- |
| `@factory/droid-sdk/node` | Node            | Run prompts and sessions on one shared local droid, and define SDK MCP tools              |
| `@factory/droid-sdk`      | Browser or Node | Connect to an existing Droid daemon and use browser-safe schemas, types, and REST helpers |
| `@factory/droid-sdk/exec` | Node            | Deprecated: the frozen 0.11.0 API, which starts one `droid exec` per session              |

## How 0.12 runs sessions

- **One droid per process.** The `/node` functions (`run()`,
  `createSession()`, `resumeSession()`, `listSessions()`, `listModels()`)
  share one `droid daemon` that the SDK starts from the `droid` CLI on `PATH`.
  It reads `FACTORY_API_KEY`. Call `configure()` once, before the first call,
  to set an API key, executable, or environment; it throws after the shared
  droid has started. For a second API key or binary in the same process, call
  `startDaemon()` once for each.
- **The CLI must be new enough.** SDK 0.12.0 needs `droid` 1.0.0 or newer.
  An older one is refused with a `ConnectionError` that says
  `droid (...) is too old for @factory/droid-sdk 0.12.0` and names the `droid`
  version it needs. Some features need a newer `droid`, 1.28.0 at most: the
  `cwd` filter of `listSessions()` needs 1.26.0, for example. The same error
  then names the feature and the version. Update that droid, or point
  `execPath` at a newer one. A droid the SDK starts from `PATH` or `execPath`
  never updates itself.
- **Listing returns one page.** `listSessions()` resolves with
  `{ sessions, pagination }`: 20 sessions by default, at most 1000, newest
  first. Without `filter: { cwd }` it lists every directory. Pass
  `pagination.nextCursor` as `cursor` for the next page.
- **Fork, rewind, and handoff keep the source open.** Each returns a new
  session and leaves the original attached, so close both. `compact()`
  resolves with `{ removedCount }` and keeps the same session.
- **`execArgs` is gone.** It is refused with a `DroidClientError`. Pass a
  `--settings` file as `runtimeSettingsPath` instead.
- **`@factory/droid-sdk/exec` is deprecated.** It is the frozen 0.11.0 API,
  with one `droid exec` per session. It prints a `FACTORY_DROID_SDK_EXEC`
  warning and stays until at least March 1, 2027. Use it only for code that
  cannot move yet, such as code that needs the removed `observability` option.

[MIGRATION.md](./MIGRATION.md) has the step-by-step upgrade from 0.11.0.

## Quick start

```ts
import { run } from '@factory/droid-sdk/node';

const result = await run('Summarize this repository.');

if (!result.success) {
  throw new Error(result.error?.message ?? 'The run did not complete.');
}

console.log(result.text);
```

Use `createSession()` for multi-turn Node conversations. Use
`connectToDaemon()` from the root entrypoint to manage sessions through an
existing daemon.

## Documentation

The [TypeScript SDK reference](./docs/typescript-sdk-reference.md) is the
single user-facing guide to:

- Node and daemon runtimes
- Runs, sessions, streaming, attachments, and structured output
- Permissions, AskUser, tools, skills, MCP, and hooks
- Session replacement and cleanup behavior
- Browser and daemon integration
- Observability, REST helpers, advanced resources, and the public API

Runnable examples are available under [`examples/node`](./examples/node) and
[`examples/browser`](./examples/browser).

Run Node examples with `npx tsx examples/node/<file>.ts`. To connect a Node
application to a running daemon with an API key, run
`FACTORY_API_KEY=... npx tsx examples/node/daemon-session.ts`.
To start a mission with orchestrator and worker progress, run
`npx tsx examples/node/mission.ts`. To start a workstream on a running daemon
and leave it running, run
`DROID_DAEMON_URL=... FACTORY_API_KEY=... npx tsx examples/node/start-workstream.ts "<goal>"`.

For browser examples, start a local daemon and run
`npm run serve:browser-example`, then open `http://127.0.0.1:8420/`. The
launcher accepts the daemon URL, API key, and working directory as page inputs
instead of requiring source edits or environment-injected credentials.

## Browser security

The daemon client currently authenticates with a Factory API key. Browser
integration is intended for trusted local tools. Do not ship a Factory API key
in a public website, commit it to source control, or put it in a URL.

## Verify the examples

Run `npm test` for regression checks without API credentials or model calls.
Run `npm run typecheck`, `npm run lint`, `npm run format:check`, and
`npm run check:docs` for static checks.

The live harness needs `FACTORY_API_KEY` and a Droid CLI on `PATH`:

```bash
npm run test:examples -- --only run,permission-handler --runs 1 --retries 0
```

Live examples use credits. See [the harness options](./scripts/run-examples.mjs)
for example selection, retries, and reports.

## License

Apache 2.0
