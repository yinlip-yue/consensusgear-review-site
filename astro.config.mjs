// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE } from './src/config.ts';

// Site URL comes from the single brand config in src/config.ts.
// Override at deploy time with SITE_URL if the final domain differs.
export default defineConfig({
  site: process.env.SITE_URL || SITE.url,
  integrations: [
    sitemap({
      // Exclude CMS admin, on-site search UI, and thin individual author stubs.
      // Keep /authors/ (Research Desk). Pagination pages stay listed.
      filter: (page) => {
        if (page.includes('/admin/')) return false;
        if (page.includes('/search')) return false;
        if (/\/authors\/.+/.test(page)) return false;
        return true;
      },
    }),
  ],
  // i18n placeholder for later multi-country sites.
  // English is primary today. When a second locale is added, enable
  // Astro i18n routing here and add hreflang links in BaseLayout.
  // i18n: { defaultLocale: 'en', locales: ['en'], routing: 'prefix-other-locales' },
});
