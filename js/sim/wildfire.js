// 山火戰略作戰圖：火場在大地圖格子上擴展（每格約 1 公頃），受風向、坡度（地形起伏）、晝夜影響；
// 依風向把火線分成火頭、左翼、右翼、火尾四個分區，把到場車輛與外部支援派到分區執行地面水線、防火線、直升機灑水
'use strict';
const WF_SEC = { head: '火頭', left: '左翼', right: '右翼', tail: '火尾' };
const WF_SECK = ['head', 'left', 'right', 'tail'];
const WF_SCOL = { head: '#e2564f', left: '#e9a13b', right: '#d8c45a', tail: '#7db3e8' };
const WF_TASK = { water: '地面水線', brk: '防火線' };
const WF_D8 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
// 燃料：林地 1、草地與農地 .5、市區街廓（房舍）.7、產業道路 .25（窄路擋不太住）、其他道路與水域 0
function wfFu(x, y) {
  if (x < 0 || y < 0 || x >= N || y >= N) return 0;
  const k = K(x, y),
    t = TR[k],
    r = RD[k];
  if (t === 1) return 0;
  if (r) return r === 5 ? 0.25 : 0;
  if (t === 2) return 1;
  if (t === 3 || t === 4) return 0.4;
  return 0.35;
}
const wfUrban = (x, y) =>
  x >= 0 && y >= 0 && x < N && y < N && !RD[K(x, y)] && (TR[K(x, y)] === 0 || TR[K(x, y)] === 3);
