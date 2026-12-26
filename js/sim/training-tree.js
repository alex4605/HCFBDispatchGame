// 教育訓練與證照（科技樹）：開辦課程 → 依全市目標比例送訓（受訓期間離開勤務）→ 結訓提高分隊持證比例 → 定期複訓維持
// 效果：戰略作業速度（certWorkMult）、戰術小組（certTacSq）、預立醫囑門檻與熟練度（certCaseF）、特搜集結（certNapTurn）、
//      出勤車禍（certCrashMult）、訓練名額（教官）、心理負荷消退（心理急救）
'use strict';

const CERT_CAP_BASE = 24; // 消防學校每日開班名額（全課程合計）
const CERT_CAP_INST = 12; // 火搶教官班全面持證時的額外名額
const CERT_CAP_RINST = 6; // 救助師資班全面持證時的額外名額
const CERT_SEATS = 60; // 消防學校教室能同時受訓的人數（證照班；特考招募與 EMT-P 養成不算）
const CERT_SEATS_CLS = 16; // 每多一間教室多幾席
const CERT_AWAY = 0.15; // 同一分隊同時受訓的上限（佔現員）
const CERT_AWAY_CLS = 0.03; // 每多一間教室，分隊能多放幾成人去上課（就近、可分梯）
const CERT_FX_CAP = 0.45; // 單案證照作業加成上限

/** 效果條目 → 案類代號集合（資料裡以空白分隔）；主訴差分代碼（m）仍以正規式比對 */
const CERT_KS = /** @type {Record<string, Set<string>>} */ ({});
const CERT_RX = /** @type {Record<string, RegExp>} */ ({});
for (const c of CERTS)
  for (const f of c.fx || []) {
    if (f.k) CERT_KS[f.k] = new Set(f.k.split(' '));
    if (f.m) CERT_RX[f.m] = new RegExp(f.m);
  }

/** 持證比例快取（每日、送訓結訓、政策變更時重建） */
let CERT_FR = /** @type {Record<string, number[]> | null} */ (null);
let CERT_FR_S = /** @type {any} */ (null);

/** 確保證照狀態存在 */
function certEnsure() {
  if (!S.cert || typeof S.cert !== 'object') S.cert = { open: {}, tgt: {}, cnt: {}, pipe: [], last: null };
  const C = S.cert;
  if (!C.open || typeof C.open !== 'object') C.open = {};
  if (!C.tgt || typeof C.tgt !== 'object') C.tgt = {};
  if (!C.cnt || typeof C.cnt !== 'object') C.cnt = {};
  if (!Array.isArray(C.pipe)) C.pipe = [];
  if (!C.due || typeof C.due !== 'object') C.due = {};
  // 舊存檔：「急流救援（SRT）」已併入進階急流救援員（R2）
  if (C.open.swr || C.cnt.swr || C.tgt.swr) {
    for (const k of /** @type {const} */ (['open', 'tgt', 'cnt', 'due'])) {
      if (C[k].swr != null && C[k].r2 == null) C[k].r2 = C[k].swr;
      delete C[k].swr;
    }
    for (const p of C.pipe) if (p.id === 'swr') p.id = 'r2';
  }
  // 舊存檔：「輻射偵檢班」已併入化災基礎／進階班講授
  if (C.open.rad || C.cnt.rad || C.tgt.rad) {
    for (const k of /** @type {const} */ (['open', 'tgt', 'cnt', 'due'])) delete C[k].rad;
    C.pipe = C.pipe.filter((p) => p.id !== 'rad');
  }
  return C;
}

/** 分隊現員 */
function certStaff(si) {
  const H = hrEnsure();
  return H && H.st[si] ? H.st[si].staff : 0;
}

/** 受訓母數：一般為現員，進階救護證照為 EMT-P 人數 */
function certBase(c, si) {
  return c.pool === 'tp' ? (S.tp && S.tp[si]) || 0 : certStaff(si);
}

