// 執勤戰情統計與結案歷史檔案（生涯累計、近期每日趨勢、分隊出勤負荷、案件熱區點位、戰術結案報告 AAR 回看）
// 不使用任何亂數，不影響確定性模擬；結構為純 JSON，隨存檔自動保存
'use strict';
const STATS_DAYS = 15;
const STATS_HIST = 50;
const STATS_HEAT = 180;

function statsEnsure() {
  if (!S.stats) {
    S.stats = {
      tot: {
        ok: 0,
        fail: 0,
        fire: 0,
        ems: 0,
        resc: 0,
        other: 0,
        tac: 0,
        s: 0,
        a: 0,
        b: 0,
        c: 0,
        d: 0,
        arrSum: 0,
        arrN: 0,
      },
      days: [],
      st: {},
      heat: [],
      hist: [],
      nextId: 1,
    };
  }
  const st = S.stats;
  if (!st.tot)
    st.tot = {
      ok: 0,
      fail: 0,
      fire: 0,
      ems: 0,
      resc: 0,
      other: 0,
      tac: 0,
      s: 0,
      a: 0,
      b: 0,
      c: 0,
      d: 0,
      arrSum: 0,
      arrN: 0,
    };
  if (!st.days) st.days = [];
  if (!st.st) st.st = {};
  if (!st.heat) st.heat = [];
  if (!st.hist) st.hist = [];
  if (!st.nextId) st.nextId = 1;
  return st;
}

function statsDayRow(day) {
  const st = statsEnsure();
  let d = st.days[0];
  if (!d || d.day !== day) {
    d = { day, ok: 0, fail: 0, fire: 0, ems: 0, resc: 0, other: 0, arrSum: 0, arrN: 0, rep: Math.round(S.rep) };
    st.days.unshift(d);
    if (st.days.length > STATS_DAYS) st.days.length = STATS_DAYS;
  }
  return d;
}

function statsClsKey(cls) {
  if (cls === '火警') return 'fire';
  if (cls === '救護') return 'ems';
  if (cls === '救助') return 'resc';
  return 'other';
}

// 紀錄分隊出勤次數（不含外縣市支援、訓中）
function statsOnDispatch(u) {
  if (!u || u.ma || u.trainee || u.hq || u.si == null || !SPOT[u.si]) return;
  if (TRAIN.inc) return;
  const st = statsEnsure();
  const row = st.st[u.si] || (st.st[u.si] = { disp: 0, arr: 0, ok: 0 });
  row.disp++;
}

// 紀錄首車到場時間與分隊到場次數
function statsOnArrive(u, inc) {
  if (!inc || inc.train || TRAIN.inc) return;
  kpiOnArrive(u, inc);
  if (!inc.tArr) inc.tArr = S.t;
  if (!u || u.ma || u.trainee || u.hq || u.si == null || !SPOT[u.si]) return;
  const st = statsEnsure();
  const row = st.st[u.si] || (st.st[u.si] = { disp: 0, arr: 0, ok: 0 });
  row.arr++;
}

// 萃取或彙整戰術結案報告（保留純 JSON、限縮事件數以節省存檔空間）
function statsExtractRep(inc) {
  let r = inc._tacRep || (inc.tac && inc.tac.report) || (inc.wf && inc.wf.lastRep) || null;
  if (!r && inc.tacS && inc.tacS.length) {
    const reps = inc.tacS.map((B) => B.report).filter(Boolean);
    if (reps.length === 1) r = reps[0];
    else if (reps.length > 1) {
      /** @type {Record<string, number>} */
      const sc = {};
      /** @type {string[]} */
      const na = [];
      const notes = [],
        strat = [],
        ev = [];
      let dur = 0;
      // 每一項只平均有評到的分區；全部分區都不計的項目才不計
      for (const k of ['time', 'resc', 'safe', 'loss']) {
        const on = reps.filter((x) => !(x.na || []).includes(k));
        if (!on.length) na.push(k);
        sc[k] = Math.round((on.length ? on : reps).reduce((a, x) => a + x.sc[k], 0) / (on.length || reps.length));
      }
      for (const x of reps) {
        dur = Math.max(dur, x.dur || 0);
        for (const n of x.notes || []) if (n !== '無明顯缺失' && !notes.includes(n)) notes.push(n);
        for (const sf of x.strat || []) if (!strat.some((y) => y.g === sf.g && y.n === sf.n)) strat.push(sf);
        for (const e of x.ev || []) ev.push(e);
      }
      const m = reps.length;
      const sum = (/** @type {'lost' | 'lodd'} */ k) => reps.reduce((a, x) => a + (x[k] || 0), 0);
      const { avg, grade, cap } = tacGrade(sc, na, sum('lost'), sum('lodd'));
      ev.sort((a, b) => a.t - b.t);
      r = {
        nm: (inc.nm || (KIND[inc.k] && KIND[inc.k].n) || inc.k) + ' · ' + inc.addr + '（分區彙整）',
        dur,
        grade,
        avg: Math.round(avg),
        cap,
        na,
        sc,
        notes: notes.length ? notes : ['無明顯缺失'],
        sum: [['分區數', m + ' 區']].concat(reps[0].sum || []),
        ev,
        strat,
      };
    }
  }
  if (!r) return null;
  return {
    nm: r.nm,
    dur: Math.round(r.dur || 0),
    grade: r.grade,
    avg: Math.round(r.avg || 0),
    cap: r.cap || '',
    na: (r.na || []).slice(),
    sc: {
      time: Math.round((r.sc && r.sc.time) || 0),
      resc: Math.round((r.sc && r.sc.resc) || 0),
      safe: Math.round((r.sc && r.sc.safe) || 0),
      loss: Math.round((r.sc && r.sc.loss) || 0),
    },
    notes: (r.notes || []).slice(0, 12),
    sum: wuFinal(inc, r.sum || []).slice(0, 15),
    ev: (r.ev || []).slice(-40).map((e) => ({ t: Math.round(e.t || 0), ty: e.ty, s: e.s })),
    strat: (r.strat || []).slice(0, 10),
  };
}

