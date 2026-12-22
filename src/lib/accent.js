// 当前强调色（用于切换预渲染的 Logo 图片）
import { useSyncExternalStore } from 'react';

const ACCENTS = ['blue', 'violet', 'emerald', 'amber'];
let current = 'blue';
const subs = new Set();

export function setAccent(name) {
  const next = ACCENTS.includes(name) ? name : 'blue';
  if (next === current) return;
  current = next;
  subs.forEach((fn) => fn());
}

export function getAccent() {
  return current;
}

function subscribe(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

export function useAccent() {
  return useSyncExternalStore(subscribe, getAccent, getAccent);
}
