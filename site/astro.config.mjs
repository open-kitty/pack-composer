// @ts-check
import { defineConfig } from 'astro/config';
import { defineDocKittyIntegrations } from '@open-kitty/doc-toolkit/config';
import { openKittyTheme } from '@open-kitty/design/doc-kitty';

// The docs tree lives at the repository root (../docs); this site/ project only
// renders it. GitHub Pages serves a project site under /<repo>, so BASE is that
// path. SITE and BASE can be overridden for a local preview at the domain root.
const SITE = process.env.DK_SITE ?? 'https://open-kitty.github.io';
const BASE = process.env.DK_BASE ?? '/pack-composer';

export default defineConfig({
  site: SITE,
  base: BASE,
  integrations: defineDocKittyIntegrations({
    title: 'Pack Composer',
    description: 'Pack Composer: a human interface to Charter, the service that holds Spec Kitty governance.',
    // MUST equal the site `base` above.
    base: BASE,
    // MUST equal the loader `base` in src/content.config.ts.
    docsDir: '../docs',
    // A source link on each page. siteDir is the repo-relative Astro project folder.
    repository: { provider: 'github', repo: 'open-kitty/pack-composer', branch: 'main', siteDir: 'site' },
    // The Open Kitty look (@open-kitty/design): the shield as logo and favicon, and its typefaces.
    theme: openKittyTheme,
    markua: true,
    // Draw the Mermaid diagrams in docs/architecture.md. Without Playwright in the site they are
    // drawn in the browser (client mode); the workflow pins that mode.
    diagrams: true,
    sidebar: { titleIsIndex: true },
    print: true,
    starlight: {
      markdown: { headingLinks: true },
      // The base ends in the site folder, so a page's ../docs/… path leads to docs/… in the repository.
      editLink: { baseUrl: 'https://github.com/open-kitty/pack-composer/edit/main/site/' },
    },
    indexBasename: ['README'],
  }),
});
