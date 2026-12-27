import { expect, it } from 'vitest';
import { outfitKey, recommend } from '../../src/core/recommend';
import { outfitStatus, wordKey } from '../../src/core/rules';
import { ROLES, type Category, type Garment, type RecommendInput, type TempBand, type Words } from '../../src/core/types';

const words: Words = {
  real: { text: '现实', traits: [] }, aspire: { text: '向往', traits: [] }, feel: { text: '感受', traits: [] },
};
const input: RecommendInput = { garments: [], words, band: null, mood: null, occasion: null, recent: [] };

// 每个字符分别表示现实、向往、感受。? 留给没有特征的自定义词，建议为 unknown。
function garment(category: Category, id: string, marks = '+++', extra: Partial<Garment> = {}): Garment {
  const item: Garment = {
    id, category, name: id, imageId: id, cutout: false, createdAt: 1,
    traits: [], warmth: 'mid', overrides: {}, ...extra,
  };
  ROLES.forEach((role, i) => {
    if (marks[i] !== '?') item.overrides[wordKey(words[role])] = marks[i] === '+' ? 'yes' : 'no';
  });
  return item;
}

const dress = garment('dress', 'd');
const shoes = garment('shoes', 's', '---');
const top = garment('top', 't', '++-');
const bottom = garment('bottom', 'b', '--+');
const thin = garment('outer', 'thin', '---', { warmth: 'thin' });
const thick = garment('outer', 'thick', '---', { warmth: 'thick' });
const accessory = garment('accessory', 'x');

it('键不依赖顺序，不修改原数组，含分隔符的编号不会混淆', () => {
  const ids = ['z', 'a'];
  expect(outfitKey(ids)).toBe(outfitKey(['a', 'z']));
  expect(ids).toEqual(['z', 'a']);
  expect(outfitKey(['a,b', 'c'])).not.toBe(outfitKey(['a', 'b,c']));
});

it('冷天缺外套只能是 partial，冷天优先厚外套，凉天优先带薄外套也可不带', () => {
  const base = { ...input, garments: [top, bottom, shoes, dress, accessory] };
  const cold = recommend({ ...base, band: 'cold' });
  expect(cold).toHaveLength(2);
  for (const outfit of cold) {
    expect(outfit.kind).toBe('partial');
    expect(outfit.gaps).toEqual(['outer']);
    expect(outfit.garments).not.toContain(accessory);
  }
  expect(recommend({ ...base, band: 'cool' })[0]!.kind).toBe('full');
  const garments = [...base.garments, thick, thin];
  const winter = recommend({ ...input, garments, band: 'cold' });
  expect(winter[0]!.garments).toContain(thick);
  expect(winter.every(r => r.garments.some(g => g.category === 'outer'))).toBe(true);
  const autumn = recommend({ ...input, garments, band: 'cool' });
  expect(autumn[0]!.garments).toContain(thin);
  expect(autumn.some(r => r.key === outfitKey(['d', 's']))).toBe(true);
  for (const band of ['mild', 'hot', null] as const) {
    expect(recommend({ ...input, garments, band }).every(r =>
      r.garments.every(g => g.category !== 'outer'))).toBe(true);
  }
});

it('热天厚上装、下装、连衣裙都排后面', () => {
  const garments = [top, bottom, dress].map(g => ({ ...g, id: 'heavy' + g.id, warmth: 'thick' as const }));
  const result = recommend({ ...input, garments: [...garments, dress, top, bottom, shoes], band: 'hot' });
  expect(result.slice(0, 2).map(r => r.key).sort()).toEqual([outfitKey(['t', 'b', 's']), outfitKey(['d', 's'])].sort());
});

