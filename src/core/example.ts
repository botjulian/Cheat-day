import type { ExampleItem, Slot, TempBand, TraitId, WordRole, Words } from './types';
import { AXES, axisOf } from './words';

const orders: [WordRole, WordRole, WordRole][] = [
  ['real', 'aspire', 'feel'], ['aspire', 'feel', 'real'], ['feel', 'real', 'aspire'],
  ['real', 'feel', 'aspire'], ['feel', 'aspire', 'real'], ['aspire', 'real', 'feel'],
];

export function exampleOutfit(words: Words, index: number, band: TempBand | null): ExampleItem[] {
  const step = ((index % orders.length) + orders.length) % orders.length;
  const [top, bottom, shoes] = orders[step]!;

  function item(slot: Slot, role: WordRole | null, offset: number): ExampleItem {
    const traits: TraitId[] = [];
    const options = role ? words[role].traits : [];
    // 先取词中两个不同组的特征。第三组即使不符，仍然是多数符合。
    for (let i = 0; i < options.length && traits.length < 2; i++) {
      const trait = options[(step + i) % options.length]!;
      if (!traits.some(t => axisOf(t) === axisOf(trait))) traits.push(trait);
    }
    const unused = AXES.filter(axis => !traits.some(t => axisOf(t) === axis.id));
    while (traits.length < 3) {
      const n = step + offset + traits.length;
      const axis = unused.splice(n % unused.length, 1)[0]!;
      traits.push(axis.options[n % axis.options.length]!.id);
    }
    return { slot, role, traits };
  }

  const items = [item('top', top, 0), item('bottom', bottom, 1), item('shoes', shoes, 2)];
  if (band === 'cold' || band === 'cool') items.unshift(item('outer', null, 3));
  return items;
}
