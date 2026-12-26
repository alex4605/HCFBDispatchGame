// 保養廠自動排程：車況低於設定的門檻就自動排大修，不必逐輛按；同時限制送廠數量，避免整個轄區沒車可派
// 規則：有空車位才排、特殊日期間不排、經費留底線；分隊至少留一輛同型車在隊
// 分隊只有一輛的車種：該隊沒有其他車在廠，而且全市同型車送修不超過兩成，才輪流送（由鄰隊支援）
'use strict';
const DEPOT_AUTO_AT = { save: 30, std: 45, early: 60 };
const DEPOT_AUTO_N = { save: '省錢（車況 30）', std: '標準（車況 45）', early: '提早（車況 60）' };
const DEPOT_AUTO_KEEP = 500; // 自動排程不動用的經費底線（萬）
const DEPOT_AUTO_CITY = 0.2; // 單輛車種：全市同型車同時在廠上限
let DEPOT_AUTO_ACC = 0;

/** 自動排程設定（預設開啟、標準門檻、不自動汰換） */
function depotAutoCfg() {
  if (!S.depotAuto || typeof S.depotAuto !== 'object') S.depotAuto = { on: 1, lv: 'std', rep: 0, n: 0, day: S.day };
  const A = S.depotAuto;
  if (!DEPOT_AUTO_AT[A.lv]) A.lv = 'std';
  return A;
}

/** 保養廠還能收幾輛（施工加排隊最多為車位數的兩倍） */
function depotRoom() {
  let n = 0;
  for (const u of S.units) if (depotNeeds(u)) n++;
  return Math.max(0, depotBays() * 2 - n);
}

/** 這輛車現在送廠，轄區應變量夠不夠 */
function depotCanSpare(u) {
  let mate = 0,
    stOut = 0,
    city = 0,
    cityOut = 0;
  for (const x of S.units) {
    if (x.gone || !fleetCounted(x)) continue;
    const out = depotNeeds(x);
    if (x.si === u.si && out) stOut++;
    if (x.code !== u.code) continue;
    city++;
    if (out) cityOut++;
    else if (x !== u && x.si === u.si && x.st !== 'oos' && fleetCond(x) > FLEET_STOP_AT) mate++;
  }
  if (mate > 0) return true;
  return stOut === 0 && city > 1 && cityOut + 1 <= Math.max(1, Math.floor(city * DEPOT_AUTO_CITY));
}

/** 到了使用年限、大修已無效益的車 */
function depotWornOut() {
  const at = DEPOT_AUTO_AT[depotAutoCfg().lv];
  return S.units.filter((u) => fleetCounted(u) && fleetCond(u) < at && !fleetOvhInfo(u).ok);
}

/** 快要大修的車（車況離門檻不到 5 點）：輛數與估計費用，給會計室預告 */
function depotAutoSoon() {
  const A = depotAutoCfg(),
    at = DEPOT_AUTO_AT[A.lv] + 5;
  let n = 0,
    cost = 0;
  for (const u of S.units) {
    if (!fleetCounted(u) || u.rsv === 1 || fleetCond(u) >= at) continue;
    const I = fleetOvhInfo(u);
    if (!I.ok || !I.cost) continue;
    n++;
    cost += I.cost;
  }
  return { n, cost, on: !!A.on };
}

/** 每 5 秒：車況最差的先排，一次一輛 */
function depotAutoStep(dt) {
  DEPOT_AUTO_ACC += dt;
  if (DEPOT_AUTO_ACC < 5) return;
  DEPOT_AUTO_ACC = 0;
  const A = depotAutoCfg();
  if (!A.on || (S.sday && S.sday.cur) || TRAIN.inc) return;
  let out = 0;
  for (const u of S.units) if (depotNeeds(u)) out++;
  if (out >= depotBays()) return;
  const at = DEPOT_AUTO_AT[A.lv];
  const list = S.units
    .filter((u) => u.st === 'idle' && fleetCounted(u) && fleetCond(u) < at)
    .sort((a, b) => fleetCond(a) - fleetCond(b) || a.id - b.id);
  for (const u of list) {
    const I = fleetOvhInfo(u);
    const act = I.ok ? 'ovh' : A.rep ? 'replace' : '';
    if (!act) continue;
    const c = act === 'ovh' ? I.cost : fleetReplaceCost(u);
    if (S.money - c < DEPOT_AUTO_KEEP || !depotCanSpare(u)) continue;
    if (!fleetAct(act, u.id)) continue;
    if (A.day !== S.day) {
      A.day = S.day;
      A.n = 0;
    }
    A.n++;
    msg = '保養廠自動排程：' + msg;
    return;
  }
}

/** 設定：on／rep 切換、lv 門檻 */
function depotAutoSet(k) {
  const A = depotAutoCfg();
  if (k === 'on') A.on = A.on ? 0 : 1;
  else if (k === 'rep') A.rep = A.rep ? 0 : 1;
  else if (DEPOT_AUTO_AT[k]) A.lv = k;
}

/** 自動排程設定卡（保養廠分頁與災害搶救科共用） */
function depotAutoHTML() {
  const A = depotAutoCfg(),
    worn = depotWornOut().length;
  const b = (k, on, t) => '<button data-depotauto="' + k + '"' + (on ? ' class="on"' : '') + '>' + t + '</button>';
  return (
    '<div class="trlv"><div class="row" style="padding:0"><b>🗓️ 自動排程大修</b>' +
    b('on', A.on, A.on ? '開啟中' : '已關閉') +
    '</div><div class="sub">車況低於門檻就自動送大修，有空車位才排。分隊至少留一輛同型車；只有一輛的車種各隊輪流送。特殊日與經費低於 ' +
    fmtMoney(DEPOT_AUTO_KEEP) +
    ' 時暫停。</div><div class="row" style="justify-content:flex-start;gap:4px;padding:4px 0 0;flex-wrap:wrap">' +
    Object.keys(DEPOT_AUTO_AT)
      .map((k) => b(k, A.lv === k, DEPOT_AUTO_N[k]))
      .join('') +
    b('rep', A.rep, '大修無效的車自動汰換：' + (A.rep ? '開' : '關')) +
    '</div>' +
    (worn && !A.rep
      ? '<div class="note" style="margin-top:4px">有 ' + worn + ' 輛車大修已無效益，需要汰換新車。</div>'
      : '') +
    '</div>'
  );
}
