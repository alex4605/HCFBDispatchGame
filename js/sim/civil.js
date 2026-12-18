// 民力運用科：都市／鄉間雙板塊義消四維參數（總隊關係度、專業度、資訊度、年齡結構）、
// 專長分科編成（義消／義消+／鳳凰救護／山域水域搜救／資通後勤）、訓練與活動排程、三～四難行政裁量危機
'use strict';

/** @type {Record<'urban'|'rural', { k:'urban'|'rural', n:string, short:string, ic:string, desc:string, leakThr:number, relCostMul:number, baseVolpBonus:number, profMul:number, capMul:number, capAdd:number, capMin:number, capMax:number }>} */
const CIV_SEC_META = {
  urban: {
    k: 'urban',
    n: '都市大隊板塊',
    short: '都市',
    ic: '🏙️',
    desc: '正職分隊密集、初期入室協勤比例較低，但青壯年上限高且利於鳳凰救護與資通發展；資訊通報極快須防外洩。',
    leakThr: 76,
    relCostMul: 1.0,
    baseVolpBonus: 0,
    profMul: 0.45,
    capMul: 0.85,
    capAdd: 0,
    capMin: 15,
    capMax: 72,
  },
  rural: {
    k: 'rural',
    n: '鄉間大隊板塊',
    short: '鄉間',
    ic: '🌾',
    desc: '偏鄉分隊長期人力吃緊、與在地義消併肩入室默契深，「義消+」實戰占比顯著偏高，但面臨青壯年老化接班斷層。',
    leakThr: 80,
    relCostMul: 1.35,
    baseVolpBonus: 16,
    profMul: 0.68,
    capMul: 1.15,
    capAdd: 8,
    capMin: 20,
    capMax: 78,
  },
};

const CIV_SPEC_MAX = { ems: 3, resc: 2, log: 2 };
const CIV_CRISIS_TOPIC_CD = 6;

const CIV_SPEC_META = {
  ems: {
    k: 'ems',
    n: '鳳凰救護義消',
    tag: '鳳凰',
    col: '#2d6fa3',
    desc: '隨 91／95 救護車第三人協勤（約 20–30% 起步、滿訓上限 60%，兼顧正職與下班協勤）：該趟升級 3 人 ALS 編組並採就地快速搬運（Scoop & Run）',
  },
  resc: {
    k: 'resc',
    n: '山域／水域搜救義消',
    tag: '搜義',
    col: '#c27a24',
    desc: '支援山林野火開防火線、水域岸際與倒塌破拆救助',
  },
  log: {
    k: 'log',
    n: '資通／後勤支援義消',
    tag: '資通',
    col: '#4a7684',
    desc: '進駐指揮站不佔小組卡：+1 ICS 幕僚名額（上限 +2）、復原區回體加速與無線電中繼',
  },
};

const CIV_TRAIN = [
  {
    k: 'basic',
    n: '常年基礎複訓',
    cost: 45,
    cd: 3,
    gain: '專業 +4 · 關係 +2',
    risk: '無負面衝擊，穩健維持基層基本功',
  },
  {
    k: 'volp_cert',
    n: '火場入室「義消+」認證班',
    cost: 120,
    cd: 5,
    gain: '專業 +8 · 義消+轉化基準 +6%',
    risk: '操課嚴格：關係 -4（鄉間 -6）；青壯年不足時效益遞減',
  },
  {
    k: 'hell_drill',
    n: '嚴格複合魔鬼演訓',
    cost: 210,
    cd: 7,
    gain: '專業 +13 · 義消+轉化基準 +4%',
    risk: '高壓淘汰：關係 -9（鄉間 -12），低關係易觸發幹部反彈',
  },
  {
    k: 'spec_ems',
    n: '鳳凰救護志工專訓',
    cost: 140,
    cd: 6,
    spec: 'ems',
    gain: '累積鳳凰專訓進度 +20～38%（滿 100% 升級，每次微幅提升協勤率）· 專業 +4 · 青壯年 +2%',
    risk: '資訊 +2（招募與救護社群活躍度提升）',
  },
  {
    k: 'spec_resc',
    n: '山域／水域搜救專訓',
    cost: 170,
    cd: 6,
    spec: 'resc',
    gain: '累積搜救專訓進度 +24～40%（滿 100% 升級）· 專業 +5（鄉間 +7）',
    risk: '體能要求高：關係 -4（青壯年 < 30% 時進度與成效打折）',
  },
  {
    k: 'spec_log',
    n: '資通與後勤站點專訓',
    cost: 130,
    cd: 5,
    spec: 'log',
    gain: '累積資通後勤進度 +24～40%（滿 100% 升級）· 資訊 +5 · 專業 +3',
    risk: '推升群組通報密度，須留意資訊外洩紅線',
  },
  {
    k: 'mask_pkg',
    n: '義消個人面罩／肺力閥專款配發',
    cost: 480,
    cd: 0,
    once: true,
    minProf: 55,
    gain: '該板塊義消+ 轉化 +10% · 入室耐力與氣量強化 · 關係 +6',
    risk: '需該板塊專業度 ≥ 55；總隊關係度 ≥ 65 獲宮廟／企業贊助折抵 35%',
  },
];

