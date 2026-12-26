// 人事系統：分隊編制員額、現員、勤休制度（輪休模式 × 勤中作息）、士氣、超勤加班費、召回與新進人員訓練
// 基本薪資由市府人事預算支應（不從局內經費扣），局內經費只負擔超勤加班費、召回加班與新進訓練。
// 本模組不呼叫 rng()：請假、離職皆以確定性比例與小數累積計算，維持固定種子可重現。
'use strict';

/** 各車種出勤佔用人數（救護車依 ALS／BLS 編組另計） */
const HR_SEATS = {
  11: 4,
  16: 3,
  21: 2,
  31: 2,
  41: 2,
  43: 2,
  51: 3,
  57: 3,
  61: 2,
  71: 4,
  75: 2,
  99: 3,
  艇: 2,
  履: 1,
  警: 2,
  機: 3,
  搜: 6,
  指: 3,
};
/** 輪休模式：當班比例 */
const HR_ROT = {
  d1: { n: '勤一休一', r: 1 / 2, mor: 0, d: '上一天班休一天，當班人力約一半，負擔較輕' },
  d2: {
    n: '勤二休一',
    r: 2 / 3,
    mor: -6,
    d: '上兩天班休一天，當班人力約三分之二；連續兩天在隊、顧不了家，超勤時數與疲勞大增',
  },
};
/** 勤中作息：24 小時勤務日內的勤務／休息時數 */
const HR_REST = {
  4: {
    n: '20/4',
    d: '勤務 20 小時、休息 4 小時，實務常態：隨時可出勤的人最多，超勤領得滿、隊員最開心；局內超勤費最高，帳面超勤時數也多',
  },
  8: {
    n: '16/8',
    d: '勤務 16 小時、休息 8 小時：每日當班人力合乎法規，但同時上班的人少、超勤領不滿；局內省錢，對議會也好交代',
  },
};
/** 超勤加班費政策 */
const HR_OT = {
  full: { n: '全額給付', pay: 1, mor: 0, rep: 1, leave: 0, d: '依實際超勤時數全額發給，隊員領得到超勤收入' },
  cap: { n: '設定上限', pay: 0.6, mor: -2, rep: 0.6, leave: 0, d: '超過上限時數不給付：省 40% 經費，超勤收入縮水' },
  comp: {
    n: '改發補休',
    pay: 0,
    mor: 0,
    rep: 0.5,
    leave: 0.06,
    d: '不發加班費改給補休：零經費、帳面超勤時數減半，但隊員少了超勤收入，請假人數 +6%',
  },
};
const HR_OT_RATE = 0.07; // 超勤每人每小時（萬元，含勞健保與退撫提撥）
// 制度內超勤費由市府人事預算分擔的比例（局內只付其餘部分；召回加班全由局內負擔）
const HR_OT_SUB = 0.4;
// 一年壓縮成 15 天，遊戲一天約是實際 24 天：局內每天付 3 天份的制度內超勤費，其餘由市府人事預算吸收
const HR_OT_DAYS = 3;
// 下次可以再提醒「經費快見底，可改超勤發放方式」的日子（不存檔：重新載入後最多多提醒一次）
let hrOtTipDay = 0;
/** 局內每日負擔的制度內超勤費（萬元） @param {string} [mode] 超勤發放方式，預設目前設定 @param {number} [staff] 人數，預設全局 */
function hrOtLocal(mode, staff) {
  const H = hrEnsure();
  const o = HR_OT[mode || H.ot] || HR_OT.full;
  const n = staff != null ? staff : hrTotals().staff;
  return n * hrOtPerDay() * HR_OT_RATE * HR_OT_DAYS * o.pay * (1 - HR_OT_SUB);
}
const HR_STAFF_DAY = 1.2; // 超出市府人事補助基準的員額：每人每日局內負擔（裝備、保險、訓練攤提，萬元）
const HR_DELAY_WAKE = 2; // 動用勤中休息人員：喚醒著裝延遲（秒）
const HR_DELAY_RECALL = 12; // 停休命令返隊人員：補位出勤延遲（秒）
const HR_MCI_RECALL = 0.25; // 重大災害電話召回：休假人員可補位的比例
const HR_OT_WANT = 30; // 隊員理想的每週超勤時數：領滿超勤又不至於過勞
const HR_FAT_WK = 70; // 每週勤務超過此時數開始累積疲勞（勤一休一 20/4 恰好 70 小時，為實務常態）
const HR_OT_FULL_MOR = 4; // 超勤領滿的士氣加成
const HR_STOP_MOR = 6; // 停休命令期間士氣壓力
const HR_USAR_X = [0, 6, 12, 18]; // 特搜擴編等級：由一般分隊轉調人數
const HR_NAP_DAYS = 10; // NAP 特搜訓練天數
const HR_NAP_COST = 24; // 每名轉調特搜人員訓練費（萬元）
const HR_AUTH_K = 2.2; // 滿編：分隊車輛座位數 × 2.2（兩班輪替＋請假預備）
// 實際核定編制只有滿編的一部分（見 docs/lore.md 缺人螺旋）：市區 2/3、鄉間 1/2，當班人力開不滿所有車，靠分隊火警編組決定先出哪台
const HR_AUTH_URBAN = 2 / 3;
const HR_AUTH_RURAL = 1 / 2;
const HR_TRAIN_DAYS = 4; // 新進人員消防學校受訓天數
const HR_HIRE_COST = 6; // 每名新進人員訓練費（萬元）
const HR_COUNCIL_DAYS = 7; // 議會員額審議週期（天）
/** 員額提案：送議會審議的增員額度 */
const HR_REQ = {
  none: { n: '不提案', d: '本期不送增員案，議會關係不受影響' },
  need: { n: '依車輛需求', d: '只請增新購車輛所需員額，議會照關係比例核准' },
  plus: { n: '擴大增員', d: '另請增全市編制 3% 預備人力；擴編有爭議，議會關係 -3' },
};
/** EMT-P 比例政策（緊急救護科）：目標為現員中 EMT-P 所佔比例；0 為維持現況不再招考；EMT-P 為另行特考招募，不抽調現有人力 */
const HR_EMTP = {
  keep: { n: '維持現況', r: 0, d: '不再招考，現有 EMT-P 維持；人員離職後不補' },
  p10: { n: '一成', r: 0.1, d: '各分隊 EMT-P 達現員 10%' },
  p15: { n: '一成五', r: 0.15, d: '各分隊 EMT-P 達現員 15%，ALS 量能明顯提升' },
  p25: { n: '兩成五', r: 0.25, d: '各分隊 EMT-P 達現員 25%：接近全時段 ALS，養成與加給負擔最重' },
};
const HR_EMTP_COST = 40; // EMT-P 每名養成訓練費（萬元，含 1296 小時課程與實習）
const HR_EMTP_HRS = 1296; // EMT-P 實際訓練時數（遊戲內壓縮為 HR_EMTP_DAYS 天）
const HR_EMTP_DAYS = 10; // EMT-P 特考錄取到職天數
const HR_EMTP_SEATS = 3; // 每日特考錄取名額
const HR_EMTP_PAY = 0.2; // EMT-P 專業加給（每人每日，萬元）

