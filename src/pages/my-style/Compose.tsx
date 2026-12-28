// 自己搭一套：点衣服放上去，三个词当场更新。
import { useMemo, useRef, useState } from 'react';
import { back } from '../../app/router';
import { newId, save, useData } from '../../app/store';
import { toast } from '../../app/toast';
import { FlatLay } from '../../components/FlatLay';
import { GarmentThumb } from '../../components/GarmentThumb';
import { Picture } from '../../components/Picture';
import { SubHead } from '../../components/ui';
import { statusNote, WordSheet, WordsRow } from '../../components/words';
import { recommend } from '../../core/recommend';
import { outfitStatus } from '../../core/rules';
import type { Category, Garment, WordRole } from '../../core/types';
import { CATEGORY_LABEL } from '../../core/words';

export function Compose() {
  const { garments, outfits, profile } = useData();
  const words = profile!.words;
  const [ids, setIds] = useState<string[]>([]);
  const [sheet, setSheet] = useState<WordRole | null>(null);
  const used = (Object.keys(CATEGORY_LABEL) as Category[]).filter(c => garments.some(g => g.category === c));
  const [picked, setPicked] = useState<Category | null>(null);
  const active = picked ?? used[0];
  const items = garments.filter(g => ids.includes(g.id));
  const status = outfitStatus(items, words);
  const ideas = useMemo(() => recommend({ garments, words, band: null, occasion: null, mood: null, recent: [] }), [garments, words]);
  const turn = useRef(0);

  const toggle = (g: Garment) => {
    if (ids.includes(g.id)) return setIds(ids.filter(id => id !== g.id));
    // 同一个位置只放一件；连衣裙和上下装互相替换
    const clash = (c: Category) => c === g.category
      || (g.category === 'dress' && (c === 'top' || c === 'bottom'))
      || (c === 'dress' && (g.category === 'top' || g.category === 'bottom'));
    setIds([...items.filter(x => !clash(x.category)).map(x => x.id), g.id]);
  };
  const store = async () => {
    const same = outfits.some(o => o.garmentIds.length === ids.length && ids.every(id => o.garmentIds.includes(id)));
    if (same) return toast('这一套已经收藏过了');
    if (await save({ outfits: [{ id: newId(), garmentIds: ids, createdAt: Date.now() }, ...outfits] })) {
      toast('已收藏');
      back('my-style/outfits');
    }
  };
  return (
    <>
      <SubHead title="搭一套" fallback="my-style" />
      <WordsRow words={words} note={role => (items.length ? statusNote(status, items)(role) : '')} onPick={items.length ? setSheet : undefined}
        open={r => items.length > 0 && status[r].state !== 'match'} />
      <FlatLay className="short" pieces={items.map(g => ({ key: g.id, category: g.category, node: <Picture id={g.imageId} cutout={g.cutout} alt={g.name} /> }))} />
      <div className="filters">
        {used.map(c => <button key={c} aria-pressed={active === c} onClick={() => setPicked(c)}>{CATEGORY_LABEL[c]}</button>)}
      </div>
      <div className="reel">
        {garments.filter(g => g.category === active).map(g => <GarmentThumb key={g.id} garment={g} pressed={ids.includes(g.id)} onClick={() => toggle(g)} />)}
      </div>
      <div className="foot stack">
        <button className="primary" disabled={items.length < 2} onClick={store}>收藏这一套</button>
        {ideas.length > 0 && (
          <button className="plain" onClick={() => {
            setIds(ideas[turn.current % ideas.length]!.garments.map(g => g.id));
            turn.current += 1;
          }}>帮我搭</button>
        )}
      </div>
      {sheet && <WordSheet role={sheet} garmentIds={ids} onClose={() => setSheet(null)} />}
    </>
  );
}