/** 分隊持證人數（初任證照＝現員；EMT-P 依人事室；其餘受前置證照人數限制） */
function certCnt(id, si) {
  const c = CERT_BY[id];
  if (!c) return 0;
  if (id === 'emtp') return (S.tp && S.tp[si]) || 0;
  // NAP：特搜分隊全員持證，一般分隊人員須轉調特搜（擴編）才取得
  if (c.usar) return stnKind(si) === 'usar' ? certStaff(si) : 0;
  if (c.init && c.pool !== 'tp') return certStaff(si);
  const tp = (S.tp && S.tp[si]) || 0;
  if (c.inP && c.pool === 'tp') return tp;
  const C = certEnsure();
  let raw = (C.cnt[id] && C.cnt[id][si]) || 0;
  // 初任即有部分人員持有（救助人員訓練約半數），送訓補足其餘
  if (c.base) raw += Math.floor(certStaff(si) * c.base * traitCertX(c));
  raw += certSeed(c, si);
  // EMT-P 養成內含：EMT-P 人員自動持證，另加一般人員送訓取得者
  return Math.min(raw + (c.inP ? tp : 0), certPool(c, si));
}

/**
 * 開局零星持證人數：各分隊本來就有少數人員在別處受過訓（自費、前單位、外訓）。
 * 依證照與分隊固定雜湊決定（不耗用亂數、不寫入存檔），不需複訓費；
 * 課程開辦後才計入局內作業加成（尚未納入標準作業程序前，零星持證者各自發揮有限）
 */
function certSeed(c, si) {
  if (c.init || c.rec || c.usar || c.base || c.id === 'emtp' || (c.inP && c.pool === 'tp')) return 0;
  const usar = stnKind(si) === 'usar';
  const r =
    usar && c.spU != null
      ? c.spU
      : c.sp != null
        ? c.sp
        : c.spU != null
          ? 0
          : [0, 0.03, 0.015, 0.006, 0.004][Math.min(4, c.col)] || 0;
  if (!r) return 0;
  let h = 2166136261;
  for (const ch of c.id + ':' + si) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const u = (h >>> 0) / 4294967296;
  return Math.floor(certBase(c, si) * r * traitCertX(c) + u);
}

/** 可持證上限：受訓母數與各前置證照持證人數取小 */
function certPool(c, si) {
  let p = certBase(c, si);
  for (const q of c.pre) {
    const pc = CERT_BY[q];
    if (!pc || (pc.init && pc.pool !== 'tp')) continue;
    p = Math.min(p, certCnt(q, si));
  }
  return p;
}

/** 分隊持證比例（0～1） */
function certFrac(id, si) {
  if (CERT_FR_S !== S || !CERT_FR) certRebuild();
  const a = CERT_FR && CERT_FR[id];
  return a ? a[si] || 0 : 0;
}

/** 重建持證比例快取 */
function certRebuild() {
  CERT_FR_S = S;
  CERT_FR = {};
  for (const c of CERTS) {
    const a = [];
    for (let si = 0; si < S.nst; si++) {
      const b = certBase(c, si);
      a[si] = b > 0 ? Math.min(1, certCnt(c.id, si) / b) : 0;
    }
    CERT_FR[c.id] = a;
  }
}

/** 快取失效 */
function certDirty() {
  CERT_FR = null;
}

/** 全市持證比例 */
function certCityFrac(id) {
  const c = CERT_BY[id];
  if (!c) return 0;
  let n = 0,
    b = 0;
  for (let si = 0; si < S.nst; si++) {
    n += certCnt(id, si);
    b += certBase(c, si);
  }
  return b > 0 ? n / b : 0;
}

/** 全市持證人數 */
function certTotal(id) {
  let n = 0;
  for (let si = 0; si < S.nst; si++) n += certCnt(id, si);
  return Math.round(n);
}

/** 課程是否已開辦（初任證照與 EMT-P 視為已開辦） */
/** 內文引用證照：中文簡稱，有英文縮寫時括號附上（例：高級心臟救命術（ACLS）） */
function certLabel(id) {
  const c = CERT_BY[id];
  if (!c) return id;
  return c.n + (c.ab ? '（' + c.ab + '）' : '');
}

function certOpened(id) {
  const c = CERT_BY[id];
  if (!c) return false;
  return !!(c.init || c.base || c.usar || id === 'emtp' || (c.inP && c.pool === 'tp') || certEnsure().open[id]);
}

/** 可否開辦：前置證照均已開辦 */
function certMissing(id) {
  const c = CERT_BY[id];
  return c ? c.pre.filter((q) => !certOpened(q)) : [];
}

