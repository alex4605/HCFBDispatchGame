// 演唱會：排場次、公告、事前準備、當天各時段的案件、散場推擠與維安事件、結算（資料在 js/data/shows.js）
// S.show.next 是下一場；當天 14:00 起多一個 live（進行中的狀態），隔天清晨前全部處理完就結算
// 場次與事件內容都用雜湊決定，不取用模擬亂數；只有成案本身（spawn、makeInc）才用
'use strict';

const SHOW_LATE_D = 2; // 遇到特殊日延後幾天
const SHOW_MED_P = 0.4; // 醫護站自行處理的比例
const SHOW_FLOW_P = 0.4; // 分批散場後，散場案件減少的比例
const SHOW_LANG_P = [0.9, 0.25]; // 外國遊客報案語言不通的機率：沒有、有多語服務台
const SHOW_STOP_S = 40; // 演出中止後的散場時間（秒）

/** 這一場的固定雜湊 0～1 @param {number} id 場次編號 @param {string | number} tag */
const showH = (id, tag) => (talkHash('show' + (S.seed || 1) + '|' + id + '|' + tag) % 1e6) / 1e6;
/** 某天某個時刻的模擬秒數 @param {number} day @param {number} h */
const showAt = (day, h) => (day - 1 + (h * 60 - GAME_DAY_START_MIN) / 1440) * DAY_LEN;
/** 場館 @param {any} x */
const showVenue = (x) => LMK.find((m) => m.k === x.v) || null;
/** 名稱：演出者加上演唱會 @param {any} x */
const showName = (x) => x.act + '演唱會';
/** 已經公告的下一場（還沒公告就是 null） */
function showNext() {
  const x = S.show && S.show.next;
  return x && S.day >= x.ann ? x : null;
}
/** 現在的時段：-1 還沒開始、0 進場、1 演出、2 散場、3 結束後收尾 @param {any} x */
function showPhase(x) {
  const L = x && x.live;
  if (!L) return -1;
  let p = -1;
  while (p < 3 && S.t >= L.t[p + 1]) p++;
  return p;
}
/** 事前準備的費用；0 是這個等級用不到 @param {string} k @param {any} x */
const showPrepCost = (k, x) => SHOW_PREP[k].c[x.lv];

/** 等級：國際級第 8 天後才有，太久沒有就一定排一場 @param {any} W @param {number} id @param {number} day */
function showLvOf(W, id, day) {
  const r = showH(id, 'lv'),
    last = W.log.slice(0, 4);
  if (day >= 8 && (r >= 0.75 || (last.length >= 4 && !last.some((/** @type {any} */ l) => l.lv === 2)))) return 2;
  return r < 0.4 ? 0 : 1;
}
/** 排下一場 @param {any} W S.show */
function showPlan(W) {
  const id = ++W.n,
    gap = 3 + Math.floor(showH(id, 'gap') * 4);
  let day = Math.max(4, S.day + gap);
  const lv = showLvOf(W, id, day),
    V = SHOW_LV[lv];
  day = Math.max(day, S.day + V.lead);
  const acts = SHOW_ACTS[lv].filter((a) => !W.log.slice(0, 3).some((/** @type {any} */ l) => l.act === a)),
    v = V.ven[Math.floor(showH(id, 'ven') * V.ven.length)];
  let ppl = V.ppl[0] + showH(id, 'ppl') * (V.ppl[1] - V.ppl[0]);
  if (v === 'dome') ppl = Math.min(ppl, SHOW_DOME_MAX);
  W.next = {
    id,
    lv,
    v,
    act: acts[Math.floor(showH(id, 'act') * acts.length)],
    ppl: Math.round(ppl / 500) * 500,
    day,
    ann: day - V.lead,
    prep: {},
  };
  const m = showVenue(W.next);
  if (!m) W.next = null;
  else W.next.vn = m.n;
}

/** 每日：排場次、公告、提醒 */
function showDaily() {
  if (TRAIN.inc || S.side) return;
  const W = S.show || (S.show = { n: 0, next: null, log: [] });
  const x0 = W.next;
  // 昨晚的案件到清晨還沒處理完：先結算
  if (x0 && x0.live) showSettle(W);
  else if (x0 && x0.day < S.day) x0.day = S.day; // 訓練佔掉整天：改到今天
  if (!W.next) showPlan(W);
  const x = W.next;
  if (!x) return;
  const V = SHOW_LV[x.lv];
  if (S.day === x.ann)
    uiToast(
      '🎤 ' + V.n + '演唱會公告',
      showName(x) + '，第 ' + x.day + ' 天在' + x.vn + '，預估 ' + x.ppl.toLocaleString('en-US') + ' 人。' + V.d + '。',
      'info',
      7000,
    );
  else if (S.day === x.day)
    uiToast('🎤 今晚有演唱會', showName(x) + '，19:00 在' + x.vn + '開演，14:00 開始排隊。', 'info', 6000);
}

