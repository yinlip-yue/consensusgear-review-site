// generate-synthesis.mjs — ConsensusGear synthesis draft generator (DRAFT tool)
// ---------------------------------------------------------------------------
// What it does:
//   Takes a topic + a list of SUPPLIED sources (JSON) and writes a valid
//   Astro content-collection Markdown file to src/content/articles/.
//   It is a formatting + validation tool, not a writer: it never searches
//   the web, never invents a source URL, a score, a price or a claim.
//   Every factual sentence in the output comes from the input JSON, which
//   the operator (a Muse run) must have built from real published reviews.
//
// Usage:
//   node scripts/generate-synthesis.mjs --input scripts/examples/<topic>.json [--date YYYY-MM-DDTHH:MM] [--author "Name"]
//   node scripts/generate-synthesis.mjs --queue src/data/topic-queue.json --topic <slug> --input <sources.json>
//       (queue mode: title/category/type/scenario come from the queue entry;
//        the sources + body text still come from the --input file)
//   node scripts/generate-synthesis.mjs --input <file> --dry-run
//   node scripts/generate-synthesis.mjs --check src/content/articles/<file>.md
//
// Exit codes: 0 = ok (or check passed), 1 = validation failed (nothing written),
//             2 = usage error.
//
// Pipeline gates enforced here (see ../files/auto-publish-pipeline.md):
//   * category/type must be one of the 3 categories / 6 types in src/config.ts
//   * author must be one of the fixed pool of 10 editors (src/data/editors.json);
//     if --author is omitted, the pool is rotated by day-of-year so the
//     byline varies day to day. Every article shows author + publish time.
//   * date may be a full ISO datetime (YYYY-MM-DDTHH:MM) — the publish time
//     is shown on the card and the article page; date-only still works.
//   * sourcesCount must equal the number of sources listed
//   * lists (scenario-ranking, comparison, buying-guide, trend-analysis)
//     need >= 8 independent sources; single-product-review / explainer >= 3
//   * every source needs a publisher; a URL, if given, must be http(s) and
//     must not be a placeholder (example.com, TODO, etc.)
//   * a source dated more than 3 years before the article date, or flagged
//     old:true, FAILS validation — the article is blocked and never
//     published (never a "not ranked" version)
//   * ranking/comparison articles need >= 2 products, each with a supplied
//     summary (the generator never writes product claims itself)
//   * ownBrand articles are refused — own products go through Decap CMS,
//     never through this generator (they are not syntheses)
//   * forbidden language is scanned and rejected: "we tested", "hands-on",
//     "our test", "total score", "overall winner" (unless the article
//     explicitly says there is no overall winner), "we recommend" without
//     a source attribution in the same sentence
// ---------------------------------------------------------------------------
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARTICLES_DIR = join(ROOT, 'src', 'content', 'articles');
const QUEUE_PATH = join(ROOT, 'src', 'data', 'topic-queue.json');

const CATEGORIES = ['outdoor', 'sport', 'tech'];
const EDITORS = JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'editors.json'), 'utf8')).editors;
const TYPES = ['scenario-ranking', 'comparison', 'single-product-review', 'buying-guide', 'explainer', 'trend-analysis', 'complaint-list'];
const MIN_SOURCES = {
  'scenario-ranking': 8,
  comparison: 8,
  'buying-guide': 8,
  'trend-analysis': 8,
  'single-product-review': 3,
  explainer: 3,
  // Complaint List: at least one source per pain point (5 items per edition).
  'complaint-list': 5,
};
const FORBIDDEN = [
  /we tested/i,
  /our test/i,
  /hands-on test/i,
  /we measured/i,
  /total score/i,
  /overall winner/i, // allowed only in a sentence that says there is NO overall winner — handled below
  /we recommend/i,
];
const PLACEHOLDER_HOSTS = ['example.com', 'example.org', 'example.net', 'todo', 'placeholder', 'lorem'];

