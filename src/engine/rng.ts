import type { Rng } from './types';

/** 文字列から32bitのハッシュを続けて取り出す(xmur3) */
function hasher(text: string): () => number {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

/** シード付き乱数(sfc32) */
export function createRng(seed: string): Rng {
  const next = hasher(seed);
  let a = next(), b = next(), c = next(), d = next();
  const rng = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) rng();
  return rng;
}

/** 用途ごとに独立した乱数列を作る。ある処理の乱数の消費数が変わっても、ほかに影響しない */
export const rngFor = (seed: string, purpose: string): Rng => createRng(`${seed}/${purpose}`);

export const gauss = (rng: Rng): number =>
  Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

export const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)];

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
