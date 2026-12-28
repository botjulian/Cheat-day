// 设置：天气城市、备份和恢复、关于。
import { useState, type FormEvent } from 'react';
import { reload, save, useData } from '../../app/store';
import { toast } from '../../app/toast';
import { Icon, Sheet, SubHead } from '../../components/ui';
import type { City } from '../../core/types';
import { BackupError, exportBackup, importBackup } from '../../data/backup';
import { searchCity } from '../../services/weather';

export function SettingsPage() {
  const { settings } = useData();
  const [text, setText] = useState('');
  const [found, setFound] = useState<(City & { region: string })[] | null>(null);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setNote('正在找…');
    setFound(null);
    try {
      const list = await searchCity(text.trim());
      setFound(list);
      setNote(list.length ? '' : '没找到这个城市，换个写法试试，例如只写「上海」。');
    } catch {
      setNote('现在连不上天气服务，过一会儿再试。');
    }
  };
  const pick = async ({ name, latitude, longitude }: City) => {
    if (!await save({ settings: { ...settings, city: { name, latitude, longitude } } })) return;
    setFound(null);
    setText('');
    toast(`天气城市设成了${name}`);
  };
  const download = async () => {
    setBusy(true);
    try {
      const url = URL.createObjectURL(await exportBackup());
      const a = document.createElement('a');
      const d = new Date();
      a.href = url;
      a.download = `CheatDay备份-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      toast('备份没导出成功，请再试一次。');
    } finally {
      setBusy(false);
    }
  };
  const restore = async () => {
    if (!file) return;
    setBusy(true);
    try {
      await importBackup(file);
      await reload();
      setFile(null);
      toast('恢复好了');
    } catch (e) {
      setFile(null);
      setError(e instanceof BackupError ? e.message : '没恢复成功，现在的数据没有变。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SubHead title="设置" fallback="today" />
      <section className="field" style={{ marginTop: 8 }}>
        <h2>天气城市</h2>
        <p className="h2">{settings.city?.name ?? '还没设'}</p>
        <form onSubmit={search} style={{ display: 'flex', gap: 14, marginTop: 10 }}>
          <input className="input" aria-label="城市名" placeholder="输入城市名" value={text} enterKeyHint="search" autoComplete="off" onChange={e => setText(e.target.value)} />
          <button className="chip" style={{ flex: 'none' }}>查找</button>
        </form>
        <p className="small" role="status" style={{ marginTop: 8 }}>{note}</p>
        {found && found.length > 0 && (
          <ul className="rows">
            {found.map(c => (
              <li key={`${c.latitude},${c.longitude}`} style={{ padding: 0 }}>
                <button style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, width: '100%', minHeight: 56 }} onClick={() => pick(c)}>
                  <span>{c.name}</span><span className="small">{c.region}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="field">
        <h2>备份和恢复</h2>
        <p>你的数据只存在这台手机的浏览器里。清理浏览器数据或换手机前，先导出一份。</p>
        <div className="stack" style={{ marginTop: 14 }}>
          <button className="plain" disabled={busy} onClick={download}>导出备份文件</button>
          <label className="plain" style={{ position: 'relative', display: 'grid', placeItems: 'center' }}>
            从备份文件恢复
            <input type="file" accept="application/json,.json" style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%' }}
              onChange={e => { setError(''); setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
          </label>
        </div>
        {error && <p className="alert" role="alert" style={{ marginTop: 10 }}>{error}</p>}
      </section>
      <section className="field">
        <h2>关于</h2>
        <p>三个词的方法来自造型师 Allison Bornstein。怎样算一套、买不买，是 Cheat Day 自己定的规则。</p>
        <p className="small" style={{ marginTop: 10 }}>
          天气数据来自 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>，查天气时会把城市位置发给它。衣服和照片不会发出去。第一次打开时介绍页上的衣服图由 AI 生成。
        </p>
      </section>
      {file && (
        <Sheet title="用备份替换现在的数据？" onClose={() => setFile(null)}>
          <p style={{ margin: '8px 0 20px' }}>现在的衣橱、收藏和三个词会换成「{file.name}」里的内容，换完不能撤回。</p>
          <button className="primary with-icon" style={{ justifyContent: 'center' }} disabled={busy} onClick={restore}><Icon name="check" />替换</button>
        </Sheet>
      )}
    </>
  );
}
