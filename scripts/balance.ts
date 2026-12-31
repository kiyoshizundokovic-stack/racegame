// 使い方: npm run balance [-- シーズン数]
import { CALENDAR } from '../src/config/season';
import { seasonReport } from './seasonStats';
import { soloReport } from './soloStats';

const seasons = Number(process.argv[2] ?? 1500);
if (!Number.isInteger(seasons) || seasons < 1) throw new Error('シーズン数は1以上の整数で指定してください');
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const pair = (xs: number[], f: (x: number) => string) => xs.map(f).join(' / ');

const solo = soloReport(CALENDAR.filter(r => r.kind === 'g1').map(({ distance, course }) => ({ distance, course })), 5);
const run = seasonReport(seasons);

console.log(`${seasons}シーズン`);
console.table([
  { 指標: '1200m上位の馬が3000mでスタミナ切れ', 結果: pct(solo.sprintAt3000), 参照値: '93%' },
  { 指標: '1600m上位・操縦性10以下が2400mでスタミナ切れ', 結果: pct(solo.milerLowControl), 参照値: '80%' },
  { 指標: '1600m上位・操縦性15以上が2400mでスタミナ切れ', 結果: pct(solo.milerHighControl), 参照値: '26%' },
  { 指標: '1番人気の勝率(トライアル / G1)', 結果: pair(run.favWin, pct), 参照値: '41% / 32%' },
  { 指標: '1番人気の単勝回収率(トライアル / G1)', 結果: pair(run.favBack, pct), 参照値: '67% / 80%' },
  { 指標: '不利を受ける頭数(トライアル / G1)', 結果: pair(run.blocked, x => x.toFixed(2)), 参照値: '0.7 / 1.7' },
]);
console.log('G1の着差の中央値(参照値: 2着とは0.3〜0.7秒。最下位とは1200mで2.9秒、3000mで8.7秒)');
console.table(run.gaps.map(g => ({ 距離: `${g.distance}m`, '1着と2着': g.second.toFixed(2), '1着と最下位': g.last.toFixed(2) })));
console.log('能力が1上がると速くなる秒数(単独走の重回帰)');
console.table(Object.fromEntries(solo.effects.map(e => [`${e.distance}m`, Object.fromEntries(
  Object.entries(e.effect).map(([k, v]) => [k, Number(v.toFixed(3))]))])));