/** 事前準備：開始排隊之前都能安排 @param {string} k */
function showPrep(k) {
  const x = showNext(),
    P = SHOW_PREP[k];
  if (!x || !P || x.live || x.prep[k]) return;
  const c = showPrepCost(k, x);
  if (!c) return;
  if (S.money < c) {
    msg = '經費不足：' + P.n + '需 ' + fmtMoney(c);
    return;
  }
  S.money -= c;
  acctLog('show', -c);
  x.prep[k] = 1;
  msg = '已安排：' + P.n + '（-' + fmtMoney(c) + '）';
}

/** 依權重挑一個案件，用過的權重降低 @param {any[]} pool @param {number} r @param {Map<any, number>} used */
function showPick(pool, r, used) {
  const w = (/** @type {any} */ c) => c.w * Math.pow(0.35, used.get(c) || 0);
  let q = r * pool.reduce((a, c) => a + w(c), 0);
  const c = pool.find((e) => (q -= w(e)) < 0) || pool[pool.length - 1];
  used.set(c, (used.get(c) || 0) + 1);
  return c;
}
/**
 * 排好當天的事件；事前準備在這裡生效
 * @param {any} x @param {number[]} t 各時段開始的秒數 @returns {any[]} t 時刻、c 案件、done 醫護站自行處理
 */
function showEvents(x, t) {
  const V = SHOW_LV[x.lv],
    P = x.prep,
    h = (/** @type {string} */ tag) => showH(x.id, tag),
    n = Math.round(V.n0 * (0.85 + h('n') * 0.3) * sdayScale()),
    pool = SHOW_CASES.filter((c) => c.lv <= x.lv),
    used = new Map(),
    /** @type {any[]} */
    Q = [],
    when = (/** @type {number} */ ph, /** @type {number} */ r) => t[ph] + (t[ph + 1] - t[ph]) * (0.08 + 0.84 * r);
  const add = (/** @type {any} */ c, /** @type {string} */ tag) => Q.push({ t: when(c.ph, h('t' + tag)), c });
  for (let i = 0; i < n; i++) {
    // 進場三成、演出四成、散場三成，輪流分配
    const ph = [1, 0, 2, 1, 0, 2, 1, 0, 2, 1][i % 10],
      c = showPick(pool.filter((e) => e.ph === ph), h('c' + i), used); // prettier-ignore
    if (ph === 2 && P.flow && h('f' + i) < SHOW_FLOW_P) continue;
    add(c, String(i));
    if (c.med && P.med && h('m' + i) < SHOW_MED_P) Q[Q.length - 1].done = 1;
  }
  const sp = V.sec * (P.sec ? 0.4 : 1),
    secs = SHOW_SEC.filter((c) => c.lv <= x.lv);
  if (h('s1') < sp) add(showPick(secs, h('k1'), used), 's1');
  if (x.lv === 2 && h('s2') < sp / 2) add(showPick(secs, h('k2'), used), 's2');
  // 大型事件一場最多一件
  if (h('atk') < V.atk * (P.sec ? 0.34 : 1)) add(SHOW_ATK, 'atk');
  else if (h('crush') < V.crush * (P.flow ? 0.25 : 1)) add(SHOW_CRUSH, 'crush');
  return Q.sort((a, b) => a.t - b.t);
}

/** 有真的災害（不含防空演習）：預警中或進行中 */
function showBadDay() {
  const s = S.sday,
    e = s && (s.cur || (s.sched && !s.sched.hide ? s.sched : null));
  return e && e.k !== 'resilience' ? e : null;
}
/** 開始排隊：有災害就延期 @param {any} x */
function showStart(x) {
  const e = showBadDay();
  if (e) {
    x.day = S.day + SHOW_LATE_D;
    msg = '🎤 ' + showName(x) + '因' + sdayEvName(e) + '延到第 ' + x.day + ' 天，已安排的準備保留';
    uiToast('演唱會延期', showName(x) + '改到第 ' + x.day + ' 天。', 'warn', 6000);
    return;
  }
  const t = SHOW_H.map((h) => showAt(x.day, h));
  x.live = { t, q: showEvents(x, t), ok: 0, fail: 0, med: 0, duty: 0, ph: -1 };
}
/** 煙火消防駐點：一件公務，派水箱車到場館 @param {any} x @param {any} m */
function showDuty(x, m) {
  const D = DUTY.find((d) => d.show),
    at = m.cells.map((/** @type {number[]} */ c) => [c, nbRoad(c[0], c[1])]).find((/** @type {any[]} */ c) => c[1]);
  if (!D || !at) return;
  x.live.duty = uid++;
  S.duties.push({
    id: x.live.duty,
    n: D.n,
    code: D.c,
    dur: D.d,
    rep: D.rep,
    sc: D.sc,
    ev: null, // 灼傷由當晚的事件決定，不另外抽
    x: at[0][0],
    y: at[0][1],
    ax: at[1][0],
    ay: at[1][1],
    left: 75,
    unit: null,
    run: 0,
    addr: lmkName(m),
  });
}
/** 駐點的水箱車現在在場館 @param {any} x */
const showDutyOn = (x) => S.units.some((u) => u.st === 'duty' && u.duty === x.live.duty);

