// 車隊生命週期：車況（出勤磨耗＋自然老化）、每日維護費、故障送修、停駛、大修延役、汰換新車、報廢與備用車頂替
'use strict';

/** 每次出勤磨耗車況點數（依車種使用強度；救護車短程高頻，雲梯與特種車少出勤但車體精密） */
const FLEET_WEAR = {
  91: 1.0,
  95: 1.6,
  99: 1.4,
  11: 1.6,
  16: 1.4,
  57: 1.8,
  61: 1.8,
  21: 2.2,
  31: 2.4,
  41: 0.8,
  43: 1.2,
  51: 2.0,
  71: 1.6,
  75: 1.8,
  警: 0.6,
  機: 2.0,
  搜: 1.8,
  指: 1.6,
  艇: 1.5,
  履: 2.0,
};
const FLEET_AGE = 0.4; // 每日自然老化（備用車減半）
const FLEET_BREAK_AT = 50; // 車況低於此值開始可能出勤故障
const FLEET_STOP_AT = 10; // 車況低於此值強制停駛
const FLEET_MAINT_K = 0.0012; // 每日維護費＝車輛價值 × 0.12% ×（0.6＋磨耗比例）
const FLEET_OVH_BASE = 0.03; // 大修基本費：車價 3%
const FLEET_OVH_PER = 0.175; // 大修每恢復 100 點車況再加車價 17.5%
const FLEET_SERVICE = 8; // 例行保養恢復車況點數（上限 90）

/** 是否列入車隊管理（跨縣市支援、訓練、臨時與義消車輛不計） */
function fleetCounted(u) {
  return !!u && !u.ma && !u.temp && !u.trainee && !u.vol && !u.gone && !!CODE[u.code];
}

/** 舊存檔與開局車隊：依車號推算車齡與車況（不耗用亂數，維持確定性） */
function fleetEnsure() {
  for (const u of S.units) {
    if (!fleetCounted(u) || typeof u.cond === 'number') continue;
    const age = ((u.id * 37) % 41) * 3; // 0～120 天
    u.cond = Math.max(55, Math.round(100 - age * 0.3));
    u.born = S.day - age;
    u.runs = 0;
    u.ovh = 0;
  }
}

/** 新車：車況 100 */
function fleetInit(u) {
  u.cond = 100;
  u.born = S.day;
  u.runs = 0;
  u.ovh = 0;
}

const fleetCond = (u) => (typeof u.cond === 'number' ? u.cond : 100);

/** 可否派遣：備用車（未頂替）與停駛車不可出勤 */
function fleetCanRun(u) {
  if (!u) return false;
  if (u.rsv === 1) return false;
  return fleetCond(u) > FLEET_STOP_AT;
}

/** 車況等級 */
function fleetGrade(u) {
  const c = fleetCond(u);
  if (c <= FLEET_STOP_AT) return { n: '停駛', col: 'var(--red)' };
  if (c < 30) return { n: '老舊', col: 'var(--red)' };
  if (c < FLEET_BREAK_AT) return { n: '堪用', col: 'var(--amb)' };
  if (c < 75) return { n: '良好', col: 'var(--grn)' };
  return { n: '優良', col: 'var(--grn)' };
}

/** 出勤故障機率：車況 50 以下線性上升，車況 10 時約 5% */
function fleetBreakP(u) {
  if (vehOld(u)) return 0; // 老車發不動另外判定，會有遞補（js/sim/rescue-mode.js）
  const c = fleetCond(u);
  return c < FLEET_BREAK_AT ? ((FLEET_BREAK_AT - c) / (FLEET_BREAK_AT - FLEET_STOP_AT)) * 0.05 : 0;
}

/** 出勤前判定故障（僅車況低於門檻時擲骰）；故障則送修並回傳 true */
function fleetBreak(u) {
  const p = fleetBreakP(u);
  if (!p || rng() >= p) return false;
  const val = CODE[u.code].c || 300;
  const cost = vehOld(u) ? 0 : Math.max(3, Math.round(val * 0.02));
  S.money -= cost;
  if (cost) acctLog('maint', -cost);
  u.st = 'oos';
  u.oosT = fleetRepairT(u, 120);
  u.oosReason = '故障送修';
  u.cond = Math.max(0, fleetCond(u) - 2);
  msg =
    u.cs + ' 發動後故障無法出勤（車況 ' + Math.round(u.cond) + '），已拖往訓練中心保養廠（-' + fmtMoney(cost) + '）';
  return true;
}

