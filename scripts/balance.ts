// 使い方: npm run balance [-- シーズン数]
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { BET_RULES } from '../src/config/betting';
import { CALENDAR } from '../src/config/season';
import { BET_TYPES } from '../src/engine/types';
import { BANDS, collectSeasons, mean, median, mergeTotals, type SeasonTotals } from './seasonStats';
import { soloReport } from './soloStats';

const [arg, from, to] = process.argv.slice(2);
if (arg === '--part') {
  // 子プロセス: 受け持ちの範囲だけ計算して返す
  process.stdout.write(JSON.stringify(collectSeasons(Number(from), Number(to))));
} else {
  await main(Number(arg ?? 1500));
}

async function main(seasons: number) {
  if (!Number.isInteger(seasons) || seasons < 1) throw new Error('シーズン数は1以上の整数で指定してください');
  const workers = Math.max(1, Math.min(seasons, availableParallelism() - 1));
  const cut = (i: number) => Math.floor((seasons * i) / workers);
  const parts = Array.from({ length: workers }, async (_, i) => {
    const { stdout } = await promisify(execFile)(process.execPath,
      ['--import', 'tsx', fileURLToPath(import.meta.url), '--part', String(cut(i)), String(cut(i + 1))], { maxBuffer: 1 << 28 });
    return JSON.parse(stdout) as SeasonTotals;
  });
  const solo = soloReport(CALENDAR.filter(r => r.kind === 'g1').map(({ distance, course }) => ({ distance, course })), 5);
  const run = mergeTotals(await Promise.all(parts));

  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const kinds = (m: SeasonTotals['favWin'], f: (x: number) => string) => `${f(mean(m.trial))} / ${f(mean(m.g1))}`;
  console.log(`${seasons}シーズン`);
  console.table([
    { 指標: '1200m上位の馬が3000mでスタミナ切れ', 結果: pct(solo.sprintAt3000), 参照値: '96%' },
    { 指標: '1600m上位・操縦性10以下が2400mでスタミナ切れ', 結果: pct(solo.milerLowControl), 参照値: '79%' },
    { 指標: '1600m上位・操縦性15以上が2400mでスタミナ切れ', 結果: pct(solo.milerHighControl), 参照値: '40%' },
    { 指標: '1番人気の勝率(トライアル / G1)', 結果: kinds(run.favWin, pct), 参照値: '42% / 32%' },
    { 指標: '1番人気の単勝回収率(トライアル / G1)', 結果: kinds(run.favBack, pct), 参照値: '−' },
    { 指標: '不利を受ける頭数(トライアル / G1)', 結果: kinds(run.blocked, x => x.toFixed(2)), 参照値: '−' },
  ]);

  const refs: Record<string, string> = { 1200: '31%', 1600: '21%', 2000: '16%', 2400: '11%', 3000: '9%' };
  console.log('G1の距離別');
  console.table(Object.keys(run.leaderWin).map(d => ({
    距離: `${d}m`, '3F終了時に先頭の馬の勝率': pct(mean(run.leaderWin[d])), 参照値: refs[d] ?? '−',
    '1着と2着の差(中央値)': median(run.second[d]).toFixed(2), '1着と最下位の差(中央値)': median(run.last[d]).toFixed(2),
  })));

  console.log('機械的に買い続けたときの回収率(参照値: 0.50〜0.91)');
  console.table(Object.fromEntries(BET_TYPES.map(t =>
    [BET_RULES[t].label, Object.fromEntries(BANDS.map((b, i) => [b, mean(run.back[t][i]).toFixed(2)]))])));
  const over = BET_TYPES.flatMap(t => BANDS.filter((_, i) => mean(run.back[t][i]) > 1).map(b => `${BET_RULES[t].label}の${b}`));
  console.log(over.length ? `【要見直し】回収率が1.0を超えた区分: ${over.join('、')}` : '回収率が1.0を超えた区分はありません');

  console.log('能力が1上がると速くなる秒数(単独走の重回帰)');
  console.table(Object.fromEntries(solo.effects.map(e => [`${e.distance}m`, Object.fromEntries(
    Object.entries(e.effect).map(([k, v]) => [k, Number(v.toFixed(3))]))])));
}
