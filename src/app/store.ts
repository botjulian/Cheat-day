// 全应用共用的数据：打开时从手机里读一次，之后每次改动先存好，再更新画面。
import { useSyncExternalStore } from 'react';
import type { AppData, Garment } from '../core/types';
import { commit, getImage, loadAll, newId } from '../data/db';
import { toast } from './toast';

let data: AppData;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export async function reload() {
  data = await loadAll();
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
  listeners.forEach(fn => fn());
}
export const getData = () => data;
export const useData = () => useSyncExternalStore(subscribe, getData);

interface Images {
  add?: { id: string; blob: Blob }[];
  remove?: string[];
}
/** 存不进去时提示用户并返回 false，画面保持原样。 */
export async function save(set: Partial<AppData>, images: Images = {}): Promise<boolean> {
  try {
    await commit({ set, addImages: images.add, deleteImages: images.remove });
  } catch (error) {
    const full = error instanceof DOMException && error.name === 'QuotaExceededError';
    toast(full ? '浏览器存不下了，没存上。删掉几张图片再试。' : '没存上，请再试一次。');
    return false;
  }
  data = { ...data, ...set };
  listeners.forEach(fn => fn());
  return true;
}

export const saveGarment = (g: Garment, images?: Images) =>
  save({ garments: data.garments.some(x => x.id === g.id) ? data.garments.map(x => (x.id === g.id ? g : x)) : [g, ...data.garments] }, images);

const urls = new Map<string, string>();
export async function imageUrl(id: string): Promise<string | null> {
  const known = urls.get(id);
  if (known) return known;
  const blob = await getImage(id);
  if (!blob) return null;
  const raced = urls.get(id);
  if (raced) return raced;
  const url = URL.createObjectURL(blob);
  urls.set(id, url);
  return url;
}
export const cachedUrl = (id: string) => urls.get(id) ?? null;
export { newId };