it('没有 full 时先按差几个词，再按待判断优于缺少排序', () => {
  const garments = [garment('dress', 'a', '+??'), garment('dress', 'b', '++-'), garment('dress', 'c', '++?'), shoes];
  const result = recommend({ ...input, garments });
  expect(result.map(r => r.garments[0]!.id)).toEqual(['c', 'b', 'a']);
  expect(result.every(r => r.kind === 'near')).toBe(true);
  expect(recommend({ ...input, garments: [...garments, dress] }).map(r => r.kind)).toEqual(['full']);
});

it('空衣橱或只有配饰无推荐，衣服不够时选缺口最少的穿法，保留已有单品', () => {
  expect(recommend(input)).toEqual([]);
  expect(recommend({ ...input, garments: [accessory] })).toEqual([]);
  for (const [garments, gaps] of [
    [[shoes], ['dress']], [[top], ['bottom', 'shoes']], [[bottom, shoes], ['top']],
    [[top, bottom], ['shoes']], [[top, dress], ['shoes']],
  ] as [Garment[], string[]][]) {
    const result = recommend({ ...input, garments });
    expect(result[0]!.kind).toBe('partial');
    expect(result[0]!.gaps).toEqual(gaps);
    expect(result[0]!.garments.length).toBeGreaterThan(0);
  }
  for (const band of bands) {
    const result = recommend({ ...input, garments: [thin, accessory], band });
    expect(result[0]).toMatchObject({ kind: 'partial', garments: [thin], gaps: ['dress', 'shoes'] });
  }
  expect(recommend({ ...input, garments: [top, thin], band: 'hot' })[0]!.garments).toEqual([top]);
});

it('每个场合和心情都能改变顺序，不能把差词的搭配提为 full 或删掉 full', () => {
  const garments = [
    garment('dress', 'formal', '+++', { traits: ['formality:formal', 'fit:slim', 'hand:crisp'] }),
    garment('dress', 'casual', '+++', { traits: ['formality:casual', 'fit:loose', 'hand:soft'] }),
    garment('dress', 'smart', '+++', { traits: ['formality:smart', 'tone:neutral', 'pattern:plain'] }),
    garment('dress', 'color', '+++', { traits: ['tone:bright'] }),
    garment('dress', 'near', '++?', { traits: ['tone:bright', 'fit:loose', 'formality:smart'] }),
    shoes,
  ];
  const keys = recommend({ ...input, garments }).map(r => r.key).sort();
  expect(keys).toHaveLength(4);
  for (const [filter, expected] of [
    [{ occasion: 'work' }, 'formal'], [{ occasion: 'date' }, 'smart'],
    [{ occasion: 'friends' }, 'casual'], [{ occasion: 'home' }, 'casual'],
    [{ mood: 'bright' }, 'color'], [{ mood: 'sharp' }, 'formal'],
    [{ mood: 'relaxed' }, 'casual'], [{ mood: 'quiet' }, 'smart'],
    [{ occasion: 'date', mood: 'quiet' }, 'smart'],
  ] as const) {
    const result = recommend({ ...input, garments, ...filter });
    expect(result[0]!.garments[0]!.id).toBe(expected);
    expect(result.map(r => r.key).sort()).toEqual(keys);
    expect(result.every(r => r.kind === 'full')).toBe(true);
  }
});

it('优先体现更多词的单品，越新越靠后，同分时优先轮换主体，结果可复现', () => {
  const garments = [garment('dress', 'weak', '+--'), dress, garment('shoes', 'all', '+++')];
  expect(recommend({ ...input, garments })[0]!.garments).toContain(dress);
  const options = {
    ...input, garments: [dress, garment('dress', 'e'), garment('dress', 'f'), shoes, garment('shoes', 'other', '---')],
  };
  const result = recommend(options);
  expect(recommend(options)).toEqual(result);
  expect(new Set(result.slice(0, 3).map(r => r.garments[0]!.id)).size).toBe(3);
  const recent = [result[0]!.key, result[2]!.key, result[0]!.key];
  expect(recommend({ ...options, recent }).slice(-2).map(r => r.key)).toEqual(recent.slice(-2));
});

