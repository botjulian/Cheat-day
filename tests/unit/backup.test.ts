import 'fake-indexeddb/auto';
import { deleteDB } from 'idb';
import { afterEach, expect, it, vi } from 'vitest';
import { wordKey } from '../../src/core/rules';
import type { AppData, Words } from '../../src/core/types';
import { BackupError, exportBackup, importBackup } from '../../src/data/backup';
import { commit, getImage, loadAll, save } from '../../src/data/db';

afterEach(async () => {
  vi.restoreAllMocks();
  await deleteDB('cheat-day');
});

const words: Words = {
  real: { text: '简单', traits: ['tone:neutral', 'tone:dark', 'pattern:plain'] },
  aspire: { text: '经典', traits: ['detail:classic'] }, feel: { text: '自定义', traits: [] },
};
const data: AppData = {
  profile: { nickname: '小白', words, past: [{ role: 'feel', word: words.real }] },
  settings: { city: { name: '成都', latitude: 30.5, longitude: 104 } },
  garments: [{
    id: 'g', category: 'top', warmth: 'thin', name: '衬衣', traits: ['tone:neutral', 'hand:crisp'],
    overrides: { [wordKey(words.feel)]: 'yes' }, imageId: 'a', cutout: true, createdAt: 1,
  }],
  outfits: [{ id: 'o', garmentIds: ['g', 'removed'], createdAt: 2 }],
  inspirations: [{ id: 'i', imageId: 'b', createdAt: 3, word: '经典' }],
  purchases: [{
    id: 'p', imageId: 'a', createdAt: 4, words, name: '曾经的商品',
    verdicts: { real: 'no', aspire: 'yes', feel: 'no' }, pass: false,
  }],
  recent: ['old', 'new'],
};
const bytes = Uint8Array.from({ length: 100003 }, (_, i) => i % 256);
const photos = [
  { id: 'a', blob: new Blob([bytes], { type: 'image/png' }) },
  { id: 'b', blob: new Blob(['照片二'], { type: 'image/jpeg' }) },
  { id: 'unlinked', blob: new Blob(['未引用'], { type: 'image/webp' }) },
];

it('导出再导入，所有字段、图片类型和字节完全一致，移除备份外的旧数据和旧图', async () => {
  await commit({ set: data, addImages: photos });
  const file = await exportBackup();
  expect(file.type).toBe('application/json');
  const json = JSON.parse(await file.text());
  expect(json.data).toEqual(data);
  expect(json.version).toBe(1);
  expect(Number.isFinite(Date.parse(json.exportedAt))).toBe(true);
  expect(json.images).toHaveLength(3);
  await commit({
    set: { profile: null, purchases: [], recent: ['changed'] }, deleteImages: ['a', 'unlinked'],
    addImages: [{ id: 'old', blob: new Blob(['remove']) }, { id: 'b', blob: new Blob(['changed']) }],
  });
  await importBackup(file);
  expect(await loadAll()).toEqual(data);
  expect(await getImage('old')).toBeNull();
  for (const { id, blob } of photos) {
    const image = await getImage(id);
    expect(image?.type).toBe(blob.type);
    expect(await image!.arrayBuffer()).toEqual(await blob.arrayBuffer());
  }
});

it('全空也能备份和恢复', async () => {
  const file = await exportBackup();
  const empty = await loadAll();
  await commit({ set: data, addImages: photos });
  await importBackup(file);
  expect(await loadAll()).toEqual(empty);
  expect(await getImage('a')).toBeNull();
});

it('逐层拒绝损坏的文件，中文错误给出处理办法，保留原数据和图片', async () => {
  await commit({ set: data, addImages: photos });
  const valid = await (await exportBackup()).text();
  await commit({ set: { recent: ['之后的数据'] }, addImages: [{ id: 'a', blob: new Blob(['之后的图']) }] });
  const original = await loadAll();

  const corruptions: [string[], unknown][] = [
    [['app'], 'other'], [['version'], 99], [['exportedAt'], false], [['data'], null],
    [['images'], []], [['images', '0', 'base64'], '@@@'], [['images', '1', 'id'], 'a'],
    [['data', 'profile', 'nickname'], 42], [['data', 'profile', 'words', 'real', 'traits'], ['color:fake']],
    [['data', 'profile', 'past', '0', 'role'], 'other'], [['data', 'settings', 'city', 'latitude'], '35'],
    [['data', 'garments', '0', 'category'], 'constructor'], [['data', 'garments', '0', 'warmth'], 'hot'],
    [['data', 'garments', '0', 'traits'], ['tone:dark', 'tone:neutral']],
    [['data', 'garments', '0', 'traits'], ['tone:invalid']], [['data', 'garments', '0', 'overrides'], { a: 'unknown' }],
    [['data', 'garments', '0', 'cutout'], 'true'], [['data', 'outfits', '0', 'garmentIds'], [5]],
    [['data', 'inspirations', '0', 'imageId'], 'missing'], [['data', 'purchases', '0', 'imageId'], 'missing'],
    [['data', 'purchases', '0', 'pass'], 1], [['data', 'purchases', '0', 'verdicts', 'real'], 'maybe'],
    [['data', 'purchases', '0', 'words', 'feel', 'traits'], ['fit:bad']], [['data', 'recent'], [null]],
  ];
  const files = ['{', '[]', ...corruptions.map(([path, value]) => {
    const broken = JSON.parse(valid);
    const parent = path.slice(0, -1).reduce((obj, key) => obj[key], broken);
    parent[path.at(-1)!] = value;
    return JSON.stringify(broken);
  })];
  for (const text of files) {
    const result = importBackup(new Blob([text]));
    await expect(result).rejects.toBeInstanceOf(BackupError);
    await expect(result).rejects.toThrow(/请/);
    expect(await loadAll()).toEqual(original);
    expect(await (await getImage('a'))!.text()).toBe('之后的图');
    expect(await (await getImage('unlinked'))!.text()).toBe('未引用');
  }
});

it('备份校验通过后若图片写入失败，清空操作和已写入的字段一起撤销', async () => {
  await commit({ set: data, addImages: photos });
  const file = await exportBackup();
  await save('recent', ['本机']);
  const put = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
    if (this.name === 'images') throw new DOMException('空间不足', 'QuotaExceededError');
    return put.call(this, value, key);
  });
  await expect(importBackup(file)).rejects.toThrow('空间不足');
  expect((await loadAll()).recent).toEqual(['本机']);
  expect(await (await getImage('b'))!.text()).toBe('照片二');
});