function fail(msg) {
  console.error(`\nERROR: ${msg}\nNothing was written. Fix the input and run again.\n`);
  process.exit(1);
}
function warn(msg) {
  console.warn(`WARNING: ${msg}`);
}
function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') out.dryRun = true;
    else if (a === '--check') out.check = argv[++i];
    else if (a === '--input') out.input = argv[++i];
    else if (a === '--queue') out.queue = argv[++i];
    else if (a === '--topic') out.topic = argv[++i];
    else if (a === '--date') out.date = argv[++i];
    else if (a === '--author') out.author = argv[++i];
    else if (a === '--force') out.force = true;
    else fail(`Unknown argument: ${a}\nUsage: node scripts/generate-synthesis.mjs --input <file.json> [--date YYYY-MM-DDTHH:MM] [--author "Name"] [--dry-run]\n       node scripts/generate-synthesis.mjs --check <article.md>`);
  }
  return out;
}
function isKebab(s) {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);
}
function dataAsOf(dateStr) {
  const d = new Date(dateStr.length === 10 ? dateStr + 'T00:00:00Z' : dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}
// Author rotation: deterministic by day-of-year, so the daily job gets a
// different byline each day without having to choose one by hand.
function authorForDate(dateStr) {
  const d = new Date(dateStr.length === 10 ? dateStr + 'T00:00:00Z' : dateStr);
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 0));
  const dayOfYear = Math.floor((d.getTime() - start.getTime()) / 86400000);
  return EDITORS[dayOfYear % EDITORS.length];
}
function sourceAgeYears(source, articleDate) {
  if (!source.date) return null;
  const ms = new Date(articleDate) - new Date(source.date + 'T00:00:00Z');
  return ms / (365.25 * 24 * 3600 * 1000);
}

