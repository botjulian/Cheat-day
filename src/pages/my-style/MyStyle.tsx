// MY STYLE：只放真的有的衣服，和用它们搭出来的收藏。
import { useState } from 'react';
import { go } from '../../app/router';
import { save, useData } from '../../app/store';
import { FlatLay } from '../../components/FlatLay';
import { GarmentThumb } from '../../components/GarmentThumb';
import { Picture } from '../../components/Picture';
import { Icon, Sheet } from '../../components/ui';
import { statusNote, WordsRow } from '../../components/words';
import { outfitStatus } from '../../core/rules';
import { ROLES, type Category, type Garment, type SavedOutfit } from '../../core/types';
import { CATEGORY_LABEL } from '../../core/words';

const lay = (items: Garment[]) => items.map(g => ({ key: g.id, category: g.category, node: <Picture id={g.imageId} cutout={g.cutout} alt={g.name} /> }));

export function MyStyle({ tab }: { tab: 'wardrobe' | 'outfits' }) {
  const { garments, outfits, profile } = useData();
  const words = profile!.words;
  const [filter, setFilter] = useState<Category | null>(null);
  const [open, setOpen] = useState<SavedOutfit | null>(null);
  const used = (Object.keys(CATEGORY_LABEL) as Category[]).filter(c => garments.some(g => g.category === c));
  const active = filter && used.includes(filter) ? filter : null;
  const itemsOf = (o: SavedOutfit) => garments.filter(g => o.garmentIds.includes(g.id));
  const caption = (o: SavedOutfit) => {
    const items = itemsOf(o);
    const lost = o.garmentIds.length - items.length;
    if (lost) return `少了 ${lost} 件`;
    const status = outfitStatus(items, words);
    const bad = ROLES.filter(r => status[r].state === 'missing');
    if (bad.length) return `还差${bad.map(r => `「${words[r].text}」`).join('')}`;
    return ROLES.some(r => status[r].state === 'pending') ? '有词待判断' : '三个词都符合';
  };

  return (
    <>
      <div className="head">
        <h1>MY STYLE</h1>
        {garments.length > 0 && <button className="with-icon" style={{ minHeight: 44 }} onClick={() => go('my-style/add')}><Icon name="plus" />添加衣服</button>}
      </div>
      <div className="tabs">
        <button aria-pressed={tab === 'wardrobe'} onClick={() => go('my-style', true)}>衣橱{garments.length > 0 && ` ${garments.length}`}</button>
        <button aria-pressed={tab === 'outfits'} onClick={() => go('my-style/outfits', true)}>收藏的搭配{outfits.length > 0 && ` ${outfits.length}`}</button>
      </div>

      {tab === 'wardrobe' && (garments.length === 0 ? (
        <div className="foot stack" style={{ marginBottom: 'auto', paddingTop: 48 }}>
          <p className="lead">先放进一件你最常穿的。</p>
          <p className="small">不用一次传完。有了上装、下装和鞋，TODAY 就能用你自己的衣服搭。</p>
          <button className="primary" style={{ marginTop: 14 }} onClick={() => go('my-style/add')}>添加第一件衣服</button>
        </div>
      ) : (
        <>
          <div className="filters">
            <button aria-pressed={!active} onClick={() => setFilter(null)}>全部</button>
            {used.map(c => <button key={c} aria-pressed={active === c} onClick={() => setFilter(c)}>{CATEGORY_LABEL[c]}</button>)}
          </div>
          <div className="rack">
            {garments.filter(g => !active || g.category === active).map(g => <GarmentThumb key={g.id} garment={g} onClick={() => go(`my-style/item/${g.id}`)} />)}
          </div>
          <div className="foot"><button className="primary" onClick={() => go('my-style/compose')}>用这些衣服搭一套</button></div>
        </>
      ))}

      {tab === 'outfits' && (
        <>
          {outfits.length === 0 && <p className="small" style={{ marginTop: 16 }}>在 TODAY 里点「收藏」，或自己搭一套，都会放在这里。</p>}
          <div className="rack pairs">
            {outfits.map(o => (
              <button key={o.id} className="thumb" onClick={() => setOpen(o)}>
                <FlatLay className="mini" pieces={lay(itemsOf(o))} />
                <em>{caption(o)}</em>
              </button>
            ))}
          </div>
          <div className="foot"><button className="primary" disabled={garments.length === 0} onClick={() => go('my-style/compose')}>自己搭一套</button></div>
        </>
      )}

      {open && (
        <Sheet title={caption(open)} onClose={() => setOpen(null)}>
          <WordsRow words={words} note={statusNote(outfitStatus(itemsOf(open), words), garments)} />
          <FlatLay className="tall" pieces={lay(itemsOf(open))} />
          <button className="plain" onClick={async () => { if (await save({ outfits: outfits.filter(o => o !== open) })) setOpen(null); }}>取消收藏</button>
        </Sheet>
      )}
    </>
  );
}
