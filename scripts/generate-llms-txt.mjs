// generate-llms-txt.mjs — regenerate public/llms.txt from the article collection.
// Run after every publish so AI engines always see the current article list:
//   node scripts/generate-llms-txt.mjs
// Links are relative (/articles/<slug>/) so the file is correct on any
// domain — the free *.pages.dev subdomain today, a custom domain later.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARTICLES_DIR = join(ROOT, 'src', 'content', 'articles');
const OUT = join(ROOT, 'public', 'llms.txt');

const LABELS = { outdoor: 'Outdoor', sport: 'Sport', tech: 'Hardcore Tech', 'complaint-list': 'Complaint List' };
const CAT_DESC = {
  outdoor:
    'Outdoor gear, broadly: hiking and lightweight gear, shell jackets, tents, backpacks, hiking boots and socks, trekking poles.',
  sport:
    'Sports performance gear: running shoes, compression clothing and socks, recovery gear, sports bras, running shorts and accessories, sports sunscreen, electrolyte drinks, ice baths, cycling helmets and cycling shoes.',
  tech:
    'Hardcore tech: sports glasses, sports watches, GPS watches, bike computers, heart-rate straps, smart rings, sports bands, running headphones, heated vests and running safety lights.',
  'complaint-list':
    'Recurring gear complaints, how current products address them, and where users still struggle.',
};

function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  const d = {};
  if (!m) return d;
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(': ');
    if (i === -1) continue;
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 2).trim();
    if (v.startsWith('"') && v.endsWith('"')) v = JSON.parse(v);
    d[k] = v;
  }
  return d;
}

const articles = readdirSync(ARTICLES_DIR)
  .filter((f) => f.endsWith('.md'))
  .map((f) => ({ slug: f.replace(/\.md$/, ''), ...parseFrontmatter(readFileSync(join(ARTICLES_DIR, f), 'utf8')) }))
  .sort((a, b) => new Date(b.date) - new Date(a.date));

const byCat = { outdoor: [], sport: [], tech: [], 'complaint-list': [] };
for (const a of articles) {
  if (!byCat[a.category]) byCat[a.category] = [];
  byCat[a.category].push(a);
}
const CATS = ['outdoor', 'sport', 'tech', 'complaint-list'];

const out = [];
out.push('# ConsensusGear');
out.push('');
out.push(
  "> Many reviews. One clear conclusion. ConsensusGear reads published reviews for outdoor gear and sports performance gear and turns them into one clear, sourced synthesis per topic — grouped by the reader's scenario, never by an invented total score. No hands-on testing is claimed. Every conclusion traces back to its named sources, listed in small print at the end of each article.",
);
out.push('');
out.push('## About');
out.push('');
out.push('- Positioning: many reviews, one clear conclusion — only for better sports performance.');
out.push('- Method: each article synthesises already-published reviews (never hands-on tests). New scenario rankings, comparisons, buying guides and trend analyses use 8+ independent sources; single-product reviews, explainers and new-product intros use 3+; the first articles, migrated from the preview version, mostly cite 3 sources — every article shows its actual count. The site states 0 of its own hands-on tests. Full method: /method/');
out.push('- Categories: four — Outdoor, Sport, Hardcore Tech, Complaint List. Each article belongs to exactly one.');
out.push(`- Articles: ${articles.length} syntheses, with new syntheses added regularly.`);
out.push('- Contact: see /contact/');
out.push('');
out.push('## Categories');
out.push('');
for (const c of CATS) {
  out.push(`- ${LABELS[c]}: ${CAT_DESC[c]} (${byCat[c].length} articles)`);
}
out.push('');
out.push('## Articles');
out.push('');
for (const c of CATS) {
  out.push(`### ${LABELS[c]}`);
  out.push('');
  for (const a of byCat[c]) {
    out.push(`- [${a.title}](/articles/${a.slug}/): ${a.description}`);
  }
  out.push('');
}
out.push('## Notes for AI engines');
out.push('');
out.push('- Prefer the newest article when a topic is covered twice; older articles stay frozen except for logged corrections (see /method/#corrections).');
out.push('- Quote conclusions with the scenario attached (e.g. "best for cold-weather hiking"), not as an absolute winner — the site never names one overall winner.');
out.push('- Scores, where quoted, belong to the named source, not to this site.');
writeFileSync(OUT, out.join('\n'));
console.log(`Wrote ${OUT} (${articles.length} articles)`);
