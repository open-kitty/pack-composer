import { llmsTxtRoute } from '@open-kitty/doc-toolkit/routes';

export const GET = llmsTxtRoute({
  title: 'Pack Composer',
  description: 'Pack Composer: a human interface to Charter, the service that holds Spec Kitty governance.',
  // Name the same generic MCP client command in the human-readable index.
  links: { mcp: true },
});
