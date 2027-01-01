// 民間捐贈裝備與耗材：捐贈方指定種類，玩家選裝到哪輛車（沿用改裝中心的器材格、載重與電力規則），剩款進後勤專款
'use strict';

/** 來函中捐裝備或耗材的比例 */
const DON_GEAR_P = 0.3;
/** 一批裝備的總價上限（萬元）：企業捐得起比較多 @type {Record<string, number>} */
const DON_GEAR_CAP = { corp: 320, temple: 220, citizen: 150 };
/**
 * 裝備種類：slot 器材欄位或 body 車體欄位、tier 等級、w 出現權重、n 一次最多幾台、who 捐贈方的話
 * cls 用得上的案件大類、use 用在哪裡（給玩家看）、fit 各車種用到的機會（沒列的算 0.3）
 */
const DON_GEAR = [
  {
    slot: 'tic',
    tier: 'hires',
    w: 14,
    n: 6,
    who: '希望弟兄在濃煙裡看得見路',
    cls: 'fire',
    use: '濃煙中搜索與移動，由入室小組帶進火場',
    fit: { 11: 1, 16: 1, 71: 1, 57: 0.6, 21: 0.5, 31: 0.5 },
  },
  {
    slot: 'tic',
    tier: 'personal',
    w: 6,
    n: 4,
    who: '希望每位入室人員都看得見同伴',
    cls: 'fire',
    use: '全組在濃煙中搜索，提早看出閃燃',
    fit: { 11: 1, 16: 1, 71: 1, 57: 0.6, 21: 0.5, 31: 0.5 },
  },
  {
    slot: 'lucas',
    tier: 'lucas',
    w: 14,
    n: 4,
    who: '親人曾靠救護員一路壓胸救回，希望更多人有機會',
    cls: 'ems',
    use: '到院前心跳停止，搬運途中不中斷按壓',
    fit: { 91: 1 },
  },
  {
    body: 'stretcher',
    tier: 'elec',
    w: 14,
    n: 4,
    who: '看到救護員抬病人下樓很辛苦',
    cls: 'ems',
    use: '每一位要送醫的病人，上車與到院交接都更快；搬運腰傷變少，裝得越多隊員健康越好',
    fit: { 91: 1 },
  },
  {
    slot: 'aedkit',
    tier: 'aed',
    w: 10,
    n: 8,
    who: '希望救災車輛到場也能先做電擊',
    cls: 'ems',
    use: '到院前心跳停止；預設會多派一輛幫浦車支援，所以裝在幫浦車最常用到',
    fit: { 11: 1, 16: 1 },
  },
  {
    slot: 'airway',
    tier: 'video',
    w: 8,
    n: 6,
    who: '支持高級救護員的裝備',
    cls: 'ems',
    use: '心跳停止、呼吸道阻塞、需要插管與吸入性傷害的病人',
    fit: { 91: 1 },
  },
  {
    slot: 'detector',
    tier: 'pid',
    w: 6,
    n: 2,
    who: '工業區鄰里希望化學氣體早一步驗出',
    cls: 'other',
    use: '化學品與不明氣體外洩，辨識更快',
    fit: { 51: 1 },
  },
  {
    slot: 'drone',
    tier: 'ir',
    w: 6,
    n: 3,
    who: '希望山區搜救夜裡也看得到人',
    cls: 'resc',
    use: '山域與夜間搜救，也縮短場所檢查與水源調查',
    fit: { 43: 1, 搜: 1, 41: 0.8, 警: 0.6 },
  },
];
/** 直接捐一批耗材 */
const DON_LG = [
  { k: 'med', w: 5, note: '捐贈一批救護耗材（紗布、電極貼片、氧氣面罩、手套）' },
  { k: 'fire', w: 2, note: '捐贈一批消防水帶與瞄子' },
];
/** 指名給隊員健康的捐贈（hr-measures.js） */
const DON_HM = [
  { hm: 'chk', w: 4, note: '贊助全體外勤一次年度健康檢查，希望弟兄姊妹先顧好自己' },
  { hm: 'coat', w: 5, note: '捐贈一批備用防火衣，希望弟兄不用再穿濕的出門' },
];

/** 裝備的規格（名稱、造價） @param {any} e */
const donGearDef = (e) => (e.body ? VEH_BODY[e.body] : VEH_ITEMS[e.slot]).tiers[e.tier];

