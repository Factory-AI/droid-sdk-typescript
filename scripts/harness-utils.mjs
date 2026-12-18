import { readdir } from 'node:fs/promises';
import { connect, createServer } from 'node:net';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksRoot = join(
  dirname(dirname(fileURLToPath(import.meta.url))),
  'example-checks'
);

/**
 * What the default export of example-checks/node/<name>.mjs may hold.
 *
 * @typedef {object} NodeExampleSpec
 * @property {{name: string, test: (ctx: object) => object}[]} checks See
 *   example-checks/helpers.mjs.
 * @property {(state: object) => string[]} [args]
 * @property {Record<string, string>} [env] Added to the example's environment.
 * @property {number} [timeoutSec]
 * @property {boolean} [daemon] Start a Droid daemon for the example.
 * @property {boolean} [mcp] Start the MCP test server for the example.
 * @property {boolean} [optIn] Run only with --include or --only.
 * @property {string} [needs] An example that runs first in the same scratch
 *   directory, and whose `provides` this one reads from `state`.
 * @property {(ctx: object) => object | Promise<object>} [provides] Runs after
 *   the example passes or fails. What it returns is added to `state`.
 */
const SPEC_KEYS = {
  node: [
    'checks',
    'args',
    'env',
    'timeoutSec',
    'daemon',
    'mcp',
    'optIn',
    'needs',
    'provides',
  ],
  browser: ['checks'],
};

/**
 * The default export of each module in example-checks/<kind>, keyed by
 * example name. A key outside SPEC_KEYS is an error: a harness that ignored
 * it would run the example without what the key asks for. So is a module
 * with no checks, or a directory with no modules, which would test nothing.
 */
export async function loadExampleChecks(kind, dir = join(checksRoot, kind)) {
  const specs = {};
  const files = (await readdir(dir)).filter((file) => file.endsWith('.mjs'));
  if (files.length === 0) throw new Error(`No checks modules in ${dir}`);
  for (const name of files.map((file) => basename(file, '.mjs')).sort()) {
    const { default: spec } = await import(
      pathToFileURL(join(dir, `${name}.mjs`)).href
    );
    if (!Array.isArray(spec?.checks) || spec.checks.length === 0) {
      throw new Error(`${name}: the default export needs at least one check`);
    }
    const unknown = Object.keys(spec).filter(
      (key) => !SPEC_KEYS[kind].includes(key)
    );
    if (unknown.length > 0) {
      throw new Error(`${name}: this harness does not know ${unknown}`);
    }
    specs[name] = spec;
  }
  return specs;
}

/**
 * Orders examples so that each runs after the one it `needs`: one list for
 * each example that needs nothing, holding it and then all that need it.
 */
export function chainsOf(specs) {
  const names = Object.keys(specs).sort();
  const chain = (name) => [
    name,
    ...names.filter((other) => specs[other].needs === name).flatMap(chain),
  ];
  const chains = names.filter((name) => !specs[name].needs).map(chain);
  const reached = new Set(chains.flat());
  const unreached = names.filter((name) => !reached.has(name));
  if (unreached.length > 0) {
    throw new Error(
      `No run order for ${unreached.join(', ')}: each needs an example that has no checks module, or they need each other`
    );
  }
  return chains;
}

export function childEnv(
  base,
  { keepEnv = false } = {},
  inherited = process.env
) {
  const env = {};
  for (const [key, value] of Object.entries(inherited)) {
    if (!keepEnv && /^(FACTORY_|DROID_)/.test(key) && key !== 'FACTORY_API_KEY')
      continue;
    env[key] = value;
  }
  return { ...env, ...base };
}

export function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

export async function waitForPort(port, timeoutMs = 30_000, child) {
  let failure;
  const onError = (error) => {
    failure = error;
  };
  const onExit = (code, signal) => {
    failure = new Error(
      `Helper exited before opening port ${port}: ${signal ?? code}`
    );
  };
  child?.once('error', onError);
  child?.once('exit', onExit);
  try {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (failure) throw failure;
      if (child && (child.exitCode !== null || child.signalCode !== null)) {
        throw new Error(`Helper exited before opening port ${port}`);
      }
      const open = await new Promise((resolve) => {
        const socket = connect(port, '127.0.0.1');
        socket.once('connect', () => (socket.destroy(), resolve(true)));
        socket.once('error', () => (socket.destroy(), resolve(false)));
      });
      if (failure) throw failure;
      if (open) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Port ${port} did not open in ${timeoutMs}ms`);
  } finally {
    child?.removeListener('error', onError);
    child?.removeListener('exit', onExit);
  }
}

export function killTree(child, signal = 'SIGTERM') {
  if (!child.pid) return;
  try {
    process.kill(-child.pid, signal);
  } catch {
    try {
      child.kill(signal);
    } catch {
      // Already exited.
    }
  }
}
