// 健康措施：六項各自開關，接上過勞猝發疾病、心理壓力、分隊洗衣間與健身房、召回補休、車庫廢氣排除管
// 每日付費的措施經費不足時先暫停；都要花錢或花人力，不能取代縮短工時。本模組不呼叫 rng()
'use strict';

const HR_CHK_COST = 0.45; // 健檢每人每年（萬元）
const HR_CHK_HP = 3;
const HR_CHK_DEATH = 0.6; // 過勞猝發疾病風險倍率
const HR_CHK_LOW = 50; // 健康低於此值時會查出需要暫停外勤的人
const HR_SICK_D = 3; // 查出後暫停外勤幾天
const HR_EXH_COST = 60; // 每分隊廢氣排除設備（萬元，一次性）
const HR_EXH_HP = 2;
const HR_COACH_HP = 2;
const HR_REST_LOAD = 5; // 負荷達此值才算大火，隔天排恢復假
const HR_REST_OFF = 0.05; // 恢復假當天少掉的在隊人力

/** @type {Record<string, { n: string, day?: number, cost: () => string, d: string }>} */
const HR_CARE = {
  chk: {
    n: '年度健康檢查',
    cost: () => '每年 ' + fmtMoney(Math.round(hrStaffN() * HR_CHK_COST)),
    d: '隊員健康 +3，過勞猝發疾病風險 −40%。隊員太累時會查出需要暫停外勤的人，休 3 天',
  },
  anon: {
    n: '免費匿名諮商室',
    day: 20,
    cost: () => '每日 20 萬',
    d: '累積心理壓力每天多消退 3；四樓設有心理諮商室的分隊效果加倍。不必填單位，局裡只看得到使用人次',
  },
  wash: {
    n: '防火衣送洗與備用衣輪替',
    day: 20,
    cost: () => '每日 20 萬',
    d: '跑完火場有乾淨的備用衣可換，搶救負荷 −10%。分隊洗衣間會添一台防火衣專用洗衣機',
  },
  rest: {
    n: '大火後強制恢復假',
    cost: () => '不花錢',
    d: '大型火警隔天在隊人力 −5%，那場火的搶救負荷減少四分之一',
  },
  coach: {
    n: '體能與運動傷害防護員',
    day: 15,
    cost: () => '每日 15 萬',
    d: '在分隊健身房帶訓練、處理舊傷：隊員健康 +2，受傷風險 −10%',
  },
};

/** 補上健康措施欄位 @param {any} H */
function hrCareEnsure(H) {
  if (!H.care || typeof H.care !== 'object') H.care = {};
  if (!Array.isArray(H.exh)) H.exh = [];
  if (!Array.isArray(H.anonLog)) H.anonLog = [];
}
/** 措施是否開啟 @param {string} k */
const hrCareOn = (k) => !!hrEnsure().care[k];
/** 健檢一年內有效 */
const hrChkOk = () => {
  const d = hrEnsure().chkDay;
  return !!d && S.day < d + TERM_YR;
};
/** 分隊有沒有裝廢氣排除設備 @param {number} si */
const hrExhOn = (si) => hrEnsure().exh.includes(si);
/** 還沒裝廢氣排除設備的分隊 */
const hrExhLeft = () => {
  const L = [];
  for (let si = 0; si < S.nst; si++) if (!hrPortSi(si) && !hrExhOn(si)) L.push(si);
  return L;
};
/** 廢氣排除設備完成的比例 */
const hrExhFrac = () => {
  const L = hrExhLeft().length,
    n = hrEnsure().exh.length;
  return n ? n / (n + L) : 0;
};
/** 生效中的措施數（議會觀感用） */
const hrCareN = () =>
  ['anon', 'wash', 'rest', 'coach'].filter(hrCareOn).length + (hrChkOk() ? 1 : 0) + (hrExhLeft().length ? 0 : 1);
