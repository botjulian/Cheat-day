import type {
  BuyDecision, Garment, Judgeable, OutfitStatus, StyleWord, TempBand, TraitId, Verdict,
  WordRole, Words, WordStatus,
} from './types';
import { axisOf } from './words';

export function wordKey(word: StyleWord): string {
  return JSON.stringify([word.text, [...word.traits].sort()]);
}

function compare(traits: TraitId[], word: StyleWord) {
  const axes = new Set(word.traits.map(axisOf));
  const fits: TraitId[] = [];
  const clashes: TraitId[] = [];
  for (const trait of traits) {
    if (!axes.has(axisOf(trait))) continue;
    (word.traits.includes(trait) ? fits : clashes).push(trait);
  }
  return { fits, clashes, groups: axes.size };
}

export function explain(traits: TraitId[], word: StyleWord): { fits: TraitId[]; clashes: TraitId[] } {
  const { fits, clashes } = compare(traits, word);
  return { fits, clashes };
}

export function suggest(traits: TraitId[], word: StyleWord): Verdict {
  const { fits, clashes, groups } = compare(traits, word);
  if (fits.length + clashes.length < Math.min(2, groups) || fits.length === clashes.length) {
    return 'unknown';
  }
  return fits.length > clashes.length ? 'yes' : 'no';
}

export function verdictOf(item: Judgeable, word: StyleWord): { value: Verdict; by: 'user' | 'suggest' } {
  const value = item.overrides[wordKey(word)];
  return value ? { value, by: 'user' } : { value: suggest(item.traits, word), by: 'suggest' };
}

export function setVerdict<T extends Judgeable>(item: T, word: StyleWord, value: 'yes' | 'no' | null): T {
  const overrides = { ...item.overrides };
  const key = wordKey(word);
  if (value === null) delete overrides[key];
  else overrides[key] = value;
  return { ...item, overrides };
}

export function outfitStatus(items: Garment[], words: Words): OutfitStatus {
  function status(word: StyleWord): WordStatus {
    const matches: string[] = [];
    const pending: string[] = [];
    for (const item of items) {
      const { value } = verdictOf(item, word);
      if (value === 'yes') matches.push(item.id);
      if (value === 'unknown') pending.push(item.id);
    }
    if (matches.length) return { state: 'match', garmentIds: matches };
    if (pending.length) return { state: 'pending', garmentIds: pending };
    return { state: 'missing', garmentIds: [] };
  }
  return { real: status(words.real), aspire: status(words.aspire), feel: status(words.feel) };
}

export function buyDecision({ real, aspire, feel }: Record<WordRole, Verdict>): BuyDecision {
  if (real === 'unknown' || aspire === 'unknown' || feel === 'unknown') {
    return { pass: null, reason: 'pending' };
  }
  if (real === 'yes') {
    if (aspire === 'yes' && feel === 'yes') return { pass: true, reason: 'all' };
    if (aspire === 'yes') return { pass: true, reason: 'real-aspire' };
    if (feel === 'yes') return { pass: true, reason: 'real-feel' };
    return { pass: false, reason: 'only-real' };
  }
  if (aspire === 'yes' && feel === 'yes') return { pass: false, reason: 'no-real' };
  return { pass: false, reason: aspire === 'yes' || feel === 'yes' ? 'only-one' : 'none' };
}

export function tempBand(feelsLike: number): TempBand {
  if (feelsLike <= 10) return 'cold';
  if (feelsLike <= 18) return 'cool';
  if (feelsLike <= 26) return 'mild';
  return 'hot';
}
