// 山火的滅火作業：防火線、自動部署、空中灑水、人員與案件銜接
'use strict';

// 防火線：在分區火線外側隔一格的可燃格清除植被
function wfBreak(W, L, rate) {
  if (!L.length) return;
  let tgt = null,
    bd = 1e9;
  for (const c of L.slice(0, 6))
    for (const v of WF_D8) {
      const x = c.x + v[0] * 2,
        y = c.y + v[1] * 2,
        k = K(x, y);
      if (wfFu(x, y) <= 0 || W.F.has(k) || W.B.has(k) || W.BK.has(k)) continue;
      const d = -(W.bp[k] || 0);
      if (d < bd) {
        bd = d;
        tgt = k;
      }
    }
  if (tgt === null) return;
  W.bp[tgt] = (W.bp[tgt] || 0) + rate;
  if (W.bp[tgt] >= 1) {
    W.BK.add(tgt);
    delete W.bp[tgt];
  }
}
// 自動分派（AI 指揮）：
// - 幫浦車依「可及火線數 × 分區權重 ÷（已派車數+1）」分散到各分區：火頭最優先，兩翼次之（從側翼包夾火頭），逼近民宅的分區加權
// - 所有分區都沒有可及火線的幫浦車，改去開防火線，不閒置
// - 非幫浦車（與改派的幫浦車）在火頭下風處 3～4 格預開防火線，攔截火頭；火頭沒有火線時改到最長的分區
// - 每 30 秒重新評估一次自動派的車；手動指定的不動
// - 火場 6 公頃以上申請直升機，10 公頃以上或有道路到不了的火線就請地面班
const WF_SW = { head: 2, left: 1.3, right: 1.3, tail: 0.6 };
function wfAuto(inc, W, bySec) {
  const reach = {},
    thr = {};
  for (const k of WF_SECK) {
    const L = bySec[k].filter((c) => wfReach(c.x, c.y));
    reach[k] = L.length;
    thr[k] = L.some((c) => WF_D8.some((v) => wfUrban(c.x + v[0], c.y + v[1]))) ? 1 : 0;
  }
  const re = !(W.aiT > S.t);
  if (re) W.aiT = S.t + 30;
  const cnt = { head: 0, left: 0, right: 0, tail: 0 },
    us = onScene(inc).filter((u) => u.st === 'work' && wfCrewU(u));
  for (const u of us) {
    const a = W.as[u.id];
    if (a && a.task === 'water' && (a.man || !re) && bySec[a.sec].length) cnt[a.sec]++;
  }
  const longest = () =>
    WF_SECK.filter((k) => bySec[k].length).sort((a, b) => bySec[b].length - bySec[a].length)[0] || 'head';
  for (const u of us) {
    const a = W.as[u.id];
    if (a && a.man) continue;
    if (a && !re && bySec[a.sec].length && (a.task !== 'water' || reach[a.sec])) continue;
    let sec = null;
    if (wfPump(u))
      sec = WF_SECK.filter((k) => reach[k] > 0).sort(
        (x, y) =>
          (reach[y] * WF_SW[y] * (1 + thr[y])) / (cnt[y] + 1) - (reach[x] * WF_SW[x] * (1 + thr[x])) / (cnt[x] + 1),
      )[0];
    if (sec) {
      cnt[sec]++;
      W.as[u.id] = { sec, task: 'water' };
    } else W.as[u.id] = { sec: bySec.head.length ? 'head' : longest(), task: 'brk', ahead: 1 };
  }
  if (W.crew.st === 2 && !W.crew.man) W.crew.sec = bySec.head.length ? 'head' : longest();
  if (W.heli.st && !W.heli.man) {
    const nr = WF_SECK.filter((k) => bySec[k].length && !reach[k]);
    W.heli.sec =
      bySec.head.length && !reach.head
        ? 'head'
        : nr.sort((a, b) => bySec[b].length - bySec[a].length)[0] || (bySec.head.length ? 'head' : longest());
  }
  const far = W.E && W.E.some((c) => !wfReach(c.x, c.y));
  if (W.F.size >= 6 && !W.heli.st) wfHeli(inc, 1);
  if ((W.F.size >= 10 || (far && W.F.size >= 4)) && !W.crew.st) wfCrew(inc, 1);
}
// 火頭前方防火線：在火頭火線順風 3～4 格、橫向 ±2 格的範圍挑可燃格，優先接續已開工的格子、其次靠近道路（以道路為錨點）
function wfBreakAhead(W, L, rate) {
  if (!L.length) return;
  const d = W.wind.d,
    px = -d[1],
    py = d[0];
  let tgt = null,
    bd = -1e9;
  for (const c of L.slice(0, 8))
    for (const f of [3, 4])
      for (let l = -2; l <= 2; l++) {
        const x = Math.round(c.x + d[0] * f + px * l),
          y = Math.round(c.y + d[1] * f + py * l),
          k = K(x, y);
        if (wfFu(x, y) <= 0 || W.F.has(k) || W.B.has(k) || W.BK.has(k)) continue;
        const sc =
          (W.bp[k] || 0) * 10 +
          (wfReach(x, y) ? 1 : 0) -
          Math.abs(l) * 0.2 +
          (WF_D8.some((v) => W.BK.has(K(x + v[0], y + v[1]))) ? 2 : 0);
        if (sc > bd) {
          bd = sc;
          tgt = k;
        }
      }
  if (tgt === null) return wfBreak(W, L, rate);
  W.bp[tgt] = (W.bp[tgt] || 0) + rate;
  if (W.bp[tgt] >= 1) {
    W.BK.add(tgt);
    delete W.bp[tgt];
  }
}
function wfHeli(inc, ai) {
  const H = inc.wf.heli;
  if (H.st) return;
  H.st = 1;
  H.t = 280 + rng() * 120;
  radio(
    inc,
    '受理',
    (ai ? '（自動）' : '') + '已向空勤總隊申請直升機吊桶灑水，預估 ' + Math.ceil(H.t / 60) + ' 分鐘後抵達。',
  );
}
function wfCrew(inc, ai) {
  const C = inc.wf.crew;
  if (C.st) return;
  C.st = 1;
  C.t = 360 + rng() * 150;
  radio(
    inc,
    '受理',
    (ai ? '（自動）' : '') + '已請林務署與國軍支援地面人力，集結約 ' + Math.ceil(C.t / 60) + ' 分鐘。',
  );
}
// 由 stepIncident 呼叫：開啟作戰圖的山火案件改由作戰圖推進，不走抽象進度
function wfIncident(inc, dt, first) {
  if (inc.wf && inc.wf.trainWave) return;
  if (!inc.wf) wfInit(inc);
  const W = inc.wf;
  if (inc.req) {
    inc.reqT -= dt;
    if (inc.reqT <= 0) answer(inc, false, true);
  }
  if (first) wfStep(inc, dt);
  const act = W.F.size,
    ctl = W.E && W.peak > 1 ? Math.max(0, 1 - W.E.length / W.peak) : 0;
  // 建物防護場景還在進行時不結案
  if (!act && !W.done && !inc.tac) {
    W.mop += dt;
    if (W.mop >= 15) {
      W.done = 1;
      radio(
        inc,
        first ? first.cs : '現場',
        '山火撲滅、殘火處理完成，燒毀約 ' +
          W.B.size +
          ' 公頃' +
          (W.lost ? '、延燒民宅工寮 ' + W.lost + ' 處' : '') +
          '。',
      );
    }
  }
  const w = inc.dur * (W.done ? 1 : Math.min(0.96, act ? ctl * 0.9 : 0.95));
  if (w > inc.work) inc.work = w;
  const np = Math.min(inc.phs.length - 1, Math.floor((inc.work / inc.dur) * inc.phs.length));
  if (np > inc.ph) {
    inc.ph = np;
    radioPhaseSay(inc, first, inc.phs[np]);
  }
  if (!W.done) inc.left -= dt * (first ? 0.15 : 1);
}
function wfEnsure(W, inc) {
  if (!W) return null;
  if (!(W.F instanceof Map)) W.F = new Map();
  if (!(W.B instanceof Set)) W.B = new Set(Array.isArray(W.B) ? W.B : []);
  if (!(W.BK instanceof Set)) W.BK = new Set(Array.isArray(W.BK) ? W.BK : []);
  if (!(W.thr instanceof Set)) W.thr = new Set(Array.isArray(W.thr) ? W.thr : []);
  if (!(W.hit instanceof Set)) W.hit = new Set(Array.isArray(W.hit) ? W.hit : []);
  if (!W.bp || typeof W.bp !== 'object') W.bp = {};
  if (!W.as || typeof W.as !== 'object') W.as = {};
  if (!Array.isArray(W.o) || W.o.length < 2) W.o = inc ? [inc.x, inc.y] : [0, 0];
  if (!W.wind || !Array.isArray(W.wind.d)) W.wind = { d: [0, 1], nm: '北風 3 m/s', v: 0.4, ms: 3 };
  if (!W.heli || typeof W.heli !== 'object') W.heli = { st: 0, t: 0, n: 0, sec: 'head', cd: 0, fx: [] };
  if (!Array.isArray(W.heli.fx)) W.heli.fx = [];
  if (!W.crew || typeof W.crew !== 'object') W.crew = { st: 0, t: 0, n: 0, sec: 'head' };
  if (!Number.isFinite(W.peak) || W.peak < 1) W.peak = Math.max(1, W.F.size);
  return W;
}
