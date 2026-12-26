// 後勤專款與耗材庫存：和局庫分開的一筆錢，每天自動補貨；耗材用量在 logistics-use.js、泡沫原液在 foam-stock.js
// 金額與庫存都以萬元計（庫存＝買進時的價值），畫面換算成「幾天份」。不使用亂數
'use strict';

/**
 * 庫存種類：n 名稱、base 全市（開局編制）一天平均用掉多少萬元
 * @type {Record<string, { n: string, base: number }>}
 */
const LG_K = {
  fa: { n: 'A 類泡沫原液', base: 0.4 },
  fb: { n: 'B 類泡沫原液', base: 1.3 },
  med: { n: '醫療耗材', base: 6 },
  fire: { n: '火場耗材', base: 3.6 },
  chem: { n: '化災耗材', base: 0.7 },
};
/** 畫面上的四類後勤：名稱、包含哪些庫存、用完會怎樣 @type {Array<[string, string[], string]>} */
const LG_GRP = [
  ['泡沫原液', ['fa', 'fb'], '改打清水，不省水、打不熄油料火'],
  ['醫療耗材', ['med'], '處置稍慢，救護評核扣分'],
  ['火場耗材', ['fire'], '火場回來要先整備，晚一點才能再出勤'],
  ['化災耗材', ['chem'], '化災回來除污變慢，晚一點才能再出勤'],
];
/** 議會每天撥給各規模分隊的後勤款（萬元） */
const LG_ALLOT = { S: 0.4, M: 0.65, L: 0.9 };
/** 開局 16 個分隊的議會撥款；base 以此為準，分隊變多時等比例增加 */
const LG_ALLOT0 = 12.2;
/** 專款與每種庫存最多存幾天份 */
const LG_CAP_D = 40;
/** 低於幾天份要提醒 */
const LG_LOW_D = 3;
/** 專款用完、改由局庫臨時採購的價格倍率 */
const LG_EMG = 1.3;
/** 可選的備料天數與每天由局庫撥入的金額 */
const LG_DAYS = [5, 10, 20, 40];
const LG_XFER = [0, 5, 10, 20, 40];
/** 每日收支保留幾天 */
const LG_KEEP = 7;

/** 議會每天撥多少後勤款 */
function lgAllot() {
  let n = 0;
  for (let i = 0; i < S.nst; i++) n += LG_ALLOT[stnSize(i)];
  return Math.round(n * 10) / 10;
}
/** 一種耗材照編制估算的每日用量 @param {string} k */
const lgBase = (k) => (LG_K[k].base * lgAllot()) / LG_ALLOT0;

/** 後勤狀態；新局與舊存檔第一次讀到時給 10 天份 @returns {any} */
function lgEnsure() {
  if (S.lg) return S.lg;
  /** @type {any} */
  const G = { fund: Math.round(lgAllot()), xfer: 0, days: 10, foam: 'car', st: {}, avg: {}, log: [], cases: [] };
  for (const k in LG_K) {
    G.avg[k] = lgBase(k);
    G.st[k] = G.avg[k] * 10;
  }
  S.lg = G;
  return G;
}
/** 今天的收支紀錄：in 進帳、buy 補貨、use 用掉的、pt 病人數、gross／back 醫療耗材總額與醫院補回 */
function lgRow() {
  const G = lgEnsure();
  let r = G.log[0];
  if (!r || r.day !== S.day) {
    r = { day: S.day, in: {}, buy: 0, use: {}, pt: 0, gross: 0, back: 0 };
    G.log.unshift(r);
    if (G.log.length > LG_KEEP) G.log.length = LG_KEEP;
  }
  return r;
}
/** 每天大約要用多少：近日平均，不低於編制估算的一半 @param {string} k */
const lgNeed = (k) => Math.max(lgBase(k) * 0.5, lgEnsure().avg[k]);
/** 全部耗材一天的用量 */
const lgNeedAll = () => Object.keys(LG_K).reduce((a, k) => a + lgNeed(k), 0);
/** 這種耗材還夠用幾天 @param {string} k */
const lgDaysOf = (k) => lgEnsure().st[k] / lgNeed(k);
/** 專款上限 */
const lgFundCap = () => Math.round(lgNeedAll() * LG_CAP_D);
/** 用完了：局庫也沒錢臨時採購才會發生 @param {string} k */
const lgOut = (k) => lgEnsure().st[k] <= 1e-6;
/** 不到三天份的種類 */
const lgLow = () => Object.keys(LG_K).filter((k) => lgDaysOf(k) < LG_LOW_D);

/**
 * 專款進帳，超過 40 天份的不收
 * @param {number} v @param {'council'|'xfer'|'don'} src @returns {number} 實際收下多少
 */
function lgFundAdd(v, src) {
  const G = lgEnsure(),
    got = Math.max(0, Math.min(v, lgFundCap() - G.fund));
  G.fund += got;
  const r = lgRow();
  r.in[src] = (r.in[src] || 0) + got;
  return got;
}
/** 用專款補進庫存 @param {string} k @param {number} v @returns {number} 補了多少 */
function lgBuy(k, v) {
  const G = lgEnsure(),
    n = Math.max(0, Math.min(v, G.fund));
  G.fund -= n;
  G.st[k] += n;
  lgRow().buy += n;
  return n;
}
/**
 * 庫存見底：先用專款補兩天份；專款也空了就由局庫臨時採購（×1.3）
 * @param {string} k @param {number} lack 眼前還差多少
 */