/** 開辦課程（成功回傳空字串） */
function certOpen(id) {
  const c = CERT_BY[id];
  if (!c) return '找不到此證照';
  if (certOpened(id)) return '課程已開辦';
  const miss = certMissing(id);
  if (miss.length) return '須先開辦：' + miss.map((q) => CERT_BY[q].n).join('、');
  const cost = c.open || 0;
  if (S.money < cost) return '經費不足（需 ' + fmtMoney(cost) + '）';
  S.money -= cost;
  acctLog('train', -cost);
  const C = certEnsure();
  C.open[id] = 1;
  if (C.tgt[id] === undefined) C.tgt[id] = 1;
  // 輿情用：隊員會在社群分享新開辦的課程
  C.lastOpen = { id, n: c.n, day: S.day };
  certDirty();
  msg =
    (c.pol ? '與警察局合辦' : '消防學校開辦') +
    '「' +
    certLabel(id) +
    '」課程，依目標比例每日最多送訓 ' +
    (c.seats || 0) +
    ' 名（每名 ' +
    fmtMoney(c.cost || 0) +
    '、受訓 ' +
    (c.days || 0) +
    ' 天）';
  return '';
}

/** 設定送訓目標等級（0 停辦～3 全面） */
function certSetTgt(id, lv) {
  const c = CERT_BY[id];
  if (!c || !certOpened(id) || (c.init && c.pool !== 'tp') || c.usar || id === 'emtp') return;
  const C = certEnsure();
  C.tgt[id] = Math.max(0, Math.min(CERT_TGT.length - 1, lv | 0));
  const t = CERT_TGT[C.tgt[id]];
  msg =
    c.n +
    ' 送訓目標：' +
    t.n +
    (t.r ? '（全市持證 ' + Math.round(t.r * 100) + '%）' : '，停止送訓' + (c.renew ? '，持證者將逐漸逾期失效' : ''));
}

/** 分隊受訓中（離開勤務）人數：證照課程＋EMT-P 特考養成（由分隊現員報考，受訓期間離開勤務） */
function certAway(si) {
  let n = 0;
  // ARFF 為民航局另行招考，不抽調分隊人力
  if (S.cert && Array.isArray(S.cert.pipe)) for (const p of S.cert.pipe) if (p.si === si && !p.rec) n++;
  if (S.hr && Array.isArray(S.hr.tpPipe)) for (const p of S.hr.tpPipe) if (p.si === si) n++;
  return n;
}

/** 證照效期屆滿時的複訓費（全體持證者 × 初訓費六成） */
function certRefreshFee(id) {
  const c = CERT_BY[id];
  const C = certEnsure();
  if (!c || !C.cnt[id]) return 0;
  let n = 0;
  for (let si = 0; si < S.nst; si++) n += C.cnt[id][si] || 0;
  return Math.round(n * (c.cost || 0) * 0.6);
}

/** 今日開班名額（含火搶教官班、救助師資班與加開的教室） */
function certCap() {
  return (
    CERT_CAP_BASE +
    Math.round(CERT_CAP_INST * certCityFrac('inst') + CERT_CAP_RINST * certCityFrac('rinst')) +
    4 * stnClassN()
  );
}
/** 證照班能同時受訓的席位（消防學校＋加開的教室） */
const certSeats = () => CERT_SEATS + CERT_SEATS_CLS * stnClassN();
/** 證照班目前上課中的人數 */
const certInClass = () => certEnsure().pipe.filter((p) => !p.rec).length;