/** @type {number[] | null} 各分隊出勤中佔用人數快取（每 tick 與每次編組變動時重算） */
let HR_DEP = null;

/** 是否計入本市分隊人力（跨縣市支援、訓練、臨時、義消車輛不計） */
function hrCounted(u) {
  return (
    !!u &&
    !u.ma &&
    !u.temp &&
    !u.trainee &&
    !u.vol &&
    !u.gone &&
    u.rsv !== 1 &&
    typeof u.si === 'number' &&
    u.si >= 0 &&
    !hrPortSi(u.si)
  );
}
/** 港務消防隊：港務公司獨立招考，人員不佔本局編制，不受輪休與調派影響 @param {number} si */
function hrPortSi(si) {
  return stnKind(si) === 'port';
}

/** 出勤所需人數：救護車依編組模式（ALS 三人、大傷巴士多一人），其餘依車種 */
function hrNeed(u, als) {
  if (isAmb(u)) return (als ? 3 : 2) + (u.code === '95' ? 1 : 0);
  return HR_SEATS[u.code] || 2;
}

/** 出勤中車輛實際佔用人數 */
function hrSeatsOf(u) {
  // 公務勤務（檢查、宣導、演練）出車同樣佔用分隊人力
  if (!u.crew) return u.duty ? HR_SEATS[u.code] || 2 : 0;
  // 鳳凰志工、消防役男隨車不佔隊員人力
  if (isAmb(u)) return Math.max(0, u.crew - (u.volEms ? 1 : 0) - (u.sub ? 1 : 0));
  return HR_SEATS[u.code] || 2;
}

/** 分隊車輛滿編座位數（開局與新設分隊推算編制用） */
function hrStationSeats(si) {
  let n = 0;
  for (const u of S.units) if (hrCounted(u) && u.si === si) n += hrNeed(u, false);
  return n;
}

