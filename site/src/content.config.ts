import { defineCollection } from 'astro:content';
import { docKittyDocsSchema, docKittyDocsLoader } from '@open-kitty/doc-toolkit/schema';

export const collections = {
  docs: defineCollection({
    // The content root is the repository's docs/ tree, one level up from site/.
    // indexBasename comes from astro.config.mjs; do not repeat it here.
    loader: docKittyDocsLoader({ base: '../docs' }),
    schema: docKittyDocsSchema(),
  }),
};
