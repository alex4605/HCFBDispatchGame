// 戰術結案評等：各項分數怎麼換成 S／A／B／C／D（單一分區、多分區彙整、建物防護共用）
'use strict';
/** @type {Array<[string, string]>} 評分項目：[代碼, 名稱] */
const TAC_SC = [
  ['time', '時效'],
  ['resc', '救援'],
  ['safe', '安全'],
  ['loss', '財損控制'],
  ['traf', '交通恢復'],
  ['cit', '溝通降階'],
  ['rtf', '傷患處置時效'],
  ['hist', '總指揮調度'],
];
/**
 * 由各項分數算平均與等級。用不到的項目（na）不列入平均，不會白送 100 分；
 * 平均再高，有明顯缺失也拿不到高等級：S 要每一項都 90 分以上且無人罹難，A 不能有低於 60 分的項目，有人殉職最高 C。
 * @param {Record<string, number>} sc
 * @param {string[]} na 不列入的項目代碼
 * 罹難比例另外壓等級：救不回來的人愈多，分數再高也不能算救得好。
 * @param {number} lost 罹難人數
 * @param {number} lodd 殉職組數
 * @param {number} [tot] 現場待救總人數（算罹難比例用）
 * @returns {{ avg: number, grade: string, cap: string }} cap：等級被壓低的原因（沒有就空字串）
 */
function tacGrade(sc, na, lost, lodd, tot) {
  const use = TAC_SC.filter((x) => sc[x[0]] !== undefined && !na.includes(x[0]));
  const avg = use.length ? use.reduce((a, x) => a + sc[x[0]], 0) / use.length : 100;
  const raw = avg >= 90 ? 0 : avg >= 80 ? 1 : avg >= 65 ? 2 : avg >= 50 ? 3 : 4;
  let g = raw,
    cap = '';
  /** @param {number} n @param {string} why */
  const lim = (n, why) => {
    if (g >= n) return;
    g = n;
    cap = why + '，最高 ' + 'SABCD'[n] + ' 級';
  };
  if (lodd > 0) lim(3, '有人員殉職');
  const low = use.slice().sort((a, b) => sc[a[0]] - sc[b[0]])[0];
  if (low && sc[low[0]] < 60) lim(2, low[1] + '只有 ' + Math.round(sc[low[0]]) + ' 分');
  if (lost > 0) lim(1, '有 ' + lost + ' 人罹難');
  // 罹難比例：每四人有一人沒救回來最高 B，三分之一以上最高 C，過半最高 D
  if (tot && tot > 0 && lost > 0) {
    const r = lost / tot;
    const pc = Math.round(r * 100) + '%';
    if (r >= 0.5) lim(4, '罹難比例 ' + pc);
    else if (r >= 1 / 3) lim(3, '罹難比例 ' + pc);
    else if (r >= 0.25) lim(2, '罹難比例 ' + pc);
  }
  if (low && sc[low[0]] < 90) lim(1, low[1] + ' ' + Math.floor(sc[low[0]]) + ' 分，未達 90 分');
  return { avg, grade: 'SABCD'[g], cap };
}