/** 確保人事狀態存在；舊存檔或新設分隊自動依車隊推算編制並補滿 */
function hrEnsure() {
  if (!S.hr || typeof S.hr !== 'object') {
    S.hr = {
      rot: 'd1',
      rest: 4,
      ot: 'full',
      morale: 70,
      st: [],
      pipe: [],
      attrAcc: 0,
      recallH: 0,
      short: 0,
      log: [],
      req: 'need',
      cLog: [],
      emtp: 'keep',
      tpPipe: [],
      stop: 0,
      stopFor: 0,
      usarX: 0,
      napPipe: [],
      usarN: 0,
      base: 0,
      ev: 0,
      evLog: [],
    };
  }
  const H = S.hr;
  if (!Array.isArray(H.st)) H.st = [];
  if (!Array.isArray(H.pipe)) H.pipe = [];
  if (!Array.isArray(H.log)) H.log = [];
  if (!HR_REQ[H.req]) H.req = 'need';
  if (!Array.isArray(H.cLog)) H.cLog = [];
  if (!HR_EMTP[H.emtp]) H.emtp = 'keep';
  if (!Array.isArray(H.tpPipe)) H.tpPipe = [];
  // 舊存檔：18/6 已移除，改為 20/4
  if (!HR_REST[H.rest]) H.rest = H.rest === 6 ? 4 : 8;
  if (!H.stop) H.stop = 0;
  if (!H.stopFor) H.stopFor = 0;
  if (!(H.usarX >= 0 && H.usarX < HR_USAR_X.length)) H.usarX = 0;
  if (!Array.isArray(H.napPipe)) H.napPipe = [];
  if (!(H.usarN >= 0)) H.usarN = 0;
  if (typeof H.ev !== 'number') H.ev = 0;
  if (!Array.isArray(H.evLog)) H.evLog = [];
  for (let si = 0; si < S.nst; si++) {
    if (H.st[si]) continue;
    const auth = hrWant(si);
    H.st[si] = { auth, staff: auth };
  }
  // 市府人事補助基準：開局（或舊存檔首次載入）的員額；超出部分由局內預算負擔
  if (!(H.base > 0)) {
    let n = 0;
    for (const s of H.st) if (s) n += s.auth;
    H.base = n;
  }
  return H;
}

/** 新設分隊：依配屬車輛核定編制，先到位六成，其餘由消防學校結訓分發 */
function hrOnNewStation(si) {
  const H = hrEnsure();
  const auth = hrWant(si);
  H.st[si] = { auth, staff: Math.ceil(auth * 0.6) };
}

/** 請假比例：基本 4%，士氣低於 60 每點 +0.4%，補休政策 +6% */
function hrLeaveFrac() {
  const H = hrEnsure();
  const ot = HR_OT[H.ot] || HR_OT.full;
  return 0.04 + Math.max(0, 60 - H.morale) * 0.004 + ot.leave;
}

/** 公務勤務與防火宣導佔用人數：執行中的勤務車組員、宣導活動頭兩天由最近分隊派 2 人 */
function hrDutyAway(si) {
  let n = 0;
  if (typeof FI_ACT === 'object') {
    const F = fiEnsure();
    for (const f of F.fx || []) {
      const A = FI_ACT[f.a];
      if (!A || S.day >= f.until - A.d + 2) continue;
      if (hrNearSt(f.x, f.y) === si) n += 2;
    }
  }
  return n;
}

/** 距離座標最近的一般分隊（特搜、機場除外） */
function hrNearSt(x, y) {
  let bi = 0,
    bd = Infinity;
  for (let si = 0; si < S.nst; si++) {
    const p = SPOT[si];
    if (!p || SFIX[p.n]) continue;
    const d = (p.x[0] - x) ** 2 + (p.x[1] - y) ** 2;
    if (d < bd) {
      bd = d;
      bi = si;
    }
  }
  return bi;
}

