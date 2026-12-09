# ConsensusGear — Review Site (v0.2, 2026-12-09)

A third-party-style review site. Every article is a **synthesis of published
reviews, not hands-on testing** — with sources cited and a disclosure tag on
every article. English primary; multi-country / i18n is a placeholder for
later (see `astro.config.mjs` and `src/layouts/BaseLayout.astro`).

> Status: **builds clean with 36 articles. Not deployed yet. No domain
> bought** — launch first on the free `*.pages.dev` subdomain; a `.com`
> costs ~$11/year when Yin wants one.
> Brand is tentative: **ConsensusGear** (consensusgear.com). GearConsensus.com
> is taken. To switch to **GearEvidence**, change only `src/config.ts`
> (name, domain, url, emails) plus the CMS labels in
> `public/admin/config.yml` and the `<title>` in `public/admin/index.html`.

## Scope (enforced in content)

Single core: **sports performance**. Anything that helps you exercise
better, longer, and less prone to injury is in scope — the filter is
performance relevance, not category (settled 2026-11-20; the earlier
shoe / ordinary-apparel exclusion was lifted). Exactly **three categories**,
one per article: **Outdoor**, **Sport**, **Hardcore Tech**.

- **Outdoor, broadly:** apparel, hiking/lightweight gear, shell jackets,
  tents, backpacks, hiking boots and socks, trekking poles.
- **Sport:** performance footwear and apparel, protective gear, compression
  clothing and socks, muscle tape, recovery gear.
- **Hardcore Tech:** sports glasses, bands, watches, bike computers, smart
  protective gear, exoskeletons and assist devices.

