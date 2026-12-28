import 'fake-indexeddb/auto';
import { deleteDB, openDB } from 'idb';
import { afterEach, expect, it, vi } from 'vitest';
import { commit, deleteImage, getImage, loadAll, newId, putImage, save } from '../../src/data/db';

afterEach(async () => {
  vi.unstubAllGlobals();
  await deleteDB('cheat-day');
});

it('首次为空，各字段独立存取，读取结果可安全修改', async () => {
  const initial = {
    profile: null, settings: { city: null }, garments: [], outfits: [], inspirations: [], purchases: [], recent: [],
  };
  expect(await loadAll()).toEqual(initial);
  const settings = { city: { name: '台北', latitude: 25, longitude: 121.5 } };
  await Promise.all([save('settings', settings), save('recent', ['a', 'b'])]);
  const read = await loadAll();
  read.recent.pop();
  expect(await loadAll()).toEqual({ ...initial, settings, recent: ['a', 'b'] });
});

it('图片实际按 ArrayBuffer 和类型存储，取出是原始 Blob，删除后为 null', async () => {
  const bytes = new Uint8Array([0, 1, 255, 170]);
  const type = 'image/webp';
  const id = await putImage(new Blob([bytes], { type }));
  const db = await openDB('cheat-day');
  try {
    const stored = await db.get('images', id);
    expect(stored.buffer).toBeInstanceOf(ArrayBuffer);
    expect(stored.type).toBe(type);
  } finally {
    db.close();
  }
  const image = await getImage(id);
  expect(image?.type).toBe(type);
  expect(new Uint8Array(await image!.arrayBuffer())).toEqual(bytes);
  await deleteImage(id);
  expect(await getImage(id)).toBeNull();
});

it('批量写入同时增删图片和更新数据，最后一步失败则全部回滚', async () => {
  const old = await putImage(new Blob(['old']));
  await commit({
    set: { recent: ['v1'] }, deleteImages: [old], addImages: [{ id: 'new', blob: new Blob(['new']) }],
  });
  expect(await getImage(old)).toBeNull();
  expect(await (await getImage('new'))!.text()).toBe('new');
  const invalidId = undefined as unknown as string;
  await expect(commit({
    set: { recent: ['v2'] }, deleteImages: ['new'],
    addImages: [{ id: 'other', blob: new Blob(['ok']) }, { id: invalidId, blob: new Blob(['x']) }],
  })).rejects.toThrow();
  expect((await loadAll()).recent).toEqual(['v1']);
  expect(await (await getImage('new'))!.text()).toBe('new');
  expect(await getImage('other')).toBeNull();
});

it('局域网 HTTP 下没有 randomUUID 也能产生不同的编号', () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
  const ids = Array.from({ length: 100 }, () => newId());
  expect(new Set(ids).size).toBe(100);
  expect(ids.every(Boolean)).toBe(true);
});