const CIV_ACT = [
  {
    k: 'cadre_meet',
    n: '總隊幹部聯繫座談會',
    cost: 40,
    cd: 4,
    gain: '關係 +8 · 舒緩訓練摩擦',
    risk: '資訊 +2（基層通報串連加速）',
  },
  {
    k: 'banquet',
    n: '分隊感恩餐會',
    cost: 140,
    cd: 7,
    gain: '關係 +14 · 議會關係 +3 · 5 日捐贈好感加成',
    risk: '若剛發生外洩風波，媒體評價會小幅扣減',
  },
  {
    k: 'youth_rec',
    n: '青壯年社群招募暨體驗營',
    ruralN: '返鄉青年招募暨協勤體驗營',
    cost: 110,
    cd: 6,
    gain: '青壯年 +5%（鄉間 +6%）· 資訊 +4',
    risk: '世代交替衝擊既得席次：關係 -3（鄉間 -5）',
  },
  {
    k: 'honor_pass',
    n: '資深榮譽幹部表揚暨世代傳承典禮',
    cost: 185,
    cd: 8,
    gain: '青壯年 +3% · 關係 +7 · 議會關係 +2',
    risk: '經費較高、冷卻較長，但可溫和推動世代交替不傷和氣',
  },
  {
    k: 'infosec',
    n: '數位通報資安與保密講習',
    cost: 55,
    cd: 4,
    gain: '清除外洩壓力 · 資訊 -8（退離紅線）· 專業 +3 · 媒體 +2',
    risk: '短期集結速度微幅收斂，換取長期法紀安全',
  },
  {
    k: 'donor_visit',
    n: '地方企業／宮廟拜會勸募',
    cost: 35,
    cd: 6,
    gain: '立即啟動民間捐贈媒合（依關係度與高齡人脈加權）· 關係 +4',
    risk: '該板塊關係度 < 45 時拜會成效大幅降低',
  },
];

const CIV_PROJ = [
  {
    k: 'joint_ex',
    n: '全市區域聯防大型綜合演訓',
    cost: 680,
    cd: 10,
    gain: '都市＋鄉間同步：專業 +8 · 關係 +6 · 青壯年 +3% · 議會 +3 · 媒體 +2',
    risk: '高規格跨區實兵聯合演練，適合中後期大幅拉升全市戰力與向心力',
  },
  {
    k: 'base_build',
    n: '民力專屬戰術訓練基地建置',
    cost: 1600,
    cd: 0,
    once: true,
    gain: '永久生效：雙板塊自然老化減半 · 義消+上限 +6% · 動員集結提速 15%（即時 專業 +6 · 關係 +8 · 議會 +4 · 媒體 +4）',
    risk: '一次性大型資本建設，有效緩解鄉間青壯年接班斷層並強化全市動員上限',
  },
];

