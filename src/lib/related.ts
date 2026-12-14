// Related syntheses: chosen by topic, product type, or explicit internal
// links, not by "newest in the same category".
// Score = 3 per explicit link in either direction + 2 per shared topic group.
// Only articles with a score above 0 are listed (at most 3), so an article
// with no topical neighbour shows fewer than 3 rather than unrelated ones.
// Held topics (knee braces/sleeves/pads, smart protective gear, exoskeletons,
// ankle braces, merino) are never offered as related reading.

export const TOPIC_GROUPS: Record<string, string[]> = {
  'road-running-shoes': ['daily-trainer', 'marathon-shoes', 'budget-shoes', 'winter-shoes'],
  'trail-running-shoes': ['trail-shoes', 'how-to-choose-trail-running-shoes', 'best-trail-running-gaiters', 'best-trekking-shoes-approach', 'winter-shoes'],
  'hiking-footwear': ['hiking-boots', 'how-to-choose-hiking-boots', 'best-trekking-shoes-approach', 'climbing-shoes-beginners'],
  socks: ['running-socks', 'hiking-socks', 'best-blister-care-kits', 'best-trail-running-gaiters'],
  blister: ['running-socks', 'best-blister-care-kits', 'hiking-socks'],
  compression: ['compression-socks', 'compression-tights', 'how-to-choose-compression-tights', 'best-calf-sleeves-running', 'best-compression-arm-sleeves'],
  'recovery-tools': ['foam-rollers', 'best-foam-rollers-vibration', 'best-foam-roller-sticks', 'best-massage-balls', 'massage-guns'],
  'recovery-after-runs': ['recovery-shoes', 'best-recovery-boots-compression', 'best-ice-baths-recovery', 'compression-socks', 'massage-guns', 'foam-rollers'],
  watches: ['sports-watches', 'garmin-coros-polar', 'budget-gps-watches', 'coros-vertix-4'],
  'sleep-recovery-tracking': ['best-sleep-trackers-recovery', 'best-sports-bands-recovery-tracking', 'smart-rings', 'sports-watches'],
  'heart-rate': ['hr-straps', 'best-heart-rate-monitors-arm', 'sports-watches'],
  cycling: ['bike-computers', 'best-power-meters-cycling', 'best-cycling-shoes-road', 'best-cycling-helmets-road'],
  headphones: ['running-headphones', 'how-to-choose-running-headphones'],
  'night-visibility': ['best-running-safety-lights', 'best-headlamps-trail-running'],
  'backpacks-and-kits': ['hiking-backpacks', 'best-trekking-backpacks-multiday', 'how-to-build-lightweight-hiking-kit', 'best-3-season-tents-backpacking'],
  shells: ['shell-jackets', 'best-shell-jackets-hiking-rain'],
  'cold-weather': ['best-cold-weather-running-gear', 'winter-shoes', 'best-running-gloves-winter', 'heated-gloves', 'best-heated-vests-outdoor'],
  'carry-on-runs': ['best-running-belts-waist-packs', 'hydration-vests', 'running-shorts'],
  'sun-and-eyes': ['best-sports-glasses-running-cycling', 'best-sports-sunscreen'],
  // Running insoles are fitted to the running shoe, and the insole article
  // sorts picks by shoe fit; group them with the road and trail running shoes.
  'running-shoes-and-insoles': ['running-insoles', 'daily-trainer', 'marathon-shoes', 'budget-shoes', 'trail-shoes', 'winter-shoes'],
  // Trekking-pole tents are pitched with trekking poles, and the lightweight
  // kit guide counts trekking poles among the carried kit.
  'trekking-poles-and-shelters': ['trekking-poles', 'best-3-season-tents-backpacking', 'how-to-build-lightweight-hiking-kit'],
  vests: ['weighted-vests', 'best-heated-vests-outdoor'],
};

// complaint-list-01 is itself about held topics in part, but it is a
// published article; it is simply never suggested from other articles.
const NEVER_SUGGEST = new Set(['complaint-list-01']);

export interface RelatedInput {
  slug: string;
  title: string;
  date: Date;
  links: string[];
}

const BANNED = /\b(knee (brace|sleeve|pad)s?|ankle braces?|exoskeletons?|smart protective|merino)\b/i;

export function pickRelated(current: string, all: RelatedInput[], limit = 3): RelatedInput[] {
  const bySlug = new Map(all.map((a) => [a.slug, a]));
  const me = bySlug.get(current);
  if (!me) return [];
  const groupsOf = (slug: string) =>
    Object.entries(TOPIC_GROUPS)
      .filter(([, members]) => members.includes(slug))
      .map(([g]) => g);
  const myGroups = new Set(groupsOf(current));
  const out = all
    .filter((a) => a.slug !== current && !NEVER_SUGGEST.has(a.slug) && !BANNED.test(a.title))
    .map((a) => {
      let score = 0;
      if (me.links.includes(a.slug)) score += 3;
      if (a.links.includes(current)) score += 3;
      for (const g of groupsOf(a.slug)) if (myGroups.has(g)) score += 2;
      return { a, score };
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score || y.a.date.getTime() - x.a.date.getTime() || x.a.slug.localeCompare(y.a.slug));
  if (current === 'complaint-list-01') {
    // The complaint list covers bras and GPS watches among its items.
    return ['sports-bras', 'sports-watches', 'budget-gps-watches'].map((s) => bySlug.get(s)!).filter(Boolean).slice(0, limit);
  }
  return out.slice(0, limit).map((x) => x.a);
}

export function internalLinks(body: string): string[] {
  return [...new Set([...body.matchAll(/\]\(\/articles\/([a-z0-9-]+)\/?(?:#[^)]*)?\)/g)].map((m) => m[1]))];
}
