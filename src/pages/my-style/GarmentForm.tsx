// 添加或修改一件衣服。最少只要图片和类别，特征可以以后再补。
import { useState } from 'react';
import { back, go } from '../../app/router';
import { getData, newId, save, saveGarment, useData } from '../../app/store';
import { toast } from '../../app/toast';
import { ImageDrop } from '../../components/ImageDrop';
import { Choices, Icon, Sheet, SubHead } from '../../components/ui';
import { JudgeList, TraitPicker } from '../../components/words';
import type { Category, Garment, TraitId } from '../../core/types';
import { axisOf, CATEGORY_LABEL, WARMTH_LABEL } from '../../core/words';
import type { PreparedImage } from '../../services/image';
import { copyText, cutoutPrompt } from '../../services/prompt';

// 苹果手机的浏览器七天没用到这个网站就可能清掉数据，加到桌面的不会；两边的数据不通，所以要在传第一件之前说。
const inIosBrowser = () => (/iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1))
  && !matchMedia('(display-mode: standalone)').matches;

export function GarmentForm({ id, preset }: { id?: string; preset: URLSearchParams }) {
  const data = useData();
  const words = data.profile!.words;
  const existing = data.garments.find(g => g.id === id);
  // 从「应不应该买」放进来的，带着当时的图和判断
  const [bought] = useState(() => getData().purchases.find(p => p.id === preset.get('bought')));
  const [draft, setDraft] = useState<Garment>(() => existing ?? {
    id: newId(), name: bought?.name ?? '', warmth: 'mid', imageId: '', cutout: false, traits: [], overrides: {}, createdAt: Date.now(),
    category: (preset.get('category') as Category | null) ?? 'top',
  });
  const [chosen, setChosen] = useState(!!existing || preset.has('category'));
  const [image, setImage] = useState<PreparedImage | null>(null);
  const [help, setHelp] = useState(false);
  const [removing, setRemoving] = useState(false);
  const patch = (p: Partial<Garment>) => setDraft(d => ({ ...d, ...p }));

  if (id && !existing) {
    return <><SubHead title="衣服" fallback="my-style" /><p className="h2">这件衣服已经不在衣橱里了。</p></>;
  }

  const ready = (next: PreparedImage) => {
    setImage(next);
    if (!draft.traits.some(t => axisOf(t) === 'tone')) patch({ traits: [...draft.traits, next.tone] });
  };
  const store = async () => {
    const garment: Garment = {
      ...draft,
      name: draft.name.trim() || CATEGORY_LABEL[draft.category],
      ...(image && { imageId: newId(), cutout: image.cutout }),
    };
    const done = await saveGarment(garment, image ? {
      add: [{ id: garment.imageId, blob: image.blob }],
      remove: existing ? [existing.imageId] : [],
    } : {});
    if (!done) return;
    void navigator.storage?.persist?.(); // 请浏览器别自动清理
    toast(existing ? '改好了' : `「${garment.name}」放进衣橱了`);
    if (existing) back('my-style');
    else go('my-style', true);
  };
  const remove = async () => {
    if (!existing) return;
    if (!await save({ garments: data.garments.filter(g => g.id !== existing.id) }, { remove: [existing.imageId] })) return;
    toast(`「${existing.name}」移出衣橱了`);
    go('my-style', true);
  };
  const cutout = image ? image.cutout : existing?.cutout;

  return (
    <>
      <SubHead title={existing ? existing.name : '添加一件衣服'} fallback="my-style" />
      {!data.garments.length && inIosBrowser() && (
        <p className="notice">先把 Cheat Day 加到手机桌面：点浏览器的「分享」，选「添加到主屏幕」，再从桌面打开，重新选一次三个词。留在浏览器里，七天没打开，衣橱可能会被系统清掉。</p>
      )}
      <ImageDrop title="选一张透明底 PNG" hint="普通照片也能放，会显示成小方图" image={image} onReady={ready}
        storedId={existing && { id: existing.imageId, cutout: existing.cutout }} />
      {cutout === false && (
        <p className="small" style={{ marginTop: 10 }}>这张图带着背景，搭配里会显示成小方图。换成透明底的，才能平铺在一起。</p>
      )}
      {!cutout && <button className="link" style={{ marginTop: 0, alignSelf: 'flex-start' }} onClick={() => setHelp(true)}>怎么做透明底的图？</button>}

      <div className="field">
        <label htmlFor="name">叫什么</label>
        <input id="name" className="input" value={draft.name} maxLength={12} placeholder="例如：白衬衫" autoComplete="off" onChange={e => patch({ name: e.target.value })} />
      </div>
      <Choices label="类别" options={CATEGORY_LABEL} value={chosen ? draft.category : null}
        onChange={c => { if (c) { patch({ category: c }); setChosen(true); } }} />
      <Choices label="厚薄" options={WARMTH_LABEL} value={draft.warmth} onChange={w => w && patch({ warmth: w })} />

      <div className="field">
        <h2>它是什么样子？每行最多选一个，拿不准的可以空着</h2>
        <TraitPicker single value={draft.traits} onChange={(traits: TraitId[]) => patch({ traits })} />
      </div>
      <div className="field">
        <h2>对照你的三个词，判断不对可以改</h2>
        <JudgeList item={draft} words={words} onChange={setDraft} />
      </div>

      <div className="foot stack">
        <button className="primary" disabled={(!image && !existing) || !chosen} onClick={store}>{existing ? '保存修改' : '放进衣橱'}</button>
        {!existing && (!image || !chosen) && <p className="small" style={{ textAlign: 'center' }}>{!image ? '先选一张图' : '再选一下类别'}</p>}
        {existing && <button className="plain with-icon" style={{ justifyContent: 'center' }} onClick={() => setRemoving(true)}><Icon name="trash-2" />移出衣橱</button>}
      </div>

      {help && (
        <Sheet title="用 ChatGPT 做一张透明底的图" onClose={() => setHelp(false)}>
          <ol style={{ paddingLeft: 20, marginTop: 8 }}>
            <li>把衣服摊平，拍一张正面照。</li>
            <li>在 ChatGPT 里发这张照片，再粘贴下面的提示词。</li>
            <li>对照原来的衣服看一眼扣子、花纹和 logo，没变样就存下来。</li>
            <li>回到这里，选那张 PNG。</li>
          </ol>
          <p className="small" style={{ margin: '18px 0', whiteSpace: 'pre-line', userSelect: 'text' }}>{cutoutPrompt(draft.name.trim())}</p>
          <button className="primary" onClick={async () => {
            const ok = await copyText(cutoutPrompt(draft.name.trim()));
            setHelp(false);
            toast(ok ? '提示词复制好了' : '没复制成功，请长按文字自己复制');
          }}>复制提示词</button>
        </Sheet>
      )}
      {removing && existing && (
        <Sheet title={`把「${existing.name}」移出衣橱？`} onClose={() => setRemoving(false)}>
          <p style={{ margin: '8px 0 20px' }}>图片会一起删掉，不能恢复。用过它的收藏会留着，标明少了一件。</p>
          <button className="primary" onClick={remove}>移出衣橱</button>
        </Sheet>
      )}
    </>
  );
}
