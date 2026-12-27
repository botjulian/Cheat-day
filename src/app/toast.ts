// 屏幕下方的一行短提示，几秒后消失。
import { useSyncExternalStore } from 'react';

let message = '';
let timer = 0;
const listeners = new Set<() => void>();
const set = (text: string) => {
  message = text;
  listeners.forEach(fn => fn());
};
export function toast(text: string) {
  window.clearTimeout(timer);
  set(text);
  timer = window.setTimeout(() => set(''), 2600);
}
export const useToast = () =>
  useSyncExternalStore(fn => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, () => message);