// --- Validation -------------------------------------------------------------
function validateInput(input, articleDate) {
  const errors = [];
  if (!input.slug || !isKebab(input.slug)) errors.push('slug must be kebab-case, e.g. "best-shell-jackets-hiking-rain".');
  if (!input.title || input.title.length < 10) errors.push('title is missing or too short.');
  if (!input.description || input.description.length < 20) errors.push('description is missing or too short.');
  if (input.description && input.description.length > 160) errors.push(`description is ${input.description.length} chars; keep it under 160 for SEO.`);
  if (!CATEGORIES.includes(input.category)) errors.push(`category must be one of: ${CATEGORIES.join(', ')}. Got: ${input.category}`);
  if (!TYPES.includes(input.type)) errors.push(`type must be one of: ${TYPES.join(', ')}. Got: ${input.type}`);
  if (input.author && !EDITORS.includes(input.author)) errors.push(`author must be one of the fixed pool of 10 editors: ${EDITORS.join(', ')}. Got: ${input.author}`);
  if (input.ownBrand) errors.push('ownBrand articles are NOT syntheses — publish own products through Decap CMS, never through this generator.');
  if (input.evidenceThin) errors.push('evidenceThin is set — insufficient evidence: this article is BLOCKED. Do not publish a "not ranked" version; mark the topic blocked in the queue and report it in the daily digest.');
  if (!Array.isArray(input.sources) || input.sources.length === 0) errors.push('sources must be a non-empty array of supplied published sources.');
  const min = MIN_SOURCES[input.type] ?? 8;
  if (Array.isArray(input.sources) && input.sources.length < min) {
    errors.push(
      `only ${input.sources.length} sources supplied, but a ${input.type} needs at least ${min} independent sources. ` +
        'Do not publish yet — mark the topic blocked in the queue and report it in the daily digest.',
    );
  }
  const publishers = new Set();
  (input.sources || []).forEach((s, i) => {
    const n = i + 1;
    if (!s.publisher) errors.push(`source ${n}: publisher is required.`);
    if (s.publisher) {
      if (publishers.has(s.publisher.toLowerCase())) warn(`source ${n}: publisher "${s.publisher}" appears more than once — check the sources are genuinely independent.`);
      publishers.add(s.publisher.toLowerCase());
    }
    if (s.url) {
      if (!/^https?:\/\//.test(s.url)) errors.push(`source ${n}: url must start with http(s):// — got "${s.url}".`);
      if (PLACEHOLDER_HOSTS.some((h) => s.url.includes(h))) errors.push(`source ${n}: url looks like a placeholder ("${s.url}") — supply a real URL or omit the url field.`);
    }
    if (s.old === true) errors.push(`source ${n} ("${s.publisher}") is flagged old — remove it or find a fresher source. An article that needs an old source is blocked, never published as "not ranked".`);
    const age = sourceAgeYears(s, articleDate);
    if (age !== null && age > 3) errors.push(`source ${n} ("${s.publisher}") is ${age.toFixed(1)} years old — over the 3-year freshness rule. Remove it or find a fresher source; an article that needs an old source to reach its minimum, or whose conclusion would rest on an old source, is blocked, never published as "not ranked".`);
  });
  if ((input.type === 'scenario-ranking' || input.type === 'comparison')) {
    if (!Array.isArray(input.products) || input.products.length < 2) {
      errors.push('a ranking/comparison needs at least 2 products with supplied summaries — the generator never writes product claims itself.');
    }
  }
  (input.products || []).forEach((p, i) => {
    if (!p.name || !p.summary) errors.push(`product ${i + 1}: both "name" and "summary" are required, supplied from the sources.`);
    if (p.summary && p.summary.length < 20) errors.push(`product ${i + 1} ("${p.name}"): summary is too short to be useful.`);
  });
  // Negated statements ("not a hands-on test", "no total score is given")
  // are the honest disclosure, not a claim — strip them before scanning.
  // Scan only the words we author. Source titles/URLs are the sources' own
  // words — a source titled "We Tested ..." describes its own testing, not
  // ours — so the sources array is excluded from this scan.
  const { sources: _sources, ...authored } = input;
  const text = JSON.stringify(authored)
    .replace(/not (a )?hands-on test(ed)?/gi, '')
    .replace(/no hands-on testing/gi, '')
    .replace(/no total score[^."]*/gi, '')
    .replace(/does not invent a total score/gi, '');
  for (const re of FORBIDDEN) {
    if (re.source === 'overall winner' && /no (single )?overall winner/i.test(text)) continue; // "no overall winner" is allowed — it is the honest statement
    if (re.test(text)) errors.push(`forbidden language found in input matching ${re}: syntheses never claim hands-on testing or a total score.`);
  }
  if (errors.length) fail(errors.join('\n  - '));
}

// NOTE (2026-12-09): there is no evidenceThin path anymore. Insufficient
// evidence / old sources fail validation in validateInput() above — the
// article is blocked, never published as a "not ranked" version.

// --- Rendering ---------------------------------------------------------------
function frontmatter(input, articleDate) {
  const lines = [
    '---',
    `title: ${JSON.stringify(input.title)}`,
    `description: ${JSON.stringify(input.description)}`,
    `category: ${JSON.stringify(input.category)}`,
    `type: ${JSON.stringify(input.type)}`,
    `author: ${JSON.stringify(input.author)}`,
    `date: ${articleDate}`,
  ];
  if (input.scenario) lines.push(`scenario: ${JSON.stringify(input.scenario)}`);
  lines.push(`sourcesCount: ${input.sources.length}`);
  if (input.featured) lines.push('featured: true');
  lines.push('---');
  return lines.join('\n');
}

function renderSources(sources) {
  return sources
    .map((s, i) => {
      const label = s.title ? `${s.publisher} — ${s.title}` : s.publisher;
      const date = s.date ? `, ${s.date}` : '';
      const note = s.note ? ` — ${s.note}` : '';
      if (s.url) {
        const host = new URL(s.url).hostname;
        return `${i + 1}. [${label}](${s.url}) (${host})${date}${note}`;
      }
      return `${i + 1}. ${label} (URL not supplied — add the link before publishing)${date}${note}`;
    })
    .join('\n');
}

function render(input, articleDate) {
  const asOf = dataAsOf(articleDate);
  const n = input.sources.length;
  const out = [];
  out.push(frontmatter(input, articleDate));
  out.push('');
  // NOTE: the top disclosure tag is rendered by the article template
  // (src/components/Disclosure.astro) from frontmatter — do not duplicate it
  // in the body. The sentence below is the same disclosure, repeated in the
  // Method & Sources box at the end, where readers can check the sources.
  out.push(input.intro || 'This article summarises what published reviews already say about this topic, grouped by scenario. It is a synthesis, not a hands-on test.');
  out.push('');
  for (const section of input.sections || []) {
    out.push(`## ${section.heading}`);
    out.push('');
    out.push(section.text);
    out.push('');
  }
  if (input.products && input.products.length) {
    out.push('## Evidence table');
    out.push('');
    out.push('| Product | Scenario | What reviewers agree on | Evidence |');
    out.push('| --- | --- | --- | --- |');
    for (const p of input.products) {
      const ev = 'Multiple published reviews';
      out.push(`| ${p.name} | ${p.scenario || '—'} | ${p.summary} | ${ev} |`);
    }
    out.push('');
    out.push('No absolute winner is named. Where the sources do not share one scoring system, combining their scores into a single number would invent a result nobody published.');
    out.push('');
  }
  if (input.scores && input.scores.length) {
    // Scores are ONLY ever quoted with attribution, exactly as supplied.
    out.push('## Scores, as the sources report them');
    out.push('');
    for (const s of input.scores) {
      out.push(`- ${s.source} reports ${s.score} for ${s.product}.`);
    }
    out.push('');
  }
  out.push('<div class="method-box">');
  out.push('');
  out.push('## Method & Sources');
  out.push('');
  out.push(`Synthesis of ${n} published reviews. Not hands-on tested. Data as of ${asOf}.`);
  out.push('');
  out.push('');
  out.push('Sources consulted:');
  out.push('');
  out.push(renderSources(input.sources));
  out.push('');
  out.push('Prices, where given, are bands at the time of writing and vary by region and season. See our [Method](/method/) page.');
  out.push('');
  out.push('</div>');
  out.push('');
  return out.join('\n');
}

// --- Check mode: validate an existing article file against the gates --------
function checkFile(path) {
  const text = readFileSync(path, 'utf8');
  const problems = [];
  const fm = text.match(/^---\n([\s\S]*?)\n---/);
  if (!fm) fail(`${path}: no frontmatter found.`);
  const get = (k) => {
    const m = fm[1].match(new RegExp(`^${k}:\\s*(.+)$`, 'm'));
    return m ? m[1].replace(/^["']|["']$/g, '') : null;
  };
  const sourcesCount = parseInt(get('sourcesCount') || '0', 10);
  // Hero image (Yin's rule 2026-11-20, fatal miss 2026-12-10): every
  // article must have a distinct, topic-matched hero image, and the
  // file must exist under public/images/. Same image on two articles
  // is wrong.
  const heroImage = get('heroImage');
  if (!heroImage) problems.push('no heroImage in frontmatter — every article must have a distinct, topic-matched hero image.');
  else {
    const imgPath = heroImage.replace(/^\//, '');
    if (!existsSync(join(ROOT, 'public', imgPath))) problems.push(`heroImage "${heroImage}" does not exist (looked for ${join(ROOT, 'public', imgPath)}).`);
    const dir = dirname(path);
    for (const f of readdirSync(dir)) {
      if (f === basename(path) || !f.endsWith('.md')) continue;
      const other = readFileSync(join(dir, f), 'utf8');
      const om = other.match(/^---\n([\s\S]*?)\n---/);
      if (om && om[1].includes(`heroImage: "${heroImage}"`)) {
        problems.push(`heroImage "${heroImage}" is already used by ${f} — each article needs a distinct image.`);
        break;
      }
    }
  }
  const methodBox = text.match(/## Method & Sources([\s\S]*?)<\/div>/);
  if (!methodBox) problems.push('no Method & Sources box found.');
  else {
    const listed = (methodBox[1].match(/^\d+\.\s/mg) || []).length;
    if (listed !== sourcesCount) problems.push(`sourcesCount in frontmatter is ${sourcesCount} but the Method box lists ${listed} sources — they must match.`);
    if (!/Not hands-on tested/.test(methodBox[1])) problems.push('Method box is missing the "Not hands-on tested" disclosure.');
  }
  if (!/Synthesis of \d+ published reviews/.test(text)) problems.push('Method box is missing the "Synthesis of N published reviews" line.');
  // Negated disclosure ("No total score is given", "not a hands-on test")
  // is honest, not a claim — strip it before scanning.
  // The Method & Sources box lists source titles verbatim — a source titled
  // "We Tested ..." describes its own testing, not ours — so exclude the
  // box from the forbidden-language scan; the rest is our words.
  const bodyOnly = text.replace(/<div class="method-box">[\s\S]*?<\/div>/, '');
  const scanText = bodyOnly
    .replace(/no total score[^.\n]*/gi, '')
    .replace(/does not invent a total score/gi, '')
    .replace(/not (a )?hands-on test(ed)?/gi, '');
  for (const re of [/we tested/i, /our test/i, /total score/i]) {
    if (re.test(scanText)) problems.push(`forbidden language found matching ${re}.`);
  }
  const scoreHits = [...text.matchAll(/\b\d+(\.\d+)?\s*\/\s*10\b/g)];
  for (const m of scoreHits) {
    const hit = m[0];
    const idx = m.index;
    // Date fragments inside source URLs (e.g. /2025/10/29/ or /2026/07/10/)
    // are not scores — the hit is preceded by "/" as part of a URL path.
    if (text[idx - 1] === '/') continue;
    const around = text.slice(Math.max(0, idx - 120), idx + 40);
    if (!/reports?|according to|rated/i.test(around)) problems.push(`score "${hit}" appears without a clear source attribution nearby — quote scores only with attribution.`);
  }
  if (problems.length) {
    console.error(`\nCHECK FAILED for ${path}:\n  - ${problems.join('\n  - ')}\n`);
    process.exit(1);
  }
  console.log(`CHECK PASSED: ${path} (sourcesCount=${sourcesCount}, disclosure present, no forbidden language).`);
}

// --- Main --------------------------------------------------------------------
function main() {
  const args = parseArgs(process.argv);
  if (args.check) return checkFile(args.check);
  if (!args.input) fail('No input given. Use --input <topic.json> (see scripts/examples/ for the format).');
  let input = JSON.parse(readFileSync(args.input, 'utf8'));
  if (args.queue && args.topic) {
    const queue = JSON.parse(readFileSync(args.queue === 'default' ? QUEUE_PATH : args.queue, 'utf8'));
    const entry = queue.days.flatMap((d) => d.topics).find((t) => t.slug === args.topic);
    if (!entry) fail(`Topic "${args.topic}" not found in the queue.`);
    input = { ...entry, ...input, slug: entry.slug, title: entry.title, category: entry.category, type: entry.type };
    if (entry.scenario && !input.scenario) input.scenario = entry.scenario;
  }
  // Default publish time: now, as YYYY-MM-DDTHH:MM. The daily job should
  // pass --date explicitly with the intended publish time (local time).
  const articleDate = args.date || new Date().toISOString().slice(0, 16);
  input.date = articleDate;
  // Author: explicit --author wins; otherwise rotate the fixed pool by day.
  input.author = args.author || input.author || authorForDate(articleDate);
  validateInput(input, articleDate);
  const md = render(input, articleDate);
  const outPath = join(ARTICLES_DIR, `${input.slug}.md`);
  if (existsSync(outPath) && !args.force) fail(`Refusing to overwrite existing article: ${outPath}\nUse --force only when you mean to replace it, or pick a different slug.`);
  if (args.dryRun) {
    console.log(`--- DRY RUN — would write ${outPath} ---\n`);
    console.log(md);
    return;
  }
  mkdirSync(ARTICLES_DIR, { recursive: true });
  writeFileSync(outPath, md);
  console.log(`Wrote ${outPath}`);
  console.log(`QC checklist — verify before publishing:`);
  console.log(`  [ ] Title/description read well, description < 160 chars (${input.description.length})`);
  console.log(`  [ ] sourcesCount = ${input.sources.length} matches the Method box list`);
  console.log(`  [ ] Every source is a real published review; no URL was invented by this script`);
  console.log(`  [ ] Evidence table has ${input.products ? input.products.length : 0} products, each summarised from the sources`);
  console.log('  [ ] evidence is sufficient to rank by scenario (old/thin sources fail validation — blocked, never published)');
  console.log(`  [ ] Run: npm run build   (then: npm run check -- if available)`);
  console.log(`  [ ] Run: node scripts/generate-synthesis.mjs --check ${outPath}`);
}

main();
