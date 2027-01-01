// 科室頁面的共同版面：辦公室俯視圖 → 主管立繪與建議 → 業務分類 → 內容（業務分類有自己的負責人時，立繪放在內容最上面）
// 主管說什麼：先說該處理的事，再依日期與時段輪替現況與平常話，「再聊聊」看下一句；台詞在 hq-chief-lines.js
'use strict';

// ── 台詞用的現況（hq-chief-lines.js） ──

/** 最近兩天內最後一件某類案件（沒有就 null） @param {string} ck fire、ems、resc、other */
function chiefCase(ck) {
  const h = S.stats && S.stats.hist && S.stats.hist.find((/** @type {any} */ x) => x.ck === ck);
  return h && S.day - h.day <= 1 && h.addr ? h : null;
}
/** 昨天或今天的說法 @param {any} h */
const chiefWhen = (h) => (h.day === S.day ? '今天' : '昨天') + opShortAddr(h.addr, true) + '那件';
/** 最近那件某類案件怎麼稱呼：哪一天、哪裡、什麼案件 @param {string} ck */
const chiefThat = (ck) => {
  const h = chiefCase(ck);
  return h ? chiefWhen(h) + h.nm : '';
};
/** 等局長裁示的裁罰件數 */
const chiefDlgN = () => ((S.hz && S.hz.dlg) || []).length;
/** 全市某車種可出勤與總數 @param {string[]} codes */
function chiefFleet(codes) {
  const L = S.units.filter((u) => codes.includes(u.code) && fleetCounted(u));
  return { n: L.length, idle: L.filter((u) => u.st === 'idle').length, fix: L.filter((u) => u.st === 'oos').length };
}
/** 現在幾點 */
const chiefH = () => gameMinOfDay() / 60;
const chiefNight = () => !hourIn(chiefH(), 6, 22);
const chiefHaz = () => {
  const L = (S.hz && S.hz.sites) || [];
  return L.length
    ? Math.round((L.reduce((/** @type {number} */ a, /** @type {any} */ s) => a + s.comp, 0) / L.length) * 100)
    : 0;
};
const chiefLabs = () =>
  ((S.fi && S.fi.cases) || []).filter((/** @type {any} */ c) => c.st === 'open' || c.st === 'lab').length;
const chiefMiss = () => {
  const d = S.stats && S.stats.days && S.stats.days.find((/** @type {any} */ x) => x.day === S.day - 1);
  return d ? d.fail : 0;
};
const chiefEval = (/** @type {string} */ k) => (S.emsEval && S.emsEval.counts && S.emsEval.counts[k]) || 0;
const chiefOldVeh = () => S.units.filter((u) => fleetCounted(u) && fleetCond(u) < 60).length;

// ── 挑選與畫面 ──

/** 「再聊聊」按了幾次：{ 對象: [日期, 次數] }，換日重算；只在記憶體 @type {Record<string, [number, number]>} */
const CHIEF_OFF = {};
const chiefOff = (/** @type {string} */ k) => (CHIEF_OFF[k] && CHIEF_OFF[k][0] === S.day ? CHIEF_OFF[k][1] : 0);
/** 看下一句 @param {string} k */
function chiefNext(k) {
  CHIEF_OFF[k] = [S.day, chiefOff(k) + 1];
}

/**
 * 此刻要說的一句：急事在前，其餘從今天這個時段的位置開始輪替
 * @param {string} k @param {ChiefLine[]} L
 * @returns {{ t: string, go?: [string, string], u: boolean, i: number, n: number }}
 */
function chiefPick(k, L) {
  const x = lineCtx(),
    ok = L.filter((l) => lineOk(l, x)),
    top = ok.filter((l) => l.u),
    rest = ok.filter((l) => !l.u),
    r = rest.length ? (S.day * 2 + (gameMinOfDay() >= 840 ? 1 : 0) + k.length) % rest.length : 0,
    q = [...top, ...rest.slice(r), ...rest.slice(0, r)],
    i = q.length ? chiefOff(k) % q.length : 0,
    l = q[i];
  return { t: l ? lineAll([l])[0] || '' : '', go: l && l.go, u: !!(l && l.u), i, n: q.length };
}

/** 對話下面那一列：前往相關頁面、再聊聊 @param {string} k @param {{ go?: [string, string], i: number, n: number }} p */
function chiefFootHTML(k, p) {
  // 這句話說的就是眼前這一頁時，不用給前往按鈕
  const go = p.go && !(sel === HQ_ID && hqPageKey() === p.go[0]) ? p.go : null;
  return (
    '<div class="chief-ft">' +
    (go ? '<button class="trfold" data-hqtab="' + go[0] + '">→ ' + esc(go[1]) + '</button>' : '') +
    (p.n > 1 ? '<button class="trfold" data-chiefnext="' + k + '">再聊聊 ▸</button>' : '') +
    '</div>'
  );
}

/** 目前在哪個科室的哪個業務分類，寫法和 data-hqtab 相同 */
function hqPageKey() {
  const sub = {
    cc: hqCcTab,
    sec: hqSecTab,
    acct: hqAhSub,
    rescue: hqRescTab,
    ems: hqEmsTab,
    mgmt: hqMgmtTab,
    prev: prevSub,
    insp: inspSub,
    civil: S.civ && S.civ.ui ? S.civ.ui.sub || 'ov' : 'ov',
  }[hqTab];
  return hqTab + ':' + sub;
}

/** 科室主管的立繪、建議與業務說明 @param {string} tab */
function hqChiefHTML(tab) {
  if (tab === 'sec') return secChiefHTML();
  const C = HQ_CHIEF[tab];
  if (!C) return '';
  // 分階段開放前由科長代理：先認識這一科在做什麼
  if (stageLocked(tab))
    return chiefBannerHTML(
      C.role,
      hqGreet() + '。這一科現在由我照原本的計畫代理，您先忙前面的事。等您接手的時候，我再把資料一份一份交給您。',
      C.duty,
      tab,
      { i: 0, n: 1 },
    );
  if (lineCtx().tr.hush && !chiefOff(tab)) return chiefBannerHTML(C.role, C.hush, C.duty, tab, { i: 0, n: 2 });
  // 指揮科長有自己的故事台詞，先說那一句
  const say = tab === 'cc' ? ccChiefSay() : '';
  const p = chiefPick(tab, say ? [...C.L.filter((l) => l.u), { u: 1, t: say }, ...C.L.filter((l) => !l.u)] : C.L);
  return chiefBannerHTML(C.role, (p.i || p.u ? '' : hqGreet() + '。') + p.t, C.duty, tab, p);
}

/** @param {string} role @param {string} txt @param {string} duty @param {string} k @param {{ go?: [string, string], i: number, n: number }} p */
const chiefBannerHTML = (role, txt, duty, k, p) =>
  portraitHqBannerHTML(role, esc(txt), (duty ? '<b>業務</b>：' + duty : '') + chiefFootHTML(k, p), { sz: 84 });

/** 業務分類負責人的立繪與說明 @param {string} role @param {string} [note] 這一頁的規則說明 */
function hqSubHeadHTML(role, note) {
  const p = chiefPick(role, HQ_SUB_LINES[role]);
  return portraitHqBannerHTML(role, esc(p.t), (note || '') + chiefFootHTML(role, p), { sz: 68 });
}
