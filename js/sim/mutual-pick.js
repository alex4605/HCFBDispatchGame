// 外縣市支援請求：抽哪一種、支援期間的回報、核電廠警戒任務
'use strict';
/** 本市剛經歷過哪一種災害（演練不算）；沒有就回傳空字串 */
function mrAfter() {
  const L = (S.sday && S.sday.log) || [],
    r = L.find((/** @type {any} */ x) => !x.man);
  return r && S.day - r.day <= MR_AFT_DAYS[r.lv ? 1 : 0] ? r.k : '';
}
/** 各類型現在的權重（不含核電廠警戒） @returns {Array<[string, number]>} */
function mrWeights() {
  const a = mrAfter();
  return Object.values(MR_TYPE)
    .filter((t) => t.w)
    .map((t) => [t.k, t.w * ((t.aft && t.aft[a]) || 1)]);
}
/** 抽一種；核電廠警戒先用固定比例判斷，只呼叫一次 rng() */
function mrPickType() {
  const x = rng();
  if (x < MR_NUKE_P) return 'nuke';
  const W = mrWeights();
  let v = ((x - MR_NUKE_P) / (1 - MR_NUKE_P)) * W.reduce((a, w) => a + w[1], 0);
  for (const [k, w] of W) if ((v -= w) < 0) return k;
  return W[0][0];
}
/** 對方要的車；本市還沒有大傷巴士時，改成多要一輛救護車 */
function mrNeedOf(t) {
  const bus = S.units.some((u) => u.code === '95' && fleetCounted(u)),
    out = [];
  for (const [c0, n] of t.need) {
    const c = c0 === '95' && !bus ? '91' : c0,
      g = out.find((x) => x.c === c);
    if (g) g.n += n;
    else out.push({ c, n });
  }
  return out;
}
/** 颱風、豪雨、地震剛結束：鄰近縣市同時受災，很快就會來要支援（每場災害一次） */
function mrAfterCall() {
  const r = ((S.sday && S.sday.log) || []).find((/** @type {any} */ x) => !x.man);
  if (!r || r.ask || !['typhoon', 'rain', 'quake'].includes(r.k)) return;
  r.ask = 1;
  if (S.day === r.day && (S.mrT || 0) > 60) S.mrT = 60;
}
/** 支援進行到幾成：看已經到外縣市的車；還沒到是 0 @param {any} r @param {string} [c] 只看這種車 */
function mrProg(r, c) {
  const us = S.units.filter((u) => r.us.includes(u.id) && (!c || u.code === c) && u.awPh !== 'out');
  if (!us.length) return 0;
  return Math.max(...us.map((u) => (u.awPh === 'far' ? 1 - Math.max(0, u.awayT || 0) / r.dur : 1)));
}
/** 這次會收到的回報：沒派的車種不回報 */
const mrLogs = (r) => MR_TYPE[r.k].log.filter((x) => !x[2] || r.cs.includes(x[2]));
/** 有新的回報；核電廠警戒另外顯示在訊息列 */
function mrLogStep(r) {
  const L = mrLogs(r);
  let n = r.ln || 0;
  while (n < L.length && mrProg(r, L[n][2]) >= L[n][0]) n++;
  if (n === (r.ln || 0)) return;
  r.ln = n;
  if (r.k === 'nuke') msg = r.from + '支援隊回報：' + L[n - 1][1];
}
function mrLogHTML(r) {
  return mrLogs(r)
    .slice(0, r.ln || 0)
    .map((x) => '<div class="sub" style="margin-top:4px;color:var(--fg2)">▸ ' + x[1] + '</div>')
    .join('');
}
// 核電廠警戒：S.mrNk 1 收到或支援中、2 已平安返隊（成就「不好也不壞」）
/** 任務結束 @param {boolean} ok 支援隊全部平安返隊 */
function mrNukeEnd(ok) {
  if (ok) S.mrNk = 2;
  else if (S.mrNk === 1) S.mrNk = 0;
}
/** 請求不寫進存檔：很少見，所以還沒結束就讀檔時重新收到一次 */
function mrNukeBack() {
  if (S.mrNk === 1 && !(S.mr || []).some((r) => r.k === 'nuke')) mrAdd(mrNew('nuke'));
}
