// 民間捐贈裝備與耗材：捐贈方指定種類，玩家選裝到哪輛車（沿用改裝中心的器材格、載重與電力規則），剩款進後勤專款
'use strict';

/** 來函中捐裝備或耗材的比例 */
const DON_GEAR_P = 0.3;
/** 裝備種類：slot 器材欄位或 body 車體欄位、tier 等級、w 出現權重、n 一次最多幾台、who 捐贈方的話 */
const DON_GEAR = [
  { slot: 'tic', tier: 'hires', w: 14, n: 3, who: '希望弟兄在濃煙裡看得見路' },
  { slot: 'tic', tier: 'personal', w: 6, n: 1, who: '希望每位入室人員都看得見同伴' },
  { slot: 'lucas', tier: 'lucas', w: 14, n: 2, who: '親人曾靠救護員一路壓胸救回，希望更多人有機會' },
  { body: 'stretcher', tier: 'elec', w: 14, n: 2, who: '看到救護員抬病人下樓很辛苦' },
  { slot: 'aedkit', tier: 'aed', w: 10, n: 4, who: '希望救災車輛到場也能先做電擊' },
  { slot: 'airway', tier: 'video', w: 8, n: 2, who: '支持高級救護員的裝備' },
  { slot: 'detector', tier: 'pid', w: 6, n: 1, who: '工業區鄰里希望化學氣體早一步驗出' },
  { slot: 'drone', tier: 'ir', w: 6, n: 1, who: '希望山區搜救夜裡也看得到人' },
];
/** 直接捐一批耗材 */
const DON_LG = [
  { k: 'med', w: 5, note: '捐贈一批救護耗材（紗布、電極貼片、氧氣面罩、手套）' },
  { k: 'fire', w: 2, note: '捐贈一批消防水帶與瞄子' },
];

/** 裝備的規格（名稱、造價） @param {any} e */
const donGearDef = (e) => (e.body ? VEH_BODY[e.body] : VEH_ITEMS[e.slot]).tiers[e.tier];

/** 產生一件裝備或耗材捐贈 */
function donGearPick() {
  const L = [...DON_GEAR, ...DON_LG];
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
  const c = donGearDef(g).cost,
    n = Math.max(1, Math.min(g.n, 1 + Math.floor(rng() * g.n), Math.floor(150 / c)));
  return {
    ...o,
    note: '捐贈' + donGearDef(g).n + ' ' + n + ' 台，' + g.who,
    budget: Math.round(c * n * (1.05 + rng() * 0.2)),
    eq: { slot: g.slot, body: g.body, tier: g.tier, n },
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
/** @type {{ k: string, L: any[] }} */
let DON_GEAR_MEMO = { k: '', L: [] };
/** 可以裝這件裝備的車（每幾秒重算一次） @param {any} don @returns {any[]} */
function donGearUnits(don) {
  const k = [don.id, don.eq.n, S.units.length, Math.floor(S.t / 5), S.day, S.seed].join();
  if (DON_GEAR_MEMO.k !== k) {
    // 忙的分隊排前面：同分隊同車種只先列一輛，再列其他
    const L = garageOwnedUnits().filter((u) => !u.brig && donGearCfg(u, don.eq));
    DON_GEAR_MEMO = { k, L };
  }
  return DON_GEAR_MEMO.L;
}

/** 處理裝備捐贈：v＝「案號:車輛編號」，耗材捐贈的車輛編號為 0 @param {string} v */
function donGearAct(v) {
  const [id, ui] = v.split(':').map(Number),
    don = (S.donations || []).find((d) => d.id === id);
  if (!don) return;
  if (don.lg) {
    const G = lgEnsure(),
      room = Math.max(0, lgNeed(don.lg) * LG_CAP_D - G.st[don.lg]),
      got = Math.min(don.budget, room);
    G.st[don.lg] += got;
    donGearDone(don, '', LG_K[don.lg].n);
    msg = '收下 ' + don.donor + ' 捐贈的' + LG_K[don.lg].n + '（約 ' + fmtMoney(got) + '）';
    return;
  }
  const u = findUnit(ui),
    cfg = u && donGearCfg(u, don.eq);
  if (!u || !cfg) {
    msg = '這輛車裝不下，換一輛';
    return;
  }
  const nm = donGearDef(don.eq).n;
  // 只換裝一件器材，在分隊就能裝；出勤中的回隊後再裝
  if (u.st === 'idle') vehApplyToUnit(u, cfg);
  else u.refitCfg = cfg;
  don.budget -= donGearDef(don.eq).cost;
  don.eq.n--;
  DON_GEAR_MEMO.k = '';
  msg = don.donor + ' 捐贈的' + nm + '配發給 ' + u.cs + (u.st === 'idle' ? '' : '，回隊後安裝');
  if (don.eq.n > 0) {
    msg += '，還有 ' + don.eq.n + ' 台要配發';
    return;
  }
  const kept = lgRemTake(don.budget);
  if (kept) msg += '；餘款 ' + fmtMoney(kept) + ' 轉入後勤專款';
  donGearDone(don, u.cs, nm);
  hrMoraleEv(0.5, '民間捐贈裝備');
}
/** 結案：移出待辦並列入受贈名錄 @param {any} don @param {string} cs @param {string} nm */
function donGearDone(don, cs, nm) {
  S.donations = S.donations.filter((d) => d !== don);
  (S.donDone || (S.donDone = [])).unshift({ day: S.day, donor: don.donor, kindLbl: don.kindLbl, cs, gear: nm });
  if (S.donDone.length > 20) S.donDone.length = 20;
}
