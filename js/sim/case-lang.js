// 語言不通的報案（外籍旅客、移工、新住民）：報案內容、線上通譯、到場溝通
'use strict';

// ── 語言不通的報案（外籍旅客、移工、新住民） ──
const LANG_P = 0.04; // 一般地區
const LANG_P_HOT = 0.15; // 機場、地標（觀光客多）
const LANG_P_IND = 0.08; // 工業區（移工多）
const LANG_INTERP_T = 15; // 三方通譯花掉的受理時間

/** 依地區挑語言：觀光區偏旅客語言，工業區偏移工語言 */
function cxLangPick(tour, mig) {
  const ws = LANG.map((L) => L.w * (tour && L.tour ? 3 : 1) * (mig && !L.tour ? 3 : 1));
  let r = rng() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < LANG.length; i++) if ((r -= ws[i]) < 0) return LANG[i];
  return LANG[0];
}

/** 成案時判定是否語言不通；救護案嚴重度先遮起來（聽不懂就不知道多嚴重） @param {any} inc @param {any} d @param {number} [langP] 指定機率（演唱會的外國遊客） */
function cxLangSpawn(inc, d, langP) {
  const pm = inc.pm;
  if (d.cls !== '救護' && d.cls !== '火警') return;
  if (d.police || d.call || d.stby || d.prank || d.ns || d.lmkOnly || inc.train || inc.sd) return;
  if (pm.ohca || pm.dead || pm.ns || KIND_SET.langSkip.has(inc.k)) return;
  const tour = inc.z === 'airport' || /^lmk/.test(inc.addrKind || '');
  const mig = inc.z === 'industry';
  if (rng() >= (langP !== undefined ? langP : tour ? LANG_P_HOT : mig ? LANG_P_IND : LANG_P)) return;
  const L = cxLangPick(tour || !!langP, mig);
  pm.lang = { k: L.k, who: pick(L.who) };
  if (d.cls === '救護' && pm.cc !== undefined) {
    pm.unk = 1;
    pm.alsH = pm.als ? 1 : 0;
    pm.als = false;
    inc.need = inc.need.map((g) => (g.k === 'ems' && g.als ? mkGroup('ems', g.n, 0, g.items) : g));
  }
}

/** 派遣員能自己問案的機率（英語、日語）：看士氣，沒心力時就直接轉通譯；席位 2 名以上比較容易有人會講 */
const LANG_SELF = { std: { en: 0.5 }, warm: { en: 0.85, ja: 0.45 } };
const LANG_SELF_MORE = 0.12;

/** 這通電話派遣員能不能自己講；依案件編號雜湊決定，不用模擬亂數 */
function langSelf(inc, L, m) {
  const p = (LANG_SELF[ccMoodTier(m)] || {})[L.k] || 0;
  return p > 0 && hrMoodRoll(hrMoodIncId(inc), 53) < p + (S.cc && S.cc.disp >= 2 ? LANG_SELF_MORE : 0);
}

const cxLangOf = (inc) => (inc.pm.lang ? LANG.find((L) => L.k === inc.pm.lang.k) : null);

/** 受理紀錄改成外語：只聽得懂手機定位，其餘要靠通譯 */
function caseXLog(inc, d) {
  const L = cxLangOf(inc);
  if (!L) return;
  const pm = inc.pm;
  pm.langLog = inc.log;
  const lines = d.cls === '火警' ? L.fire : L.ems;
  const out = [];
  const add = (w, s, f) => out.push(Object.assign({ w, s, t: out.length * 2.4 }, f || {}));
  add('台', '119 消防隊，請說您的位置和狀況。');
  add('民', pick(lines));
  add('台', '您好，請問您在哪裡？Where are you?');
  add('民', pick(lines));
  add('台', '（系統）報案手機定位：' + (inc.addrCue || inc.addr || '定位中'), { addrLine: 1 });
  const self = langSelf(inc, L);
  if (self && L.ask) add('台', '（' + L.n + '）' + L.ask[Math.floor(hrMoodRoll(hrMoodIncId(inc), 59) * L.ask.length)]);
  add('台', '報案人為' + pm.lang.who + '，講' + L.n + (self ? '，派遣員可直接問案。' : '，可轉接' + L.via + '。'));
  inc.log = out;
  if (self) langInterp(inc, true);
}

/** 轉接三方通譯：花一點受理時間，問出完整案情 */
function langInterp(inc, free) {
  const pm = inc && inc.pm;
  const L = pm && cxLangOf(inc);
  if (!L || pm.langOk) return null;
  pm.langOk = 1;
  if (!free) inc.left = Math.max(1, inc.left - LANG_INTERP_T);
  const T = Math.max(0.5, S.t - inc.t0);
  const push = (s) => inc.log.push({ w: '台', s, t: T });
  push(free ? '（派遣員直接以' + L.n + '問案，不必轉接通譯）' : '（轉接' + L.via + '）');
  for (const e of pm.langLog || []) if (e.w !== '台' && !e.addrLine) push((free ? '（問案）' : '（通譯）') + e.s);
  unkResolveCall(inc);
  const M = pm.cc !== undefined ? MED[pm.cc] : null;
  return (free ? L.n + '問案' : '三方通譯') + '完成' + (M ? '：' + M.n : '');
}

/** 到場：沒先通譯的，靠手勢與翻譯 App 了解；嚴重度到場才曉得 */
function cxLangReveal(inc, u) {
  const pm = inc.pm;
  const L = cxLangOf(inc);
  if (!L || pm.langOk || pm.langRev) return false;
  pm.langRev = 1;
  radio(inc, u.cs, '到達現場，當事人只能講' + L.n + '，以手勢與翻譯 App 溝通了解狀況。');
  return unkResolveScene(inc, u);
}
