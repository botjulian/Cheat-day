// 页面地址放在 # 后面，放到任何网页托管上都能直接打开，手机返回键也能用。
import { useSyncExternalStore } from 'react';

const read = () => window.location.hash.replace(/^#\/?/, '') || 'today';
const subscribe = (fn: () => void) => {
  window.addEventListener('hashchange', fn);
  return () => window.removeEventListener('hashchange', fn);
};

export function useRoute() {
  const raw = useSyncExternalStore(subscribe, read);
  const [path = '', query = ''] = raw.split('?');
  return { parts: path.split('/'), query: new URLSearchParams(query) };
}

let depth = 0;
export function go(path: string, replace = false) {
  if (replace) window.location.replace(`#/${path}`);
  else {
    depth += 1;
    window.location.hash = `/${path}`;
  }
}
/** 从链接直接打开的子页没有上一页，这时回到 fallback。 */
export function back(fallback: string) {
  if (depth > 0) {
    depth -= 1;
    window.history.back();
  } else go(fallback, true);
}
