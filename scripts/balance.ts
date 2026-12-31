import { soloReport } from './soloStats';

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const solo = soloReport([
  { distance: 1600, course: 'A' }, { distance: 2000, course: 'B' }, { distance: 2400, course: 'A' },
  { distance: 1200, course: 'C' }, { distance: 3000, course: 'D' },
], 5);
console.table([
  { 指標: '1200m上位の馬が3000mでスタミナ切れ', 結果: pct(solo.sprintAt3000), 参照値: '93%' },
  { 指標: '1600m上位・操縦性10以下が2400mでスタミナ切れ', 結果: pct(solo.milerLowControl), 参照値: '80%' },
  { 指標: '1600m上位・操縦性15以上が2400mでスタミナ切れ', 結果: pct(solo.milerHighControl), 参照値: '26%' },
]);
console.table(Object.fromEntries(solo.effects.map(e => [`${e.distance}m`, Object.fromEntries(
  Object.entries(e.effect).map(([k, v]) => [k, v.toFixed(3)]))])));