/** 每日：結訓、複訓或逾期、依目標送訓、發加給 */
function certDaily() {
  const C = certEnsure();
  certDirty();
  let grad = 0,
    sent = 0,
    spend = 0,
    lapse = 0;
  // 結訓
  C.pipe = C.pipe.filter((p) => {
    if (p.day > S.day) return true;
    const c = CERT_BY[p.id];
    if (c) {
      if (!C.cnt[p.id]) C.cnt[p.id] = [];
      const cur = C.cnt[p.id][p.si] || 0;
      if (cur < certPool(c, p.si)) {
        C.cnt[p.id][p.si] = cur + 1;
        grad++;
      }
    }
    return false;
  });
  // 複訓（證照效期屆滿）：每個效期週期一次付清全體持證者的複訓費（初訓費六成）；
  // 停辦或經費不足則三成持證者逾期失效，一週後再試
  let refresh = 0;
  for (const c of CERTS) {
    if (!c.renew || !C.cnt[c.id]) continue;
    let n = 0;
    for (let si = 0; si < S.nst; si++) n += C.cnt[c.id][si] || 0;
    if (n <= 0) continue;
    if (!(C.due[c.id] > 0)) C.due[c.id] = S.day + c.renew;
    if (S.day < C.due[c.id]) continue;
    const fee = certRefreshFee(c.id);
    if ((C.tgt[c.id] || 0) > 0 && S.money >= fee) {
      S.money -= fee;
      spend += fee;
      refresh += fee;
      C.due[c.id] = S.day + c.renew;
    } else {
      for (let si = 0; si < S.nst; si++) {
        const v = C.cnt[c.id][si] || 0;
        const d = v * 0.3;
        C.cnt[c.id][si] = Math.max(0, v - d);
        lapse += d;
      }
      C.due[c.id] = S.day + 7;
    }
  }
  // 送訓：各課程輪流各派一名（每日起點輪替），直到課程名額、全校名額或教室席位用完（特考招募不佔）；每名挑「目標差距」最大的分隊
  let cap = Math.min(certCap(), Math.max(0, certSeats() - certInClass()));
  const awayR = CERT_AWAY + CERT_AWAY_CLS * stnClassN();
  const away = new Array(S.nst).fill(0);
  for (const p of C.pipe) if (!p.rec) away[p.si]++;
  const act = CERTS.filter((c) => (C.tgt[c.id] || 0) > 0 && c.seats && c.id !== 'emtp' && certOpened(c.id));
  const used = new Array(act.length).fill(0);
  const inPipe = act.map((c) => {
    const a = new Array(S.nst).fill(0);
    for (const p of C.pipe) if (p.id === c.id) a[p.si]++;
    return a;
  });
  const done = new Array(act.length).fill(false);
  let left = act.length;
  for (let r = 0; left > 0; r++) {
    const j = (r + S.day) % act.length;
    if (done[j]) continue;
    const c = act[j],
      tr = CERT_TGT[C.tgt[c.id]].r;
    let bi = -1,
      bg = 0.5;
    if ((c.rec || cap > 0) && used[j] < (c.seats || 0) && S.money >= (c.cost || 0))
      for (let si = 0; si < S.nst; si++) {
        const have = certCnt(c.id, si) + inPipe[j][si];
        if (have + 1 > certPool(c, si)) continue;
        // 受訓意願：願意受訓的人送完就停
        if (have + 1 > certWillCap(c, si)) continue;
        // 同一分隊同時受訓不超過現員一成五（教室越多可稍微放寬），避免抽空勤務
        if (!c.rec && away[si] >= Math.max(1, Math.floor(certStaff(si) * awayR))) continue;
        const g = tr * certBase(c, si) - have;
        if (g > bg) {
          bg = g;
          bi = si;
        }
      }
    if (bi < 0) {
      done[j] = true;
      left--;
      continue;
    }
    S.money -= c.cost || 0;
    spend += c.cost || 0;
    C.pipe.push(
      c.rec
        ? { id: c.id, si: bi, day: S.day + (c.days || 1), rec: 1 }
        : { id: c.id, si: bi, day: S.day + (c.days || 1) },
    );
    inPipe[j][bi]++;
    used[j]++;
    // 特考招募不佔消防學校名額
    if (!c.rec) {
      away[bi]++;
      cap--;
    }
    sent++;
  }
  if (spend > 0) acctLog('train', -Math.round(spend));
  // 專業加給
  let pay = 0;
  for (const c of CERTS) if (c.pay && !c.init) pay += certTotal(c.id) * c.pay;
  pay = Math.round(pay);
  if (pay > 0 && S.money >= pay) {
    S.money -= pay;
    acctLog('certPay', -pay);
  }
  C.last = {
    day: S.day,
    grad,
    sent,
    spend: Math.round(spend),
    pay,
    lapse: Math.round(lapse),
    refresh: Math.round(refresh),
  };
  certDirty();
  return C.last;
}

/** 案類是否符合證照效果條目 */
function certFxHit(f, inc, Kd) {
  if (f.k) return CERT_KS[f.k].has(inc.k);
  // 依主訴差分代碼（例如小兒 p*）
  if (f.m) {
    const M = inc.pm && inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
    return !!(M && M.dx && CERT_RX[f.m].test(M.dx));
  }
  if (f.f) return !!Kd[f.f];
  if (f.c) return Kd.cls === f.c;
  return false;
}

/** 案類＋主訴對應到的證照與加成；只取決於靜態資料，算過一次就記住 */
const CERT_FX_HIT = new Map();
/** @param {Incident} inc @returns {Array<[any, number]>} */
function certFxOf(inc, Kd) {
  const key = inc.k + '|' + (inc.pm ? inc.pm.cc : '');
  let L = CERT_FX_HIT.get(key);
  if (L) return L;
  L = [];
  for (const c of CERTS) {
    let w = 0;
    for (const f of c.fx || []) if (f.w > w && certFxHit(f, inc, Kd)) w = f.w;
    if (w) L.push([c, w]);
  }
  CERT_FX_HIT.set(key, L);
  return L;
}

