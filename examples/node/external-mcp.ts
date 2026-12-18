/**
 * External MCP server example.
 *
 * Connects an HTTP MCP server to one Node session and lists its tools.
 * Set MCP_SERVER_TOKEN if the endpoint needs a bearer token.
 *
 * Usage:
 *   MCP_SERVER_URL=https://example.com/mcp \
 *     npx tsx examples/node/external-mcp.ts
 */

import { setTimeout as sleep } from 'node:timers/promises';

import { createSession } from '@factory/droid-sdk/node';

const url = process.env.MCP_SERVER_URL;
if (!url) {
  throw new Error('Set MCP_SERVER_URL to an HTTP MCP endpoint.');
}

const token = process.env.MCP_SERVER_TOKEN;
const session = await createSession({
  mcpServers: [
    {
      name: 'external',
      type: 'http',
      url,
      headers: token
        ? [{ name: 'Authorization', value: `Bearer ${token}` }]
        : [],
    },
  ],
});

async function listExternalTools() {
  const tools = await session.listMcpTools();
  return tools.filter((item) => item.serverName === 'external');
}

try {
  // The session opens while its MCP servers are still connecting, and
  // listMcpTools() returns only the tools of servers that have connected.
  const deadline = Date.now() + 30_000;
  let externalTools = await listExternalTools();
  while (externalTools.length === 0 && Date.now() < deadline) {
    await sleep(250);
    externalTools = await listExternalTools();
  }

  if (externalTools.length === 0) {
    throw new Error(
      'No external tools found. Check MCP_SERVER_URL and authentication.'
    );
  }

  for (const tool of externalTools) {
    console.log(tool.name);
  }
} finally {
  await session.close();
}
