// 外部協作默契：警方、各急診、海巡、衛生局用 0～100 默契值；警方與衛生局的演練要到警察局訓練中心辦（cit-joint.js）；其他單位只分生疏、普通、熟悉三級，全自動
// 外部單位不會因為「關係不好」就消極不配合；默契低只代表雙方流程不熟、窗口不認識，通報確認與交接要多花時間
'use strict';

const SYNC_START = 50;
const SYNC_FLOOR = 35; // 久未合作只會生疏到這裡
const SYNC_DAY_CAP = 6; // 每天靠實際合作最多累積多少
const SYNC_DRILL = { gain: 10, cd: 5 };

/** @type {Record<string, any>} n 名稱、who 對方窗口、op 每次合作累積量、cost 聯合演練費用（沒有就不能直接按鈕辦）、drill 演練名稱（預設「聯合演練」）、idle 幾天沒合作開始生疏（預設 3）、slow／fast 低默契與高默契時的描述 */
const SYNC_AG = {
  pol: {
    n: '警方',
    who: '警察局勤務指揮中心',
    op: 1.2,
    slow: '轉報後還要來回確認地址與任務，到場較慢',
    fast: '派出所熟悉本局通報格式，接到就出動',
  },
  er: {
    n: '各急診',
    who: '責任醫院急診檢傷站',
    op: 0.25,
    cost: 70,
    slow: '交接格式不一致，檢傷要重問一輪',
    fast: '照 ISBAR 交接，檢傷護理師直接接手',
  },
  cga: {
    n: '海巡',
    who: '海巡署南部分署勤務指揮中心',
    op: 4,
    cost: 60,
    drill: '水域聯合演練',
    idle: 10, // 海邊案件少，隔久一點才算沒合作
    slow: '要再確認船名與泊位，巡防艇較慢出港',
    fast: '勤指熟悉本局通報格式，巡防艇接到就出港',
  },
  doh: {
    n: '衛生局',
    who: '衛生局心理衛生科',
    op: 1.5,
    idle: 7,
    slow: '個案資料要重新核對，會同評估較慢',
    fast: '個案資料先調好，到場就能會同評估',
  },
};

/** 只分三級的單位：n 名稱、who 對方窗口、w 影響什麼、slow 生疏時的說明 */
const SYNC_LV_AG = {
  tpc: { n: '電力公司', who: '配電調度中心', w: '斷電確認', slow: '要再三確認斷電範圍，斷電確認較慢' },
  epa: {
    n: '毒化災應變隊',
    who: '環境部南區毒化災應變隊',
    w: '集結',
    slow: '集結前要重新確認化學品資訊與進入路線',
  },
  wat: {
    n: '自來水公司',
    who: '自來水公司配水調度中心',
    w: '加壓',
    slow: '要先確認管網分區與閥栓位置，加壓與開閥較慢',
  },
  hwp: {
    n: '國道警察',
    who: '國道公路警察局勤務指揮中心',
    w: '到場',
    slow: '要再確認里程與車道，國道警察到場與上游管制較慢',
  },
  fwb: {
    n: '高公局',
    who: '高速公路局交控中心',
    w: '防撞車到場',
    slow: '要再確認封閉車道，資訊可變標誌與防撞緩衝車較慢',
  },
};
const SYNC_LV_DAYS = 30; // 看最近幾天
const SYNC_LV_HI = 3; // 期間內有這麼多天合作過就是熟悉
/** 三級：名稱、協調時間倍率、顏色 */
const SYNC_LV = [
  { n: '生疏', m: 1.1, c: 'var(--amb)' },
  { n: '普通', m: 1, c: 'var(--fg)' },
  { n: '熟悉', m: 0.9, c: 'var(--grn)' },
];

