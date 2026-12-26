// 經濟系統：每日公務預算撥入、高評鑑民間／廟宇／企業捐贈、車輛出勤事故與保險理賠
'use strict';

// ===== 一、每日公務預算（隨天數、分隊編制與評鑑浮動） =====
function econRepFactor(rep) {
  const r = rep == null ? 100 : Number(rep);
  // 上限 ×1.35（評鑑 170）：再高的政績不會自動變成更多日常預算，要靠特別預算提案去爭取
  if (r >= 100) return Math.min(1.35, 1 + (r - 100) * 0.005);
  return Math.max(0.55, 1 - (100 - r) * 0.009);
}

/** 議會核准倍率：市府預算分配須經議會審議 */
function econPolFactor() {
  const pol = S && S.hz && S.hz.rel ? S.hz.rel.pol : 50;
  return 0.8 + pol / 250;
}

/** 每日市府預算上限：基本 2500，分隊每多一個再加 50 @param {number} [nst] */
function econBudgetCap(nst) {
  const n = Math.max(0, ((nst != null ? nst : S.nst) | 0) - NST0);
  return ECON.dailyBudgetCap + n * (ECON.capPerSt || 0);
}

/** 每日分隊業務費：油料、水電、服裝與裝備汰換，隨分隊、車輛與人員增加 */
function econOps() {
  let veh = 0;
  for (const u of S.units) if (fleetCounted(u) && u.rsv !== 1) veh++;
  return Math.round((S.nst | 0) * ECON.opsSt + veh * ECON.opsVeh + hrTotals().staff * ECON.opsStaff);
}

/** 每日經常門：依分隊數，每個新年度（15 天）調升一次，最多算到第 10 年 @param {number} day @param {number} nst */
function econRecur(day, nst) {
  const yr = Math.min(9, Math.floor((Math.max(1, day | 0) - 1) / TERM_YR));
  return Math.round((ECON.recur + Math.max(0, (nst | 0) - NST0) * ECON.recurSt) * (1 + ECON.recurYr * yr));
}

function econDailyBudget(day, rep, nst) {
  const d = Math.max(1, day | 0);
  // 日常預算只隨年資小幅成長；要更多經費得拿出政績（評鑑、特別預算）或擴編分隊
  // 開辦期起點較高（380），讓評鑑普通的局長前期每天也有一點結餘；第 21 天後與原本一樣
  const rawBase = 380 + Math.min(d - 1, 20) * 4 + Math.max(0, d - 21);
  const base = Math.min(ECON.dailyBaseCap, rawBase);
  const extraSt = Math.max(0, ((nst != null ? nst : S.nst) | 0) - NST0);
  const stBonus = extraSt * ECON.stBonus;
  const repFac = econRepFactor(rep != null ? rep : S.rep);
  const civFac = civGlobalMetrics().budgetMul;
  // 議會審議：評鑑換算的預算還要過議會這關（議會關係 50 → ×1.0；0 → ×0.8；100 → ×1.2）
  const polFac = econPolFactor();
  // 年度預算：去年用多少、施政目標達成多少，今年就編多少（js/sim/term.js 年終考核決定）
  const yrFac = S && S.term && S.term.budMul > 0 ? S.term.budMul : 1;
  const rawGross = Math.round((base + stBonus) * repFac * civFac * polFac * yrFac);
  const cap = econBudgetCap(nst);
  const capped = rawGross > cap;
  // 經常門固定撥付；評鑑、議會、民力與年度考核只影響上面的政策預算
  const recur = econRecur(d, nst != null ? nst : S.nst);
  const gross = recur + (capped ? cap : rawGross);
  const ops = econOps();
  const cc = (S && S.cc) || { disp: 1, nurse: 0 };
  const extraDisp = Math.max(0, (cc.disp | 0) - 1);
  const nurse = cc.nurse | 0;
  const upkeep = extraDisp * ECON.ccDispUpkeep + nurse * ECON.ccNurseUpkeep;
  // 分隊廳舍維護與折舊：分隊越多，房子越多要修（保養廠擴建後的維護費也算在這裡）
  const bld = Math.max(0, S.nst | 0) * (ECON.bldUpkeep || 0) + depotUpkeep() + stnUpkeep();
  return {
    day: d,
    base,
    stBonus,
    repFac,
    civFac,
    polFac,
    yrFac,
    recur,
    gross,
    ops,
    cap,
    capped,
    upkeep,
    bld,
    net: gross - upkeep - bld - ops,
    nurse,
  };
}