/** 案件地點 @param {any} c @param {any} m 場館 @param {any} ov @returns {any} */
function showSpawn(c, m, ov) {
  // 同一個場館可能同時有好幾件：挑離其他案件至少兩格的位置
  if (c.at === 'v') {
    const free = m.cells.filter((/** @type {number[]} */ q) =>
      S.inc.every((i) => Math.abs(i.x - q[0]) + Math.abs(i.y - q[1]) >= 2),
    );
    if (free.length) return lmkPut(m, c.k, ov, free);
  }
  const st = c.at === 's' ? LMK.filter((q) => q.k === 'hsr' || q.k === 'tra') : [],
    s = st[Math.floor(showH(st.length, 'st' + S.day + S.inc.length) * st.length)];
  if (s && !S.inc.some((i) => i.lm === venueKey(s))) return lmkPut(s, c.k, ov);
  const o = s || (c.at === 'h' && LMK.find((q) => q.k === 't85')) || m,
    r = (o.w + o.h) / 2 + 4;
  return spawn({
    k: c.k,
    where: (/** @type {number} */ px, /** @type {number} */ py) =>
      inCity(px, py) && Math.abs(px - o.p[0]) + Math.abs(py - o.p[1]) <= r,
    ov,
  });
}
/** 一個事件發生：成案，或由現場的人處理掉；沒有合適的位置回傳 false @param {any} x @param {any} e */
function showFire(x, e) {
  const L = x.live,
    c = e.c,
    m = showVenue(x);
  if (e.done || (c.fire && showDutyOn(x)) || !m) {
    L.med++;
    return true;
  }
  /** @type {any} */
  const ov = { lines: [c.ln] };
  if (c.nm) ov.nm = c.nm;
  if (KIND[c.k].cls === '救護') ov.langP = c.far ? SHOW_LANG_P[x.prep.lang ? 1 : 0] : 0;
  const inc = showSpawn(c, m, ov);
  if (!inc) return false;
  inc.show = x.id;
  if (x.prep.med && c.med) inc.dur = Math.max(4, Math.round(inc.dur * 0.8));
  if (x.prep.sec) inc.polFast = 1;
  return true;
}