function syncEnsure() {
  if (!S.sync || typeof S.sync !== 'object') S.sync = {};
  for (const k in SYNC_AG) {
    const g = S.sync[k];
    if (!g || typeof g.v !== 'number') S.sync[k] = { v: SYNC_START, day: S.day | 0, got: 0, drill: -99 };
  }
  citEnsure(S.sync.pol);
  // 舊存檔的這幾個單位是默契值，換成合作日清單，從「普通」重新起算
  for (const k in SYNC_LV_AG) {
    const g = S.sync[k];
    if (!g || !Array.isArray(g.ds)) S.sync[k] = { from: S.day | 0, ds: [] };
  }
  return S.sync;
}

function syncVal(k) {
  const g = S.sync && S.sync[k];
  return g && typeof g.v === 'number' ? g.v : SYNC_START;
}

/** 三級單位目前等級：0 生疏、1 普通、2 熟悉（剛開始記錄的第一個月不算生疏） */
function syncLv(k) {
  const g = syncEnsure()[k];
  const n = g.ds.filter((d) => S.day - d < SYNC_LV_DAYS).length;
  return n >= SYNC_LV_HI ? 2 : n || S.day - g.from < SYNC_LV_DAYS ? 1 : 0;
}

/** 協調時間倍率：警方默契 50 → ×1.0、0 → ×1.25、100 → ×0.75；三級單位 ×1.1／×1／×0.9 */
function syncMult(k) {
  return SYNC_LV_AG[k] ? SYNC_LV[syncLv(k)].m : 1.25 - syncVal(k) / 200;
}

/** 到院交接倍率較溫和：默契 50 → ×1.0；0 → ×1.15；100 → ×0.85 */
function syncErMult() {
  return 1.15 - syncVal('er') * 0.003;
}

/** 一次實際合作：默契值越熟越難再進步，每天有上限；三級單位只記有合作的日子 */
function syncOp(k) {
  const g = syncEnsure()[k];
  if (!g) return;
  if (SYNC_LV_AG[k]) {
    if (!g.ds.includes(S.day)) g.ds.push(S.day);
    return;
  }
  if (g.day !== S.day) {
    g.day = S.day;
    g.got = 0;
  }
  const add = Math.min(SYNC_DAY_CAP - g.got, SYNC_AG[k].op * (1 - g.v / 120));
  if (add <= 0) return;
  g.got += add;
  g.v = Math.min(100, Math.round((g.v + add) * 100) / 100);
  g.last = S.day;
}

/** 換日：太久沒合作（idle 天）就慢慢生疏；三級單位清掉過期的合作日 */
function syncDaily() {
  const Y = syncEnsure();
  for (const k in SYNC_AG) {
    const g = Y[k];
    const idle = S.day - (g.last == null ? 0 : g.last);
    if (idle > (SYNC_AG[k].idle || 3) && g.v > SYNC_FLOOR)
      g.v = Math.round((g.v - (g.v - SYNC_FLOOR) * 0.06) * 100) / 100;
  }
  citDaily();
  for (const k in SYNC_LV_AG) Y[k].ds = Y[k].ds.filter((d) => S.day - d < SYNC_LV_DAYS);
}

/** 聯合演練的名稱 @param {string} k */
const syncDrillName = (k) => SYNC_AG[k].drill || '聯合演練';
/** 直接按鈕辦的演練（急診、海巡）：花錢換默契，各單位 5 天一次 */
function syncDrillQuote(k) {
  const A = SYNC_AG[k];
  const g = syncEnsure()[k];
  const wait = Math.max(0, g.drill + SYNC_DRILL.cd - S.day);
  const why = wait ? wait + ' 天後才能再辦' : S.money < A.cost ? '經費不足' : '';
  return { ok: !why, why, cost: A.cost, wait };
}

function syncDrill(k) {
  if (!SYNC_AG[k] || !SYNC_AG[k].cost) return false;
  const Q = syncDrillQuote(k);
  if (!Q.ok) return false;
  const g = syncEnsure()[k];
  S.money -= Q.cost;
  acctLog('drill', -Q.cost);
  g.drill = S.day;
  g.last = S.day;
  g.v = Math.min(100, g.v + SYNC_DRILL.gain);
  msg =
    '與' +
    SYNC_AG[k].who +
    '完成' +
    syncDrillName(k) +
    '，協作默契 +' +
    SYNC_DRILL.gain +
    '（-' +
    fmtMoney(Q.cost) +
    '）';
  return true;
}