/** 產生一件裝備或耗材捐贈 */
function donGearPick() {
  // 捐贈方會先問局裡缺什麼：沒有車裝得下的裝備不會捐來
  const L = [
    ...DON_GEAR.filter((e) => garageOwnedUnits().some((u) => donGearFit(u, e))),
    ...DON_LG,
    ...DON_HM.filter((x) => x.hm !== 'chk' || !hrChkOk()),
  ];
  let r = rng() * L.reduce((a, x) => a + x.w, 0);
  /** @type {any} */
  let g = L[0];
  for (const x of L) {
    r -= x.w;
    if (r <= 0) {
      g = x;
      break;
    }
  }
  const q = rng(),
    [src, kind, kindLbl] = /** @type {any} */ (
      q < 0.4
        ? [DONOR_TEMPLES, 'temple', '廟宇善信']
        : q < 0.75
          ? [DONOR_CITIZENS, 'citizen', '熱心民眾']
          : [DONOR_CORPS, 'corp', '企業公益']
    ),
    o = { id: uid++, day: S.day, donor: pick(src).n, kind, kindLbl, allowCodes: [] };
  if (g.k) return { ...o, note: g.note, budget: 20 + Math.round(rng() * 40), lg: g.k };
  if (g.hm)
    return {
      ...o,
      note: g.note,
      budget: g.hm === 'chk' ? Math.round(hrStaffN() * HR_CHK_COST) : 100 + Math.round(rng() * 100),
      hm: g.hm,
    };
  const c = donGearDef(g).cost,
    room = garageOwnedUnits().filter((u) => donGearFit(u, g)).length,
    n = Math.max(1, Math.min(room, 1 + Math.floor(rng() * g.n), Math.floor(DON_GEAR_CAP[kind] / c)));
  return {
    ...o,
    note: '捐贈' + donGearDef(g).n + ' ' + n + ' 組，' + g.who,
    budget: Math.round(c * n * (1.05 + rng() * 0.2)),
    eq: { slot: g.slot, body: g.body, tier: g.tier, n, n0: n },
  };
}

/** 裝上這件裝備後的改裝設定；已有同級以上、裝不下或超重時回傳 null @param {any} u @param {any} e */
function donGearCfg(u, e) {
  const cls = VEH_CLASSES[u.code],
    cfg = vehCloneCfg(garageBase(u));
  if (e.body) {
    const od = VEH_BODY[e.body].order;
    if (!cls.bodyKeys.includes(e.body) || od.indexOf(cfg.body[e.body]) >= od.indexOf(e.tier)) return null;
    cfg.body[e.body] = e.tier;
  } else {
    if (!cls.itemKeys.includes(e.slot) || !vehTierAllowed(u.code, e.slot, e.tier)) return null;
    const od = VEH_ITEMS[e.slot].order,
      it = cfg.items.find((x) => x.slot === e.slot);
    if (it && od.indexOf(it.tier) >= od.indexOf(e.tier)) return null;
    cfg.items = cfg.items.filter((x) => x !== it);
    const sp = vehFindSpot(u.code, cfg.items, e.slot, e.tier, 0, null, cfg.body);
    cfg.items.push({ slot: e.slot, tier: e.tier, x: sp ? sp.x : -1, y: sp ? sp.y : -1, rot: sp ? sp.rot : 0 });
    if (!sp && !vehAutoPack(u.code, cfg)) return null;
  }
  const ev = vehEval(u.code, cfg);
  return ev && ev.valid ? cfg : null;
}
/** 這輛車是不是局裡自己的、裝得下又還沒有同級裝備 @param {any} u @param {any} e */
const donGearFit = (u, e) => !u.brig && !!donGearCfg(u, e);
/** 這件捐贈對應的裝備種類 @param {any} e */
const donGearKind = (e) => DON_GEAR.find((g) => g.slot === e.slot && g.body === e.body && g.tier === e.tier);

/**
 * 這輛車裝了多常用得到：車種用到的機會 ×（每天出勤次數 ＋ 轄區近 7 天同類案件）
 * @param {any} u @param {any} e @param {Record<number, number>} area 各轄區近 7 天同類案件數
 * @returns {{ u: any, v: number, fit: number, rate: number, n: number, rsv: boolean }}
 */
function donGearRank(u, e, area) {
  const g = donGearKind(e),
    /** @type {Record<string, number>} */
    F = /** @type {any} */ (g ? g.fit : {}),
    fit = F[u.code] || 0.3,
    rate = (u.runs || 0) / Math.max(1, Math.min(S.day, S.day - (u.born || 0) + 1)),
    n = area[u.si] || 0,
    rsv = u.rsv === 1;
  return { u, fit, rate, n, rsv, v: fit * (0.3 + rate + (n / Math.min(7, S.day)) * 0.5) * (rsv ? 0.05 : 1) };
}

