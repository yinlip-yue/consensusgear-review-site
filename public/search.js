// ConsensusGear site search (client side), over the Pagefind index that
// `npm run build` writes to dist/pagefind.
// Pagefind handles stemming and prefix matching. On top of it this script:
//  - applies a small synonym set (slipping / sliding / rolling down ...),
//    by re-running the search with each synonym and merging the results;
//  - re-ranks so exact phrase matches in the title come first, then exact
//    phrase matches in the body or comparison tables;
//  - builds each snippet from the body or table text around the matched
//    phrase or model name, preferring text before "Method & Sources".

const SYNONYM_GROUPS = [
  ['slipping', 'slipping down', 'slip', 'slips', 'slipped', 'sliding', 'sliding down', 'slide', 'slides', 'slid', 'rolling down', 'rolls down', 'rolled down'],
];
const MAX_RESULTS = 20;

const norm = (s) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9'+]+/g, ' ').replace(/\s+/g, ' ').trim();
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Loose phrase match: words separated by any punctuation/space, with an
// optional plural or possessive ending ("brace" also matches "braces").
function phraseRegex(phrase, flags = 'i') {
  const words = norm(phrase).split(' ').filter(Boolean);
  if (!words.length) return null;
  const body = words.map((w) => escapeRe(w) + "(?:e?s|s|'s)?").join('[^a-z0-9]+');
  return new RegExp('(^|[^a-z0-9])(' + body + ')(?![a-z0-9])', flags);
}

// Original query first, then the same query with each synonym swapped in.
function expandQuery(q) {
  const nq = ' ' + norm(q) + ' ';
  const queries = [q];
  const phrases = [q];
  for (const group of SYNONYM_GROUPS) {
    const members = [...group].sort((a, b) => b.length - a.length);
    const hit = members.find((m) => nq.includes(' ' + norm(m) + ' '));
    if (!hit) continue;
    for (const m of group) {
      phrases.push(m);
      if (m === hit) continue;
      const variant = norm(q).replace(norm(hit), norm(m));
      if (!queries.includes(variant)) queries.push(variant);
    }
  }
  return { queries, phrases };
}

// Contiguous parts of the query, longest first, at least two words.
// Lets "Shokz OpenRun Pro 2" also find body text that says "OpenRun Pro 2".
function subPhrases(q) {
  const w = norm(q).split(' ').filter(Boolean);
  const out = [];
  for (let len = w.length - 1; len >= 2; len--) {
    for (let i = 0; i + len <= w.length; i++) out.push(w.slice(i, i + len).join(' '));
  }
  return out;
}

const stemLite = (w) => w.replace(/(ing|ed|es|s)$/, '');

// All occurrences of a phrase, as [start, length].
function occurrences(content, p) {
  const re = phraseRegex(p, 'gi');
  const out = [];
  if (!re) return out;
  let m;
  while ((m = re.exec(content))) {
    out.push([m.index + m[1].length, m[2].length]);
    if (m[0].length === 0) re.lastIndex++;
  }
  return out;
}

function buildSnippet(content, q, phrases) {
  const LEN = 240;
  // Correction notes repeat the old wording being corrected. Prefer the article body.
  content = content.replace(/Correction, \d{4}-\d{2}-\d{2}(?: \([^)]*\))?:[\s\S]*?See the corrections log\s*\.?/gi, ' ');
  const srcIdx = content.search(/Method & Sources/i);
  const bodyEnd = srcIdx > 0 ? srcIdx : content.length;
  const candidates = [q, ...subPhrases(q), ...phrases.filter((p) => p !== q)];

  let at = -1;
  let matchLen = 0;
  // Pass 1: a candidate phrase in the body/tables (before Method & Sources).
  for (const p of candidates) {
    const hits = occurrences(content, p).filter(([s]) => s < bodyEnd);
    if (hits.length) {
      // Prefer an occurrence that sits near a synonym wording, e.g. the
      // "knee brace slide down" section rather than a passing mention.
      const syn = phrases.filter((x) => x !== q).flatMap((x) => occurrences(content, x).map(([s]) => s));
      const near = hits.find(([s]) => syn.some((t) => Math.abs(t - s) <= 300));
      const hit = near || hits[0];
      at = hit[0]; matchLen = hit[1]; break;
    }
  }
  // Pass 2: a candidate phrase anywhere (e.g. only in the source list).
  if (at < 0) {
    for (const p of candidates) {
      const hits = occurrences(content, p);
      if (hits.length) { at = hits[0][0]; matchLen = hits[0][1]; break; }
    }
  }
  // Pass 3: the window containing the most distinct query words.
  if (at < 0) {
    const stems = norm(q).split(' ').filter((w) => w.length > 1).map(stemLite);
    const lower = content.toLowerCase();
    let bestScore = 0;
    for (const s of stems) {
      let from = 0;
      while (s && from < lower.length) {
        const i = lower.indexOf(s, from);
        if (i < 0) break;
        const win = lower.slice(i, i + LEN);
        const score = stems.filter((t) => win.includes(t)).length + (i < bodyEnd ? 0.5 : 0);
        if (score > bestScore) { bestScore = score; at = i; }
        from = i + s.length;
      }
    }
    if (at < 0) at = 0;
  }

  let start = Math.max(0, at - 70);
  let end = Math.min(content.length, at + matchLen + (LEN - 70));
  if (start > 0) {
    const sp = content.indexOf(' ', start);
    if (sp >= 0 && sp < at) start = sp + 1;
  }
  if (end < content.length) {
    const sp = content.lastIndexOf(' ', end);
    if (sp > at + matchLen) end = sp;
  }
  let text = content.slice(start, end).trim();
  if (start > 0) text = '\u2026 ' + text;
  if (end < content.length) text = text + ' \u2026';
  return text;
}