/** 出勤磨耗 @param {any} u @param {number} [k] 倍率（火屬性的火場出勤較少，js/sim/trait.js） */
function fleetWear(u, k = 1) {
  if (!fleetCounted(u)) return;
  u.cond = Math.max(0, Math.round((fleetCond(u) - (FLEET_WEAR[u.code] || 1.5) * k) * 10) / 10);
  u.runs = (u.runs || 0) + 1;
}

/** 車況對出勤車禍風險的倍率 */
function fleetCrashMult(u) {
  const c = fleetCond(u);
  return c < 40 ? 1 + (40 - c) / 80 : 1;
}

/** 例行保養完成：恢復車況（上限 90，每次大修再降 10） */
function fleetService(u) {
  const cap = 90 - (u.ovh || 0) * 10;
  if (fleetCond(u) < cap) u.cond = Math.min(cap, fleetCond(u) + FLEET_SERVICE);
}

/** 單車每日維護費 */
function fleetMaintOf(u, m) {
  const val = vehTotalValue(u);
  // 同規格車越多，零件共用、技師熟手，保養費越低（js/sim/fleet-common.js）
  const com = fleetCommonFac(u, m).cost;
  // 老車多出來的保養費由市府專款負擔
  const cond = vehOld(u) ? Math.max(OLD_MAINT_COND, fleetCond(u)) : fleetCond(u);
  return val * FLEET_MAINT_K * (0.6 + (100 - cond) / 100) * (u.rsv === 1 ? 0.3 : 1) * com;
}

/** 全市車輛一天的例行維護費（不含大修） */
function fleetMaintAll() {
  const m = fleetCommonMap();
  return Math.round(S.units.reduce((a, u) => a + (fleetCounted(u) ? fleetMaintOf(u, m) : 0), 0));
}

/** 每日：自然老化、扣維護費 */
function fleetDaily() {
  fleetEnsure();
  let cost = 0;
  const cm = fleetCommonMap();
  for (const u of S.units) {
    if (!fleetCounted(u)) continue;
    u.cond = Math.max(0, Math.round((fleetCond(u) - FLEET_AGE * (u.rsv === 1 ? 0.5 : 1)) * 10) / 10);
    cost += fleetMaintOf(u, cm);
  }
  cost = Math.round(cost);
  if (cost > 0) {
    const paid = Math.min(cost, Math.max(0, Math.floor(S.money)));
    S.money -= paid;
    if (paid) acctLog('maint', -paid);
  }
  return cost;
}

let FLEET_ACC = 0;
/** 每秒：備用車自動頂替送修中的同型車，原車修復後退回備用 */
function fleetStep(dt) {
  FLEET_ACC += dt;
  if (FLEET_ACC < 1) return;
  FLEET_ACC = 0;
  for (const r of S.units) {
    if (!r.rsv || r.gone || r.st !== 'idle') continue;
    if (r.rsv === 1) {
      const p = S.units.find(
        (x) =>
          x !== r &&
          !x.rsv &&
          x.si === r.si &&
          x.code === r.code &&
          !x.gone &&
          (x.st === 'oos' || fleetCond(x) <= FLEET_STOP_AT) &&
          !S.units.some((y) => y.rsv === 2 && y.sub === x.id),
      );
      if (p) {
        r.rsv = 2;
        r.sub = p.id;
        hrDirty();
        msg = '備用車 ' + r.cs + ' 頂替送修中的 ' + p.cs + ' 恢復待命';
      }
    } else if (r.rsv === 2) {
      const p = findUnit(r.sub);
      if (!p || p.gone) {
        r.rsv = 0;
        r.sub = null;
      } else if (p.st !== 'oos' && fleetCond(p) > FLEET_STOP_AT) {
        r.rsv = 1;
        r.sub = null;
        hrDirty();
      }
    }
  }
}

/** 大修延役費用與恢復上限（每次大修可恢復的車況遞減） */
function fleetOvhInfo(u) {
  const cap = 85 - (u.ovh || 0) * 12;
  const base = CODE[u.code].c || 300;
  // 老車的大修由市府專款負擔
  const cost = vehOld(u)
    ? 0
    : Math.round(base * (FLEET_OVH_BASE + (Math.max(0, cap - fleetCond(u)) / 100) * FLEET_OVH_PER));
  return { cap, cost, ok: cap > fleetCond(u) + 5 };
}

/** 汰換新車費用（舊車殘值抵 15%，改裝設備移裝新車） */
function fleetReplaceCost(u) {
  return Math.round((CODE[u.code].c || 300) * 0.85);
}

