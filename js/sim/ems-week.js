// 每週救護品質檢討：彙整危急個案的到院結果與可以改善的原因，和上一週比較
// 只整理評鑑紀錄，不用亂數、不影響模擬，也沒有要玩家裁示的事
'use strict';

const EMS_WK_LEN = 7;
const EMS_WK_KEEP = 8;

/** 原因：名稱、改善方法、連結（局本部分頁或 tree＝預立醫囑）與按鈕文字；依可以改善的程度排序 */
/** @type {Record<string, {n: string, tip: string, go?: string, b?: string}>} */
const EMS_WK_CAUSE = {
  over: {
    n: '逾時沒處理完',
    tip: '救護車派得太晚或根本沒車。先補足救護車，忙的時候優先派危急案。',
    go: 'ems:ops',
    b: '救護車配置',
  },
  late: { n: '到場太慢', tip: '首車到得晚。在常出事的地區增加救護車或保留待命車。', go: 'ems:ops', b: '救護車配置' },
  noAls: {
    n: '沒有 EMT-P 到場',
    tip: '危急案只有一般救護員處置。增加 EMT-P 或派遣時選有 EMT-P 的車。',
    go: 'train',
    b: '訓練中心',
  },
  err: { n: '處置失誤', tip: 'EMT-P 能力不足以應付已核定的醫囑。提高教育訓練等級。', go: 'ems:ops', b: 'EMT-P 訓練' },
  dx: { n: '判讀錯誤或漏給處置', tip: '現場沒看出真正的病因。開設判讀複訓可以減少誤判。', go: 'tree', b: '預立醫囑' },
  gear: { n: '救護車沒帶對器材', tip: '醫囑已核定，但到場的車沒有裝配所需器材。', go: 'ems:ops', b: '救護車裝配' },
  noCpr: { n: '到場前沒人壓胸', tip: '受理時選「指導壓胸」或推播CPR志願者，救護車到之前就能開始急救。' },
  sev: { n: '病況本身嚴重', tip: '處置沒有明顯缺失，病人到院前就已經很危險。' },
};

const emsWkNew = () => ({ n: 0, good: 0, part: 0, bad: 0, arr: 0, arrN: 0, cz: {} });

/** @returns {{ d0: number, cur: any, list: any[] }} */
function emsWkEnsure() {
  const F = emsFuEnsure();
  if (!F.wk || !F.wk.cur) F.wk = { d0: S.day || 1, cur: emsWkNew(), list: [] };
  return F.wk;
}

/** 一件個案得知結果：沒有完全康復的才計原因 */
function emsWkAdd(r, good) {
  const W = emsWkEnsure().cur;
  W.n++;
  W[good === 2 ? 'good' : good === 1 ? 'part' : 'bad']++;
  if (r.arr > 0) {
    W.arr += r.arr;
    W.arrN++;
  }
  if (good === 2) return;
  const cz = (r.cz || []).filter((k) => EMS_WK_CAUSE[k]);
  for (const k of cz.length ? cz : ['sev']) W.cz[k] = (W.cz[k] || 0) + 1;
}

/** 滿一週就結算；整週沒有危急個案則不出報告 */
function emsWkDaily() {
  const K = emsWkEnsure();
  const day = S.day || 1;
  if (day - K.d0 < EMS_WK_LEN) return;
  if (K.cur.n) {
    const w = Object.assign({ d0: K.d0, d1: day - 1 }, K.cur);
    K.list.unshift(w);
    if (K.list.length > EMS_WK_KEEP) K.list.length = EMS_WK_KEEP;
    const c = emsWkTop(w)[0];
    uiToast('本週救護品質檢討', emsWkSum(w) + (c ? '。最常見原因：' + EMS_WK_CAUSE[c[0]].n : ''), 'info');
  }
  K.cur = emsWkNew();
  K.d0 = day;
}

/** 原因依件數排序；同數時以可以改善的在前 @returns {Array<[string, number]>} */
function emsWkTop(w) {
  const ks = Object.keys(EMS_WK_CAUSE);
  return ks
    .filter((k) => w.cz[k])
    .map((k) => /** @type {[string, number]} */ ([k, w.cz[k]]))
    .sort((a, b) => b[1] - a[1] || ks.indexOf(a[0]) - ks.indexOf(b[0]));
}

const emsWkPct = (w) => Math.round((w.good / w.n) * 100);

function emsWkSum(w) {
  return '危急個案 ' + w.n + ' 件：康復 ' + w.good + '、部分恢復 ' + w.part + '、不良 ' + w.bad;
}

/** 今天剛出爐的檢討（局長日報用） */
function emsWkFresh() {
  const w = emsWkEnsure().list[0];
  return w && w.d1 === (S.day || 1) - 1 ? w : null;
}