/** 現場作業中、算得出持證比例的本市車輛 */
const certCrew = (inc) =>
  onScene(inc).filter(
    (u) => (u.st === 'work' || u.st === 'tx') && typeof u.si === 'number' && u.si >= 0 && u.si < S.nst && !u.ma,
  );

/** 戰略作業速度加成：到場車輛所屬分隊的持證比例 × 證照效果 */
function certWorkMult(inc) {
  const Kd = KIND[inc.k];
  if (!Kd) return 1;
  const us = certCrew(inc);
  if (!us.length) return 1;
  let sum = 0;
  for (const [c, w] of certFxOf(inc, Kd)) {
    if (!certOpened(c.id)) continue;
    let cov = 0;
    for (const u of us) cov += certFrac(c.id, u.si);
    sum += (w * cov) / us.length;
  }
  return 1 + Math.min(CERT_FX_CAP, sum);
}

/** 戰術小組加成：{ w 作業倍率, t 移動與作業時間倍率 } */
function certTacSq(u, ty) {
  if (!u || typeof u.si !== 'number' || u.si < 0 || u.si >= S.nst || u.ma || u.trainee) return { w: 1, t: 1 };
  let s = 0;
  for (const c of CERTS) {
    const v = c.tac && c.tac[ty];
    if (v && certOpened(c.id)) s += v * certFrac(c.id, u.si);
  }
  s = Math.min(0.35, s);
  return { w: 1 + s, t: 1 / (1 + s * 0.5) };
}

/**
 * 醫囑熟練度：現場救護車所屬分隊此證照持證比例
 * 門檻證照：未開辦 0.5、全員持證 1；加成證照（bonus）：未開辦 1、全員持證 1.25
 */
function certCaseF(id, units, bonus) {
  if (!id || !CERT_BY[id]) return 1;
  if (!certOpened(id)) return bonus ? 1 : 0.5;
  const amb = units.filter((u) => isEmsUnit(u) && typeof u.si === 'number' && u.si >= 0 && u.si < S.nst);
  if (!amb.length) return 1;
  let cov = 0;
  for (const u of amb) cov += certFrac(id, u.si);
  cov /= amb.length;
  return bonus ? 1 + 0.25 * cov : 0.5 + 0.5 * cov;
}

/** 特搜集結時間倍率（NAP 認證） */
function certNapTurn(u) {
  if (typeof u.si !== 'number' || u.si < 0 || u.si >= S.nst) return 1;
  return 1 - 0.35 * hrUsarFrac();
}

/** 出勤車禍機率倍率（安全官） */
function certCrashMult() {
  return certOpened('iso') ? 1 - 0.3 * certCityFrac('iso') : 1;
}

// ═══ 受訓意願 ═══
// 不是人人都願意受訓：教官／師資班多數人不想接（要帶課、責任重），進階班意願中等，基礎班多數人願意。
// 意願上限 = 證照基礎意願 ×（0.7 ＋ 0.6 × 士氣）＋ 專業加給誘因；送訓只送到意願上限為止（已持證者不受影響）
const CERT_WILL_INST = /教官|師資/;

/** 證照基礎受訓意願（0～1） */
function certWillBase(c) {
  if (c.init || c.rec || c.usar) return 1;
  if (typeof c.will === 'number') return c.will;
  if (CERT_WILL_INST.test(c.n)) return 0.12;
  if (c.base) return 0.9;
  return c.col <= 1 ? 0.75 : c.col === 2 ? 0.5 : 0.32;
}

/** 目前受訓意願上限（依士氣與加給浮動） */
function certWill(c) {
  if (typeof c === 'string') c = CERT_BY[c];
  if (!c) return 0;
  const b = certWillBase(c);
  if (b >= 1) return 1;
  const H = hrEnsure();
  const mor = H && typeof H.morale === 'number' ? H.morale / 100 : 0.7;
  const w = b * (0.7 + 0.6 * mor) + (c.pay ? Math.min(0.08, c.pay * 3) : 0);
  return Math.max(0.05, Math.min(1, w));
}