/** 明天的撥款扣掉每天一定要付的錢還剩多少；訓練、大修與採購另計 @returns {{ b: any, ot: number, maint: number, burden: number, left: number }} */
function econFree() {
  const b = econDailyBudget(S.day + 1, S.rep, S.nst),
    ot = Math.round(hrOtLocal()),
    maint = fleetMaintAll(),
    burden = hrBurden();
  return { b, ot, maint, burden, left: b.net - ot - maint - burden };
}

function econDailyTick() {
  const b = econDailyBudget(S.day, S.rep, S.nst);
  S.money += b.gross;
  acctLog('budget', b.gross);
  let pausedCC = false,
    paidUpkeep = 0;
  if (b.upkeep > 0) {
    if (S.money >= b.upkeep) {
      S.money -= b.upkeep;
      paidUpkeep = b.upkeep;
      acctLog('upkeep', -b.upkeep);
    } else {
      S.cc.dispOn = 0;
      S.cc.nurseOn = 0;
      pausedCC = true;
    }
  }
  if (b.bld > 0) {
    S.money -= b.bld;
    acctLog('bld', -b.bld);
  }
  S.money -= b.ops;
  acctLog('ops', -b.ops);
  S.budgetLog = S.budgetLog || [];
  S.budgetLog.unshift({
    day: S.day,
    gross: b.gross,
    capped: b.capped ? 1 : 0,
    upkeep: paidUpkeep,
    net: b.gross - paidUpkeep - b.bld - b.ops,
    rep: Math.round(S.rep),
    repFac: +b.repFac.toFixed(2),
    civFac: +(b.civFac || 1).toFixed(2),
    polFac: +(b.polFac || 1).toFixed(2),
  });
  if (S.budgetLog.length > 10) S.budgetLog.length = 10;
  const gotDon = econTryDonate(false, true);
  const civNote = b.civFac && b.civFac !== 1 ? '·民力 ×' + b.civFac.toFixed(2) : '';
  const capNote = b.capped ? '·已達市府上限' : '';
  const yrNote = b.yrFac !== 1 ? '·年度預算 ×' + b.yrFac.toFixed(2) : '';
  msg =
    '第 ' +
    S.day +
    ' 天公務預算撥入 +' +
    fmtMoney(b.gross) +
    '（評鑑 ×' +
    b.repFac.toFixed(2) +
    civNote +
    yrNote +
    capNote +
    (b.upkeep ? (pausedCC ? '；經費不足，指揮中心自動輔助暫停' : '；扣指揮中心維護 -' + fmtMoney(b.upkeep)) : '') +
    (b.bld ? '；廳舍維護 -' + fmtMoney(b.bld) : '') +
    '；分隊業務費 -' +
    fmtMoney(b.ops) +
    '）' +
    (gotDon ? '｜秘書室收到新的民間捐贈意向！' : '');
}

// ===== 二、民間／廟宇／企業捐贈：頻率看民意、捐贈車種看評鑑（進入局本部「秘書室」排隊待辦） =====
const DONOR_TEMPLES = [
  { n: '鳳岡龍泉寺管理委員會', st: '鳳岡' },
  { n: '三榮三凰宮管理委員會', st: '苓和' },
  { n: '覆鼎山保安宮管理委員會', st: '鼎山' },
  { n: '旗洲天后宮慈善會', st: '旗洲' },
  { n: '左屯啟文堂公益基金', st: '左屯' },
  { n: '港都關帝廟管理委員會', st: '苓和' },
  { n: '林港廣澤廟管理委員會', st: '林港' },
  { n: '岡原壽福宮管理委員會', st: '岡原' },
  { n: '楠林天后宮管理委員會', st: '楠林' },
  { n: '旗峰天后宮信眾會', st: '旗峰' },
];
const DONOR_CORPS = [
  { n: '南部鋼鐵工業股份有限公司' },
  { n: '港都港區航運文教基金會' },
  { n: '南星半導體慈善基金會' },
  { n: '高科光電公益信託' },
  { n: '大港都石化安全協進會' },
  { n: '港都造船與海事公益協會' },
  { n: '南部精密製造企業聯誼會' },
  { n: '港都百貨流通集團基金會' },
];
const DONOR_CITIZENS = [
  { n: '陳姓市民紀念遺願捐贈' },
  { n: '林氏宗親公益紀念基金' },
  { n: '在地熱心企業主伉儷' },
  { n: '港市退休醫護公益聯盟' },
  { n: '民間緊急救護之友會' },
  { n: '港都善心市民聯名捐贈' },
];

