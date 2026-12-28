// SHOULD I BUY?：对照三个词，按固定规则给结论。现实词不符合就一定是「先别买」。
import { useState } from 'react';
import { go } from '../../app/router';
import { newId, save, useData } from '../../app/store';
import { toast } from '../../app/toast';
import { ImageDrop } from '../../components/ImageDrop';
import { Picture } from '../../components/Picture';
import { Sheet } from '../../components/ui';
import { JudgeList, TraitPicker } from '../../components/words';
import { buyDecision, verdictOf } from '../../core/rules';
import { ROLES, type BuyDecision, type Judgeable, type Purchase, type Verdict, type WordRole, type Words } from '../../core/types';
import { axisOf } from '../../core/words';
import type { PreparedImage } from '../../services/image';

export function conclusion(d: BuyDecision, words: Words): [title: string, why: string] {
  const q = (r: WordRole) => `「${words[r].text}」`;
  switch (d.reason) {
    case 'all': return ['可以考虑买', '三个词都符合。'];
    case 'real-aspire': return ['可以考虑买', `符合${q('real')}和${q('aspire')}。`];
    case 'real-feel': return ['可以考虑买', `符合${q('real')}和${q('feel')}。`];
    case 'no-real': return ['先别买', `它符合两个词，但不符合你平时穿衣的${q('real')}，买回来容易闲置。`];
    case 'only-real': return ['先别买', `只符合${q('real')}一个词，衣橱里可能已经有类似的。`];
    case 'only-one': return ['先别买', `只符合一个词，也不符合你平时穿衣的${q('real')}。`];
    case 'none': return ['先别买', '三个词都不符合。'];
    default: return ['还差一点', '把三个词都判断完，就有结论。'];
  }
}

const EMPTY: Judgeable = { traits: [], overrides: {} };

export function Buy() {
  const { purchases, profile } = useData();
  const words = profile!.words;
  const [image, setImage] = useState<PreparedImage | null>(null);
  const [name, setName] = useState('');
  const [item, setItem] = useState<Judgeable>(EMPTY);
  const [open, setOpen] = useState<Purchase | null>(null);

  const verdicts = Object.fromEntries(ROLES.map(r => [r, verdictOf(item, words[r]).value])) as Record<WordRole, Verdict>;
  const decision = buyDecision(verdicts);
  const [title, why] = conclusion(decision, words);

  const reset = () => {
    setImage(null);
    setName('');
    setItem(EMPTY);
    window.scrollTo(0, 0);
  };
  const store = async () => {
    if (!image || decision.pass === null) return;
    const imageId = newId();
    const record: Purchase = {
      id: newId(), name: name.trim() || '没起名的一件', imageId, words, verdicts, pass: decision.pass, createdAt: Date.now(),
    };
    if (await save({ purchases: [record, ...purchases] }, { add: [{ id: imageId, blob: image.blob }] })) {
      toast('记下来了');
      reset();
    }
  };
  const drop = async (p: Purchase) => {
    if (await save({ purchases: purchases.filter(x => x.id !== p.id) }, { remove: [p.imageId] })) setOpen(null);
  };

  return (
    <>
      <div className="head"><h1>SHOULD I BUY?</h1></div>
      <div style={{ marginTop: 24 }}>
        <ImageDrop title="放一张想买的衣服图" hint="商品图或截图都行" image={image} onReady={next => {
          setImage(next);
          if (!item.traits.some(t => axisOf(t) === 'tone')) setItem({ ...item, traits: [...item.traits, next.tone] });
        }} />
      </div>
      {image && (
        <>
          <div className="field">
            <label htmlFor="goods">叫什么（可以不填）</label>
            <input id="goods" className="input" value={name} maxLength={12} autoComplete="off" onChange={e => setName(e.target.value)} />
          </div>
          <div className="field">
            <h2>它是什么样子？每行最多选一个，拿不准的可以空着</h2>
            <TraitPicker single value={item.traits} onChange={traits => setItem({ ...item, traits })} />
          </div>
          <div className="field">
            <h2>对照你的三个词，判断不对可以改</h2>
            <JudgeList item={item} words={words} onChange={setItem} />
          </div>
          <div className="verdict" aria-live="polite">
            <h2 className="lead">{title}</h2>
            <p style={{ marginTop: 8 }}>{why}</p>
          </div>
          <div className="foot stack">
            <button className="primary" disabled={decision.pass === null} onClick={store}>记下这次判断</button>
            <button className="plain" onClick={reset}>再看一件</button>
          </div>
        </>
      )}
      {!image && (purchases.length === 0
        ? <p className="small" style={{ marginTop: 14 }}>至少符合两个词，而且一定要有「{words.real.text}」，才值得考虑。</p>
        : (
          <section className="field">
            <h2>判断过的</h2>
            <ul className="rows">
              {purchases.map(p => (
                <li key={p.id}>
                  <button style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%' }} onClick={() => setOpen(p)}>
                    <span className="pic"><Picture id={p.imageId} cutout alt="" /></span>
                    <span className="grow">{p.name}<span className="small" style={{ display: 'block' }}>{new Date(p.createdAt).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}</span></span>
                    <span>{p.pass ? '可以考虑' : '先别买'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      {open && (
        <Sheet title={open.name} onClose={() => setOpen(null)}>
          <div className="full"><Picture id={open.imageId} cutout alt={open.name} /></div>
          <p className="h2" style={{ marginTop: 16 }}>{conclusion(buyDecision(open.verdicts), open.words)[0]}</p>
          <p className="small">{conclusion(buyDecision(open.verdicts), open.words)[1]}按当时的三个词判断：{ROLES.map(r => open.words[r].text).join('、')}。</p>
          <div className="stack" style={{ marginTop: 16 }}>
            <button className="primary" onClick={() => go(`my-style/add?bought=${open.id}`)}>已经买了，放进衣橱</button>
            <button className="plain" onClick={() => drop(open)}>删掉这条</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