/** 分隊最多可送訓到的持證人數（意願上限）；原本就持證的人不受影響 */
function certWillCap(c, si) {
  return Math.max(c.base ? Math.floor(certStaff(si) * c.base) : 0, Math.floor(certBase(c, si) * certWill(c) + 0.5));
}

// ═══ 戰略模式：高複雜度案件現場受訓不足時請求支援 ═══
const CERT_SK_LOW = 0.25; // 現場專長持證比例低於此值視為「受訓等級不高」
const CERT_SK_OK = 0.35; // 支援分隊至少需達此持證比例

/** 案件對應的專長證照（以案類比對，不含只依分類加成的通用證照） */
function certSkillIds(inc, Kd) {
  const ids = [];
  for (const c of CERTS) {
    if (!c.fx || c.init || c.base || !/resc|water|haz/.test(c.cat)) continue;
    if (c.fx.some((f) => (f.k || f.m) && certFxHit(f, inc, Kd))) ids.push(c.id);
  }
  return ids;
}

/** 現場專長持證比例：各專長證照取現場人員平均，取最高者 */
function certSkillOn(inc, ids) {
  const us = certCrew(inc);
  if (!us.length) return { v: 1, id: ids[0] };
  let best = { v: -1, id: ids[0] };
  for (const id of ids) {
    if (!certOpened(id)) continue;
    let s = 0;
    for (const u of us) s += certFrac(id, u.si);
    if (s / us.length > best.v) best = { v: s / us.length, id };
  }
  if (best.v < 0) best.v = 0;
  return best;
}

/** 支援車種：救助→救助器材車、倒塌（NAP）→都市搜救車、水域→救生艇、化災→化災車 */
function certSkillCodes(id) {
  const c = CERT_BY[id];
  if (id === 'nap') return ['搜', '71'];
  if (c.cat === 'water') return ['艇', '71'];
  if (c.cat === 'haz') return ['51', '機'];
  return ['71'];
}

/** 最近一台可出勤、且所屬分隊具該專長（持證比例達門檻）的車輛 */
function certSkilledUnit(inc, id, codes) {
  let best = null,
    bd = Infinity;
  for (const u of S.units) {
    if (u.st !== 'idle' || typeof u.si !== 'number' || u.si < 0 || u.si >= S.nst) continue;
    if (codes.indexOf(u.code) < 0 && !(u.usar && codes.indexOf('搜') >= 0)) continue;
    if (certFrac(id, u.si) < CERT_SK_OK) continue;
    if (!limOK(u, codes, null, inc)) continue;
    if (!fleetCanRun(u)) continue;
    const hc = hrCheck(u, false);
    if (hc && !hc.ok) continue;
    const e = etaTo(u, inc);
    if (e === null || e >= bd) continue;
    bd = e;
    best = u;
  }
  return best;
}

/** 高複雜度：救助 Lv.2 以上，或化災類 Lv.2 以上 */
function certSkillCx(Kd) {
  return (Kd.cls === '救助' || Kd.hz || Kd.cls === '其他') && (Kd.lv || 0) >= 2;
}

/** 每 tick：作業開始一段時間後檢查一次；受訓不足則請求有受訓的分隊支援 */
function certSkillCheck(inc, dt, first) {
  if (!first || inc.fl.sk || inc.req) return;
  const Kd = KIND[inc.k];
  if (!Kd || !certSkillCx(Kd) || inc.ph < 1) return;
  inc.skT = (inc.skT || 0) + dt;
  if (inc.skT < 15) return;
  inc.fl.sk = 1;
  const ids = certSkillIds(inc, Kd);
  if (!ids.length) return;
  const on = certSkillOn(inc, ids);
  if (on.v >= CERT_SK_LOW) return;
  const c = CERT_BY[on.id];
  const codes = certSkillCodes(on.id);
  const u = certSkilledUnit(inc, on.id, codes);
  if (!u) {
    // 全市沒有可派的受訓分隊：現場以基本技術處置
    inc.slow = Math.max(0.6, (inc.slow || 1) * 0.9);
    radio(inc, first.cs, '現場人員未受過' + c.n + '，以基本技術處置，作業較慢。');
    return;
  }
  inc.req = {
    t: 'need',
    s: '現場人員多未受過' + c.n + '，請求具' + c.n + '的分隊支援（建議' + SPOT[u.si].n + '）。',
    c: u.code,
    als: 0,
    cs: first.cs,
    cert: on.id,
  };
  inc.reqT = 22;
  radio(inc, first.cs, inc.req.s);
}
