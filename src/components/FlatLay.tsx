// 平铺：整套衣服摆在一起。每个位置的比例来自选定的 TODAY 样张。
import type { CSSProperties, ReactNode } from 'react';
import type { Category, Slot } from '../core/types';
import { SLOT_LABEL } from '../core/words';

type Box = [left: number, top: number, width: number, height: number];
type Has = (c: Category) => boolean;

function boxOf(slot: Category, has: Has): Box {
  const outer = has('outer');
  const dress = has('dress');
  if (slot === 'accessory') return [82, 84, 16, 15];
  if (slot === 'outer') return [2, 0, 46, 75];
  if (slot === 'shoes') return outer ? [14, 79, 22, 21] : dress ? [66, 72, 24, 25] : [12, 70, 26, 27];
  if (slot === 'dress') return outer ? [53, 0, 44, 88] : [6, 0, 56, 100];
  if (slot === 'top') return outer ? [54, 0, 45, 44] : [0, 1, 54, 56];
  return outer ? [58, 49, 38, 50] : [58, 8, 40, 78];
}

export interface Piece {
  key: string;
  category: Category;
  node: ReactNode;
}

export function FlatLay({ pieces, gaps = [], onGap, className = '' }: {
  pieces: Piece[];
  gaps?: Slot[];
  onGap?: (slot: Slot) => void;
  className?: string;
}) {
  const has: Has = c => pieces.some(p => p.category === c) || gaps.some(g => g === c);
  const at = (c: Category, i: number) => {
    const [l, t, w, h] = boxOf(c, has);
    return { left: `${l}%`, top: `${t}%`, width: `${w}%`, height: `${h}%`, '--i': i } as CSSProperties;
  };
  return (
    <div className={`stage ${className}`}>
      {pieces.map((p, i) => <div key={p.key} className="piece" style={at(p.category, i)}>{p.node}</div>)}
      {gaps.map((slot, i) => (
        <button key={slot} className="gap" style={at(slot, pieces.length + i)} onClick={() => onGap?.(slot)}>添加{SLOT_LABEL[slot]}</button>
      ))}
    </div>
  );
}
