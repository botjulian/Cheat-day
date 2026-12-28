import { openDB, unwrap } from 'idb';
import { ROLES, type AppData, type TraitId } from '../core/types';
import { axisOf, CATEGORY_LABEL, TRAIT_LABEL, WARMTH_LABEL } from '../core/words';
import { loadAll } from './db';

const APP = 'cheat-day';
const VERSION = 1;

export class BackupError extends Error {
  override name = 'BackupError';
}

type Row = Record<string, unknown>;
interface Photo {
  id: string;
  type: string;
  buffer: ArrayBuffer;
}

function encode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let start = 0; start < bytes.length; start += 16384) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 16384));
  }
  return btoa(binary);
}

export async function exportBackup(): Promise<Blob> {
  // loadAll 初始化新设备上的数据库并提供空字段。再在同一读事务里取最新字段和全部图片。
  const data = await loadAll();
  const db = await openDB(APP, 1);
  try {
    const tx = db.transaction(['data', 'images']);
    const keys = Object.keys(data);
    const [values, photos] = await Promise.all([
      Promise.all(keys.map(key => tx.objectStore('data').get(key))),
      tx.objectStore('images').getAll() as Promise<Photo[]>,
      tx.done,
    ]);
    keys.forEach((key, i) => {
      if (values[i] !== undefined) Object.assign(data, { [key]: values[i] });
    });
    const images = photos.map(({ id, type, buffer }) => ({ id, type, base64: encode(buffer) }));
    const backup = { app: APP, version: VERSION, exportedAt: new Date().toISOString(), data, images };
    return new Blob([JSON.stringify(backup)], { type: 'application/json' });
  } finally {
    db.close();
  }
}

function check(condition: unknown, problem: string): asserts condition {
  if (!condition) throw new BackupError(problem + '。请换用完整的备份，或在原设备上重新导出。');
}

function record(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function id(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function traits(value: unknown): value is TraitId[] {
  return Array.isArray(value) && value.every(t => typeof t === 'string' && Object.hasOwn(TRAIT_LABEL, t));
}

function word(value: unknown) {
  return record(value) && typeof value.text === 'string' && traits(value.traits);
}

function words(value: unknown) {
  return record(value) && ROLES.every(role => word(value[role]));
}

function rows(value: unknown, label: string): Row[] {
  check(Array.isArray(value), label + '列表缺失或格式不对');
  const ids = new Set<string>();
  for (const row of value) {
    check(record(row) && id(row.id), label + '编号缺失或格式不对');
    check(!ids.has(row.id), label + '编号重复');
    ids.add(row.id);
  }
  return value;
}

function readPhotos(value: unknown): Photo[] {
  return rows(value, '图片').map((row, index) => {
    const label = '第' + (index + 1) + '张图片';
    check(id(row.id) && typeof row.type === 'string' && typeof row.base64 === 'string',
      label + '的信息不完整');
    let binary: string;
    try {
      binary = atob(row.base64);
    } catch {
      throw new BackupError(label + '已损坏。请从原设备重新导出备份。');
    }
    check(btoa(binary) === row.base64, label + '编码不完整');
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
    return { id: row.id, type: row.type, buffer: bytes.buffer };
  });
}

function validate(data: unknown, photos: Photo[]): asserts data is AppData {
  check(record(data), '缺少应用数据');
  const { profile, settings } = data;
  if (profile !== null) {
    check(record(profile) && typeof profile.nickname === 'string' && words(profile.words), '个人资料或三个词的特征有误');
    check(Array.isArray(profile.past) && profile.past.every(p =>
      record(p) && ROLES.some(role => role === p.role) && word(p.word)), '历史词或其特征有误');
  }
  check(record(settings), '缺少设置');
  const city = settings.city;
  check(city === null || (record(city) && typeof city.name === 'string'
    && typeof city.latitude === 'number' && Math.abs(city.latitude) <= 90
    && typeof city.longitude === 'number' && Math.abs(city.longitude) <= 180), '城市信息有误');

  const images = new Set(photos.map(photo => photo.id));
  function checkImage(row: Row, label: string) {
    check(id(row.imageId) && images.has(row.imageId), label + '引用的图片缺失');
    check(Number.isFinite(row.createdAt), label + '保存时间有误');
  }

  for (const item of rows(data.garments, '衣服')) {
    checkImage(item, '衣服');
    check(typeof item.name === 'string' && typeof item.cutout === 'boolean', '衣服名称或抠图标记有误');
    check(typeof item.category === 'string' && Object.hasOwn(CATEGORY_LABEL, item.category), '衣服类别无效');
    check(typeof item.warmth === 'string' && Object.hasOwn(WARMTH_LABEL, item.warmth), '衣服厚薄无效');
    check(traits(item.traits) && new Set(item.traits.map(axisOf)).size === item.traits.length, '衣服特征无效或同组选了多项');
    check(record(item.overrides) && Object.values(item.overrides).every(v => v === 'yes' || v === 'no'), '衣服的个人判断有误');
  }
  for (const outfit of rows(data.outfits, '收藏搭配')) {
    // 移除衣服后收藏仍保留原编号。
    check(Number.isFinite(outfit.createdAt) && Array.isArray(outfit.garmentIds)
      && outfit.garmentIds.every(id), '收藏搭配的保存时间或衣服编号有误');
  }
  for (const inspiration of rows(data.inspirations, '灵感')) {
    checkImage(inspiration, '灵感');
    check(typeof inspiration.word === 'string', '灵感对应的向往词有误');
  }
  for (const purchase of rows(data.purchases, '购买记录')) {
    checkImage(purchase, '购买记录');
    const v = purchase.verdicts;
    check(typeof purchase.name === 'string' && typeof purchase.pass === 'boolean' && words(purchase.words),
      '购买记录的商品、结论或三个词有误');
    check(record(v) && ROLES.every(role => v[role] === 'yes' || v[role] === 'no' || v[role] === 'unknown'),
      '购买记录的判断有误');
  }
  check(Array.isArray(data.recent) && data.recent.every(key => typeof key === 'string'), '最近推荐记录有误');
}

export async function importBackup(file: Blob): Promise<void> {
  let backup: unknown;
  try {
    backup = JSON.parse(await file.text());
  } catch {
    throw new BackupError('无法读取备份。请选择从 Cheat Day 导出的完整 JSON 文件。');
  }
  check(record(backup) && backup.app === APP, '这不是 Cheat Day 的备份');
  if (backup.version !== VERSION) {
    throw new BackupError('不支持这个备份版本。请更新 Cheat Day，或选择相同版本导出的文件。');
  }
  check(typeof backup.exportedAt === 'string' && Number.isFinite(Date.parse(backup.exportedAt)), '导出时间无效');
  const photos = readPhotos(backup.images);
  const data = backup.data;
  validate(data, photos);

  const keys = Object.keys(await loadAll()) as (keyof AppData)[];
  const db = await openDB(APP, 1);
  try {
    const tx = db.transaction(['data', 'images'], 'readwrite');
    // 同步排入所有写请求，统一等待 tx.done。任一请求失败都会回滚两张表的 clear。
    const fields = unwrap(tx.objectStore('data'));
    const images = unwrap(tx.objectStore('images'));
    try {
      fields.clear();
      images.clear();
      for (const key of keys) fields.put(data[key], key);
      for (const photo of photos) images.put(photo);
    } catch (error) {
      tx.abort();
      await tx.done.catch(() => {});
      throw error;
    }
    await tx.done;
  } finally {
    db.close();
  }
}
