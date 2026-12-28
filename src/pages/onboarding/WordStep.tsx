// 选一个词：从九个里挑，或自己写一个再选它像什么样子。首次使用和之后改词都用这一屏。
import { useEffect, useState } from 'react';
import { TraitPicker } from '../../components/words';
import type { StyleWord, WordRole } from '../../core/types';
import { WORD_LIBRARY } from '../../core/words';

const ASK: Record<WordRole, { title: string; hint: string }> = {
  real: { title: '你最常穿的衣服，\n像哪个词？', hint: '想想衣柜里洗得最勤的那三件。' },
  aspire: { title: '你想慢慢靠近哪种样子？', hint: '现在还不像也没关系，选你看到就心动的。' },
  feel: { title: '穿好出门，\n你想有什么感觉？', hint: '想想上次穿得最舒服的那天。' },
};

export function WordStep({ role, initial, action, onDone, onPick }: {
  role: WordRole;
  initial: StyleWord | null;
  action: string;
  onDone: (word: StyleWord) => void;
  /** 还没确定时，让上方那行跟着变 */
  onPick?: (word: StyleWord | null) => void;
}) {
  const list = WORD_LIBRARY[role];
  const inList = (w: StyleWord | null) => !!w && list.some(x => x.text === w.text);
  const [picked, setPicked] = useState<StyleWord | null>(initial);
  const [own, setOwn] = useState(initial && !inList(initial) ? initial.text : '');
  useEffect(() => { onPick?.(picked); }, [picked]);
  const isOwn = own.trim() !== '';
  const ready = !!picked && picked.text !== '' && (!isOwn || picked.traits.length >= 2);

  const write = (text: string) => {
    setOwn(text);
    const clean = text.trim();
    const known = list.find(w => w.text === clean);
    if (known) {
      setPicked(known);
      setOwn('');
    } else setPicked(clean ? { text: clean, traits: isOwn && picked ? picked.traits : [] } : null);
  };

  return (
    <>
      <h1 className="lead" style={{ marginTop: 28 }}>{ASK[role].title}</h1>
      <p className="small" style={{ marginTop: 8 }}>{ASK[role].hint}</p>
      <div className="grid3" style={{ marginTop: 24 }}>
        {list.map(w => (
          <button key={w.text} type="button" className="chip" aria-pressed={!isOwn && picked?.text === w.text}
            onClick={() => { setPicked(w); setOwn(''); }}>{w.text}</button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="own">都不像？自己写一个</label>
        <input id="own" className="input" maxLength={6} value={own} placeholder="最多六个字" autoComplete="off" onChange={e => write(e.target.value)} />
      </div>
      {isOwn && picked && (
        <div className="field">
          <h2>「{picked.text}」更接近哪些样子？选 2 到 4 个</h2>
          <TraitPicker value={picked.traits} max={4} onChange={traits => setPicked({ ...picked, traits })} />
        </div>
      )}
      <div className="foot">
        <button className="primary" disabled={!ready} onClick={() => picked && onDone(picked)}>{action}</button>
      </div>
    </>
  );
}
