import { expect, it } from 'vitest';
import { exampleOutfit } from '../../src/core/example';
import { suggest } from '../../src/core/rules';
import { ROLES, type Words } from '../../src/core/types';
import { axisOf, WORD_LIBRARY } from '../../src/core/words';

const custom: Words = {
  real: { text: '深色', traits: ['tone:dark'] },
  aspire: { text: '随性', traits: [] },
  feel: { text: '柔和', traits: ['hand:soft', 'hand:sheen'] },
};

it('每组六套循环，三个词都能找到对应单品，单组和空特征也能使用', () => {
  const library = WORD_LIBRARY.real.map((real, i) => ({
    real, aspire: WORD_LIBRARY.aspire[i]!, feel: WORD_LIBRARY.feel[i]!,
  }));
  for (const words of [...library, custom]) {
    const examples = Array.from({ length: 6 }, (_, i) => exampleOutfit(words, i, null));
    expect(new Set(examples.map(example => JSON.stringify(example))).size).toBe(6);
    expect(exampleOutfit(words, 6, null)).toEqual(examples[0]);
    for (const items of examples) {
      expect(items.map(i => i.role).sort()).toEqual([...ROLES].sort());
      for (const { traits, role } of items) {
        expect(traits.length).toBeGreaterThanOrEqual(2);
        expect(traits.length).toBeLessThanOrEqual(3);
        expect(new Set(traits.map(axisOf)).size).toBe(traits.length);
        if (role && words[role].traits.length) expect(suggest(traits, words[role])).toBe('yes');
      }
    }
  }
});

it('只有冷和凉的示例在最前面加外套', () => {
  for (const band of ['cold', 'cool', 'mild', 'hot', null] as const) {
    const items = exampleOutfit(custom, 1, band);
    const slots = ['top', 'bottom', 'shoes'];
    if (band === 'cold' || band === 'cool') {
      slots.unshift('outer');
      expect(items[0]!.role).toBeNull();
      expect(new Set(items[0]!.traits.map(axisOf)).size).toBe(items[0]!.traits.length);
    }
    expect(items.map(item => item.slot)).toEqual(slots);
  }
});
