// ---------------------------------------------------------------------------
// SINGLE BRAND CONFIG — change the brand in this file only.
// ---------------------------------------------------------------------------
// Tentative brand: "ConsensusGear"
//   - GearConsensus.com is taken, so it is NOT used.
//   - ConsensusGear.com was available at $12.08 first year / $19.98 renewal
//     (checked 2026-11-20, standard price — re-check at registration time).
// To switch to "GearEvidence" if Yin picks it instead, change ONLY:
//   name: "GearEvidence", domain: "gearevidence.com", url, email, logoText.
// Everything else (header, footer, SEO, JSON-LD, CMS) reads from here.
// ---------------------------------------------------------------------------

export const SITE = {
  name: 'ConsensusGear',
  shortName: 'ConsensusGear',
  // Live URL (launched 2026-12-09 on the free Cloudflare workers.dev
  // address). astro.config.mjs prefers the SITE_URL env var when set —
  // set SITE_URL in Cloudflare to this same address; when a custom domain
  // is attached later, update this url/domain (and SITE_URL) to it.
  domain: 'consensusgear-review-site.yinlip.workers.dev',
  url: 'https://consensusgear-review-site.yinlip.workers.dev',
  tagline: 'Many reviews. One clear conclusion.',
  description:
    'ConsensusGear reads the published reviews for you and turns them into one clear, sourced synthesis — outdoor gear and sports hard tech with protection. No hands-on testing claimed. Every conclusion traces back to its sources.',
  contactEmail: 'yinlip@tutamail.com',
  businessEmail: 'yinlip@tutamail.com',
  submissionsEmail: 'yinlip@tutamail.com',
  locale: 'en',
  // Data-as-of date shown in every article disclosure tag.
  // Updated 2026-12-10 with the first December synthesis; bump monthly.
  dataAsOf: 'Dec 2026',
} as const;

export const CATEGORIES = [
  { slug: 'outdoor', label: 'Outdoor' },
  { slug: 'sport', label: 'Sport' },
  { slug: 'tech', label: 'Hardcore Tech' },
  // Complaint List — top-level section (Yin, 2026-12-10): on par with
  // Outdoor/Sport/Hardcore Tech, not a subtype of Sport.
  { slug: 'complaint-list', label: 'Complaint List' },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]['slug'];

export const ARTICLE_TYPES = [
  { slug: 'scenario-ranking', label: 'Scenario Ranking' },
  { slug: 'comparison', label: 'Comparison' },
  { slug: 'single-product-review', label: 'Single-Product Review' },
  { slug: 'buying-guide', label: 'Buying Guide' },
  { slug: 'explainer', label: 'Explainer / Glossary' },
  { slug: 'trend-analysis', label: 'Trend Analysis' },
  // Complaint List — new section (Yin, 2026-12-10): user pain points /
  // unmet needs, max 5 per edition, for athletes and founders.
  { slug: 'complaint-list', label: 'Complaint List' },
  // New Product Intro — new article type (Yin, 2026-12-10): one specific
  // new product per article, List A spirit — recommend the product and
  // explain why, expanded in depth. Not a list, not a brand overview.
  { slug: 'new-product-intro', label: 'New Product Intro' },
] as const;

export type ArticleTypeSlug = (typeof ARTICLE_TYPES)[number]['slug'];

// Scope rules — enforced in content, not just in docs.
// Single core: sports performance. Anything that helps you exercise
// better, longer, and less prone to injury is in scope — the filter is
// performance relevance, not category (settled 2026-11-20; the earlier
// shoe / ordinary-apparel exclusion was lifted). Outdoor is broad;
// sports covers hard tech with protection as well as performance apparel,
// footwear and recovery gear.
export const SCOPE = {
  core: 'sports performance',
  note: 'In scope when it helps performance: outdoor gear, sports hard tech with protection, performance footwear and apparel, recovery gear.',
} as const;