function econDonationStations(code) {
  const out = [];
  for (let i = 0; i < S.nst; i++) {
    if (!SPOT[i]) continue;
    const kind = stnKind(i);
    if (code === '99' || code === '搜') {
      if (kind === 'usar') out.push(i);
      continue;
    }
    if (code === '機') {
      if (kind === 'air' || stnReg(SPOT[i])) out.push(i);
      continue;
    }
    if (kind === 'air') {
      if (code === '95' || code === '91' || code === '71') out.push(i);
      continue;
    }
    // 港務消防隊車輛由港務公司編列，不接受民間捐贈
    if (kind === 'port') continue;
    if (kind === 'usar') {
      if (['11', '16', '71', '43', '履', '41', '75'].includes(code)) out.push(i);
      continue;
    }
    out.push(i);
  }
  return out;
}

/** 捐贈觸發率看民意：市民與企業願不願意捐，看的是消防局在地方上的形象，不是評鑑分數 */
function econDonChance() {
  const p = pubGet();
  const base = p < 45 ? 0 : p < 55 ? 0.15 : p < 65 ? 0.3 : p < 75 ? 0.45 : p < 85 ? 0.6 : 0.74;
  const bonus = civGlobalMetrics().donBonus;
  if (base <= 0 && bonus <= 0.04) return 0;
  return Math.max(0, Math.min(0.92, base + bonus));
}

