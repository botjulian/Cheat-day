import { outfitStatus, verdictOf } from './rules';
import { ROLES } from './types';
import type { Garment, Mood, Occasion, RecommendInput, Recommendation, Slot, TraitId } from './types';

const LIMIT = 60;
const occasions: Record<Occasion, TraitId[]> = {
  work: ['formality:smart', 'formality:formal'],
  date: ['formality:smart'],
  friends: ['formality:casual', 'formality:smart'],
  home: ['formality:casual'],
};
const moods: Record<Mood, TraitId[]> = {
  relaxed: ['fit:loose', 'hand:soft'],
  sharp: ['fit:straight', 'fit:slim', 'hand:crisp'],
  bright: ['tone:bright'],
  quiet: ['tone:neutral', 'tone:dark', 'pattern:plain'],
};

export function outfitKey(ids: string[]): string {
  return JSON.stringify([...ids].sort());
}

// 三个词各占一位。某位一旦符合，别的单品在该位的待判断就不再影响整套。
interface Choice {
  items: Garment[];
  match: number;
  pending: number;
  weather: number;
  preference: number;
  hits: number;
}

const ALL = 0b111;
const count = [0, 1, 1, 2, 1, 2, 2, 3] as const;
const empty: Choice = { items: [], match: 0, pending: 0, weather: 0, preference: 0, hits: 0 };

function evaluate(item: Garment, { words, band, occasion, mood }: RecommendInput): Choice {
  let match = 0;
  let pending = 0;
  ROLES.forEach((role, i) => {
    const { value } = verdictOf(item, words[role]);
    if (value === 'yes') match |= 1 << i;
    if (value === 'unknown') pending |= 1 << i;
  });

  let weather = 0;
  const thick = item.warmth === 'thick';
  if (item.category === 'outer') {
    if (band === 'cold') weather = thick ? 2 : 1;
    if (band === 'cool') weather = thick ? 1 : 2;
  } else if (band === 'hot' && item.category !== 'shoes' && thick) {
    weather = -1;
  }
  const preference = item.traits.filter(t =>
    (occasion && occasions[occasion].includes(t)) || (mood && moods[mood].includes(t)),
  ).length;
  return { items: [item], match, pending, weather, preference, hits: count[match]! };
}

function byScore(a: Choice, b: Choice) {
  return b.weather - a.weather || b.preference - a.preference || b.hits - a.hits;
}

// 相同状态的搭配接上任意相同的后续单品，三词状态仍相同，且分数增加相同。
// 每种状态独立保留前 60 套，另为可能被 recent 降序的套数预留位置。
function combine(bases: Choice[], additions: Choice[], limit: number): Choice[] {
  if (!additions.length) return bases;
  const groups = new Map<number, Choice[]>();
  for (const addition of additions) {
    for (const base of bases) {
      const match = base.match | addition.match;
      const pending = (base.pending | addition.pending) & ~match;
      const state = (match << 3) | pending;
      let group = groups.get(state);
      if (!group) groups.set(state, group = []);
      group.push({
        items: base.items.concat(addition.items),
        match, pending,
        weather: base.weather + addition.weather,
        preference: base.preference + addition.preference,
        hits: base.hits + addition.hits,
      });
    }
  }
  const kept: Choice[] = [];
  for (const group of groups.values()) {
    if (group.length > limit) {
      group.sort(byScore);
      group.length = limit;
    }
    kept.push(...group);
  }
  return kept;
}

function isMain(item: Garment) {
  return item.category === 'top' || item.category === 'bottom' || item.category === 'dress';
}

export function recommend(input: RecommendInput): Recommendation[] {
  const { band, words, recent } = input;
  const slots: Record<Slot, Choice[]> = { outer: [], top: [], bottom: [], dress: [], shoes: [] };
  for (const item of input.garments) {
    if (item.category !== 'accessory') slots[item.category].push(evaluate(item, input));
  }
  const { top, bottom, dress, shoes, outer } = slots;
  const onlyOuter = !top.length && !bottom.length && !dress.length && !shoes.length;
  if (onlyOuter && !outer.length) return [];

  const lastSeen = new Map(recent.map((key, i) => [key, i + 1]));
  const limit = LIMIT + lastSeen.size;
  const gaps: Slot[] = [];
  if (band === 'cold' && !outer.length) gaps.push('outer');

  const bases = [...dress];
  if (top.length && bottom.length) bases.push(...combine(top, bottom, limit));
  if (!bases.length) {
    // 只有上装或下装时保留已有的那件。两者都没有时，补连衣裙只缺一个位置。
    if (top.length) {
      bases.push(...top);
      gaps.push('bottom');
    } else if (bottom.length) {
      bases.push(...bottom);
      gaps.push('top');
    } else {
      bases.push(empty);
      gaps.push('dress');
    }
  }
  if (!shoes.length) gaps.push('shoes');
  let choices = combine(bases, shoes, limit);
  if (onlyOuter) {
    // 只剩外套时用它打底，避免生成一套零件衣服的收藏。
    choices = outer;
  } else if (outer.length && (band === 'cold' || band === 'cool')) {
    choices = combine(choices, band === 'cool' ? [...outer, empty] : outer, limit);
  }

  const full = !gaps.length && choices.some(c => c.match === ALL);
  const kind = gaps.length ? 'partial' : full ? 'full' : 'near';
  const ranked = choices.filter(c => !full || c.match === ALL).map(c => {
    const key = outfitKey(c.items.map(item => item.id));
    return { c, key, seen: lastSeen.get(key) ?? 0, variant: 0 };
  });
  function compare(a: typeof ranked[number], b: typeof ranked[number]) {
    return count[b.c.match]! - count[a.c.match]! || count[b.c.pending]! - count[a.c.pending]!
      || b.c.weather - a.c.weather || b.c.preference - a.c.preference
      || a.seen - b.seen || b.c.hits - a.c.hits || a.variant - b.variant;
  }

  // 同分时先轮换上、下装或连衣裙，再展示相同主体换鞋、换外套的版本。
  ranked.sort(compare);
  const variants = new Map<string, number>();
  for (const entry of ranked) {
    const main = outfitKey(entry.c.items.filter(isMain).map(item => item.id));
    entry.variant = variants.get(main) ?? 0;
    variants.set(main, entry.variant + 1);
  }
  return ranked.sort(compare).slice(0, LIMIT).map(({ c, key }) => {
    const garments = c.items.slice();
    if (garments.at(-1)?.category === 'outer') garments.unshift(garments.pop()!);
    return { kind, key, garments, gaps: [...gaps], status: outfitStatus(garments, words) };
  });
}
