// 处理用户选的图：认出是不是透明底，裁掉四周空白，压小，取主要颜色。全部在手机上完成。
import type { TraitId } from '../core/types';

export interface PreparedImage {
  blob: Blob;
  cutout: boolean;
  tone: TraitId;
}
const MAX = 1200;

export class ImageError extends Error {}

function draw(source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number) {
  const scale = Math.min(1, MAX / Math.max(sw, sh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

function toneOf(px: Uint8ClampedArray): TraitId {
  const count = { neutral: 0, earth: 0, dark: 0, bright: 0 };
  for (let i = 0; i < px.length; i += 16) {
    if (px[i + 3]! < 200) continue;
    const [r, g, b] = [px[i]! / 255, px[i + 1]! / 255, px[i + 2]! / 255];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max ? (max - min) / max : 0;
    const warm = r >= g && g >= b * 0.95;
    if (max < 0.2 || (max < 0.42 && sat < 0.22)) count.dark += 1;
    else if (sat < 0.16) count.neutral += 1;
    else if (warm && sat < 0.7 && (g - b) / (max - min) > 0.2) count.earth += 1;
    else if (max < 0.4) count.dark += 1;
    else count.bright += 1;
  }
  const top = (Object.keys(count) as (keyof typeof count)[]).reduce((a, b) => (count[b] > count[a] ? b : a));
  return `tone:${top}`;
}

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>(done => canvas.toBlob(done, type, quality));

export async function prepareImage(file: Blob): Promise<PreparedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageError('这张图打不开。请换成 PNG 或 JPG 再试。');
  }
  const first = draw(bitmap, 0, 0, bitmap.width, bitmap.height);
  const { width, height } = first.canvas;
  const px = first.ctx.getImageData(0, 0, width, height).data;

  let clear = 0;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = px[(y * width + x) * 4 + 3]!;
      if (alpha < 24) clear += 1;
      else {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < 0) throw new ImageError('这张图是空的，里面没有衣服。请重新导出再试。');

  const cutout = clear / (width * height) > 0.04;
  const k = bitmap.width / width;
  const { canvas } = cutout
    ? draw(bitmap, left * k, top * k, (right - left + 1) * k, (bottom - top + 1) * k)
    : first;
  bitmap.close();

  // 苹果手机的浏览器存不了 webp，会自动给回 PNG；带背景的照片改存 JPG，省空间。
  let blob = await encode(canvas, 'image/webp', 0.9);
  if (blob && blob.type !== 'image/webp' && !cutout) blob = await encode(canvas, 'image/jpeg', 0.88);
  if (!blob) throw new ImageError('这张图太大，手机处理不了。请缩小再试。');
  return { blob, cutout, tone: toneOf(px) };
}
