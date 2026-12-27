import { openDB, type DBSchema } from 'idb';
import type { AppData } from '../core/types';

interface Storage extends DBSchema {
  data: { key: keyof AppData; value: AppData[keyof AppData] };
  images: { key: string; value: { id: string; buffer: ArrayBuffer; type: string } };
}

function openStorage() {
  return openDB<Storage>('cheat-day', 1, {
    upgrade(db) {
      db.createObjectStore('data');
      db.createObjectStore('images', { keyPath: 'id' });
    },
  });
}

export async function loadAll(): Promise<AppData> {
  const data: AppData = {
    profile: null, settings: { city: null }, garments: [], outfits: [],
    inspirations: [], purchases: [], recent: [],
  };
  const db = await openStorage();
  try {
    const tx = db.transaction('data');
    const keys = Object.keys(data) as (keyof AppData)[];
    const values = await Promise.all(keys.map(key => tx.store.get(key)));
    await tx.done;
    keys.forEach((key, i) => {
      if (values[i] !== undefined) Object.assign(data, { [key]: values[i] });
    });
    return data;
  } finally {
    db.close();
  }
}

export function newId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return crypto.randomUUID();
  // 在局域网 HTTP 页面上 getRandomValues 仍可用。
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function commit(changes: {
  set?: Partial<AppData>;
  addImages?: { id: string; blob: Blob }[];
  deleteImages?: string[];
}): Promise<void> {
  // 文件读取可能跨事件循环，必须在事务开始前完成。
  const images = await Promise.all((changes.addImages ?? []).map(async ({ id, blob }) => ({
    id, buffer: await blob.arrayBuffer(), type: blob.type,
  })));
  const db = await openStorage();
  try {
    const tx = db.transaction(['data', 'images'], 'readwrite');
    const pending: Promise<unknown>[] = [tx.done];
    try {
      const data = tx.objectStore('data');
      const photos = tx.objectStore('images');
      for (const [key, value] of Object.entries(changes.set ?? {})) {
        pending.push(data.put(value, key as keyof AppData));
      }
      for (const id of changes.deleteImages ?? []) pending.push(photos.delete(id));
      for (const image of images) pending.push(photos.put(image));
    } catch (error) {
      // put 也可能在请求入队前同步抛错，此时浏览器不会自动撤销之前的请求。
      tx.abort();
      await Promise.allSettled(pending);
      throw error;
    }
    await Promise.all(pending);
  } finally {
    db.close();
  }
}

export async function save<K extends keyof AppData>(key: K, value: AppData[K]): Promise<void> {
  await commit({ set: { [key]: value } });
}

export async function putImage(blob: Blob): Promise<string> {
  const id = newId();
  await commit({ addImages: [{ id, blob }] });
  return id;
}

export async function getImage(id: string): Promise<Blob | null> {
  const db = await openStorage();
  try {
    const image = await db.get('images', id);
    return image ? new Blob([image.buffer], { type: image.type }) : null;
  } finally {
    db.close();
  }
}

export async function deleteImage(id: string): Promise<void> {
  await commit({ deleteImages: [id] });
}
