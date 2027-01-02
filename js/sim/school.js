// 消防學校（楠林分隊旁）、緊鄰之港都市政府警察局訓練中心（2 格）與田埔山域訓練場（田埔分隊旁 2×2 格）：
// 前三關為基礎認證（基礎滅火與初期搜救／安全管理與現場指揮／高層建築火警與進階戰術），通過後解鎖現場指揮權；
// 第四～十關設於消防學校／警訓中心（化災／SWR 水域急流／高危 RTF／CIT 精神急症／車禍破壞與斷電安全／局限空間深坑缺氧／歷史性案件雙分區建築倒塌）；
// 第十一～十二關設於田埔山域訓練場（大量傷病患檢傷與後送／山林建物防護演練 WUI）
'use strict';
// 選取用的保留負數 id：-9 已由局本部 HQ_ID（js/ui/hq.js）使用，勿重複
const SCHOOL_ID = -7,
  POL_TC_ID = -8,
  MTN_TC_ID = -10;
// SCHOOL：{x0,y0,w,h,cells,set, p:園區中心, burn:火災模擬屋格, x:模擬屋臨路格, side:臨路側}（園區 2×2 格）
// POL_TC：{x0,y0,w,h,cells,set, p:園區中心, bldg:戰術模擬大樓格, x:臨路格, side:臨路側}（緊鄰 2 格）
// MTN_TC：{x0,y0,w,h,cells,set, p:園區中心, site:建物防護演練格, x:臨路格, side:臨路側}（田埔分隊旁 2×2 格）
/** @type {{ x0: number, y0: number, w: number, h: number, p: [number, number], [key: string]: any } | null} */
let SCHOOL = null;
/** @type {{ x0: number, y0: number, w: number, h: number, p: [number, number], [key: string]: any } | null} */
let POL_TC = null;
/** @type {{ x0: number, y0: number, w: number, h: number, p: [number, number], [key: string]: any } | null} */
let MTN_TC = null;
const TRAIN_N = 12;
const TRAIN = {
  pass: Array(TRAIN_N).fill(0),
  inc: /** @type {number | null} */ (null),
  lv: 0,
  open: {},
  gFold: 0,
  hOpen: 0,
};
// 關卡說明收放：列表預設收合只顯示第一句摘要；戰術側欄預設展開（gFold=1 收合），狀態跨重繪保留
function trainFold(k) {
  if (k === 'g') TRAIN.gFold = TRAIN.gFold ? 0 : 1;
  else if (k === 'h') TRAIN.hOpen = TRAIN.hOpen ? 0 : 1;
  else TRAIN.open[k] = !TRAIN.open[k];
  dirty();
}
const trainSum = (b) => {
  const i = b.indexOf('。');
  return i > 0 && i < b.length - 1 ? b.slice(0, i + 1) : b;
};
const trainSteps = (b) => {
  const p = b.split(/(?=[①②③④⑤⑥⑦⑧])/);
  return p.length < 2
    ? esc(b)
    : esc(p[0]) +
        '<ol class="trsteps">' +
        p
          .slice(1)
          .map((x) => '<li>' + esc(x.replace(/^[①②③④⑤⑥⑦⑧]\s*/, '').replace(/[；;]\s*$/, '')) + '</li>')
          .join('') +
        '</ol>';
};
// 關卡卡片：標題列、摘要、可展開的完整說明、過關條件
/** 關卡名稱去掉「第幾關」（面板卡片不強調關卡序號） */
function trainTitle(L) {
  return String(L.n).replace(/^第[^：]+關：/, '');
}
function trainCard(i, btn) {
  const L = TRAIN_LV[i],
    ok = TRAIN.pass[i],
    lock = i < 3 ? i > 0 && !TRAIN.pass[i - 1] : !tacUnlocked(),
    op = !!TRAIN.open[i],
    tag = i < 3 ? '基礎' : L.mtnSite ? '山域' : L.polSite ? '警消' : '進階',
    full = L.brief,
    sum = trainSum(full);
  return (
    '<div class="trlv' +
    (ok ? ' ok' : '') +
    '"><div class="row" style="padding:0"><b>' +
    (ok ? '✅ ' : lock ? '🔒 ' : '📘 ') +
    (!btn && i >= 3 ? '[' + tag + '] ' : '') +
    trainTitle(L) +
    '</b>' +
    '<button data-train="' +
    (i + 1) +
    '"' +
    (lock || TRAIN.inc ? ' disabled' : '') +
    '>' +
    (ok ? '再次演練' : btn || '開始訓練') +
    '</button></div>' +
    '<div class="sub">' +
    (op ? trainSteps(full) : esc(sum)) +
    '</div>' +
    (sum !== full
      ? '<button class="trfold" data-trbrief="' + i + '">' + (op ? '▴ 收合說明' : '▾ 展開完整說明') + '</button>'
      : '') +
    '<div class="sub trgoal">過關條件：' +
    L.goals.map((g) => g[0]).join('・') +
    '</div></div>'
  );
}
const TRAIN_KEY = 'hcfb.train';
try {
  const v = JSON.parse(localStorage.getItem(TRAIN_KEY) || 'null');
  if (v && Array.isArray(v.pass)) TRAIN.pass = Array.from({ length: TRAIN_N }, (_, i) => (v.pass[i] ? 1 : 0));
} catch {}
const tacUnlocked = () => TRAIN.pass.slice(0, 3).every(Boolean);
// 跳過教學：前三關視為通過
function trainSkip() {
  TRAIN.pass = TRAIN.pass.map((v, i) => (i < 3 || v ? 1 : 0));
  trainSave();
  msg = '已跳過教學，取得現場指揮權；之後仍可回消防學校與田埔山域訓練場練習。';
  dirty();
}
/** 別的分頁過了關：兩邊通過的都算 @param {any} v */
function trainMerge(v) {
  if (v && Array.isArray(v.pass)) TRAIN.pass = TRAIN.pass.map((x, i) => (x || v.pass[i] ? 1 : 0));
}
function trainSave() {
  try {
    localStorage.setItem(TRAIN_KEY, JSON.stringify({ pass: TRAIN.pass }));
  } catch {}
}
const tacFireOut = (B) => B.peak > 0 && !B.cells.some((x) => x.h > 0.05);