/** 車隊管理動作 */
function fleetAct(act, id) {
  const u = findUnit(id);
  if (!u || !fleetCounted(u)) return false;
  if (rbHeld(u)) {
    msg = u.cs + ' 重建換車中，完工後才能處理';
    return false;
  }
  const busy = u.st !== 'idle' && !(u.st === 'oos' && u.oosReason !== '事故大修');
  if (busy && act !== 'scrap') {
    msg = u.cs + ' 執勤中，返隊後才能處理';
    return false;
  }
  // 廠內已滿就先不收，避免一次送太多、整個轄區沒車可派
  if ((act === 'ovh' || act === 'replace') && !depotNeeds(u) && depotRoom() <= 0) {
    msg = '保養廠已排滿，' + u.cs + ' 請等有空位再送（可開自動排程）';
    return false;
  }
  if (act === 'ovh') {
    const I = fleetOvhInfo(u);
    if (!I.ok) {
      msg = u.cs + ' 已多次大修，延役效益有限，建議汰換新車';
      return false;
    }
    if (S.money < I.cost) return false;
    S.money -= I.cost;
    if (I.cost) acctLog('ovh', -I.cost);
    u.cond = I.cap;
    u.ovh = (u.ovh || 0) + 1;
    u.st = 'oos';
    u.oosT = fleetRepairT(u, 240);
    u.oosReason = '大修延役';
    msg = u.cs + ' 送廠大修延役，車況恢復至 ' + I.cap + '（-' + fmtMoney(I.cost) + '）';
  } else if (act === 'replace') {
    const c = fleetReplaceCost(u);
    if (S.money < c) return false;
    S.money -= c;
    acctLog('veh', -c);
    fleetInit(u);
    if (vehOld(u)) vehApplyToUnit(u, Object.assign(vehCloneCfg(u.cfg), { body: { ...u.cfg.body, chassis: 1 } }));
    u.st = 'oos';
    u.oosT = 120;
    u.oosReason = '新車交車整備';
    msg = u.cs + ' 汰換新車，原車改裝設備移裝（-' + fmtMoney(c) + '）';
  } else if (act === 'rsv') {
    if (u.rsv) {
      u.rsv = 0;
      u.sub = null;
      msg = u.cs + ' 恢復現役';
    } else {
      u.rsv = 1;
      msg = u.cs + ' 轉為備用車：不排入派遣、不佔分隊人力，維護費減七成，同型車送修時自動頂替';
    }
    hrDirty();
  } else if (act === 'scrap') {
    if (u.st !== 'idle' && u.st !== 'oos') {
      msg = u.cs + ' 執勤中，返隊後才能報廢';
      return false;
    }
    const salvage = Math.round((CODE[u.code].c || 0) * 0.05);
    S.money += salvage;
    if (salvage) acctLog('veh', salvage);
    crewDown(u);
    scrapLotAdd(u, false);
    u.gone = 1;
    u.st = 'oos';
    u.oosReason = '報廢';
    u.rsv = 0;
    hrDirty();
    msg = u.cs + ' 辦理報廢，拖到訓練中心舊車停車場（殘值 +' + fmtMoney(salvage) + '）';
  } else return false;
  return true;
}

/** 等著再按一次的報廢車與期限（報廢不能復原，避免誤觸） */
const SCRAP_ARM = { id: 0, till: 0 };
const fleetScrapArmed = (u) => SCRAP_ARM.id === u.id && Date.now() < SCRAP_ARM.till;

/** 玩家按下車隊管理按鈕：報廢要在 6 秒內再按一次，其餘直接做 @param {string} act @param {number} id */
function fleetPress(act, id) {
  const u = findUnit(id);
  if (act === 'scrap' && u && (u.st === 'idle' || u.st === 'oos') && !rbHeld(u) && !fleetScrapArmed(u)) {
    SCRAP_ARM.id = id;
    SCRAP_ARM.till = Date.now() + 6000;
    msg = '報廢後不能復原。確定要報廢 ' + u.cs + '，再按一次';
    return false;
  }
  SCRAP_ARM.id = 0;
  return fleetAct(act, id);
}

/** 轉備用車與報廢按鈕（分隊頁面與保養廠共用） @param {any} u @param {string} [rec] 保養股長建議的動作 */
function fleetKeepBtns(u, rec) {
  const on = (k) => (rec === k ? ' class="on"' : ''),
    arm = fleetScrapArmed(u);
  return (
    '<button data-flt="rsv:' +
    u.id +
    '"' +
    on('rsv') +
    ' title="備用車不排入派遣、不佔人力，保養費減七成，同型車送修時自動頂替">' +
    (u.rsv ? '恢復現役' : '轉備用車') +
    '</button><button data-flt="scrap:' +
    u.id +
    '"' +
    (arm ? ' class="on"' : on('scrap')) +
    ' title="永久離開車隊，收回車價 5% 殘值，不能復原">' +
    (arm ? '再按一次報廢' : '報廢') +
    '</button>'
  );
}

