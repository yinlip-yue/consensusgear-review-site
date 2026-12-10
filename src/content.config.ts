import { defineCollection, z } from 'astro:content';

const articles = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    // Exactly 3 review categories (settled 2026-11-20): Outdoor, Sport,
    // Hardcore Tech. Plus Complaint List as a 4th top-level section
    // (Yin, 2026-12-10): on par with Outdoor, not a subtype of Sport.
    // Each article belongs to exactly one category.
    category: z.enum(['outdoor', 'sport', 'tech', 'complaint-list']),
    // Author — one of the fixed pool of 10 English editors (see
    // src/data/editors.json). Shown as the byline with the publish time.
    author: z.string(),
    // One of the 6 synthesis types + the Complaint List type
    // (added 2026-12-10; Yin's new section, max 5 pain points per edition).
    type: z.enum([
      'scenario-ranking',
      'comparison',
      'single-product-review',
      'buying-guide',
      'explainer',
      'trend-analysis',
      'complaint-list',
      'new-product-intro',
    ]),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    // Must equal the number of sources listed in the article's
    // "Method & Sources" box. No invented total scores.
    sourcesCount: z.number().int().min(1),
    // Hero image (required by Yin's rule 2026-11-20: every article has
    // a distinct, topic-matched hero image; same image on two articles
    // is wrong). Optional in the schema so Decap CMS articles created
    // before the field existed still build; the synthesis generator's
    // --check enforces it for pipeline articles.
    heroImage: z.string().optional(),
    heroAlt: z.string().optional(),
    // True when evidence is too thin to rank this product/article.
    evidenceThin: z.boolean().default(false),
    // Optional scenario label, e.g. "Best for hiking in cold weather".
    scenario: z.string().optional(),
    featured: z.boolean().default(false),
    // Own-brand / related-product articles are labelled, never disguised
    // as independent syntheses.
    ownBrand: z.boolean().default(false),
  }),
});

export const collections = { articles };
