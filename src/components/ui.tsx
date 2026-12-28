// 几个页面都会用到的小零件：图标、选项、面板、子页标题。
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { back } from '../app/router';

const files = import.meta.glob('../assets/icons/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const icons = Object.fromEntries(Object.entries(files).map(([path, svg]) => [
  path.split('/').pop()!.replace('.svg', ''),
  svg.replace(/<!--.*?-->/s, '').replace(/class="[^"]*"/, '').replace('stroke-width="2"', 'stroke-width="1.4"')
    .replace('width="24"', 'width="20"').replace('height="24"', 'height="20"').replace('<svg', '<svg aria-hidden="true"'),
]));
/** 图标来自 Lucide，文件在 src/assets/icons */
export const Icon = ({ name }: { name: string }) =>
  <span style={{ display: 'inline-flex' }} dangerouslySetInnerHTML={{ __html: icons[name] ?? '' }} />;

export function Choices<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: Record<T, string>;
  value: T | null;
  /** 再点一次已选的会取消；不传 clearable 的场合由外面决定 */
  onChange: (v: T | null) => void;
}) {
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="chips">
        {(Object.entries(options) as [T, string][]).map(([id, text]) => (
          <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => onChange(value === id ? null : id)}>{text}</button>
        ))}
      </div>
    </fieldset>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <header>
        <h2 className="h2" id={id}>{title}</h2>
        <button className="icon-btn" aria-label="关闭" onClick={() => ref.current?.close()}><Icon name="x" /></button>
      </header>
      {children}
    </dialog>
  );
}

export const SubHead = ({ title, fallback }: { title: string; fallback: string }) => (
  <div className="sub">
    <button className="icon-btn" aria-label="返回" onClick={() => back(fallback)}><Icon name="chevron-left" /></button>
    <h1>{title}</h1>
  </div>
);