// 夜間：直升機停飛；濕度升高，延燒趨緩（與現場畫面的晝夜循環一致）
const wfNight = () => {
  const d = (((S.t % DAY_LEN) + DAY_LEN) % DAY_LEN) / DAY_LEN;
  return d > 0.62 && d < 0.95;
};
// 可以排進火線的車：救護、指揮與水庫車只在後方支援
const wfCrewU = (u) => !isEmsCode(u.code) && !['41', '指', '61'].includes(u.code);
const wfPump = (u) => !!CODE[u.code].cap && u.code !== '61';
function wfInit(inc) {
  // 起火點：離報案地點最近的林地（不是道路）
  let o = null,
    bd = 1e9;
  // 偏好成片林地：距離減去周圍林地密度
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      if (TR[K(x, y)] !== 2 || RD[K(x, y)]) continue;
      let fd = 0;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (ter(x + a, y + b) === 2) fd++;
      const d = Math.hypot(x - inc.x, y - inc.y) - fd * 0.4;
      if (d < bd) {
        bd = d;
        o = [x, y];
      }
    }
  if (!o) o = [inc.x, inc.y];
  const W = (inc.wf = {
    F: new Map(),
    B: new Set(),
    BK: new Set(),
    bp: {},
    o,
    wind: tacWind(),
    peak: 1,
    as: {},
    auto: 1,
    heli: { st: 0, t: 0, n: 0, sec: 'head', cd: 0, fx: [] },
    crew: { st: 0, t: 0, n: 0, sec: 'head' },
    thr: new Set(),
    hit: new Set(),
    lost: 0,
    mop: 0,
    done: 0,
    t0: S.t,
  });
  const minV = inc.wfLv ? 0.55 : 0.3;
  if (W.wind.v < minV) {
    W.wind.v = inc.wfLv ? 0.55 : 0.4;
    W.wind.ms = inc.wfLv ? 5 : 3;
    W.wind.nm = W.wind.nm.replace(/\d+ m/, W.wind.ms + ' m');
  }
  wfIgn(W, o[0], o[1], 0.6);
  // 到場前已燒了一段時間：依通報面積先擴展。若先前以抽象進度處理（玩家沒開作戰圖），依經過時間放大火場、
  // 依已完成進度把內圈轉為已燒毀，讓接手時的火場與先前進度一致
  const p = inc.dur ? Math.min(0.9, (inc.work || 0) / inc.dur) : 0,
    grow = inc.wfAbs ? 1 + Math.min(1.5, (S.t - inc.t0) / 500) : 1;
  const baseN = (inc.wfLv ? 14 : 10) + Math.round((inc.pm.area || 80) / 25);
  const n = Math.min(inc.wfLv ? 24 : 18, Math.round(baseN * grow));
  for (let i = 0; i < n * 3 && W.F.size < n; i++) {
    const ks = [...W.F.keys()],
      k = ks[Math.floor(rng() * ks.length)],
      x = (k / N) | 0,
      y = k % N,
      d = pick(WF_D8);
    wfIgn(W, x + d[0], y + d[1], 0.3 + rng() * 0.4);
  }
  if (inc.wfAbs && p > 0) {
    const L = [...W.F].sort(
      (a, b) => Math.hypot(a[1].x - o[0], a[1].y - o[1]) - Math.hypot(b[1].x - o[0], b[1].y - o[1]),
    );
    for (const [k] of L.slice(0, Math.floor(L.length * p))) {
      W.F.delete(k);
      W.B.add(k);
    }
    const e = wfEdges(W).E.length;
    W.peak = Math.max(1, Math.round(e / Math.max(0.1, 1 - p)));
  }
  // 特殊日整備措施：空勤駐點／林務國軍預編直接啟動快速出勤
  if (inc.wfHeliFast) {
    W.heli.st = 1;
    W.heli.t = 45;
  }
  if (inc.wfCrewFast) {
    W.crew.st = 1;
    W.crew.t = 60;
  }
  radio(
    inc,
    '受理',
    inc.wfAbs
      ? '開啟山火作戰圖：目前燃燒約 ' +
          W.F.size +
          ' 公頃、已燒毀 ' +
          W.B.size +
          ' 公頃，' +
          W.wind.nm +
          '，火頭往' +
          wfDirN(W.wind.d) +
          '延燒。'
      : '山林火警啟動山火作戰圖：起火點在' +
          inc.addr +
          '附近林地，' +
          W.wind.nm +
          '，火頭往' +
          wfDirN(W.wind.d) +
          '延燒' +
          (inc.wfHeliFast || inc.wfCrewFast ? '；預置空勤與地面支援正迅速投入。' : '。'),
  );
}
function wfDirN(d) {
  const a = (Math.atan2(d[1], d[0]) * 180) / Math.PI;
  return ['東', '東南', '南', '西南', '西', '西北', '北', '東北'][((Math.round(a / 45) % 8) + 8) % 8];
}
function wfIgn(W, x, y, h) {
  const k = K(x, y);
  if (W.prot && W.prot.has(k)) return false;
  if (x < 0 || y < 0 || x >= N || y >= N || W.F.has(k) || W.B.has(k) || W.BK.has(k)) return false;
  const fu = wfFu(x, y);
  if (fu <= 0) return false;
  W.F.set(k, { x, y, h, fu, f0: fu, wet: 0 });
  return true;
}
// 火線（仍有可燃鄰格的燃燒格）與分區：以火場重心為中心，順風方向為火頭、逆風為火尾，左右為兩翼
function wfEdges(W) {
  let cx = 0,
    cy = 0,
    n = 0;
  for (const c of W.F.values()) {
    cx += c.x;
    cy += c.y;
    n++;
  }
  if (!n) return { cx: W.o[0], cy: W.o[1], E: [] };
  cx /= n;
  cy /= n;
  const E = [],
    d = W.wind.d;
  for (const c of W.F.values()) {
    if (c.h < 0.05) continue;
    if (
      !WF_D8.some((v) => {
        const x = c.x + v[0],
          y = c.y + v[1],
          k = K(x, y);
        return wfFu(x, y) > 0 && !W.F.has(k) && !W.B.has(k) && !W.BK.has(k);
      })
    )
      continue;
    let vx = c.x - cx,
      vy = c.y - cy;
    const l = Math.hypot(vx, vy);
    if (l < 0.5) {
      vx = d[0];
      vy = d[1];
    } else {
      vx /= l;
      vy /= l;
    }
    const dot = vx * d[0] + vy * d[1],
      cr = vx * d[1] - vy * d[0];
    c.sec = dot > 0.55 ? 'head' : dot < -0.55 ? 'tail' : cr > 0 ? 'left' : 'right';
    E.push(c);
  }
  return { cx, cy, E };
}
// 是否在地面水線可及範圍：2 格內有車輛可到的道路
function wfReach(x, y) {
  for (let dx = -2; dx <= 2; dx++)
    for (let dy = -2; dy <= 2; dy++) {
      const a = x + dx,
        b = y + dy;
      if (a >= 0 && b >= 0 && a < N && b < N && RD[K(a, b)]) return true;
    }
  return false;
}
// 每秒：燃燒、延燒、壓制、防火線、直升機、外部人力、威脅民宅
// 陣風、飛火開關（測試用）
// abs：玩家沒開作戰圖時用抽象進度（測試可關掉以強制跑作戰圖）
const WF_OPT = { gust: 1, spot: 1, abs: 1 };
function wfStep(inc, dt) {
  const W = inc.wf;
  W.acc = (W.acc || 0) + dt;
  if (W.acc < 1) return;
  const s = W.acc;
  W.acc = 0;
  const night = wfNight(),
    rain = !!W.rain,
    wd = W.wind,
    wOK = waterOK(inc) || !!inc.wfWater || onScene(inc).some((u) => u.code === '61' && u.st === 'work');
  // 陣風：每 20～60 秒一陣，風速放大 1.1～1.5 倍、風向偏擺最多約 30 度，持續 10～25 秒；陣風之間風稍弱（×0.85），平均風速大致不變
  const G = W.gust || (W.gust = { g: 0.85, t: 20 + rng() * 30, on: 0, rot: 0 });
  G.t -= s;
  if (!WF_OPT.gust || rain) {
    G.on = 0;
    G.g = rain ? 0.65 : 1;
    G.rot = 0;
    G.t = 99;
  } else if (G.t <= 0) {
    if (G.on) {
      G.on = 0;
      G.g = 0.85;
      G.rot = 0;
      G.t = 20 + rng() * 40;
    } else {
      G.on = 1;
      G.g = 1.1 + rng() * 0.4;
      G.rot = (rng() - 0.5) * 1.05;
      G.t = 10 + rng() * 15;
      if (G.g > 1.3 && !(W.gwT > S.t)) {
        W.gwT = S.t + 60;
        radio(
          inc,
          '現場',
          '陣風增強（約 ' +
            Math.round(wd.ms * G.g) +
            ' m/s），火勢加速往' +
            wfDirN([
              wd.d[0] * Math.cos(G.rot) - wd.d[1] * Math.sin(G.rot),
              wd.d[0] * Math.sin(G.rot) + wd.d[1] * Math.cos(G.rot),
            ]) +
            '延燒，注意飛火！',
        );
      }
    }
  }
  const gd = [
      wd.d[0] * Math.cos(G.rot) - wd.d[1] * Math.sin(G.rot),
      wd.d[0] * Math.sin(G.rot) + wd.d[1] * Math.cos(G.rot),
    ],
    gv = wd.v * G.g;
  W.gd = gd;
  // 燃燒與延燒（鋒面降雨時濕度大增，火勢緩步降溫收斂）
  const ign = [];
  for (const [k, c] of W.F) {
    if (c.wet > 0) c.wet -= s;
    if (c.h <= 0.01) {
      W.F.delete(k);
      W.B.add(k);
      continue;
    } // 已被壓制撲滅
    if (rain) {
      c.h = Math.max(0, c.h - s * 0.022);
      c.fu = Math.max(0, c.fu - s * 0.012);
    } else if (c.fu > 0) {
      c.h = Math.min(1, c.h + s * 0.035 * (1 - c.h) * (night ? 0.6 : 1) * (c.wet > 0 ? 0.2 : 1));
      c.fu = Math.max(0, c.fu - s * 0.004 * c.h);
    } else c.h -= s * 0.03;
    if (c.h <= 0) {
      W.F.delete(k);
      W.B.add(k);
      continue;
    }
    if (c.h < 0.35 || c.wet > 0) continue;
    for (const v of WF_D8) {
      const x = c.x + v[0],
        y = c.y + v[1],
        nk = K(x, y);
      if (W.F.has(nk) || W.B.has(nk) || W.BK.has(nk)) continue;
      const f = wfFu(x, y);
      if (!f) continue;
      const l = Math.hypot(v[0], v[1]),
        dot = (v[0] * gd[0] + v[1] * gd[1]) / l,
        wf = Math.max(0.15, 1 + 1.7 * gv * dot);
      const sl = 1 + Math.max(-0.5, Math.min(1.2, (SH[nk] - SH[k]) * 3)); // 往上坡燒得快
      if (rng() < s * 0.015 * c.h * f * wf * sl * (night ? 0.5 : 1) * (rain ? 0.12 : 1) * (l > 1 ? 0.7 : 1))
        ign.push([x, y]);
    }
    // 民宅威脅
    if (c.h > 0.4)
      for (const v of WF_D8) {
        const x = c.x + v[0],
          y = c.y + v[1],
          nk = K(x, y);
        if (wfUrban(x, y) && !W.thr.has(nk)) {
          W.thr.add(nk);
          if (!(W.thrT > S.t)) {
            W.thrT = S.t + 30;
            radio(inc, '現場', '火線逼近（' + x + ',' + y + '）附近民宅與工寮，請派員周界防護、疏散住戶！');
          }
        }
      }
    if (wfUrban(c.x, c.y) && c.h > 0.5 && !W.hit.has(k)) {
      W.hit.add(k);
      W.lost++;
      const pen = inc.wfWarn ? 0.5 : 1;
      repLose(pen, '山火延燒民宅', inc);
      radio(
        inc,
        '受理',
        '火勢延燒至（' +
          c.x +
          ',' +
          c.y +
          '）民宅工寮（' +
          (inc.wfWarn ? '住戶已提早撤離，' : '') +
          '評鑑 -' +
          pen +
          '），請加強周界防護。',
      );
    }
  }
  // 飛火：猛烈的火線把火星順風送到 2～4 格外，可以跳過道路與防火線。整個火場每秒擲一次（陣風時約 20 秒一處、平時約 70 秒一處），
  // 不隨火場面積放大，避免飛火連鎖失控；鋒面降雨時不生飛火
  if (WF_OPT.spot && !rain && rng() < s * (G.on ? 0.05 : 0.014) * gv * (night ? 0.5 : 1)) {
    const hot = [...W.F.values()].filter((c) => c.h > 0.7 && !(c.wet > 0));
    if (hot.length) {
      const c = hot[Math.floor(rng() * hot.length)],
        d = 2 + rng() * 2,
        a = (rng() - 0.5) * 0.6,
        dx = gd[0] * Math.cos(a) - gd[1] * Math.sin(a),
        dy = gd[0] * Math.sin(a) + gd[1] * Math.cos(a);
      const x = Math.round(c.x + dx * d),
        y = Math.round(c.y + dy * d);
      if (wfFu(x, y) > 0.3 && wfIgn(W, x, y, 0.12)) {
        let jump = '';
        for (let t = 1; t < d; t++) {
          const k = K(Math.round(c.x + dx * t), Math.round(c.y + dy * t));
          if (W.BK.has(k)) jump = '防火線';
          else if (RD[k] && !jump) jump = '道路';
        }
        W.spotN = (W.spotN || 0) + 1;
        if (!(W.spT > S.t)) {
          W.spT = S.t + 25;
          radio(inc, '現場', '飛火' + (jump ? '跳過' + jump : '') + '，在下風處（' + x + ',' + y + '）引燃新火點！');
        }
      }
    }
  }
  for (const p of ign) wfIgn(W, p[0], p[1], 0.15);
  // 分區與派遣
  const { E } = wfEdges(W);
  W.E = E;
  W.peak = Math.max(W.peak, E.length);
  const bySec = {};
  for (const k of WF_SECK) bySec[k] = E.filter((c) => c.sec === k).sort((a, b) => b.h - a.h);
  if (W.auto) wfAuto(inc, W, bySec);
  // 火線持續擴大、現場水箱車不足時，現場指揮主動請求增派（每 2 分鐘最多一次；兵力上限隨火場大小，最多 16 輛）
  {
    const pumps = onScene(inc).filter((u) => wfPump(u)).length,
      want = Math.min(16, 3 + Math.floor(W.F.size / 15));
    if (W.F.size >= 20 && pumps < want && !inc.req && !(W.reqT > S.t)) {
      W.reqT = S.t + 120;
      const thr = W.thr && W.thr.size;
      inc.req = {
        t: 'need',
        s: '火線已擴大到約 ' + W.F.size + ' 公頃' + (thr ? '、逼近民宅' : '') + '，現場水線不足，請求增派水箱車支援。',
        c: '11',
        als: 0,
        cs: '現場指揮',
      };
      inc.reqT = 22;
      radio(inc, '現場指揮', inc.req.s);
    }
  }
  for (const u of onScene(inc)) {
    if (u.st !== 'work') continue;
    const a = W.as[u.id];
    if (!a) continue;
    if (inc.tac && inc.tac.sq.some((q) => q.u === u.id && q.task !== 'idle')) continue; // 正在建物防護戰術場景作業
    const L = bySec[a.sec];
    if (!L || !L.length) continue;
    // 地面水線：先打逼近民宅的火線（建物防護），再打最猛的
    if (a.task === 'water' && wfPump(u)) {
      const thr = (c) => (WF_D8.some((v) => wfUrban(c.x + v[0], c.y + v[1])) ? 1 : 0),
        rc = L.filter((c) => wfReach(c.x, c.y))
          .sort((a, b) => thr(b) - thr(a) || b.h - a.h)
          .slice(0, 1);
      for (const c of rc) {
        c.h = Math.max(0, c.h - s * 0.02 * (wOK ? 1 : 0.4) * (inc.wfWater ? 1.3 : 1) * (u.code === '57' ? 1.2 : 1));
        c.wet = Math.max(c.wet, 4);
      }
    } else if (a.task === 'brk') (a.ahead && a.sec === 'head' ? wfBreakAhead : wfBreak)(W, L, s / 30);
  }
  // 外部人力（林務署、國軍）：開設防火線
  if (W.crew.st === 2) {
    const crRate = (s / 22) * (inc.wfCrewFast ? 1.35 : 1);
    for (let i = 0; i < W.crew.n; i++)
      (W.auto && !W.crew.man && W.crew.sec === 'head' ? wfBreakAhead : wfBreak)(W, bySec[W.crew.sec] || [], crRate);
  }
  // 直升機（白天才能飛）：每 40 秒一趟（預先駐點 30 秒），灑在分區最猛的火線
  const H = W.heli;
  if (H.st === 1) {
    H.t -= s;
    if (H.t <= 0) {
      H.st = 2;
      H.n = 2;
      radio(inc, '空勤', '空勤總隊 2 架直升機抵達，開始吊桶灑水（夜間停飛）。');
    }
  }
  if (H.st === 2 && !night) {
    H.cd -= s;
    if (H.cd <= 0) {
      H.cd = (inc.wfHeliFast ? 30 : 40) / H.n;
      const L = bySec[H.sec] && bySec[H.sec].length ? bySec[H.sec] : E.slice().sort((a, b) => b.h - a.h);
      const c = L[0];
      if (c) {
        for (const v of [[0, 0]].concat(WF_D8)) {
          const g = W.F.get(K(c.x + v[0], c.y + v[1]));
          if (g) {
            g.h = Math.max(0, g.h - 0.35);
            g.wet = 20;
          }
        }
        H.fx.push({ x: c.x, y: c.y, t: S.t });
      }
    }
  }
  if (H.st === 2 && night && !H.nw) {
    H.nw = 1;
    radio(inc, '空勤', '天色已暗，直升機返航待命，天亮後再出勤。');
  }
  if (!night) H.nw = 0;
  const C = W.crew;
  if (C.st === 1) {
    C.t -= s;
    if (C.t <= 0) {
      C.st = 2;
      C.n = 3;
      radio(inc, '林務署', '林務署與國軍 3 個地面班抵達，開始開設防火線。');
    }
  }
}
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
