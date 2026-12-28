// 从手机里取出一张图来显示。透明底的带影子，像摆在桌面上；带背景的显示成照片。
import { useEffect, useState } from 'react';
import { cachedUrl, imageUrl } from '../app/store';

export function useImage(id: string) {
  const [url, setUrl] = useState(() => cachedUrl(id));
  useEffect(() => {
    let live = true;
    setUrl(cachedUrl(id));
    imageUrl(id).then(u => { if (live) setUrl(u); });
    return () => { live = false; };
  }, [id]);
  return url;
}

export function Picture({ id, cutout, alt }: { id: string; cutout: boolean; alt: string }) {
  const url = useImage(id);
  return url ? <img className={cutout ? 'cut' : 'photo'} src={url} alt={alt} /> : null;
}
