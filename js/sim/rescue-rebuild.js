// 臨危受命：分隊重建（docs/PLAN-rescue-mode.md 第五節）
// 每 3 天 1 個重建額度，一次決定一整隊；勤指中心也算一個地點。施工 2 天，老車分兩批換，施工中留一半車出勤
// 進度以天計（換日時結算）；不使用亂數
'use strict';

const RB_DAYS = 2; // 施工天數
const RB_FIRST = 4; // 開局額度
const RB_EVERY = 3; // 每幾天撥 1 個額度
const RB_NEED = 17; // 重建地點總數：開局 16 個分隊＋勤指中心，額度撥到夠用為止
const RB_CC = -1; // 勤指中心的地點編號
const RB_WHY = '重建換車';
const RB_CITY = ['苓和', '前津']; // 市中心分隊
const RB_DOWN = { pub: 45, mor: 20 }; // 重建前：民意靠平日表現只回得到這裡、士氣目標的減幅

/**
 * done：地點 → 完工日；on：施工中（b 為兩批車的 id）；late：已完工但車還在外面、返隊後才換；cc5：第 5 天的勤指目標有沒有達成
 */
function rbEnsure() {
  if (!S.rb) S.rb = { done: {}, on: [], late: [], cc5: null };
  return S.rb;
}
const rbDoneN = () => Object.keys(rbEnsure().done).length;
/** 完成重建的分隊數（不含勤指中心） */
const rbStnN = () => rbDoneN() - (rbEnsure().done[RB_CC] ? 1 : 0);
/** 到第 day 天為止撥下的額度 */
const rbEarned = (day) => Math.min(RB_NEED, RB_FIRST + Math.floor((day - 1) / RB_EVERY));
const rbLeft = () => Math.max(0, rbEarned(S.day) - rbDoneN() - rbEnsure().on.length);
/** 下一個額度哪天撥（撥完了回傳 0） */
const rbNextDay = () => (rbEarned(S.day) >= RB_NEED ? 0 : (Math.floor((S.day - 1) / RB_EVERY) + 1) * RB_EVERY + 1);

/** 地點狀況：'' 不需要重建（其他模式、後來新設的分隊）、old 待重建、on 施工中、done 完成 */
function rbState(si) {
  if (!legacyRescue() || (si !== RB_CC && !(si >= 0 && si < NST0))) return '';
  const R = rbEnsure();
  return R.done[si] ? 'done' : R.on.some((o) => o.si === si) ? 'on' : 'old';
}
/** 整體重建進度 0～1（其他模式一律為 1） */
const rbProg = () => (legacyRescue() ? Math.min(1, rbDoneN() / RB_NEED) : 1);
/** 平日表現能把民意拉到多高：重建越多，市民越相信真的有改 */
const rbPubTop = () => RB_DOWN.pub + (100 - RB_DOWN.pub) * rbProg();
/** 老車多、廳舍破：士氣目標的減幅 */
const rbMorDown = () => Math.round(RB_DOWN.mor * (1 - rbProg()));

/** 開工：回傳錯誤訊息或空字串 */
function rbStart(si) {
  if (rbState(si) !== 'old') return '這裡不需要重建';
  if (rbLeft() <= 0) return '重建額度用完了，第 ' + rbNextDay() + ' 天再撥 1 個';
  /** @type {number[][]} */
  const b = [[], []];
  if (si !== RB_CC)
    // 同車種平均分到兩批，每一種車都盡量留一輛
    S.units
      .filter((u) => u.si === si && !u.gone && vehOld(u))
      .sort((a, c) => (a.code < c.code ? -1 : a.code > c.code ? 1 : a.id - c.id))
      .forEach((u, i) => b[i % 2].push(u.id));
  rbEnsure().on.push({ si, d0: S.day, b });
  rbStep();
  return '';
}

/** 重建中、這一批該停下來換的車 */
const rbHeld = (u) => u.st === 'oos' && u.oosReason === RB_WHY;

/** 舊車換成 Lv.1 新車，改裝設備移裝 */
function rbSwap(u) {
  for (const k of ['cfg', 'refitCfg'])
    if (u[k] && u[k].body.chassis === 0) {
      const c = vehCloneCfg(u[k]);
      c.body.chassis = 1;
      if (k === 'cfg') vehApplyToUnit(u, c);
      else u.refitCfg = c;
    }
  fleetInit(u);
  if (rbHeld(u) || depotNeeds(u)) {
    u.st = 'idle';
    u.oosT = 0;
    u.oosReason = '';
  }
  hrDirty();
}
/** 換一批：還在外面的等返隊再換 */
function rbSwapAll(ids) {
  for (const id of ids) {
    const u = findUnit(id);
    if (!u || u.gone) continue;
    if (u.st === 'idle' || u.st === 'oos') rbSwap(u);
    else rbEnsure().late.push(id);
  }
}