const bands: (TempBand | null)[] = ['cold', 'cool', 'mild', 'hot', null];

// 独立枚举所有合法组合，不用推荐器的评分、位运算或截断逻辑。
function exhaustive({ garments, words, band }: RecommendInput): Set<string> {
  const of = (slot: Category) => garments.filter(g => g.category === slot);
  const bases = [
    ...of('dress').map(d => [d]),
    ...of('top').flatMap(t => of('bottom').map(b => [t, b])),
  ];
  const coats = of('outer').map(o => [o]);
  const layers = band === 'cold' ? coats : band === 'cool' ? [[], ...coats] : [[]];
  const result = new Set<string>();
  for (const base of bases) for (const shoe of of('shoes')) for (const layer of layers) {
    const items = [...base, shoe, ...layer];
    const status = outfitStatus(items, words);
    if (ROLES.every(role => status[role].state === 'match')) result.add(outfitKey(items.map(i => i.id)));
  }
  return result;
}

function generator(seed: number) {
  return (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * max);
  };
}

function wardrobe(sizes: number[], random: (max: number) => number) {
  const categories: Category[] = ['top', 'bottom', 'shoes', 'outer', 'dress'];
  return categories.flatMap((category, i) => Array.from({ length: sizes[i]! }, (_, j) => {
    const marks = ROLES.map(() => '+-?'[random(3)]).join('');
    return garment(category, category + j, marks, { warmth: random(2) ? 'thick' : 'mid' });
  }));
}

it('固定种子的 300 个小衣橱与穷举结果对照，60 套内逐套相同，超过上限也不能漏掉 full', () => {
  const random = generator(80421);
  let truncated = 0;
  let full = 0;
  for (let i = 0; i < 300; i++) {
    const garments = wardrobe([random(8), random(7), random(6), random(5), random(4)], random);
    const options = { ...input, garments, band: bands[i % bands.length]! };
    const expected = exhaustive(options);
    const result = recommend(options);
    const actual = result.filter(r => r.kind === 'full').map(r => r.key);
    expect(new Set(actual).size, '衣橱 ' + i).toBe(Math.min(expected.size, 60));
    expect(result.length).toBeLessThanOrEqual(60);
    if (expected.size > 60) truncated++;
    if (expected.size) {
      full++;
      expect(result.length).toBe(actual.length);
      expect(actual.every(key => expected.has(key))).toBe(true);
    } else if (garments.length) {
      expect(result.length).toBeGreaterThan(0);
      expect(result.every(r => r.garments.length > 0)).toBe(true);
    }
  }
  expect(truncated).toBeGreaterThan(0);
  expect(full).toBeGreaterThan(50);
});

it('超过 60 个得分更高的组合也不能挤掉唯一能补齐三个词的单品', () => {
  const others = Array.from({ length: 80 }, (_, i) =>
    garment('top', 'other' + i, '++-', { traits: ['tone:bright'] }));
  const garments = [...others, garment('top', 'only', '--+'), garment('bottom', 'b', '++-'), shoes, thick];
  const result = recommend({ ...input, garments, band: 'cold', mood: 'bright' });
  expect(result.map(r => r.key)).toEqual([outfitKey(['only', 'b', 's', 'thick'])]);
  expect(result[0]!.kind).toBe('full');
});

it('160 件衣橱，冷天和凉天单次推荐在 100 毫秒内', () => {
  const garments = wardrobe([60, 40, 30, 20, 10], generator(20261227));
  for (const band of ['cold', 'cool'] as const) {
    const options = { ...input, garments, band };
    const start = performance.now();
    const result = recommend(options);
    const elapsed = performance.now() - start;
    console.info(band, elapsed.toFixed(2) + ' ms');
    expect(result).toHaveLength(60);
    expect(result.every(r => r.kind === 'full')).toBe(true);
    expect(elapsed).toBeLessThan(100);
  }
});