/** 局部確定性亂數（依種子與天數衍生，避免擾動既有戰術與主模擬 rng 序列） */
function civRoll(salt) {
  let st = (((S.seed || 1) * 1664525) ^ ((S.day || 1) * 2654435761) ^ (salt * 2246822519)) >>> 0;
  st = (st + 0x6d2b79f5) >>> 0;
  let t = Math.imul(st ^ (st >>> 15), st | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const civClamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function civCreateState() {
  const hasLdv = !!(S && S.gear && S.gear.fire && S.gear.fire.ldv && S.gear.fire.ldv !== 'vol_none');
  return {
    sectors: {
      urban: {
        rel: 52,
        prof: 52,
        info: 62,
        youth: 58,
        certBonus: 0,
        maskEquipped: hasLdv,
        specs: { ems: 1, resc: 0, log: 0 },
        specProg: { ems: 0, resc: 0, log: 0 },
        leakHeat: 0,
      },
      rural: {
        rel: 68,
        prof: 42,
        info: 38,
        youth: 38,
        certBonus: 0,
        maskEquipped: hasLdv,
        specs: { ems: 1, resc: 0, log: 0 },
        specProg: { ems: 0, resc: 0, log: 0 },
        leakHeat: 0,
      },
    },
    cds: {},
    crisis: null,
    crisisDoneDay: 0,
    crisisHistory: {},
    lastLeakDay: -99,
    donBoostUntil: 0,
    noPushUntil: { urban: 0, rural: 0 },
    crossSupportUntil: 0,
    baseBuilt: false,
    chief: { mode: 'off', reserve: 400, autoCrisis: 0, last: '' },
    log: [],
    ui: { sub: 'ov', sec: 'urban' },
  };
}

function civEnsure() {
  if (!S.civ || !S.civ.sectors || !S.civ.sectors.urban || !S.civ.sectors.rural) {
    S.civ = civCreateState();
  }
  const c = S.civ;
  if (!c.cds) c.cds = {};
  if (!c.crisisHistory) c.crisisHistory = {};
  if (!c.log) c.log = [];
  if (!c.ui) c.ui = { sub: 'ov', sec: 'urban' };
  if (!c.noPushUntil) c.noPushUntil = { urban: 0, rural: 0 };
  if (c.baseBuilt == null) c.baseBuilt = false;
  if (!c.chief) c.chief = { mode: 'off', reserve: 400, autoCrisis: 0, last: '' };
  if (!c.chief.mode) c.chief.mode = 'off';
  if (c.chief.reserve == null) c.chief.reserve = 400;
  if (c.chief.autoCrisis == null) c.chief.autoCrisis = 0;
  if (c.chief.last == null) c.chief.last = '';
  if (S.gear && S.gear.fire && S.gear.fire.ldv && S.gear.fire.ldv !== 'vol_none') {
    c.sectors.urban.maskEquipped = true;
    c.sectors.rural.maskEquipped = true;
  }
  for (const k of /** @type {const} */ (['urban', 'rural'])) {
    const s = c.sectors[k];
    if (!s.specs) s.specs = { ems: 1, resc: 0, log: 0 };
    if (!s.specProg) s.specProg = { ems: 0, resc: 0, log: 0 };
    if (s.specProg.ems == null) s.specProg.ems = 0;
    if (s.specProg.resc == null) s.specProg.resc = 0;
    if (s.specProg.log == null) s.specProg.log = 0;
    if (s.certBonus == null) s.certBonus = 0;
    if (s.leakHeat == null) s.leakHeat = 0;
  }
  return c;
}

/** 依分隊名稱判斷都市或鄉間板塊 */
function civSectorOfStation(name) {
  if (!name) return 'urban';
  return (typeof SABS !== 'undefined' && SABS[name]) || (typeof SABSN !== 'undefined' && SABSN[name])
    ? 'rural'
    : 'urban';
}

/** 依災害座標判斷歸屬板塊（就近一般分隊） */
function civSectorOfInc(inc) {
  if (!inc || typeof SPOT === 'undefined' || !SPOT.length) return 'urban';
  let best = null,
    bd = 1e9;
  for (const s of SPOT) {
    if (!s || !s.p || /^特|^機場|^港務|^局本部/.test(s.n)) continue;
    const d = Math.hypot(s.p[0] - inc.x, s.p[1] - inc.y);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best ? civSectorOfStation(best.n) : 'urban';
}

/** 取得目前遊戲小時（0–23），與頂欄時鐘一致（開局 S.t=0 為 06:00） */
function civHourNow() {
  return Math.floor(gameMinOfDay() / 60);
}

/** 計算指定板塊的所有衍生戰術與治理指標 */
function civMetrics(secKey) {
  const c = civEnsure();
  const M = CIV_SEC_META[secKey] || CIV_SEC_META.urban;
  const s = c.sectors[M.k];
  const rel = Math.round(s.rel);
  const prof = Math.round(s.prof);
  const info = Math.round(s.info);
  const youth = Math.round(s.youth);
  const senior = 100 - youth;
  const baseCap = c.baseBuilt ? 6 : 0;
  const volpCap = civClamp(Math.round(youth * M.capMul + M.capAdd) + baseCap, M.capMin, M.capMax + baseCap);
  const maskBonus = s.maskEquipped ? 10 : 0;
  const rawVolp = Math.round(prof * M.profMul + M.baseVolpBonus + (s.certBonus || 0) + maskBonus);
  const volpRate = Math.min(volpCap, civClamp(rawVolp, 8, 88));
  const capped = rawVolp >= volpCap;

  // 動員延遲（資訊度越高集結越快；基地建置提速 15%；若因危機暫停即時推播則拉長延遲）
  const pushMuted = (c.noPushUntil[M.k] || 0) >= S.day;
  const effInfo = pushMuted ? Math.max(20, info - 24) : info;
  const speedFrac = civClamp((effInfo - 20) / 70, 0, 1);
  const baseEtaMul = c.baseBuilt ? 0.85 : 1;
  const etaMin = Math.round((145 - speedFrac * 105) * baseEtaMul); // 145s -> 40s (base: 34s)
  const etaMax = Math.round((265 - speedFrac * 170) * baseEtaMul); // 265s -> 95s (base: 81s)

  // 時段與青壯年出勤係數（都市白天受上班通勤折減；鄉間在地白日較穩定但受老化影響）
  const hr = civHourNow();
  const isDay = hr >= 8 && hr < 18;
  const daytimeMul =
    M.k === 'urban'
      ? isDay
        ? +(0.64 + youth * 0.003).toFixed(2)
        : +(1.04 + youth * 0.002).toFixed(2)
      : isDay
        ? +(0.82 + youth * 0.0028).toFixed(2)
        : +(0.94 + youth * 0.0022).toFixed(2);

  // 預期動員出勤機率與規模
  const callProb = civClamp(0.28 + effInfo * 0.0052 + (rel - 50) * 0.0025, 0.18, 0.88);
  const leakRisk = info >= M.leakThr ? 'high' : info >= M.leakThr - 8 ? 'warn' : 'low';
  const relWarn = rel <= 32;
  const ageWarn = M.k === 'rural' && youth <= 32;

  const maskDiscount = rel >= 65;
  const maskCost = maskDiscount ? Math.round(480 * 0.65) : 480;

  return {
    k: M.k,
    meta: M,
    raw: s,
    rel,
    prof,
    info,
    youth,
    senior,
    volpCap,
    volpRate,
    rawVolp,
    capped,
    etaMin,
    etaMax,
    isDay,
    daytimeMul,
    callProb,
    leakRisk,
    relWarn,
    ageWarn,
    pushMuted,
    maskEquipped: !!s.maskEquipped,
    maskDiscount,
    maskCost,
    specs: s.specs,
    specProg: s.specProg,
  };
}

/** 計算指定板塊某機能型義消單次專訓可累積之進度（%）：越高級所需累積次數越多，受專業度、青壯年與訓練基地影響 */
function civSpecStep(secKey, specKey) {
  const c = civEnsure();
  const s = c.sectors[secKey];
  if (!s) return 0;
  const maxLv = CIV_SPEC_MAX[specKey] || 2;
  const lv = (s.specs && s.specs[specKey]) || 0;
  if (lv >= maxLv) return 0;
  // Lv.0→1 約 3 次成軍、Lv.1→2 約 4 次擴編、Lv.2→3 約 5 次精銳滿編
  const base = lv === 0 ? 34 : lv === 1 ? 25 : 20;
  let step = base + (s.prof >= 65 ? 3 : s.prof >= 55 ? 1 : 0);
  if (specKey === 'resc' && s.youth < 30) step = Math.round(step * 0.75);
  else if (s.youth >= 52) step += 2;
  if (c.baseBuilt) step += 4;
  return civClamp(step, 16, 42);
}

/** 累加指定機能型義消專訓進度；達 100% 時升級並結轉多餘進度 */
function civSpecAddProg(secKey, specKey, delta) {
  const c = civEnsure();
  const s = c.sectors[secKey];
  const maxLv = CIV_SPEC_MAX[specKey] || 2;
  let lv = (s.specs && s.specs[specKey]) || 0;
  if (lv >= maxLv) {
    s.specProg[specKey] = 0;
    return { leveled: false, lv, prog: 0, gain: 0 };
  }
  let prog = ((s.specProg && s.specProg[specKey]) || 0) + delta;
  let leveled = false;
  while (prog >= 100 && lv < maxLv) {
    prog -= 100;
    lv++;
    leveled = true;
  }
  if (lv >= maxLv) prog = 0;
  s.specs[specKey] = lv;
  s.specProg[specKey] = Math.round(prog);
  return { leveled, lv, prog: s.specProg[specKey], gain: delta };
}

/** 全市加權指標與行政層連動（預算、捐贈） */
function civGlobalMetrics() {
  const c = civEnsure();
  const u = civMetrics('urban');
  const r = civMetrics('rural');
  const rel = Math.round(u.rel * 0.55 + r.rel * 0.45);
  const prof = Math.round(u.prof * 0.55 + r.prof * 0.45);
  const info = Math.round(u.info * 0.55 + r.info * 0.45);
  const youth = Math.round(u.youth * 0.55 + r.youth * 0.45);
  // 中性死區收窄至 46..54，讓關係度對公務預算的增減更有體感（最大 ±14%）
  const budgetMul =
    rel > 54
      ? +Math.min(1.14, 1 + (rel - 54) * 0.0032).toFixed(3)
      : rel < 46
        ? +Math.max(0.86, 1 - (46 - rel) * 0.0032).toFixed(3)
        : 1;
  const donBoost = (c.donBoostUntil || 0) >= S.day ? 0.12 : 0;
  const donBonus = +((rel - 50) * 0.0035 + donBoost).toFixed(3);
  return { u, r, rel, prof, info, youth, budgetMul, donBonus, donBoost: donBoost > 0, baseBuilt: !!c.baseBuilt };
}

/** 查詢指定分隊所屬板塊之鳳凰救護義消等級（0 未編成、1–3 級） */
function civPhoenixLv(si) {
  if (si == null || si < 0 || typeof SPOT === 'undefined' || !SPOT[si]) return 0;
  const nm = SPOT[si].n;
  if (/^特|^機場|^港務|^局本部/.test(nm)) return 0;
  const c = civEnsure();
  const secKey = civSectorOfStation(nm);
  return (c.sectors[secKey] && c.sectors[secKey].specs && c.sectors[secKey].specs.ems) || 0;
}

/** 計算指定板塊鳳凰救護義消實時隨車協勤率（開局 Lv.1 約 20–30%，隨專訓累積平順爬升，滿級硬上限 60%） */
function civPhoenixRate(secKey) {
  const m = civMetrics(secKey);
  const lv = (m.specs && m.specs.ems) || 0;
  if (lv <= 0) return 0;
  const prog = (m.specProg && m.specProg.ems) || 0;
  const t = lv >= CIV_SPEC_MAX.ems ? 0 : civClamp(prog, 0, 99) / 100;
  // 有正職熱血志工寫實曲線：日間上班較低、下班夜間較高，滿級硬上限 60%
  const b1 = m.isDay ? 0.21 : 0.29;
  const b2 = m.isDay ? 0.33 : 0.45;
  const b3 = m.isDay ? 0.44 : 0.58;
  const base = lv >= 3 ? b3 : lv === 2 ? b2 + (b3 - b2) * t : b1 + (b2 - b1) * t;
  const mod = (m.rel - 50) * 0.0008 + (m.youth - 45) * 0.0006;
  return +civClamp(base + mod, 0.16, 0.6).toFixed(3);
}

/** 該分隊是否具備鳳凰救護義消隨車第三人協勤（可升級 ALS 編組） */
function civHasPhoenix(si) {
  return civPhoenixLv(si) >= 1;
}

/** 救護車出勤時擲骰決定是否由鳳凰救護義消擔任第三人隨車協勤（升級 3 人 ALS＋Scoop & Run） */
function civRollPhoenix(si, forceForAls) {
  const lv = civPhoenixLv(si);
  if (lv <= 0) return false;
  if (forceForAls) return true;
  const nm = SPOT[si] && SPOT[si].n;
  const secKey = civSectorOfStation(nm);
  return rng() < civPhoenixRate(secKey);
}

function civLogAdd(text, tone) {
  const c = civEnsure();
  c.log.unshift({ day: S.day, text, tone: tone || 'info' });
  if (c.log.length > 12) c.log.length = 12;
}

function civAdjPolMed(polDelta, medDelta) {
  if (typeof hazRel !== 'function') return '';
  const parts = [];
  if (polDelta) parts.push(hazRel('pol', polDelta));
  // 媒體信任以事件驅動、互動不頻繁：民力日常事件對媒體的影響減半（至少 1 點）
  if (medDelta) parts.push(hazRel('med', Math.sign(medDelta) * Math.max(1, Math.round(Math.abs(medDelta) / 2))));
  return parts.join('、');
}

function civCdLeft(secKey, actKey) {
  const c = civEnsure();
  const until = c.cds[secKey + ':' + actKey] || 0;
  return Math.max(0, until - S.day);
}

/** 執行訓練課程 */
function civRunTrain(secKey, trainKey) {
  const c = civEnsure();
  const M = CIV_SEC_META[secKey];
  const def = CIV_TRAIN.find((x) => x.k === trainKey);
  if (!M || !def) return '找不到該項訓練課程';
  const s = c.sectors[M.k];
  const m = civMetrics(M.k);

  if (def.once && s.maskEquipped) return M.short + '板塊已完成個人面罩／肺力閥配發';
  const maxLv = def.spec ? CIV_SPEC_MAX[def.spec] || 2 : 2;
  if (def.spec && (s.specs[def.spec] || 0) >= maxLv)
    return M.short + '板塊「' + CIV_SPEC_META[def.spec].n + '」已達最高等級 Lv.' + maxLv;
  if (def.minProf && m.prof < def.minProf) return '資格未符：需' + M.short + '板塊專業度達 ' + def.minProf + ' 以上';
  const cd = civCdLeft(M.k, def.k);
  if (cd > 0) return '訓練排程冷卻中（尚餘 ' + cd + ' 天）';

  const cost = def.k === 'mask_pkg' ? m.maskCost : def.cost;
  if (S.money < cost) return '經費不足（需 ' + fmtMoney(cost) + '）';

  S.money -= cost;
  acctLog('civil', -cost);
  if (def.cd > 0) c.cds[M.k + ':' + def.k] = S.day + def.cd;

  const youthFactor = s.youth < 30 ? 0.65 : s.youth < 38 ? 0.82 : 1.0;
  const relMul = M.relCostMul;
  let note = '';

  if (def.k === 'basic') {
    s.prof = civClamp(s.prof + 4, 0, 100);
    s.rel = civClamp(s.rel + 2, 0, 100);
    note = M.short + '完成常年基礎複訓（專業 +4、關係 +2）';
  } else if (def.k === 'volp_cert') {
    const dp = Math.max(4, Math.round(8 * youthFactor));
    const dr = -Math.round(4 * relMul);
    s.prof = civClamp(s.prof + dp, 0, 100);
    s.certBonus = Math.min(24, (s.certBonus || 0) + 6);
    s.rel = civClamp(s.rel + dr, 0, 100);
    note = M.short + '辦理義消+ 入室認證班（專業 +' + dp + '、轉化基準 +6%、關係 ' + dr + '）';
  } else if (def.k === 'hell_drill') {
    const dp = Math.max(7, Math.round(13 * youthFactor));
    const dr = -Math.round(9 * relMul);
    s.prof = civClamp(s.prof + dp, 0, 100);
    s.certBonus = Math.min(24, (s.certBonus || 0) + 4);
    s.rel = civClamp(s.rel + dr, 0, 100);
    note = M.short + '實施嚴格複合魔鬼演訓（專業 +' + dp + '、關係 ' + dr + '）';
  } else if (def.k === 'spec_ems') {
    const res = civSpecAddProg(M.k, 'ems', civSpecStep(M.k, 'ems'));
    s.prof = civClamp(s.prof + 4, 0, 100);
    s.youth = civClamp(s.youth + 2, 15, 85);
    s.info = civClamp(s.info + 2, 0, 100);
    const ratePct = Math.round(civPhoenixRate(M.k) * 100);
    note =
      M.short +
      '完成鳳凰救護專訓（' +
      (res.leveled
        ? '鳳凰救護升至 Lv.' + res.lv + '！'
        : '進度 +' + res.gain + '% → ' + res.prog + '%（Lv.' + res.lv + '）') +
      '，現時協勤約 ' +
      ratePct +
      '%、專業 +4、青壯年 +2%）';
  } else if (def.k === 'spec_resc') {
    const res = civSpecAddProg(M.k, 'resc', civSpecStep(M.k, 'resc'));
    const dp = Math.round((M.k === 'rural' ? 7 : 5) * (s.youth < 30 ? 0.75 : 1));
    s.prof = civClamp(s.prof + dp, 0, 100);
    s.rel = civClamp(s.rel - 4, 0, 100);
    note =
      M.short +
      '完成山域／水域搜救專訓（' +
      (res.leveled
        ? '搜救升至 Lv.' + res.lv + '！'
        : '進度 +' + res.gain + '% → ' + res.prog + '%（' + (res.lv ? 'Lv.' + res.lv : '籌訓中') + '）') +
      '、專業 +' +
      dp +
      '、關係 -4）';
  } else if (def.k === 'spec_log') {
    const res = civSpecAddProg(M.k, 'log', civSpecStep(M.k, 'log'));
    s.info = civClamp(s.info + 5, 0, 100);
    s.prof = civClamp(s.prof + 3, 0, 100);
    note =
      M.short +
      '完成資通與後勤專訓（' +
      (res.leveled
        ? '資通後勤升至 Lv.' + res.lv + '！'
        : '進度 +' + res.gain + '% → ' + res.prog + '%（' + (res.lv ? 'Lv.' + res.lv : '籌訓中') + '）') +
      '、資訊 +5、專業 +3）';
  } else if (def.k === 'mask_pkg') {
    s.maskEquipped = true;
    s.rel = civClamp(s.rel + 6, 0, 100);
    if (c.sectors.urban.maskEquipped && c.sectors.rural.maskEquipped && typeof hqGearStore === 'function') {
      const fg = hqGearStore().fire;
      if (fg.ldv === 'vol_none') fg.ldv = 'all_ldv';
    }
    note =
      M.short +
      '完成義消個人面罩／肺力閥配發（-' +
      fmtMoney(cost) +
      (m.maskDiscount ? '，已獲地方企業／宮廟贊助 35%' : '') +
      '，義消+轉化 +10%、關係 +6）';
  }

  civLogAdd(note, 'good');
  msg = '民力運用科：' + note;
  return '';
}

/** 執行組織活動／世代治理 */
function civRunAct(secKey, actKey) {
  const c = civEnsure();
  const M = CIV_SEC_META[secKey];
  const def = CIV_ACT.find((x) => x.k === actKey);
  if (!M || !def) return '找不到該項活動';
  const s = c.sectors[M.k];
  const cd = civCdLeft(M.k, def.k);
  if (cd > 0) return '活動排程冷卻中（尚餘 ' + cd + ' 天）';
  if (S.money < def.cost) return '經費不足（需 ' + fmtMoney(def.cost) + '）';

  S.money -= def.cost;
  acctLog('civil', -def.cost);
  c.cds[M.k + ':' + def.k] = S.day + def.cd;

  let note = '';
  if (def.k === 'cadre_meet') {
    s.rel = civClamp(s.rel + 8, 0, 100);
    s.info = civClamp(s.info + 2, 0, 100);
    note = M.short + '召開總隊幹部聯繫座談會（關係 +8、資訊 +2）';
  } else if (def.k === 'banquet') {
    s.rel = civClamp(s.rel + 14, 0, 100);
    c.donBoostUntil = Math.max(c.donBoostUntil || 0, S.day + 5);
    const recentLeak = S.day - (c.lastLeakDay || -99) <= 3;
    const relTxt = civAdjPolMed(3, recentLeak ? -3 : 0);
    note =
      M.short +
      '舉辦感恩餐會（關係 +14、啟動 5 日捐贈好感' +
      (relTxt ? '、' + relTxt : '') +
      (recentLeak ? '，因近期外洩風波遭媒體微幅檢視' : '') +
      '）';
  } else if (def.k === 'youth_rec') {
    const dy = M.k === 'rural' ? 6 : 5;
    const dr = M.k === 'rural' ? -5 : -3;
    s.youth = civClamp(s.youth + dy, 15, 85);
    s.info = civClamp(s.info + 4, 0, 100);
    s.rel = civClamp(s.rel + dr, 0, 100);
    note =
      M.short +
      '辦理' +
      (M.k === 'rural' ? '返鄉青年招募營' : '青壯年社群招募營') +
      '（青壯年 +' +
      dy +
      '%、資訊 +4、關係 ' +
      dr +
      '）';
  } else if (def.k === 'honor_pass') {
    s.youth = civClamp(s.youth + 3, 15, 85);
    s.rel = civClamp(s.rel + 7, 0, 100);
    const relTxt = civAdjPolMed(2, 0);
    note = M.short + '舉辦資深榮譽幹部表揚暨世代傳承典禮（青壯年 +3%、關係 +7' + (relTxt ? '、' + relTxt : '') + '）';
  } else if (def.k === 'infosec') {
    s.info = civClamp(s.info - 8, 15, 100);
    s.prof = civClamp(s.prof + 3, 0, 100);
    s.leakHeat = 0;
    const relTxt = civAdjPolMed(0, 2);
    note = M.short + '完成資安與保密規範講習（外洩壓力歸零、資訊 -8、專業 +3' + (relTxt ? '、' + relTxt : '') + '）';
  } else if (def.k === 'donor_visit') {
    s.rel = civClamp(s.rel + 4, 0, 100);
    const m = civMetrics(M.k);
    const successP = civClamp((m.rel - 30) * 0.011 + m.senior * 0.0045, 0.12, 0.82);
    const hit = civRoll(701 + Math.round(S.t)) < successP;
    let gotDon = false;
    if (hit && typeof econTryDonate === 'function') {
      gotDon = !!econTryDonate(true, false);
    }
    note =
      M.short +
      '完成地方企業／宮廟拜會勸募（關係 +4；' +
      (gotDon
        ? '成功促成一筆新捐贈意向，已送秘書室排程！'
        : m.rel < 45
          ? '因總隊關係偏冷，暫未獲捐贈承諾'
          : '對方允諾納入年度公益評估') +
      '）';
  }

  civLogAdd(note, 'good');
  msg = '民力運用科：' + note;
  return '';
}

/** 執行全市中後期大型民力專案（區域聯防演訓、戰術訓練基地） */
function civRunProj(projKey) {
  const c = civEnsure();
  const def = CIV_PROJ.find((x) => x.k === projKey);
  if (!def) return '找不到該項全市專案';
  if (def.once && c.baseBuilt) return '民力專屬戰術訓練基地已建置完成';
  const cd = civCdLeft('all', def.k);
  if (cd > 0) return '專案冷卻中（尚餘 ' + cd + ' 天）';
  if (S.money < def.cost) return '經費不足（需 ' + fmtMoney(def.cost) + '）';

  S.money -= def.cost;
  acctLog('civil', -def.cost);
  if (def.cd > 0) c.cds['all:' + def.k] = S.day + def.cd;

  let note = '';
  if (def.k === 'joint_ex') {
    for (const k of /** @type {const} */ (['urban', 'rural'])) {
      const s = c.sectors[k];
      s.prof = civClamp(s.prof + 8, 0, 100);
      s.rel = civClamp(s.rel + 6, 0, 100);
      s.youth = civClamp(s.youth + 3, 15, 85);
    }
    const relTxt = civAdjPolMed(3, 2);
    note = '完成全市區域聯防大型綜合演訓（雙板塊專業 +8、關係 +6、青壯年 +3%' + (relTxt ? '、' + relTxt : '') + '）';
  } else if (def.k === 'base_build') {
    c.baseBuilt = true;
    for (const k of /** @type {const} */ (['urban', 'rural'])) {
      const s = c.sectors[k];
      s.prof = civClamp(s.prof + 6, 0, 100);
      s.rel = civClamp(s.rel + 8, 0, 100);
    }
    const relTxt = civAdjPolMed(4, 4);
    note =
      '民力專屬戰術訓練基地啟用（雙板塊老化減半、義消+上限 +6%、集結提速 15%、專業 +6、關係 +8' +
      (relTxt ? '、' + relTxt : '') +
      '）';
  }
  civLogAdd(note, 'good');
  msg = '民力運用科：' + note;
  return '';
}