function econPickDonation(rep) {
  const r = rep == null ? 100 : Number(rep);
  // 依評鑑層級決定可觸發的捐贈類型與額度（台灣實務以救護車、警備／指揮車最常見，高評鑑漸增企業重車捐贈）
  const pool = [
    {
      w: 34,
      kind: 'mix',
      codes: ['91'],
      bMin: 380,
      bMax: 540,
      note: '感念消防救護人員辛勞，捐贈高頂救護車一輛（含基本救護配備預算）',
    },
    { w: 14, kind: 'mix', codes: ['41'], bMin: 310, bMax: 450, note: '捐贈消防指揮勤務車一輛，協助第一線災情指揮調度' },
    {
      w: 12,
      kind: 'mix',
      codes: ['43'],
      bMin: 270,
      bMax: 390,
      note: '捐贈四輪驅動越野警備車一輛，強化山區與偏鄉搶救機動性',
    },
    {
      w: 9,
      kind: 'citizen',
      codes: ['警'],
      bMin: 180,
      bMax: 280,
      note: '捐贈消防警備車一輛，支應日常災防查察與協勤作業',
    },
    {
      w: 8,
      kind: 'temple',
      codes: ['艇'],
      bMin: 95,
      bMax: 145,
      note: '信眾集資捐贈水域救生艇一艘，支援港區與溪流防汛搜救',
    },
  ];
  if (r >= 112) {
    pool.push(
      {
        w: 13,
        kind: 'corp',
        codes: ['16'],
        bMin: 800,
        bMax: 1080,
        note: '企業回饋地方消防安全，捐贈小型水箱幫浦車一輛（深入狹窄巷弄救災）',
      },
      {
        w: 12,
        kind: 'corp',
        codes: ['11'],
        bMin: 1100,
        bMax: 1520,
        note: '企業公益專案捐贈主力水箱消防車一輛，歡迎局本部依需求選配器材',
      },
      {
        w: 9,
        kind: 'corp',
        codes: ['履'],
        bMin: 520,
        bMax: 720,
        note: '科技企業捐贈無人消防機器人一台，降低高危火場消防員風險',
      },
      {
        w: 12,
        kind: 'mix',
        codes: ['91', '41', '43', '警', '艇', '履'],
        free: true,
        bMin: 460,
        bMax: 720,
        note: '指定作為消防車輛購置基金，車種與撥交分隊由局本部統籌規劃',
      },
    );
  }
  if (r >= 145) {
    pool.push(
      {
        w: 10,
        kind: 'corp',
        codes: ['71'],
        bMin: 1850,
        bMax: 2450,
        note: '企業聯合捐贈重型救助器材車一輛，強化車禍破拆與都會搜救能量',
      },
      {
        w: 9,
        kind: 'corp',
        codes: ['57'],
        bMin: 1600,
        bMax: 2150,
        note: '石化安全基金會捐贈泡沫 CAFS 消防車一輛，提升工業區滅火戰力',
      },
      {
        w: 8,
        kind: 'corp',
        codes: ['61'],
        bMin: 1300,
        bMax: 1700,
        note: '在地企業捐贈大容量水庫消防車一輛，強化偏鄉與工業區供水',
      },
      {
        w: 7,
        kind: 'corp',
        codes: ['95'],
        bMin: 1400,
        bMax: 1880,
        note: '醫療公益基金會捐贈大量傷病患救護巴士一輛，強化重大災難應變',
      },
      {
        w: 10,
        kind: 'corp',
        codes: ['11', '16', '57', '61', '71', '75', '91', '95', '41', '43', '履'],
        free: true,
        bMin: 1200,
        bMax: 2000,
        note: '年度重大消防救災捐贈專案，授權局本部在預算內自選車種、配備與駐地分隊',
      },
    );
  }
  if (r >= 175) {
    pool.push({
      w: 5,
      kind: 'corp',
      codes: ['21'],
      bMin: 3500,
      bMax: 4200,
      note: '指標企業感佩消防局卓越評鑑表現，特別捐贈高空雲梯消防車一輛！',
    });
  }
  let tw = 0;
  for (const x of pool) tw += x.w;
  let roll = rng() * tw,
    item = pool[0];
  for (const x of pool) {
    roll -= x.w;
    if (roll <= 0) {
      item = x;
      break;
    }
  }

  // 決定捐贈者身分
  let dKind = item.kind;
  if (dKind === 'mix') {
    const r2 = rng();
    dKind = r2 < 0.42 ? 'temple' : r2 < 0.74 ? 'citizen' : 'corp';
  }
  const src = dKind === 'temple' ? DONOR_TEMPLES : dKind === 'corp' ? DONOR_CORPS : DONOR_CITIZENS;
  const donorObj = pick(src);

  // 決定車種與分隊是由捐贈者指定或由局本部自選
  const isFree = !!item.free;
  const fixedCode = isFree ? null : item.codes[0];
  const allowCodes = item.codes.slice();
  const defCode = fixedCode || allowCodes[0];
  const allSts = econDonationStations(defCode),
    roomSts = allSts.filter((si) => !stnFull(si)),
    validSts = roomSts.length ? roomSts : allSts; // 有車位的分隊優先
  let fixedSt = null;
  // 廟宇與單車指定案有較高機率由捐贈方指定轄區分隊；企業大筆基金多由局本部決定
  const specStProb = isFree ? 0.15 : dKind === 'temple' ? 0.68 : dKind === 'citizen' ? 0.48 : 0.32;
  if (validSts.length && rng() < specStProb) {
    const pref = donorObj.st ? SPOT.findIndex((s) => s.n === donorObj.st) : -1;
    if (pref >= 0 && validSts.includes(pref)) fixedSt = pref;
    else fixedSt = pick(validSts);
  }
  const pickSt = fixedSt != null ? fixedSt : validSts[0] || 0;
  // 捐贈方參考局內車隊的平均造價：車隊配得越好，捐的車也得跟上規格
  const prem = econFleetPremium();
  const budget = Math.round(((item.bMin + rng() * (item.bMax - item.bMin)) * prem) / 10) * 10;
  const kindLbl = dKind === 'temple' ? '廟宇善信' : dKind === 'corp' ? '企業公益' : '熱心民眾';
  return {
    id: uid++,
    day: S.day,
    donor: donorObj.n,
    kind: dKind,
    kindLbl,
    note: item.note,
    budget,
    fixedCode,
    fixedSt,
    allowCodes,
    pickCode: defCode,
    pickSt,
  };
}