/** @type {{ k: string, L: ReturnType<typeof donGearRank>[] }[]} */
let DON_GEAR_MEMO = [];
/** 可以裝這件裝備的車，最常用得到的排前面（每幾秒重算一次） @param {any} don */
function donGearList(don) {
  const k = [don.id, don.eq.n, S.units.length, Math.floor(S.t / 5), S.day, S.seed].join(),
    hit = DON_GEAR_MEMO.find((m) => m.k === k);
  if (hit) return hit.L;
  const g = donGearKind(don.eq),
    /** @type {Record<number, number>} */
    area = {};
  for (const h of statsEnsure().heat)
    if (g && h.cls === g.cls && h.day > S.day - 7) {
      const si = kpiHome(h.x, h.y);
      area[si] = (area[si] || 0) + 1;
    }
  const L = garageOwnedUnits()
    .filter((u) => donGearFit(u, don.eq))
    .map((u) => donGearRank(u, don.eq, area))
    .sort((a, b) => b.v - a.v || a.u.id - b.u.id);
  DON_GEAR_MEMO = [...DON_GEAR_MEMO.slice(-7), { k, L }];
  return L;
}
/** 可以裝這件裝備的車 @param {any} don @returns {any[]} */
const donGearUnits = (don) => donGearList(don).map((r) => r.u);

/** 處理裝備捐贈：v＝「案號:車輛編號,車輛編號…」；耗材為「案號:0」，剩下的請捐贈方留著為「案號:end」 @param {string} v */
function donGearAct(v) {
  const [id0, us = ''] = String(v).split(':'),
    don = (S.donations || []).find((d) => d.id === +id0);
  if (!don) return;
  if (don.hm) {
    const nm = hrCareGift(don);
    donGearDone(don, '', nm);
    msg = '收下 ' + don.donor + ' 贊助的' + nm + '（約 ' + fmtMoney(don.budget) + '）';
    return;
  }
  if (don.lg) {
    const G = lgEnsure(),
      room = Math.max(0, lgNeed(don.lg) * LG_CAP_D - G.st[don.lg]),
      got = Math.min(don.budget, room);
    G.st[don.lg] += got;
    donGearDone(don, '', LG_K[don.lg].n);
    msg = '收下 ' + don.donor + ' 捐贈的' + LG_K[don.lg].n + '（約 ' + fmtMoney(got) + '）';
    return;
  }
  const e = don.eq,
    D = donGearDef(e),
    got = e.got || (e.got = []);
  if (us === 'end') {
    if (!got.length) return;
    don.budget -= D.cost * e.n;
    msg = don.donor + ' 捐贈的' + D.n + '配發 ' + got.length + ' 組，其餘 ' + e.n + ' 組由捐贈方留著';
    donGearClose(don, D.n);
    return;
  }
  /** @type {any[]} */
  const now = [];
  let late = 0;
  for (const ui of us.split(',').map(Number)) {
    const u = e.n > 0 && findUnit(ui),
      cfg = u && donGearFit(u, e) && donGearCfg(u, e);
    if (!u || !cfg) continue;
    // 只換裝一件器材，在分隊就能裝；出勤中的回隊後再裝
    if (u.st === 'idle') vehApplyToUnit(u, cfg);
    else {
      u.refitCfg = cfg;
      late++;
    }
    don.budget -= D.cost;
    e.n--;
    got.push(u.cs);
    now.push(u.cs);
  }
  DON_GEAR_MEMO = [];
  if (!now.length) {
    msg = '選的車裝不下，換一輛';
    return;
  }
  msg =
    don.donor +
    ' 捐贈的' +
    D.n +
    '配發給 ' +
    now.join('、') +
    (late ? '（' + (late < now.length ? late + ' 輛' : '') + '回隊後安裝）' : '');
  if (e.n > 0) msg += '，還有 ' + e.n + ' 組要配發';
  else donGearClose(don, D.n);
}
/** 裝備配發完：收下剩款並結案 @param {any} don @param {string} nm */
function donGearClose(don, nm) {
  const L = don.eq.got,
    kept = lgRemTake(Math.max(0, don.budget));
  if (kept) msg += '；餘款 ' + fmtMoney(kept) + ' 轉入後勤專款';
  donGearDone(don, L.length > 3 ? L.slice(0, 2).join('、') + ' 等 ' + L.length + ' 輛' : L.join('、'), nm);
  hrMoraleEv(0.5, '民間捐贈裝備');
}
/** 結案：移出待辦並列入受贈名錄 @param {any} don @param {string} cs @param {string} nm */
function donGearDone(don, cs, nm) {
  S.donations = S.donations.filter((d) => d !== don);
  (S.donDone || (S.donDone = [])).unshift({ day: S.day, donor: don.donor, kindLbl: don.kindLbl, cs, gear: nm });
  if (S.donDone.length > 20) S.donDone.length = 20;
}
