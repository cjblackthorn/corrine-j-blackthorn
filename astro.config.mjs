import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://corrinejblackthorn.com',
  integrations: [mdx()],
  // Keep generated CSS external so strict CSP does not depend on build-time hashes.
  build: { inlineStylesheets: 'never' },
});