function econTryDonate(force, isDaily) {
  S.donations = S.donations || [];
  if (S.donations.length >= 8) return false;
  if (!force) {
    const ch = econDonChance() * (isDaily ? 1 : 0.36);
    if (rng() >= ch) return false;
  }
  // 約三成來函捐的是裝備或耗材（donate-gear.js），總次數不變
  const don = !force && rng() < DON_GEAR_P ? donGearPick() : econPickDonation(S.rep);
  S.donations.push(don);
  if (!isDaily) {
    msg =
      '秘書室通報：' + don.donor + ' 表達捐贈意向（預算 ' + fmtMoney(don.budget) + '），請至局本部「秘書室」排程辦理';
  }
  return don;
}

function econFinalizeDonation(donId, code, si, cfg) {
  S.donations = S.donations || [];
  const idx = S.donations.findIndex((d) => d.id === donId);
  if (idx < 0) return { ok: false, err: '找不到該筆捐贈案件' };
  const don = S.donations[idx];
  if (don.fixedCode && code !== don.fixedCode) return { ok: false, err: '捐贈方已指定車種為 ' + CODE[don.fixedCode].n };
  if (!don.allowCodes.includes(code)) return { ok: false, err: '該車種不在本次捐贈專案允許範圍內' };
  const sts = econDonationStations(code);
  if (don.fixedSt != null && si !== don.fixedSt) return { ok: false, err: '捐贈方已指定撥交分隊' };
  if (!sts.includes(si)) return { ok: false, err: '所選分隊無法配置此車種' };
  if (stnFull(si)) return { ok: false, err: stnFullWhy(si) + '，請先移撥車輛' };
  const ev = vehEval(code, cfg);
  if (!ev || !ev.valid) return { ok: false, err: '車輛配置未通過載重／電力／器材櫃檢查' };
  const baseCost = CODE[code].c;
  const upgCost = vehExtraValue(code, ev);
  const totCost = baseCost + upgCost;
  const copay = Math.max(0, totCost - don.budget),
    rem = Math.max(0, don.budget - totCost);
  if (S.money < copay) return { ok: false, err: '局庫自籌補貼經費不足（需補貼 ' + fmtMoney(copay) + '）' };
  if (copay > 0) {
    S.money -= copay;
    acctLog('don', -copay);
  }
  const u = addU(si, code, false);
  vehApplyToUnit(u, cfg);
  u.donor = don.donor;
  const kept = lgRemTake(rem);
  S.donations.splice(idx, 1);
  S.donDone = S.donDone || [];
  const stLbl = ST_FULL[SPOT[si].n] || SPOT[si].n + '分隊';
  S.donDone.unshift({
    day: S.day,
    donor: don.donor,
    kindLbl: don.kindLbl,
    cs: u.cs,
    code,
    st: stLbl,
    budget: don.budget,
    totCost,
    copay,
    kept,
  });
  if (S.donDone.length > 20) S.donDone.length = 20;
  msg =
    '受贈交車完成：' +
    don.donor +
    ' 捐贈 ' +
    u.cs +
    '（' +
    CODE[code].n +
    '）撥交 ' +
    stLbl +
    (copay > 0 ? '，超出預算部分由局庫自籌 ' + fmtMoney(copay) : '，全額由捐贈預算支應') +
    (kept ? '，餘款 ' + fmtMoney(kept) + ' 轉入後勤專款' : '') +
    '！';
  hrMoraleEv(1.5, '民間捐贈新車');
  return { ok: true, unit: u, copay, totCost };
}

function econRejectDonation(donId) {
  S.donations = S.donations || [];
  const idx = S.donations.findIndex((d) => d.id === donId);
  if (idx < 0) return false;
  const don = S.donations[idx];
  S.donations.splice(idx, 1);
  msg = '已由秘書室函復婉謝「' + don.donor + '」本次捐贈意向';
  return true;
}

// ===== 三、車輛出勤交通事故、安全輔助減險與變動保險理賠 =====
function econStepCrash(u, dt) {
  if (!u || u.ma || u.trainee || u.gone || !u.path || !u.path.length) return false;
  if (isBoat(u.code) || u.code === '履' || stnKind(u.si) === 'air') return false;
  if (TRAIN.inc) return false;
  if ((S.crashCd || 0) > 0) return false;
  const hot = u.st === 'go' || u.st === 'tx' || u.st === 'dgo';
  const warm = u.st === 'back' || u.st === 'fill';
  if (!hot && !warm) return false;
  const cm =
    (u.vstats && u.vstats.crashMult != null ? u.vstats.crashMult : 1) *
    sdayCrashFactor(u) *
    trafficCrashFactor(u) *
    hrCrashMult() *
    certCrashMult() *
    fleetCrashMult(u);
  const baseRate = hot ? 0.000072 : 0.000034;
  if (rng() < baseRate * cm * dt) {
    econTriggerCrash(u);
    return true;
  }
  return false;
}