/** 車況說明列（車輛詳情與車隊總覽共用） */
function fleetLineHTML(u) {
  const g = fleetGrade(u);
  return (
    '<span style="color:' +
    g.col +
    '">車況 <b class="mono">' +
    Math.round(fleetCond(u)) +
    '</b> ' +
    g.n +
    '</span> · 出勤 ' +
    (u.runs || 0) +
    ' 次 · 車齡 ' +
    Math.max(0, S.day - (u.born != null ? u.born : S.day)) +
    ' 天' +
    (u.ovh ? ' · 大修 ' + u.ovh + ' 次' : '') +
    vehOldTag(u) +
    (u.rsv === 1 ? ' · <b>備用車</b>' : u.rsv === 2 ? ' · <b>備用車頂替中</b>' : '')
  );
}

/** 車隊管理按鈕列；rec 是保養股長建議的動作，會標成主要按鈕 @param {any} u @param {string} [rec] */
function fleetBtnHTML(u, rec) {
  if (!fleetCounted(u)) return '';
  const on = (k) => (rec === k ? ' class="on"' : '');
  const I = fleetOvhInfo(u);
  const rc = fleetReplaceCost(u);
  return (
    (I.ok
      ? '<button data-flt="ovh:' +
        u.id +
        '"' +
        on('ovh') +
        (S.money < I.cost ? ' disabled' : '') +
        ' title="恢復車況至 ' +
        I.cap +
        '">大修延役 ' +
        fmtMoney(I.cost) +
        '</button>'
      : '') +
    '<button data-flt="replace:' +
    u.id +
    '"' +
    on('replace') +
    (S.money < rc ? ' disabled' : '') +
    '>汰換新車 ' +
    fmtMoney(rc) +
    '</button>' +
    fleetKeepBtns(u, rec)
  );
}

/** 保養廠：車隊車況總覽（車況最差的前 10 輛） @param {Set<number>} [skip] 已列在保養股長建議裡的車 */
function fleetSummaryHTML(skip) {
  fleetEnsure();
  const us = S.units.filter(fleetCounted);
  const sorted = us.slice().sort((a, b) => fleetCond(a) - fleetCond(b));
  let stop = 0,
    old = 0,
    rsv = 0;
  for (const u of us) {
    const c = fleetCond(u);
    if (c <= FLEET_STOP_AT) stop++;
    else if (c < FLEET_BREAK_AT) old++;
    if (u.rsv) rsv++;
  }
  let maint = 0,
    save = 0;
  const cm = fleetCommonMap();
  for (const u of us) {
    const m = fleetMaintOf(u, cm);
    maint += m;
    if (cm) save += m / fleetCommonFac(u, cm).cost - m;
  }
  let h =
    '<div class="shopg">車隊車況（汰換與延役）</div><div class="ems-skill"><div class="sub">全市 ' +
    us.length +
    ' 輛 · <b style="color:var(--red)">停駛 ' +
    stop +
    '</b> · <span style="color:var(--amb)">堪用以下 ' +
    old +
    '</span> · 備用車 ' +
    rsv +
    ' · 每日維護費約 <b class="mono">' +
    fmtMoney(Math.round(maint)) +
    '</b>' +
    (save >= 1
      ? ' · 同規格共用省下 <b class="mono" style="color:var(--grn)">' + fmtMoney(Math.round(save)) + '</b>'
      : '') +
    '</div>' +
    foldTip(
      'fltRule',
      '車況、大修、備用車與規格共通化的規則',
      '每次出勤與每日老化都會降低車況；低於 ' +
        FLEET_BREAK_AT +
        ' 時出勤可能故障、車禍風險上升，' +
        FLEET_STOP_AT +
        ' 以下強制停駛。大修可延役但效益遞減；備用車不排入派遣，同型車送修時自動頂替。<br>規格共通化：同車種同配件的車越多，零件共用、技師熟手，保養費最多省 30%、送修時間最多快 25%（4 輛同規格享一半折扣、16 輛享四分之三）。',
    ) +
    '</div>';
  h += '<div class="flt-list">';
  /** @type {string[]} */
  const rows = [];
  for (const u of sorted.filter((x) => !skip || !skip.has(x.id)).slice(0, 10))
    rows.push(
      '<div class="flt-row"><div><b class="mono">' +
        u.cs +
        '</b> <span class="sub">' +
        CODE[u.code].n +
        ' · ' +
        fleetLineHTML(u) +
        '</span></div><div class="row" style="justify-content:flex-start;gap:4px;padding:0;flex-wrap:wrap">' +
        fleetBtnHTML(u) +
        '</div></div>',
    );
  h += moreList('fltRows', rows, 4, '輛');
  return h + '</div>';
}
