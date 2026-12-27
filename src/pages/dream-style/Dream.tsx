// DREAM STYLE：收藏想靠近的样子，和衣橱分开放。
import { useState } from 'react';
import { go } from '../../app/router';
import { newId, save, useData } from '../../app/store';
import { toast } from '../../app/toast';
import { ImageDrop } from '../../components/ImageDrop';
import { Picture } from '../../components/Picture';
import { Icon, Sheet } from '../../components/ui';
import type { Inspiration } from '../../core/types';
import type { PreparedImage } from '../../services/image';

export function Dream() {
  const { inspirations, profile } = useData();
  const word = profile!.words.aspire;
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Inspiration | null>(null);

  const add = async (image: PreparedImage) => {
    const item: Inspiration = { id: newId(), imageId: newId(), word: word.text, createdAt: Date.now() };
    if (await save({ inspirations: [item, ...inspirations] }, { add: [{ id: item.imageId, blob: image.blob }] })) {
      setAdding(false);
      toast('存好了');
    }
  };
  const drop = <ImageDrop title="存一张打动你的穿搭" hint="截图、街拍、电影画面都可以" image={null} onReady={add} />;
  return (
    <>
      <div className="head"><h1>DREAM STYLE</h1></div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 24 }}>
        <button className="lead" onClick={() => go('word/aspire')}>{word.text}</button>
        <span className="small">我想靠近的样子</span>
        {inspirations.length > 0 && <button className="with-icon" style={{ minHeight: 44, marginLeft: 'auto' }} onClick={() => setAdding(true)}><Icon name="plus" />添加灵感</button>}
      </div>
      {inspirations.length === 0 ? (
        <div className="stack" style={{ marginTop: 24 }}>
          {drop}
          <p className="small">这里放向往的样子，和衣橱分开。存几张以后，看看它们有什么共同点。</p>
        </div>
      ) : (
        <div className="wall">
          {inspirations.map((item, i) => (
            <button key={item.id} aria-label={`灵感图 ${i + 1}，${item.word}`} onClick={() => setOpen(item)}>
              <Picture id={item.imageId} cutout={false} alt="" />
              {item.word !== word.text && <span>那时的词是「{item.word}」</span>}
            </button>
          ))}
        </div>
      )}
      {adding && <Sheet title="存一张灵感" onClose={() => setAdding(false)}><div style={{ marginTop: 8 }}>{drop}</div></Sheet>}
      {open && (
        <Sheet title={open.word} onClose={() => setOpen(null)}>
          <div className="full"><Picture id={open.imageId} cutout={false} alt="灵感图" /></div>
          <button className="plain" style={{ marginTop: 16 }} onClick={async () => {
            if (await save({ inspirations: inspirations.filter(x => x.id !== open.id) }, { remove: [open.imageId] })) setOpen(null);
          }}>删掉这张</button>
        </Sheet>
      )}
    </>
  );
}