Held (never publish as syntheses without a fresh decision from Yin):
merino (Yin's own brand area — he writes his own merino articles) and
exoskeletons (Yin's own product area).

## What's in the skeleton

- Astro 5 static site (`astro.config.mjs`, `@astrojs/sitemap` for sitemap).
- Homepage (`src/pages/index.astro`) with tagline and 3 category filters:
  Outdoor, Sport, Hardcore Tech. Filtering is client-side JS.
- 6 article types (see `src/config.ts` / `src/content.config.ts`):
  scenario ranking, comparison, single-product review, buying guide,
  explainer/glossary, trend analysis.
- 36 articles in `src/content/articles/` (Markdown + frontmatter), migrated
  from the preview site on 2026-12-09: the preview's 36 are the canonical
  set (the skeleton's original 8 were stale — 2 merino deleted by Yin, 2
  replaced, 4 superseded by newer preview versions of the same topic;
  the originals are backed up in `../files/articles-orig-8-backup-2026-12-09/`).
  Each article carries one author from the fixed pool of 10 English editors
  plus a specific publish time (hour + minute), a disclosure tag, no invented
  total score, and a Method & Sources box whose source count matches
  `sourcesCount`. Most launch articles cite 3 sources; the ≥8 bar applies
  to new syntheses from the queue, not to this Yin-approved launch set.
  Evidence too thin to support an article means the article is not
  published at all — never a "not ranked" label (settled 2026-11-20).
- About/Method page (`src/pages/method.astro`): 8+ sources per product for
  lists, 3+ per single product, 3-year freshness rule, spec-conflict /
  standards checks, discontinuation & price tracking, public corrections log
  (data in `src/data/corrections.json`).
- Contact page (`src/pages/contact.astro`): hello@ / business@ /
  submissions@ placeholders, plus the future brand-submission note.
- Decap CMS (`public/admin/config.yml` + `public/admin/index.html`):
  two collections — **Synthesis Articles** (templated) and
  **Own-Product Articles** (free-form, labelled own/related, never disguised
  as syntheses). Image upload to `public/uploads`.
- SEO basics: per-page title/meta description, canonical URL, Open Graph,
  Article JSON-LD **without** a review rating or hands-on-testing claim,
  `robots.txt`, sitemap via `@astrojs/sitemap`, hreflang placeholder in
  `BaseLayout` for later locales.

## Run locally

```bash
cd site
npm install
npm run dev      # http://localhost:4321
npm run build    # outputs static HTML to dist/
npm run preview  # serve the built site locally
```

Requires Node 18+ (tested here on Node v24.22.1, npm 10.9.4).

## Deploy to Cloudflare Pages (when ready — NOT done yet)

1. Create a GitHub repo and push this `site/` folder to it.
2. In Cloudflare Pages: Create application → Connect to Git → pick the repo.
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variable (optional): `SITE_URL=https://consensusgear.com`
     (or the final domain, once Yin picks it).
3. In Cloudflare Registrar (or Porkbun), register the chosen .com when Yin
   wants one — standard price ~$11/year (Cloudflare $11.17, Porkbun $11.81,
   as checked 2026-12-09 — **re-check at registration time**) — and point it
   at the Pages project with a custom domain. Launch first on the free
   `*.pages.dev` subdomain; the custom domain attaches later with no code
   change (only `SITE_URL` and the `Sitemap:` line in `public/robots.txt`).
   Standard .com renewal ~$11/year fits the ~100 yuan/year target; do **not**
   pay a premium buyout (PulseGear.com was $9,995 — ruled out).
4. In Decap CMS config (`public/admin/config.yml`), set `backend.repo` to
   the real repo and `site_url` to the real domain, then enable GitHub
   OAuth / Cloudflare Access for `/admin` (Decap needs an auth provider;
   GitHub OAuth via a small OAuth proxy, or Cloudflare Access, is the usual
   free route — not wired in this skeleton).
5. Connect the contact form: the form on `/contact` currently posts to
   `mailto:` as a placeholder. Connect Cloudflare Pages Forms or Formspree
   at deployment time.
6. Email: use Cloudflare Email Routing (free) to receive
   hello@ / business@ / submissions@ at the chosen domain.

## What's still missing (do NOT assume it exists)

- **Real domain** — not bought. Yin is choosing between consensusgear.com
  and gearevidence.com. Re-check availability + price at the registrar and
  do a preliminary trademark search before registering.
- **GitHub / Cloudflare accounts and repo** — not created; no deployment
  has been run from this skeleton.
- **Search Console authorisation** — Yin must authorise Google Search
  Console for the real domain before SEO monitoring / auto-SEO feedback
  can run. The skeleton does not guarantee indexing or ranking.
- **Auto-publishing pipeline (1 synthesis/day)** — design + draft
  implementation now exist (not yet scheduled or deployed):
  - Spec: `../files/auto-publish-pipeline.md` (topic queue, source rules,
    synthesis rules, disclosure, SEO steps, quality gates, failure handling).
  - Generator: `scripts/generate-synthesis.mjs` — takes a topic + supplied
    sources (JSON) and writes a valid content-collection Markdown file.
    It formats and validates only; it never searches the web or invents
    sources, URLs, scores or prices. Example input:
    `scripts/examples/merino-buying-guide-input.json` (format example only —
    merino is a held topic, do not publish from it).
  - Queue: `src/data/topic-queue.json` — 14 topics for the first 14 days
    (1/day). Backlog: `src/data/topic-backlog.json` — 46 promotable topics
    plus derivation rules, held topics and the covered list.
    Verify a draft with:
    `node scripts/generate-synthesis.mjs --check src/content/articles/<slug>.md`
    then `npm run build`. A failed gate means do **not** publish — report
    it in the daily digest for Yin instead. Evidence too thin means the
    article is blocked, never published labelled "not ranked".
  - Still missing: the scheduled Muse job that runs this pipeline daily,
    deployment, and Search Console authorisation (Yin).
- **Real product images** — none in this skeleton. Images must be credited
  with source links, per the copyright rule (attribution suffices).
- **`public/uploads/`** — created by Decap on first image upload; not
  present in the skeleton.

## Cost (as planned)

- Domain: ~$11/year for a standard .com at Cloudflare Registrar
  ($11.17) or Porkbun ($11.81) — re-check at registration time; Namecheap
  renewal is higher ($19.98) so prefer Cloudflare/Porkbun. The only
  recurring cost, inside the ~100 yuan/year target.
- Hosting (Cloudflare Pages), CMS (Decap), code hosting (GitHub): free tiers.
- No server is bought.