/** 每步：這一批的車返隊後停下來；晚回來的車換成新車 */
function rbStep() {
  const R = S.rb;
  if (!R) return;
  for (const o of R.on)
    for (const id of o.b[S.day > o.d0 ? 1 : 0]) {
      const u = findUnit(id);
      if (!u || u.gone || u.st !== 'idle') continue;
      u.st = 'oos';
      u.oosT = 0;
      u.oosReason = RB_WHY;
      hrDirty();
    }
  if (R.late.length)
    R.late = R.late.filter((id) => {
      const u = findUnit(id);
      if (!u || u.gone) return false;
      if (u.st !== 'idle') return true;
      rbSwap(u);
      return false;
    });
}

/** 換日：第一批換好、輪第二批；期滿完工 */
function rbDaily() {
  if (!legacyRescue()) return;
  const R = rbEnsure();
  const fin = R.on.filter((o) => S.day >= o.d0 + RB_DAYS);
  for (const o of R.on)
    if (fin.includes(o)) rbSwapAll(o.b[1]);
    else if (S.day === o.d0 + 1) rbSwapAll(o.b[0]);
  R.on = R.on.filter((o) => !fin.includes(o));
  for (const o of fin) rbFinish(o.si);
  if (R.cc5 === null && S.day > 5) R.cc5 = rbCcOk() ? 1 : 0;
}

/** 勤指中心已換新系統，或派遣員補到 2 席 */
const rbCcOk = () => !!rbEnsure().done[RB_CC] || (S.cc.disp | 0) >= 2;

function rbFinish(si) {
  const R = rbEnsure();
  R.done[si] = S.day;
  pubAdd(1.5, '分隊重建');
  polAdd(1.5);
  const rel = hazEnsure().rel;
  rel.med = Math.min(100, rel.med + 1);
  hrMoraleEv(3, '重建完工');
  if (si === RB_CC) {
    delete S.cc.old;
    councilNote('勤指中心換新完成', '每派出一件的佔席時間回到正常', 'good');
  } else
    councilNote(
      stnName(si) + '重建完成',
      rbStnN() >= NST0
        ? '「' + stnName(si) + '回報，全隊車輛測試正常。」全市 ' + NST0 + ' 個分隊都重建完成了'
        : '「' + stnName(si) + '回報，全隊車輛測試正常。」已完成 ' + rbStnN() + ' / ' + NST0 + ' 個分隊',
      'good',
    );
}

/** 選分隊用的判斷依據：最近 7 天的轄區案量與平均到場秒數、轄區內的大型場所數（專責分隊沒有固定轄區，fix 為真） */
function rbInfo(si) {
  const rs = kpiEnsure().rec.filter((r) => r.h === si && r.d > S.day - 7),
    ar = rs.filter((r) => r.a >= 0);
  return {
    fix: !!SFIX[SPOT[si].n],
    n: rs.length,
    avg: ar.length ? Math.round(ar.reduce((s, r) => s + r.a, 0) / ar.length) : 0,
    ven: venues().filter((m) => kpiHome(m.x0, m.y0) === si).length,
  };
}

/** 第一任前三個年度的目標改為重建目標（第 15、30、45 天考核） */
const RB_GOALS = [
  ['rbcc', 'rbstn', 'rbcity'],
  ['rbstn', 'rbpub', 'lodd'],
  ['rbstn', 'mor', 'lodd'],
];
const rbGoals = (T) => (legacyRescue() && T.n === 1 && RB_GOALS[T.yr - 1]) || null;
Object.assign(TERM_GOALS, {
  rbcc: {
    rb: 1,
    n: '第 5 天前勤指中心換新或補到 2 席',
    t: () => 1,
    v: () => {
      const c = rbEnsure().cc5;
      return c === null ? (rbCcOk() ? 1 : 0) : c;
    },
    fmt: (x) => (x ? '完成' : '未完成'),
  },
  rbstn: { rb: 1, n: '分隊重建', t: (yr) => [6, 11, 16][yr - 1] || 16, v: () => rbStnN(), fmt: (x) => x + ' 隊' },
  rbcity: {
    rb: 1,
    n: '市中心（苓和、前津）重建',
    t: () => RB_CITY.length,
    v: () => RB_CITY.filter((n) => rbState(SPOT.findIndex((s) => s.n === n)) === 'done').length,
    fmt: (x) => x + ' 隊',
  },
  rbpub: { rb: 1, n: '民意回到 60', t: () => 60, v: () => pubGet(), fmt: (x) => String(Math.round(x)) },
});
