import '@fontsource-variable/instrument-sans/wght.css';
import './styles/base.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { reload } from './app/store';

const root = createRoot(document.getElementById('root')!);
reload().then(
  () => root.render(<StrictMode><App /></StrictMode>),
  () => root.render(
    <main className="app"><div className="page">
      <h1 className="lead">打不开你的衣橱</h1>
      <p style={{ marginTop: 12 }}>浏览器不让读取存在这里的数据。如果开着无痕模式，请关掉后重新打开这个页面。</p>
    </div></main>,
  ),
);