function econTriggerCrash(u) {
  S.crashCd = 210;
  const sevMult = u.vstats && u.vstats.crashSevMult != null ? u.vstats.crashSevMult : 1;
  const severe = rng() < 0.22 * sevMult;
  const val = vehTotalValue(u);
  // 4 種現實理賠結果（反映對方有無保險、財力與是否出險）
  const r = rng();
  let comp, tier;
  if (r < 0.22) {
    tier = '保險足額理賠';
    comp = severe ? Math.round(val * (0.72 + rng() * 0.16)) : Math.max(10, Math.round(val * (0.06 + rng() * 0.05)));
  } else if (r < 0.6) {
    tier = '保險折舊部分理賠';
    comp = severe ? Math.round(val * (0.36 + rng() * 0.18)) : Math.max(5, Math.round(val * (0.03 + rng() * 0.03)));
  } else if (r < 0.88) {
    tier = '肇事方資力有限・少額和解';
    comp = severe ? Math.round(val * (0.1 + rng() * 0.12)) : Math.max(4, Math.round(val * (0.01 + rng() * 0.015)));
  } else {
    tier = '對方無保無資力／不予出險';
    comp = 0;
  }

  // 安全釋放該車原本執行中的案件或公務，避免流程卡死
  caseXCrash(u, severe);
  if (u.inc != null) {
    const ic = findInc(u.inc);
    if (ic) {
      if (u.st === 'tx') {
        radio(ic, u.cs, '後送途中發生交通事故，病患無大礙，已由鄰近救護車接駁送醫，本車退出勤務。');
        if (ic.ph >= ic.phs.length - 2 && !onScene(ic).some((x) => x !== u && isAmb(x))) ic.work = ic.dur;
      } else {
        radio(
          ic,
          u.cs,
          severe
            ? '出勤途中發生重大交通事故，車輛全毀報廢（無人員重傷），請立即改派其他車輛支援！'
            : '出勤途中發生交通事故，車輛受損無法行駛，請改派支援！',
        );
      }
    }
    u.inc = null;
    u.load = 0;
  }
  if (u.duty != null) {
    const dy = S.duties.find((x) => x.id === u.duty);
    if (dy && dy.unit === u.id) {
      dy.unit = null;
      dy.run = 0;
      dy.left = Math.max(dy.left, 45);
    }
    u.duty = null;
  }
  u.back = null;
  u.path = [];
  u.turn = 0;
  u.wait = 0;
  u.clean = 0;
  crewDown(u);

  if (severe) {
    u.gone = 1;
    u.st = 'oos';
    u.oosReason = '事故報廢';
  } else {
    u.st = 'oos';
    u.oosT = 180 + Math.round(rng() * 120);
    u.oosT = fleetRepairT(u, u.oosT);
    u.oosReason = '事故大修';
    if (SPOT[u.si] && SPOT[u.si].x) {
      u.x = SPOT[u.si].x[0];
      u.y = SPOT[u.si].x[1];
    }
  }

  if (comp > 0) {
    S.money += comp;
    acctLog('ins', comp);
  }
  const rec = { day: S.day, cs: u.cs, code: u.code, st: stName(u), severe, comp, tier, val };
  S.crashLog = S.crashLog || [];
  S.crashLog.unshift(rec);
  if (S.crashLog.length > 15) S.crashLog.length = 15;

  msg =
    '⚠ 出勤車禍：' +
    u.cs +
    '（' +
    CODE[u.code].n +
    '）' +
    (severe ? '嚴重受損報廢！' : '受損報停大修（' + Math.ceil(u.oosT) + ' 秒）') +
    '｜' +
    tier +
    (comp > 0 ? '，獲補償 +' + fmtMoney(comp) : '，未獲補償（0萬）');
  return rec;
}
