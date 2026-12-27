// 选一张图：点开相册或拍照，处理好后交出去。
import { useEffect, useState } from 'react';
import { ImageError, prepareImage, type PreparedImage } from '../services/image';
import { Picture } from './Picture';
import { Icon } from './ui';

export function ImageDrop({ title, hint, image, storedId, onReady }: {
  title: string;
  hint: string;
  image: PreparedImage | null;
  /** 已经存过的图，编辑时用 */
  storedId?: { id: string; cutout: boolean };
  onReady: (image: PreparedImage) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!image) return setUrl('');
    const next = URL.createObjectURL(image.blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [image]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onReady(await prepareImage(file));
    } catch (e) {
      setError(e instanceof ImageError ? e.message : '这张图没处理成功，请换一张再试。');
    } finally {
      setBusy(false);
    }
  };
  const filled = !!(image && url) || !!storedId;
  return (
    <>
      <label className={`drop ${filled ? 'filled' : ''}`}>
        <input type="file" accept="image/*" aria-label={filled ? '换一张图' : title} disabled={busy}
          onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
        {image && url ? <img className={image.cutout ? 'cut' : 'photo'} src={url} alt="选好的图" />
          : storedId ? <Picture id={storedId.id} cutout={storedId.cutout} alt="选好的图" />
            : <><Icon name="image-plus" /><span className="h2">{busy ? '正在处理…' : title}</span><span className="small">{hint}</span></>}
        {filled && <span className="again">{busy ? '正在处理…' : '换一张'}</span>}
      </label>
      {error && <p className="alert" role="alert" style={{ marginTop: 10 }}>{error}</p>}
    </>
  );
}