/** 分隊當班狀態：當班人數、清醒可立即出勤人數；停休命令期間全員返隊（stopX 為返隊的非當班人數） */
function hrShift(si) {
  const H = hrEnsure();
  const s = H.st[si] || { auth: 0, staff: 0 };
  const rot = HR_ROT[H.rot] || HR_ROT.d1;
  // 送訓（證照課程、EMT-P 特考、NAP 特搜訓練）與宣導勤務人員離開分隊勤務
  const away = certAway(si) + hrDutyAway(si);
  const avail = Math.max(0, s.staff - away);
  const shift = Math.floor(avail * rot.r);
  // 分隊出過大事：請假的人多一點（事件偏移 -15 約多 3%，js/sim/hr-station-duty.js）
  const leave = hrLeaveFrac() + Math.max(0, -stnMorOff(si)) * 0.002;
  // 被召回過的人：當天在隊上，之後幾天補休（js/sim/borrow.js 的調車清單）
  const call = (H.call && H.call[si]) || null,
    came = call && call.day === S.day ? call.n : 0,
    tired = call && !came ? Math.ceil(call.n / 2) : 0;
  const norm = Math.max(0, Math.floor(shift * (1 - leave)) - tired);
  const on = H.stop ? avail : Math.min(avail, norm + came);
  const awake = Math.floor((norm * (24 - H.rest)) / 24);
  return { on, awake, stopX: on - norm, away, staff: s.staff, auth: s.auth, off: avail - shift };
}

/** 各分隊出勤中佔用人數 */
function hrDeployed(si) {
  if (!HR_DEP || HR_DEP.length !== S.nst) {
    HR_DEP = new Array(S.nst).fill(0);
    for (const u of S.units) if (hrCounted(u) && u.si < S.nst) HR_DEP[u.si] += hrSeatsOf(u);
  }
  return HR_DEP[si] || 0;
}

/** 編組變動後清除快取 */
function hrDirty() {
  HR_DEP = null;
}

/**
 * 出勤人力判定：tier 0 清醒人員立即出動、1 喚醒休息人員、2 召回休假人員、ok=false 為人力不足
 * @returns {{ ok: boolean, delay: number, tier: number }}
 */
function hrCheck(u, als) {
  if (!hrCounted(u)) return { ok: true, delay: 0, tier: 0 };
  const sh = hrShift(u.si);
  // 分隊火警編組：替排序較前、還在隊的車與救護車留人（js/sim/hr-station-duty.js）
  const need = hrDeployed(u.si) + hrNeed(u, als) + hrReserve(u);
  if (need <= sh.awake) return { ok: true, delay: 0, tier: 0 };
  if (need <= sh.on - sh.stopX) return { ok: true, delay: HR_DELAY_WAKE, tier: 1 };
  if (need <= sh.on) return { ok: true, delay: HR_DELAY_RECALL, tier: 2 };
  // 重大災害召回：全市有大量傷病患或重大案件時，各分隊以電話召回約四分之一的休假人員補位（不必下停休命令，出勤延遲同停休返隊）
  if (!S.hr.stop && farCityBusy() && need <= sh.on + Math.floor(sh.off * HR_MCI_RECALL))
    return { ok: true, delay: HR_DELAY_RECALL, tier: 2 };
  return { ok: false, delay: 0, tier: 3 };
}

/** 要召回幾個休假的人，這台車才開得出去；人不夠回傳 0 @param {Unit} u */
function hrCallNeed(u) {
  const sh = hrShift(u.si),
    n = hrDeployed(u.si) + hrNeed(u, false) + hrReserve(u) - sh.on;
  return n > 0 && n <= sh.staff - sh.away - sh.on ? n : 0;
}
/** 召回休假人員：今天到班，之後 HR_CALL_DAYS 天有一半的人補休 @param {number} si @param {number} n */
function hrCallIn(si, n) {
  const H = hrEnsure();
  H.call = H.call || {};
  const c = H.call[si];
  if (c && c.day === S.day) c.n += n;
  else H.call[si] = { day: S.day, n };
  hrDirty();
}

/** 每週實際勤務時數（扣除勤中休息） */
function hrWeekHours() {
  const H = hrEnsure();
  const rot = HR_ROT[H.rot] || HR_ROT.d1;
  return (168 * rot.r * (24 - H.rest)) / 24;
}

/** 每人每日超勤時數（每週法定 40 小時以外） */
function hrOtPerDay() {
  return Math.max(0, hrWeekHours() - 40) / 7;
}

/** 每 tick：停休命令期間返隊人員的加班時數；災害解除自動復休 */
function hrStep(dt) {
  hrDirty();
  const H = hrEnsure();
  if (!H.stop) return;
  if (!hrDisaster()) {
    H.stop = 0;
    hrDirty();
    msg = '災害解除，停休命令撤銷，返隊人員恢復輪休';
    return;
  }
  let extra = 0;
  for (let si = 0; si < S.nst; si++) extra += hrShift(si).stopX;
  if (extra > 0) H.recallH += (extra * dt * 24) / (typeof DAY_LEN === 'number' ? DAY_LEN : 360);
}