function lgUrgent(k, lack) {
  const G = lgEnsure(),
    want = Math.max(lack, lgNeed(k) * 2),
    left = want - lgBuy(k, want);
  if (left < 0.05) return;
  // 專款補到的已經夠眼前用，就等明天的撥款
  if (want - left > lack && want - left > lgNeed(k) * 0.5) return;
  for (const n of [left, lack]) {
    const c = Math.ceil(n * LG_EMG);
    if (!(n > 0) || S.money < c) continue;
    S.money -= c;
    acctLog('lgEmg', -c);
    G.st[k] += n;
    const r = lgRow();
    r.emg = (r.emg || 0) + c;
    msg = '後勤專款用完，' + LG_K[k].n + '由局庫緊急採購（-' + fmtMoney(c) + '，單價 ×' + LG_EMG + '）';
    return;
  }
}
/** 用掉一批耗材 @param {string} k @param {number} v 萬元 @returns {number} 實際用掉多少 */
function lgTake(k, v) {
  if (!(v > 0)) return 0;
  const G = lgEnsure();
  if (G.st[k] < v) lgUrgent(k, v - G.st[k]);
  const got = Math.min(v, G.st[k]),
    r = lgRow();
  G.st[k] -= got;
  r.use[k] = (r.use[k] || 0) + got;
  if (G.st[k] <= 1e-6) lgUrgent(k, 0);
  return got;
}

/** 換日：昨天的用量併入平均、議會撥款、局庫撥入、消防衣老化、補貨 */
function lgDaily() {
  const G = lgEnsure(),
    y = G.log.find((/** @type {any} */ r) => r.day === S.day - 1);
  if (y) for (const k in LG_K) G.avg[k] += ((y.use[k] || 0) - G.avg[k]) * 0.15;
  lgFundAdd(lgAllot(), 'council');
  const x = Math.min(G.xfer, Math.max(0, Math.floor(S.money)), Math.floor(lgFundCap() - G.fund));
  if (x > 0) {
    lgFundAdd(x, 'xfer');
    S.money -= x;
    acctLog('lgXfer', -x);
  }
  lgTake('fire', lgAging());
  lgRestock();
}
/** 補貨：剩最少天的先補，補到設定的天數 */
function lgRestock() {
  const G = lgEnsure();
  const ks = Object.keys(LG_K).sort((a, b) => lgDaysOf(a) - lgDaysOf(b));
  // 先讓每一種都有三天份，再補到目標，錢不夠時才不會只補到第一種
  for (const d of [Math.min(LG_LOW_D, G.days), G.days]) for (const k of ks) lgBuy(k, lgNeed(k) * d - G.st[k]);
}

/** 改後勤設定 @param {string} v 「欄位:值」 */
function lgSet(v) {
  const G = lgEnsure(),
    [f, x] = String(v).split(':');
  if (f === 'xfer' && LG_XFER.includes(+x)) {
    G.xfer = +x;
    msg = +x ? '每天換日由局庫撥 ' + fmtMoney(+x) + ' 進後勤專款' : '局庫不再另外撥款，後勤只用議會撥款與捐贈剩款';
  } else if (f === 'days' && LG_DAYS.includes(+x)) {
    G.days = +x;
    lgRestock();
    msg = '後勤庫存改為備 ' + x + ' 天份';
  } else if (f === 'foam' && LG_FOAM[x]) {
    G.foam = x;
    msg = 'B 類泡沫原液採購：' + LG_FOAM[x].n;
  }
}

/** 捐贈剩款能收多少、退多少 @param {number} rem */
function lgRemSplit(rem) {
  const keep = Math.floor(Math.max(0, Math.min(rem, lgFundCap() - lgEnsure().fund)));
  return { keep, back: Math.max(0, Math.round(rem - keep)) };
}
/** 捐贈剩款的說明 @param {number} rem */
function lgRemTxt(rem) {
  const x = lgRemSplit(rem);
  if (rem < 1) return '沒有剩款';
  return (
    (x.keep ? '捐贈方同意餘款 ' + fmtMoney(x.keep) + ' 轉作後勤' : '後勤專款已滿') +
    (x.back ? '，超過專款上限的 ' + fmtMoney(x.back) + ' 由捐贈方收回' : '')
  );
}
/** 收下捐贈剩款 @param {number} rem @returns {number} 收下多少 */
const lgRemTake = (rem) => lgFundAdd(lgRemSplit(rem).keep, 'don');

/** 金額：不到 10 萬顯示到千元 @param {number} v */
function lgWan(v) {
  if (Math.abs(v) >= 10) return fmtMoney(v);
  if (Math.abs(v) >= 0.095) return +v.toFixed(1) + '萬';
  return (Math.round(v * 100) * 100).toLocaleString('en-US') + ' 元';
}