// 案件結案或逾時時寫入執勤統計、熱區與歷史檔案
function statsRecord(inc, ok, repDelta) {
  if (!inc || inc.train || TRAIN.inc || S.side) return;
  kpiRecord(inc);
  stnRememberCase(inc, ok);
  venueRecord(inc, ok);
  mallClose(inc, ok);
  traitClose(inc, ok);
  const st = statsEnsure();
  const Kd = KIND[inc.k] || { n: inc.k, cls: '其他' };
  const ck = statsClsKey(Kd.cls);
  const d = statsDayRow(S.day);
  const arr = inc.tArr && inc.tArr >= inc.t0 ? Math.max(1, Math.round(inc.tArr - inc.t0)) : 0;
  const dur = Math.max(1, Math.round(S.t - (inc.t0 || S.t)));
  if (ok) {
    st.tot.ok++;
    d.ok++;
    if (ck === 'ems') d.emsOk = (d.emsOk || 0) + 1; // 處理好的救護案（一日救護量成就）
  } else {
    st.tot.fail++;
    d.fail++;
  }
  st.tot[ck]++;
  d[ck]++;
  if (arr > 0) {
    st.tot.arrSum += arr;
    st.tot.arrN++;
    d.arrSum += arr;
    d.arrN++;
  }
  d.rep = Math.round(S.rep);
  if (ok) {
    const seenSt = new Set();
    for (const u of S.units) {
      if (u.inc === inc.id && !u.ma && !u.trainee && !u.hq && u.si != null && SPOT[u.si] && !seenSt.has(u.si)) {
        seenSt.add(u.si);
        const row = st.st[u.si] || (st.st[u.si] = { disp: 0, arr: 0, ok: 0 });
        row.ok++;
      }
    }
  }
  const repObj = statsExtractRep(inc);
  achCase(inc, ok, repObj);
  wuRecord(inc, st, inc.nm || Kd.n, ck === 'fire');
  if (repObj) {
    st.tot.tac++;
    const gk = String(repObj.grade || '').toLowerCase();
    if (gk === 's' || gk === 'a' || gk === 'b' || gk === 'c' || gk === 'd') st.tot[gk]++;
  }
  st.heat.unshift({ x: inc.x, y: inc.y, cls: ck, fail: ok ? 0 : 1, day: S.day });
  if (st.heat.length > STATS_HEAT) st.heat.length = STATS_HEAT;
  st.hist.unshift({
    id: st.nextId++,
    day: S.day,
    t: Math.round(S.t),
    nm: inc.nm || Kd.n,
    k: inc.k,
    cls: Kd.cls,
    ck,
    addr: inc.addr || '',
    x: inc.x,
    y: inc.y,
    ok: ok ? 1 : 0,
    arr,
    dur,
    wl: wuHas(inc) && inc.wu ? Math.round(inc.wu.L) : 0,
    repD: +(repDelta || 0).toFixed(1),
    grade: repObj ? repObj.grade : '',
    avg: repObj ? repObj.avg : 0,
    emsGradeLabel: inc.emsRating ? inc.emsRating.label : '',
    repObj,
  });
  if (st.hist.length > STATS_HIST) st.hist.length = STATS_HIST;
}

// 每日結算時更新前一日收尾評鑑快照
function statsDaily() {
  const st = statsEnsure();
  if (st.days.length && st.days[0].day === S.day - 1) st.days[0].rep = Math.round(S.rep);
}

// 依歷史紀錄 ID 開啟已歸檔的戰術結案報告
function statsOpenRep(histId) {
  const st = statsEnsure();
  const h = st.hist.find((x) => x.id === histId);
  if (!h || !h.repObj) {
    msg = '本案沒有歸檔的戰術結案報告';
    return;
  }
  tacShowRep(h.repObj);
}