/** 措施直接加的健康 */
const hrCareHp = () => (hrChkOk() ? HR_CHK_HP : 0) + (hrCareOn('coach') ? HR_COACH_HP : 0) + HR_EXH_HP * hrExhFrac();
/** 匿名諮商每天多消退的心理壓力：有心理諮商室的分隊加倍 */
const hrAnonDec = () => (hrCareOn('anon') ? 3 * (1 + stnFacAt('psy').length / Math.max(1, S.nst)) : 0);
/** 健康措施每天要付的錢（萬元；備用衣有捐贈時先用捐贈） */
const hrCareCost = () => {
  const H = hrEnsure();
  let c = 0;
  for (const k in HR_CARE) if (H.care[k] && !(k === 'wash' && (H.washFree || 0) > 0)) c += HR_CARE[k].day || 0;
  return c;
};
/** 恢復假與健檢後暫停外勤，少掉的在隊人力比例 */
function hrCareOff() {
  const H = hrEnsure();
  return (
    (H.restDay === S.day ? HR_REST_OFF : 0) + (S.day < (H.sickTo || 0) ? (H.sickN || 0) / Math.max(1, hrStaffN()) : 0)
  );
}
/** 大火結案時安排隔天的恢復假；回傳這場火要累積的負荷 @param {number} v */
function hrCareRest(v) {
  if (v < HR_REST_LOAD || !hrCareOn('rest')) return v;
  hrEnsure().restDay = S.day + 1;
  return v * 0.75;
}

/** 做一次健檢 */
function hrChkDo() {
  const H = hrEnsure();
  H.chkDay = S.day;
  H.sickN = 0;
  if (hrHealth() < HR_CHK_LOW) {
    H.sickN = Math.ceil(hrStaffN() * 0.01);
    H.sickTo = S.day + HR_SICK_D;
    msg = '年度健檢查出 ' + H.sickN + ' 人需要暫停外勤 ' + HR_SICK_D + ' 天';
  }
  hrDirty();
}

/** 每日：付款、健檢到期續辦、諮商人次；付不出來的先暫停 */
function hrCareDaily() {
  const H = hrEnsure(),
    /** @type {string[]} */
    off = [];
  if (H.care.chk && !hrChkOk()) {
    const c = Math.round(hrStaffN() * HR_CHK_COST);
    if (S.money >= c) {
      S.money -= c;
      acctLog('care', -c);
      hrChkDo();
    } else off.push('chk');
  }
  for (const k in HR_CARE) {
    const c = HR_CARE[k].day;
    if (!c || !H.care[k]) continue;
    if (k === 'wash' && H.washFree && H.washFree > 0) H.washFree--;
    else if (S.money >= c) {
      S.money -= c;
      acctLog('care', -c);
    } else off.push(k);
  }
  for (const k of off) H.care[k] = 0;
  if (off.length) msg = '⚠ 經費不足，暫停' + off.map((k) => HR_CARE[k].n).join('、');
  if (H.care.anon) {
    H.anonLog.push(Math.round(hrStaffN() * (0.004 + emsXEnsure().stress * 0.0002)));
    if (H.anonLog.length > 14) H.anonLog.shift();
  }
}

/** 開關健康措施；exh 為加裝廢氣排除設備（錢夠裝幾隊就裝幾隊） @param {string} k */
function hrCareSet(k) {
  const H = hrEnsure();
  if (k === 'exh') {
    const L = hrExhLeft().slice(0, Math.max(0, Math.floor(S.money / HR_EXH_COST)));
    if (!L.length) {
      msg = '經費不足，每個分隊要 ' + fmtMoney(HR_EXH_COST);
      return;
    }
    S.money -= L.length * HR_EXH_COST;
    acctLog('care', -L.length * HR_EXH_COST);
    H.exh.push(...L);
    msg =
      '車庫廢氣排除：' + L.length + ' 個分隊完工' + (hrExhLeft().length ? '，還有 ' + hrExhLeft().length + ' 隊' : '');
    return;
  }
  if (!HR_CARE[k]) return;
  H.care[k] = H.care[k] ? 0 : 1;
  H.careDay = H.careDay || {};
  if (H.care[k]) H.careDay[k] = S.day;
  msg =
    (H.care[k] ? '開辦' : '停辦') +
    HR_CARE[k].n +
    (H.care[k] ? '（' + (k === 'chk' && hrChkOk() ? '本年度已完成，明年續辦' : HR_CARE[k].cost()) + '）' : '');
}

/** 指名給健康措施的捐贈：健檢一次，或備用防火衣（折抵送洗天數） @param {any} don */
function hrCareGift(don) {
  const H = hrEnsure();
  if (don.hm === 'chk') hrChkDo();
  else {
    H.washFree = (H.washFree || 0) + Math.round(don.budget / (HR_CARE.wash.day || 1));
    H.care.wash = 1;
  }
  return don.hm === 'chk' ? '一次外勤健康檢查' : '備用防火衣';
}
