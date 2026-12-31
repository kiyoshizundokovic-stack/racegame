import { useLayoutEffect, useSyncExternalStore } from 'react';

/** パスは「画面名」か「画面名-対象のID」(例: result-g1-1) */
const read = () => window.location.hash.slice(1) || 'calendar';
const subscribe = (f: () => void) => {
  window.addEventListener('hashchange', f);
  return () => window.removeEventListener('hashchange', f);
};

export const navigate = (path: string) => { window.location.hash = path; };
export const redirect = (path: string) => { window.location.replace(`#${path}`); };

const scrolls = new Map<string, number>();
export const forgetScrolls = (path?: string) => { if (path) scrolls.delete(path); else scrolls.clear(); };

/** 現在のパス。画面ごとにスクロール位置を覚え、戻ったときに復元する */
export function useRoute(): string {
  const path = useSyncExternalStore(subscribe, read);
  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, scrolls.get(path) ?? 0);
    const remember = () => { if (read() === path) scrolls.set(path, window.scrollY); };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [path]);
  return path;
}

export function parsePath(path: string): { page: string; arg: string } {
  const i = path.indexOf('-');
  return i < 0 ? { page: path, arg: '' } : { page: path.slice(0, i), arg: path.slice(i + 1) };
}
