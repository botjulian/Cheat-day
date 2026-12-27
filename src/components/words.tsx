// 三个词相关的零件：排成一行的三个词、逐件判断的面板、特征选择。
import type { CSSProperties } from 'react';
import { saveGarment, useData } from '../app/store';
import { explain, setVerdict, verdictOf } from '../core/rules';
import { ROLES, type Garment, type Judgeable, type OutfitStatus, type StyleWord, type TraitId, type Verdict, type WordRole, type Words } from '../core/types';
import { AXES, axisOf, ROLE_LABEL, TRAIT_LABEL } from '../core/words';
import { Sheet } from './ui';

/** 三个词排成一行，每个词下面一行小字。词长时三个词一起缩小。 */
export function WordsRow({ words, note, onPick, open }: {
  words: Record<WordRole, { text: string }>;
  note: (role: WordRole) => string;
  onPick?: (role: WordRole) => void;
  /** 需要用户处理的词，小字加下划线 */
  open?: (role: WordRole) => boolean;
}) {
  const len = Math.max(2, ...ROLES.map(r => words[r].text.length));
  return (
    <div className="words" style={{ '--len': len } as CSSProperties}>
      {ROLES.map(role => {
        const body = <><b>{words[role].text || ' '}</b><span className={open?.(role) ? 'open' : ''}>{note(role)}</span></>;
        return onPick
          ? <button key={role} onClick={() => onPick(role)}>{body}</button>
          : <div key={role}>{body}</div>;
      })}
    </div>
  );
}

export function statusNote(status: OutfitStatus, garments: Garment[]) {
  return (role: WordRole) => {
    const s = status[role];
    if (s.state === 'missing') return '还缺这个词';
    if (s.state === 'pending') return '待判断';
    const names = s.garmentIds.map(id => garments.find(g => g.id === id)?.name).filter(Boolean);
    return names.length > 1 ? `${names[0]}等 ${names.length} 件` : names[0] ?? '';
  };
}

export function reasonText(traits: TraitId[], word: StyleWord, value: Verdict, by: 'user' | 'suggest') {
  if (by === 'user') return '你定的';
  const { fits, clashes } = explain(traits, word);
  const names = (list: TraitId[]) => list.map(t => TRAIT_LABEL[t]).join('、');
  if (value === 'yes') return `${names(fits)}，和「${word.text}」对得上`;
  if (value === 'no') return `${names(clashes)}，和「${word.text}」对不上`;
  return fits.length + clashes.length ? '一半像，一半不像，你来定' : '信息不够，你来定';
}

const Pair = ({ value, onChange }: { value: Verdict; onChange: (v: 'yes' | 'no') => void }) => (
  <div className="pair">
    <button type="button" className="chip" aria-pressed={value === 'yes'} onClick={() => onChange('yes')}>符合</button>
    <button type="button" className="chip" aria-pressed={value === 'no'} onClick={() => onChange('no')}>不符合</button>
  </div>
);

/** 一件衣服对照三个词。再点一次自己定过的选项会撤回，恢复建议。 */
export function JudgeList<T extends Judgeable>({ item, words, onChange }: { item: T; words: Words; onChange: (next: T) => void }) {
  return (
    <ul className="judge">
      {ROLES.map(role => {
        const word = words[role];
        const { value, by } = verdictOf(item, word);
        return (
          <li key={role}>
            <div><span className="sr">{ROLE_LABEL[role]}</span>{word.text}<p>{reasonText(item.traits, word, value, by)}</p></div>
            <Pair value={value} onChange={v => onChange(setVerdict(item, word, by === 'user' && value === v ? null : v))} />
          </li>
        );
      })}
    </ul>
  );
}

/** 点一个词后升起的面板：这套里每件衣服符不符合这个词，当场能改。 */
export function WordSheet({ role, garmentIds, onClose }: { role: WordRole; garmentIds: string[]; onClose: () => void }) {
  const { profile, garments } = useData();
  const word = profile!.words[role];
  return (
    <Sheet title={`哪件体现「${word.text}」？`} onClose={onClose}>
      <ul className="judge">
        {garments.filter(g => garmentIds.includes(g.id)).map(g => {
          const { value, by } = verdictOf(g, word);
          return (
            <li key={g.id}>
              <div>{g.name}<p>{reasonText(g.traits, word, value, by)}</p></div>
              <Pair value={value} onChange={v => void saveGarment(setVerdict(g, word, by === 'user' && value === v ? null : v))} />
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

/** 选特征。single：一组最多一个（衣服）；否则可以多选（自己写的词）。 */
export function TraitPicker({ value, onChange, single, max = 99 }: {
  value: TraitId[];
  onChange: (next: TraitId[]) => void;
  single?: boolean;
  max?: number;
}) {
  const toggle = (id: TraitId) => {
    if (value.includes(id)) onChange(value.filter(t => t !== id));
    else onChange([...(single ? value.filter(t => axisOf(t) !== axisOf(id)) : value), id]);
  };
  return (
    <div className="traits">
      {AXES.map(axis => (
        <div key={axis.id} role="group" aria-label={axis.label}>
          <span>{axis.label}</span>
          <div className="chips">
            {axis.options.map(o => (
              <button key={o.id} type="button" className="chip" aria-pressed={value.includes(o.id)}
                disabled={!value.includes(o.id) && value.length >= max} onClick={() => toggle(o.id)}>{o.label}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