/** 每幀：到時間就開始、讓事件發生、換時段、結算 */
function showStep() {
  const W = S.show,
    x = W && W.next;
  if (!W || !x || TRAIN.inc || S.side) return;
  if (!x.live) {
    if (S.day === x.day && S.t >= showAt(x.day, SHOW_H[0])) showStart(x);
    return;
  }
  const L = x.live;
  // 演出途中發生地震、停電等災害：中止並提前散場
  if (!L.stop && S.t < L.t[2] && S.sday && S.sday.cur && showBadDay()) {
    L.stop = 1;
    const k = SHOW_STOP_S / (L.t[3] - L.t[2]);
    L.q = L.q.filter((/** @type {any} */ e) => e.c.ph === 2);
    for (const e of L.q) e.t = S.t + (e.t - L.t[2]) * k;
    L.t[0] = L.t[1] = L.t[2] = S.t;
    L.t[3] = S.t + SHOW_STOP_S;
    uiToast(
      '演唱會中止',
      showName(x) + '提前散場，' + x.ppl.toLocaleString('en-US') + ' 人同時離開場館。',
      'warn',
      6000,
    );
  }
  const ph = showPhase(x);
  if (ph !== L.ph) {
    L.ph = ph;
    if (ph === 2 && !L.stop) msg = '🎤 ' + showName(x) + '散場，' + x.vn + '周邊人潮與車潮湧出';
    else if (ph === 1) msg = '🎤 ' + showName(x) + '開演，' + x.vn + '內約 ' + x.ppl.toLocaleString('en-US') + ' 人';
  }
  const m = showVenue(x);
  if (!L.duty && !L.stop && m && S.t >= showAt(x.day, SHOW_DUTY_H)) showDuty(x, m);
  while (L.q.length && S.t >= L.q[0].t) {
    const e = L.q.shift();
    if (showFire(x, e)) continue;
    // 附近暫時沒有空位：晚一點再試，試五次就算了
    e.n = (e.n || 0) + 1;
    if (e.n < 5) {
      e.t = S.t + 4;
      L.q.push(e);
      L.q.sort((/** @type {any} */ a, /** @type {any} */ b) => a.t - b.t);
    }
  }
  if (ph === 3 && !L.q.length && !S.inc.some((i) => i.show === x.id)) showSettle(W);
}
/** 結案／逾時統計 @param {any} inc @param {number} ok */
function showDone(inc, ok) {
  const x = S.show && S.show.next;
  if (!x || !x.live || x.id !== inc.show) return;
  if (ok) x.live.ok++;
  else x.live.fail++;
}
/** 結算：依處理比例給協力金與評鑑，接著排下一場 @param {any} W S.show */
function showSettle(W) {
  const x = W.next,
    L = x.live,
    V = SHOW_LV[x.lv],
    // 到清晨還沒處理完的不算失敗，也不算處理好
    left = S.inc.filter((i) => i.show === x.id).length,
    tot = L.ok + L.fail + left,
    rate = tot ? L.ok / tot : 1,
    gi = rate >= 0.9 ? 0 : rate >= 0.75 ? 1 : rate >= 0.5 ? 2 : 3,
    f = [1, 0.6, 0.2, 0][gi],
    money = Math.round(V.pay * f);
  const rg = f ? repGain(V.rep * f, '演唱會應變') : 0;
  if (money) {
    S.money += money;
    acctLog('show', money);
  }
  if (gi === 0) pubAdd(0.4 * (x.lv + 1), '演唱會平安落幕');
  else if (gi === 3) pubAdd(-0.8 * (x.lv + 1), '演唱會應變不力');
  const r = {
    day: x.day,
    lv: x.lv,
    act: x.act,
    vn: x.vn,
    ok: L.ok,
    n: tot,
    med: L.med,
    stop: L.stop || 0,
    grade: 'ABCD'[gi],
    money,
    rep: Math.round(rg * 10) / 10,
  };
  W.log.unshift(r);
  W.log.length = Math.min(W.log.length, 8);
  W.next = null;
  const s =
    (tot ? '處理 ' + L.ok + '/' + tot + ' 件' : '沒有需要出勤的案件') +
    (L.med ? '，現場自行處理 ' + L.med + ' 人' : '') +
    '，評等 ' +
    r.grade +
    (money ? '，協力金 +' + fmtMoney(money) : '') +
    (rg ? '，評鑑 +' + r.rep : '');
  msg = '🎤 ' + showName(x) + '結算：' + s;
  uiToast('🎤 演唱會結算', showName(x) + '：' + s, gi < 2 ? 'ok' : 'warn', 7000);
  showPlan(W);
}

/** 場館周邊的回堵（路況引擎每次重算時取用） @returns {{ x: number, y: number, hops: number, sev: number, label: string }[]} */
function showJams() {
  const x = typeof S === 'object' && S && S.show ? S.show.next : null,
    ph = showPhase(x),
    m = ph >= 0 && ph < 3 ? showVenue(x) : null;
  if (!m) return [];
  const L = x.live,
    [hops, sev] = SHOW_LV[x.lv].jam,
    f = (S.t - L.t[ph]) / Math.max(1, L.t[ph + 1] - L.t[ph]),
    // 進場慢慢塞起來，演出中緩和，散場最塞、之後消散
    k = ph === 0 ? 0.45 + 0.4 * f : ph === 1 ? 0.35 : 1 - 0.5 * f,
    q = m.cells.map((/** @type {number[]} */ c) => nbRoad(c[0], c[1])).filter(Boolean),
    P = x.prep.route ? 0.6 : 1;
  // 場館四周各取一個路口，不會只塞一邊
  const ends = [q[0], q[q.length - 1]].filter(Boolean);
  return ends.map((e) => ({
    x: e[0],
    y: e[1],
    hops: Math.max(2, Math.round(hops * (0.5 + 0.5 * k))),
    sev: sev * k * P,
    label: ph === 2 ? '演唱會散場' : '演唱會人潮',
  }));
}

/** 讀檔：時間回到當天清晨，進行中的場次重新開始；跨日的直接排下一場 */
function showAfterLoad() {
  const W = S.show,
    x = W && W.next;
  if (!W || !x) return;
  const was = x.live;
  delete x.live;
  if (was && x.day < S.day) showPlan(W);
}
