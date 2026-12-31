import { useLayoutEffect, useSyncExternalStore } from 'react';

/** パスは「画面名」か「画面名-対象のID」(例: result-g1-1) */
const read = () => window.location.hash.slice(1) || 'calendar';

export function parsePath(path: string): { page: string; arg: string } {
  const i = path.indexOf('-');
  return i < 0 ? { page: path, arg: '' } : { page: path.slice(0, i), arg: path.slice(i + 1) };
}

/** ブラウザの履歴1件分。history.state に保存し、「戻る」で同じものが返ってくる */
interface Entry {
  key: string;
  path: string;
  /** 直前に見ていた画面のパス。履歴の最初なら null */
  from: string | null;
}

/** 下部の固定ナビから開ける画面。どこから戻っても、最後に見ていた位置を復元する */
const TABS = ['calendar', 'next', 'horses', 'summary'];
type Position = { y: number; x: number };
const STORE = 'keiba-game/positions';
/** 再読み込みしても残るように、タブを閉じるまで保存する */
const positions = new Map<string, Position>((() => {
  try { return JSON.parse(sessionStorage.getItem(STORE) ?? '[]') as [string, Position][]; } catch { return []; }
})());
const savePositions = () => { try { sessionStorage.setItem(STORE, JSON.stringify([...positions])); } catch { /* 保存できなくても遊べる */ } };
const positionKey = (e: Entry) => (TABS.includes(parsePath(e.path).page) ? e.path : e.key);
/** 横のスクロール位置も覚えたい要素に付ける属性 */
const keptX = () => document.querySelector('[data-keep-x]');

const newKey = () => Math.random().toString(36).slice(2);
const stateOf = (): Entry | null => {
  const s = window.history.state;
  return s && typeof s.key === 'string' && s.path === read() ? s : null;
};
const attach = (e: Entry) => { try { window.history.replaceState(e, ''); } catch { /* 履歴を書き換えられない環境では、画面内の記憶だけで動く */ } };

let current: Entry = stateOf() ?? { key: newKey(), path: read(), from: null };
attach(current);
const listeners = new Set<() => void>();

function rememberPosition() {
  positions.set(positionKey(current), { y: window.scrollY, x: keptX()?.scrollLeft ?? 0 });
  savePositions();
}
window.addEventListener('pagehide', rememberPosition);

function show(next: Entry) {
  rememberPosition();
  current = next;
  listeners.forEach(f => f());
}

/** URLが変わったときに呼ぶ。履歴の記録があれば戻る・進む、なければ新しい画面への移動とみなす */
function sync() {
  const saved = stateOf();
  if (saved) {
    if (saved.key !== current.key) show(saved);
  } else if (read() === current.path) {
    attach(current); // 今と同じ画面へのリンクを押した
  } else {
    const next = { key: newKey(), path: read(), from: current.path };
    attach(next);
    show(next);
  }
}
window.addEventListener('hashchange', sync);
window.addEventListener('popstate', sync);
window.history.scrollRestoration = 'manual';

export const navigate = (path: string) => { window.location.hash = path; };

/** 履歴を増やさずに、今の画面を置き換える */
export function redirect(path: string) {
  if (path === current.path) return;
  const next = { key: newKey(), path, from: current.from };
  try {
    window.history.replaceState(next, '', `#${path}`);
    show(next);
  } catch {
    window.location.replace(`#${path}`);
  }
}

export const goBack = () => window.history.back();

/** スクロール位置の記憶を消し、次に開いたときは先頭から見せる */
export function forgetPositions(path?: string) {
  if (path) positions.delete(path); else positions.clear();
  savePositions();
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export function useRoute(): Entry {
  const entry = useSyncExternalStore(subscribe, () => current);
  useLayoutEffect(() => {
    const p = positions.get(positionKey(entry));
    window.scrollTo(0, p?.y ?? 0);
    const el = keptX();
    if (el) el.scrollLeft = p?.x ?? 0;
  }, [entry]);
  return entry;
}