/** 默契等級文字 */
function syncTier(v) {
  return v >= 75 ? '默契十足' : v >= 55 ? '配合順暢' : v >= 40 ? '還在磨合' : '彼此生疏';
}

/** 派遣員通報時附帶的一句（低默契才講） */
function syncNote(k) {
  const A = SYNC_LV_AG[k] || SYNC_AG[k];
  const low = SYNC_LV_AG[k] ? syncLv(k) === 0 : syncVal(k) < 40;
  return low ? '（' + A.n + '窗口' + A.slow + '）' : '';
}

/** 協調時間倍率換成「快 5%」「慢 10%」 */
const syncPct = (/** @type {number} */ m) => {
  const p = Math.round((m - 1) * 100);
  return p > 0 ? '慢 ' + p + '%' : p < 0 ? '快 ' + -p + '%' : '正常';
};
const syncRow = (/** @type {any} */ A, /** @type {string} */ body) =>
  '<div><b>' + A.n + ' <span class="sub">' + A.who + '</span></b><span>' + body + '</span></div>';
const syncTag = (/** @type {string} */ c, /** @type {string} */ s) =>
  '<span class="mono" style="color:' + c + '">' + s + '</span> · ';

/** 有默契值的單位一列；btn 省略時放聯合演練按鈕（要到別處演練的單位沒有） @param {string} k @param {string} [btn] */
function syncAgRow(k, btn) {
  const v = syncEnsure()[k].v,
    A = SYNC_AG[k],
    Q = A.cost ? syncDrillQuote(k) : null,
    // 影響什麼、快多少
    [w, m] =
      k === 'er'
        ? ['交接', syncErMult()]
        : k === 'doh'
          ? ['會同評估', CIT_NURSE / citNurseMult()]
          : ['到場', syncMult(k)];
  return syncRow(
    A,
    syncTag(v >= 55 ? 'var(--grn)' : v >= 40 ? 'var(--fg)' : 'var(--amb)', Math.round(v) + ' ' + syncTier(v)) +
      w +
      syncPct(m) +
      ' ' +
      (btn !== undefined
        ? btn
        : !Q
          ? ''
          : '<button data-syncdrill="' +
            k +
            '" class="trfold"' +
            (Q.ok ? '' : ' disabled title="' + Q.why + '"') +
            '>' +
            syncDrillName(k) +
            ' ' +
            fmtMoney(Q.cost) +
            '</button>'),
  );
}

/** 災害管理科：外部協作默契面板 */
function syncHTML() {
  syncEnsure();
  let h =
    '<div class="shopg">外部協作默契</div><div class="sub" style="margin-bottom:4px">外部單位都會配合，差別在流程熟不熟。默契靠聯合出勤、到院交接與演練累積，太久沒合作會慢慢生疏（警方與急診 3 天、衛生局 7 天、海巡 10 天，最低 ' +
    SYNC_FLOOR +
    '）。</div><div class="sec-box"><div class="kv">';
  h +=
    syncAgRow('pol', '<button data-goplace="polhq" class="trfold">前往警察局</button>') +
    syncAgRow('doh', '<button data-goplace="doh" class="trfold">前往衛生局</button>') +
    syncAgRow('er') +
    syncAgRow('cga', '<button data-goplace="cga" class="trfold">前往海巡署</button>');
  h +=
    '</div></div><div class="sub" style="margin:6px 0 4px">其他單位依近 ' +
    SYNC_LV_DAYS +
    ' 天的合作自動分三級，不用管理：有 ' +
    SYNC_LV_HI +
    ' 天以上合作為熟悉，完全沒有為生疏。</div><div class="sec-box"><div class="kv">';
  for (const k in SYNC_LV_AG) {
    const L = SYNC_LV[syncLv(k)];
    h += syncRow(SYNC_LV_AG[k], syncTag(L.c, L.n) + SYNC_LV_AG[k].w + syncPct(L.m));
  }
  return h + '</div></div>';
}