/** 目前災害（預警或進行中）；停休命令只能在此時下達 */
function hrDisaster() {
  const s = S.sday;
  if (!s) return null;
  const ev = s.cur || (s.sched && !s.sched.hide ? s.sched : null);
  return ev || null;
}

/** 災害識別碼：預警與進行中視為同一場（以預警時刻為準） */
function hrDisasterKey() {
  const ev = hrDisaster();
  if (!ev) return 0;
  return Math.round((ev.ann || ev.t0 || 0) * 10) + 1;
}

/**
 * 士氣事件：殉職、受傷、議會刪減、災害結算、新車到位等日常事件累積成短期士氣加減（每日消退一成五，-15～+10）
 * @param {number} d @param {string} why
 */
function hrMoraleEv(d, why) {
  const H = hrEnsure();
  H.ev = Math.max(-15, Math.min(10, Math.round((H.ev + d) * 10) / 10));
  if (why) {
    const L = H.evLog[0];
    if (L && L.day === S.day && L.why === why) L.d = Math.round((L.d + d) * 10) / 10;
    else H.evLog.unshift({ day: S.day, why, d });
    if (H.evLog.length > 8) H.evLog.length = 8;
  }
}

/** 民意對基層的影響：被罵或被肯定（民意 60 為中性，-4～+3） */
function hrPubMor() {
  return Math.max(-4, Math.min(3, (pubGet() - 60) / 7));
}

/** 士氣即時增減（事件用） */
function hrMorale(delta) {
  const H = hrEnsure();
  H.morale = Math.max(0, Math.min(100, Math.round((H.morale + delta) * 10) / 10));
}

/** 全市員額統計 */
function hrTotals() {
  const H = hrEnsure();
  let auth = 0,
    staff = 0,
    on = 0;
  for (let si = 0; si < S.nst; si++) {
    const s = H.st[si];
    if (!s) continue;
    auth += s.auth;
    staff += s.staff;
    on += hrShift(si).on;
  }
  let pipe = 0;
  for (const p of H.pipe) pipe += p.n;
  return { auth, staff, on, pipe };
}

/** 每週實領超勤時數（依加班費政策折算） */
function hrPaidOtWk() {
  const H = hrEnsure();
  return Math.max(0, hrWeekHours() - 40) * (HR_OT[H.ot] || HR_OT.full).pay;
}

/** 局方對議會報告的每週超勤時數：補休可沖銷一半帳面時數 */
function hrReportedOtWk() {
  const H = hrEnsure();
  return Math.max(0, hrWeekHours() - 40) * (HR_OT[H.ot] || HR_OT.full).rep;
}

/** 議會觀感（交代）：帳面超勤少＝「有照顧隊員健康權」，超勤多則被質詢；加在議會關係回歸目標上 */
function hrCouncilFace() {
  return Math.max(-8, Math.min(6, (HR_OT_WANT - hrReportedOtWk()) / 2.5));
}

/**
 * 士氣趨近目標與組成（供 UI 顯示）
 * 基層薪資＝本薪＋超勤：理想是領滿超勤又能休息。超勤收入不足（16/8、上限、補休）與過勞（勤二休一、20/4）都扣士氣
 */
function hrMoraleTarget() {
  const H = hrEnsure();
  const T = hrTotals();
  const ot = HR_OT[H.ot] || HR_OT.full;
  const rot = HR_ROT[H.rot] || HR_ROT.d1;
  const fat = Math.max(0, hrWeekHours() - HR_FAT_WK) * 0.8 - rot.mor;
  const inc = Math.min(1.2, hrPaidOtWk() / HR_OT_WANT);
  // 超勤領滿才有快樂的消防員：收入到位另加士氣
  const pay = (inc - 1) * 18 + (inc >= 0.99 ? HR_OT_FULL_MOR : 0) + ot.mor;
  const fill = T.auth ? T.staff / T.auth : 1;
  const under = fill < 0.9 ? (0.9 - fill) * 60 : 0;
  const stop = H.stop ? HR_STOP_MOR : 0;
  const short = H.short ? 8 : 0;
  const psy = emsStressMor();
  const ev = H.ev || 0;
  const pub = hrPubMor();
  const old = rbMorDown();
  const who = traitMor();
  const parts = {
    old: -old,
    who,
    base: 74,
    fat: -fat,
    pay,
    under: -under,
    recall: -stop,
    short: -short,
    psy: -psy,
    ev,
    pub,
  };
  const t = 74 - fat + pay - under - stop - short - psy + ev + pub - old + who;
  return { t: Math.max(5, Math.min(95, Math.round(t))), parts };
}