function highlight(text, q, phrases) {
  const html = escapeHtml(text);
  const terms = new Set();
  for (const p of [q, ...phrases, ...subPhrases(q)]) for (const w of norm(p).split(' ')) if (w.length > 1) terms.add(w);
  const list = [...terms].sort((a, b) => b.length - a.length);
  if (!list.length) return html;
  const re = new RegExp('(^|[^a-z0-9])(' + list.map((w) => escapeRe(w) + "(?:e?s|s|ed|d|ing)?").join('|') + ')(?![a-z0-9])', 'gi');
  return html.split(/(<[^>]+>)/).map((part) => (part.startsWith('<') ? part : part.replace(re, (_m, lead, word) => lead + '<mark>' + word + '</mark>'))).join('');
}

let formBound = false;
let pfPromise = null;

async function run() {
  const q = (new URLSearchParams(location.search).get('q') || '').trim();
  const input = document.querySelector('#search-page-input');
  const status = document.querySelector('[data-search-status]');
  const list = document.querySelector('[data-search-results]');
  const empty = document.querySelector('[data-search-empty]');
  const emptyText = document.querySelector('[data-search-empty-text]');
  const cats = document.querySelector('[data-search-categories]');
  if (!input || !status || !list || !empty || !cats) return;
  input.value = q;

  const form = document.querySelector('[data-search-page-form]');
  if (!formBound && form) {
    formBound = true;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const nq = input.value.trim();
      const url = new URL(location.href);
      if (nq) url.searchParams.set('q', nq); else url.searchParams.delete('q');
      history.replaceState(null, '', url);
      run();
    });
  }

  list.innerHTML = '';
  empty.hidden = true;
  cats.hidden = true;

  if (!q) {
    status.textContent = 'Type a model, a kind of gear, or a problem to search all articles.';
    cats.hidden = false;
    return;
  }

  status.textContent = 'Searching\u2026';
  let pf;
  try {
    pfPromise = pfPromise || import('/pagefind/pagefind.js');
    pf = await pfPromise;
    if (pf.init) await pf.init();
  } catch {
    status.textContent = 'Search is unavailable right now. You can browse by category instead.';
    cats.hidden = false;
    return;
  }

  const { queries, phrases } = expandQuery(q);
  const merged = new Map();
  for (let i = 0; i < queries.length; i++) {
    const s = await pf.search(queries[i]);
    for (const r of s.results.slice(0, 40)) {
      const d = await r.data();
      const score = i === 0 ? r.score : r.score * 0.85;
      const prev = merged.get(d.url);
      if (!prev) merged.set(d.url, { score, d });
      else if (score > prev.score) prev.score = score;
    }
  }

  const qPhrase = phraseRegex(q);
  const qTokens = norm(q).split(' ').filter(Boolean);
  const subs = subPhrases(q);
  const items = [];
  for (const m of merged.values()) {
    const d = m.d;
    const title = d.meta.title || '';
    const content = d.content || '';
    let rank = m.score;
    const allTokensTitle = qTokens.length > 0 && qTokens.every((t) => norm(title).includes(t));
    if (qPhrase && qPhrase.test(title)) rank += 1000;
    else if (allTokensTitle) rank += 500;
    if (qPhrase && qPhrase.test(content)) rank += 200;
    else if (subs.some((p) => { const re = phraseRegex(p); return re && re.test(content); })) rank += 100;
    // Synonym wording in the article (e.g. "slide" for "slipping").
    if (phrases.some((p) => p !== q && (() => { const re = phraseRegex(p); return re && (re.test(content) || re.test(title)); })())) rank += 30;
    // Pagefind can match a long nonsense token to a one-letter word, e.g. "zzzz" to "Z".
    const hay = norm(title + ' ' + content);
    const tokens = new Set();
    for (const p of [q, ...phrases]) for (const w of norm(p).split(' ')) if (w.length >= 3) tokens.add(w);
    const mentions = !tokens.size || [...tokens].some((tok) => hay.includes(tok) || hay.includes(stemLite(tok)));
    if (mentions) items.push({ d, rank });
  }
  items.sort((a, b) => b.rank - a.rank);

  if (!items.length) {
    status.textContent = '';
    empty.hidden = false;
    if (emptyText) emptyText.textContent = 'No results for \u201c' + q + '\u201d.';
    cats.hidden = false;
    return;
  }
  const shown = items.slice(0, MAX_RESULTS);
  status.textContent = items.length + (items.length === 1 ? ' result' : ' results') + ' for \u201c' + q + '\u201d';
  for (const it of shown) {
    const d = it.d;
    const li = document.createElement('li');
    li.className = 'search-result';
    const cat = d.meta.category || '';
    const snippet = buildSnippet(d.content || '', q, phrases);
    li.innerHTML =
      (cat ? '<div class="eyebrow">' + escapeHtml(cat) + '</div>' : '') +
      '<h2 class="search-result-title"><a href="' + escapeHtml(d.url) + '">' + escapeHtml(d.meta.title || d.url) + '</a></h2>' +
      '<p class="search-result-snippet">' + highlight(snippet, q, phrases) + '</p>';
    list.appendChild(li);
  }
}

run();
