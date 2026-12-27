import { expect, it } from 'vitest';
import { buyDecision, explain, outfitStatus, setVerdict, suggest, tempBand, verdictOf, wordKey } from '../../src/core/rules';
import type { BuyReason, Garment, StyleWord, Verdict, Words } from '../../src/core/types';

const real: StyleWord = { text: '极简', traits: ['tone:dark', 'tone:neutral', 'pattern:plain', 'detail:clean'] };
const words: Words = {
  real, aspire: { text: '明亮', traits: ['tone:bright'] }, feel: { text: '自在', traits: [] },
};
const shirt: Garment = {
  id: 't', name: '衬衫', category: 'top', warmth: 'mid', imageId: 'p', cutout: false,
  createdAt: 1, traits: ['tone:neutral', 'pattern:plain'], overrides: {},
};

it('只数词涉及的组，同组多个可选特征只算一组', () => {
  expect(explain(['fit:loose', 'tone:neutral', 'pattern:lined'], real))
    .toEqual({ fits: ['tone:neutral'], clashes: ['pattern:lined'] });
  expect(suggest(['tone:dark', 'fit:loose'], real)).toBe('unknown');
  expect(suggest(['tone:dark', 'pattern:lined'], real)).toBe('unknown');
  expect(suggest(['tone:dark', 'pattern:print', 'detail:clean'], real)).toBe('yes');
  expect(suggest(['tone:bright', 'pattern:print', 'detail:clean'], real)).toBe('no');
  expect(suggest(['tone:bright'], words.feel)).toBe('unknown');
  const single: StyleWord = { text: '素', traits: ['tone:dark', 'tone:neutral'] };
  expect(suggest(['tone:neutral'], single)).toBe('yes');
  expect(suggest(['tone:bright'], single)).toBe('no');
  expect(suggest([], single)).toBe('unknown');
});

it('用户可以改建议，换词或换特征分开记，换回后恢复，撤回不影响别的词', () => {
  const reordered = { ...real, traits: [...real.traits].reverse() };
  const renamed = { ...real, text: '简洁' };
  const changed: StyleWord = { ...real, traits: ['tone:neutral'] };
  const copy = structuredClone(real);
  expect(wordKey(reordered)).toBe(wordKey(real));
  expect(wordKey(renamed)).not.toBe(wordKey(real));
  expect(wordKey(changed)).not.toBe(wordKey(real));
  expect(real).toEqual(copy);
  const first = setVerdict(shirt, real, 'no');
  const both = setVerdict(first, words.aspire, 'yes');
  expect(shirt.overrides).toEqual({});
  expect(verdictOf(shirt, real)).toEqual({ by: 'suggest', value: 'yes' });
  expect(verdictOf(first, words.aspire)).toEqual({ by: 'suggest', value: 'no' });
  expect(verdictOf(both, renamed).by).toBe('suggest');
  expect(verdictOf(both, changed).by).toBe('suggest');
  const back = setVerdict(both, changed, 'yes');
  expect(verdictOf(back, reordered)).toEqual({ by: 'user', value: 'no' });
  const undo = setVerdict(back, real, null);
  expect(undo).not.toBe(back);
  expect(undo.id).toBe(shirt.id);
  expect(verdictOf(undo, real)).toEqual({ by: 'suggest', value: 'yes' });
  expect(verdictOf(undo, words.aspire)).toEqual({ by: 'user', value: 'yes' });
  expect(verdictOf(back, real).value).toBe('no');
});

it('整套按符合、待判断、缺少依次判定，空搭配全缺', () => {
  const other = { ...shirt, id: 'b' };
  const blank = { ...shirt, id: 's', traits: [] };
  expect(outfitStatus([shirt, other], words)).toEqual({
    real: { state: 'match', garmentIds: ['t', 'b'] },
    aspire: { state: 'missing', garmentIds: [] },
    feel: { state: 'pending', garmentIds: ['t', 'b'] },
  });
  const status = outfitStatus([blank, shirt], words);
  expect(status.real.garmentIds).toEqual(['t']);
  expect(status.aspire).toEqual({ state: 'pending', garmentIds: ['s'] });
  for (const s of Object.values(outfitStatus([], words))) expect(s).toEqual({ state: 'missing', garmentIds: [] });
});

const cases: [Verdict, Verdict, Verdict, boolean, BuyReason][] = [
  ['yes', 'yes', 'yes', true, 'all'],
  ['yes', 'yes', 'no', true, 'real-aspire'],
  ['yes', 'no', 'yes', true, 'real-feel'],
  ['no', 'yes', 'yes', false, 'no-real'],
  ['yes', 'no', 'no', false, 'only-real'],
  ['no', 'yes', 'no', false, 'only-one'],
  ['no', 'no', 'yes', false, 'only-one'],
  ['no', 'no', 'no', false, 'none'],
];

it.each(cases)('买不买 %s %s %s', (real, aspire, feel, pass, reason) => {
  expect(buyDecision({ real, aspire, feel })).toEqual({ pass, reason });
});

it('任意一项未知都暂不下结论', () => {
  const values = ['yes', 'no', 'unknown'] as const;
  for (const real of values) for (const aspire of values) for (const feel of values) {
    if ([real, aspire, feel].includes('unknown')) {
      expect(buyDecision({ real, aspire, feel })).toEqual({ pass: null, reason: 'pending' });
    }
  }
});

it('体感温度含上界', () => {
  expect([-1, 10, 10.1, 18, 18.1, 26, 26.1].map(tempBand))
    .toEqual(['cold', 'cold', 'cool', 'cool', 'mild', 'mild', 'hot']);
});
