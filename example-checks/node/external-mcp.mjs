import { exitZero, stdoutMatches } from '../helpers.mjs';

export default {
  mcp: true,
  checks: [
    exitZero(),
    stdoutMatches(/harness_echo/, 'lists harness_echo'),
    stdoutMatches(/harness_add/, 'lists harness_add'),
    {
      name: 'MCP server received the bearer token',
      test: (ctx) => ({
        ok:
          ctx.mcpStats.authorized > 0 &&
          ctx.mcpStats.methods.includes('tools/list'),
        detail: JSON.stringify({
          ...ctx.mcpStats,
          methods: [...new Set(ctx.mcpStats.methods)],
        }),
      }),
    },
  ],
};
