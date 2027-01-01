import { agentIndexRoute } from '@open-kitty/doc-toolkit/routes';

// Advertise the generic stdio MCP client command; no per-site server is deployed.
export const GET = agentIndexRoute({ title: 'Pack Composer', links: { mcp: true } });
