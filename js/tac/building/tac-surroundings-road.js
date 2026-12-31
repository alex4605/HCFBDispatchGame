// 建物四周的路面、標線與街道雜物（建物設備、排煙、交通與疏散在 tac-building-systems.js）
'use strict';

// ===== 四周環境（依類型畫：水域、山體、護欄外、騎樓店面、民宅、圍籬、農田、魚塭、樹林、廠區） =====
const TAC_BANDT = {
  水域: 1,
  海面: 1,
  山體: 1,
  護欄外: 1,
  高架護欄外: 1,
  騎樓店面: 1,
  民宅: 1,
  鄰棟: 1,
  工區圍籬: 1,
  停車場邊界: 1,
  農田: 1,
  魚塭: 1,
  樹林: 1,
  廠區: 1,
  貨櫃堆: 1,
};
// 建物面向這條帶的那一邊（帶在北側時，建物在它的南邊）
const tacBandIn = (b, s) =>
  s === 'n'
    ? [b[0], b[1] + b[3], b[0] + b[2], b[1] + b[3]]
    : s === 's'
      ? [b[0], b[1], b[0] + b[2], b[1]]
      : s === 'w'
        ? [b[0] + b[2], b[1], b[0] + b[2], b[1] + b[3]]
        : [b[0], b[1], b[0], b[1] + b[3]];
/** 四側道路帶在建物範圍內的起訖座標（扣掉轉角） @param {Record<string, number[]>} bd */
function tacBandSeg(bd) {
  const h = [bd.w[0] + bd.w[2], bd.e[0]],
    v = [bd.n[1] + bd.n[3], bd.s[1]];
  return { n: h, s: h, w: v, e: v };
}
function tacBandBg(g, b, d, s, T) {
  const nm = d.nm,
    hz = s === 'n' || s === 's';
  let sd = s.charCodeAt(0) * 977 + 13;
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  g.save();
  g.beginPath();
  g.rect(b[0], b[1], b[2], b[3]);
  g.clip();
  if (nm === '水域' || nm === '海面') {
    g.fillStyle = '#0e2436';
    g.fillRect(b[0], b[1], b[2], b[3]);
    g.strokeStyle = 'rgba(125,179,232,.22)';
    g.lineWidth = 1.2;
    for (let k = 0; k < 6; k++) {
      const off = (T * 8 + k * 37) % 60;
      g.beginPath();
      for (let u = 0; u <= (hz ? b[2] : b[3]); u += 6) {
        const w = Math.sin((u + off) / 14 + k) * 2.5,
          p = ((k + 0.5) / 6) * (hz ? b[3] : b[2]);
        if (hz) g.lineTo(b[0] + u, b[1] + p + w);
        else g.lineTo(b[0] + p + w, b[1] + u);
      }
      g.stroke();
    }
  } else if (nm === '山體') {
    g.fillStyle = '#24211c';
    g.fillRect(b[0], b[1], b[2], b[3]);
    for (let k = 0; k < 40; k++) {
      g.fillStyle = ['#2e2a24', '#1c1a16', '#34302a'][k % 3];
      g.beginPath();
      g.ellipse(b[0] + b[2] * rnd(), b[1] + b[3] * rnd(), 6 + rnd() * 10, 4 + rnd() * 6, rnd() * 3, 0, TAU);
      g.fill();
    }
  } else if (nm === '護欄外' || nm === '高架護欄外') {
    g.fillStyle = nm === '護欄外' ? '#1f2a1c' : '#0a0b0d';
    g.fillRect(b[0], b[1], b[2], b[3]);
    if (nm === '護欄外')
      for (let k = 0; k < 60; k++) {
        g.fillStyle = 'rgba(90,120,60,.35)';
        g.fillRect(b[0] + b[2] * rnd(), b[1] + b[3] * rnd(), 2, 3);
      }
    else {
      g.fillStyle = 'rgba(236,234,227,.35)';
      g.font = '10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('（高架橋下方，懸空）', b[0] + b[2] / 2, b[1] + b[3] * 0.7);
    }
  } else if (nm === '騎樓店面' || nm === '民宅' || nm === '鄰棟' || nm === '廠區') {
    g.fillStyle = '#1d1b18';
    g.fillRect(b[0], b[1], b[2], b[3]);
    const L = hz ? b[2] : b[3];
    let u = 0;
    while (u < L) {
      const w = (nm === '廠區' ? 60 : 28) + rnd() * (nm === '廠區' ? 50 : 24);
      const r = hz ? [b[0] + u + 1, b[1] + 3, w - 2, b[3] - 6] : [b[0] + 3, b[1] + u + 1, b[2] - 6, w - 2];
      g.fillStyle = nm === '廠區' ? '#2c2e30' : ['#2c2823', '#27241f', '#302b25'][Math.floor(rnd() * 3)];
      g.fillRect(r[0], r[1], r[2], r[3]);
      g.strokeStyle = 'rgba(0,0,0,.4)';
      g.lineWidth = 1;
      g.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1);
      if (nm === '廠區') {
        g.strokeStyle = 'rgba(255,255,255,.06)';
        for (let q = 4; q < (hz ? r[2] : r[3]); q += 5) {
          g.beginPath();
          if (hz) {
            g.moveTo(r[0] + q, r[1]);
            g.lineTo(r[0] + q, r[1] + r[3]);
          } else {
            g.moveTo(r[0], r[1] + q);
            g.lineTo(r[0] + r[2], r[1] + q);
          }
          g.stroke();
        }
      }
      u += w;
    }
  } else if (nm === '工區圍籬' || nm === '停車場邊界' || nm === '貨櫃堆') {
    g.fillStyle = '#1c1b18';
    g.fillRect(b[0], b[1], b[2], b[3]);
    const e = tacBandIn(b, s);
    g.strokeStyle = nm === '工區圍籬' ? 'rgba(233,161,59,.6)' : 'rgba(200,200,190,.35)';
    g.lineWidth = 2;
    g.setLineDash([6, 4]);
    g.beginPath();
    g.moveTo(e[0] + (hz ? 0 : s === 'w' ? -6 : 6), e[1] + (hz ? (s === 'n' ? -6 : 6) : 0));
    g.lineTo(e[2] + (hz ? 0 : s === 'w' ? -6 : 6), e[3] + (hz ? (s === 'n' ? -6 : 6) : 0));
    g.stroke();
    g.setLineDash([]);
  } else if (nm === '農田') {
    g.fillStyle = '#1f2a18';
    g.fillRect(b[0], b[1], b[2], b[3]);
    g.strokeStyle = 'rgba(120,150,70,.3)';
    g.lineWidth = 2;
    for (let k = 0; k < (hz ? b[2] : b[3]); k += 7) {
      g.beginPath();
      if (hz) {
        g.moveTo(b[0] + k, b[1]);
        g.lineTo(b[0] + k, b[1] + b[3]);
      } else {
        g.moveTo(b[0], b[1] + k);
        g.lineTo(b[0] + b[2], b[1] + k);
      }
      g.stroke();
    }
  } else if (nm === '魚塭') {
    g.fillStyle = '#163230';
    g.fillRect(b[0], b[1], b[2], b[3]);
    g.strokeStyle = '#2a2620';
    g.lineWidth = 4;
    for (let k = 60; k < (hz ? b[2] : b[3]); k += 80) {
      g.beginPath();
      if (hz) {
        g.moveTo(b[0] + k, b[1]);
        g.lineTo(b[0] + k, b[1] + b[3]);
      } else {
        g.moveTo(b[0], b[1] + k);
        g.lineTo(b[0] + b[2], b[1] + k);
      }
      g.stroke();
    }
  } else if (nm === '樹林') {
    g.fillStyle = '#16241a';
    g.fillRect(b[0], b[1], b[2], b[3]);
    for (let k = 0; k < 50; k++) {
      g.fillStyle = ['#203a26', '#28462e', '#1b3020'][k % 3];
      g.beginPath();
      g.arc(b[0] + b[2] * rnd(), b[1] + b[3] * rnd(), 5 + rnd() * 7, 0, TAU);
      g.fill();
    }
  } else {
    g.fillStyle = '#191816';
    g.fillRect(b[0], b[1], b[2], b[3]);
  }
  g.restore();
}
// 道路：靠建物側的緣石與人行道；碼頭畫繫船柱；國道畫護欄
// 戰術畫面道路標線（依臺灣設置規則）：
// - 中線：主幹道雙黃實線（分向限制線）＋白虛線車道線；一般道路黃虛線（分向線）；巷弄不畫
// - 兩側白實線路面邊線（區隔路肩與機慢車空間）
// - 兩條道路在轉角交會處為路口：路口兩側枕木紋行人穿越道、進入車道停止線、路緣 10 公尺紅線，
//   路口範圍內不畫中線與車道線
const TAC_MARK = 'rgba(236,234,226,.62)';
function tacRoadMarks(g, G, B) {
  const VS = G.vs || 4;
  for (const s of TAC_SIDES) {
    const d = B.sd[s];
    if (!d.road || d.road === 4 || d.road === 7 || d.nm === '碼頭') continue;
    const b = G.far[s],
      hz = s === 'n' || s === 's';
    // 沿路座標 a、橫向座標 l；車道範圍扣掉靠建物側 7 px 人員通道
    const A0 = hz ? b[0] : b[1],
      A1 = A0 + (hz ? b[2] : b[3]);
    const L0 = (hz ? b[1] : b[0]) + (s === 's' || s === 'e' ? 7 : 0),
      L1 = (hz ? b[1] + b[3] : b[0] + b[2]) - (s === 'n' || s === 'w' ? 7 : 0),
      mid = (L0 + L1) / 2,
      halfM = (L1 - L0) / 2 / VS;
    const R = (a0, a1, l0, l1) => {
      const x0 = Math.max(A0, Math.min(a0, a1)),
        x1 = Math.min(A1, Math.max(a0, a1));
      if (x1 <= x0) return;
      if (hz) g.fillRect(x0, Math.min(l0, l1), x1 - x0, Math.abs(l1 - l0));
      else g.fillRect(Math.min(l0, l1), x0, Math.abs(l1 - l0), x1 - x0);
    };
    // 與這條路交會的道路（轉角處）＝路口區段
    const J = [];
    for (const cs of hz ? ['w', 'e'] : ['n', 's']) {
      const cd = B.sd[cs];
      if (!cd.road || cd.road === 4 || cd.road === 7) continue;
      const cb = G.band[cs];
      J.push(hz ? [cb[0], cb[0] + cb[2]] : [cb[1], cb[1] + cb[3]]);
    }
    // 沿路線條：扣掉路口與穿越道前後範圍
    const keep = (m) => {
      let segs = [[A0, A1]];
      for (const [j0, j1] of J) {
        const c0 = j0 - m,
          c1 = j1 + m,
          nx = [];
        for (const [u, v] of segs) {
          if (c0 > u) nx.push([u, Math.min(v, c0)]);
          if (c1 < v) nx.push([Math.max(u, c1), v]);
        }
        segs = nx;
      }
      return segs;
    };
    const lw = Math.max(1, 0.15 * VS);
    const line = (l, col, dash, m) => {
      g.fillStyle = col;
      for (const [u, v] of keep(m)) {
        if (!dash) R(u, v, l - lw / 2, l + lw / 2);
        else for (let t = u; t < v; t += 10 * VS) R(t, Math.min(v, t + 4 * VS), l - lw / 2, l + lw / 2);
      }
    };
    const main = d.road === 3,
      minor = d.road === 1 || halfM < 3;
    if (!minor) {
      if (main) {
        line(mid - lw, 'rgba(225,190,90,.75)', false, 3.8 * VS);
        line(mid + lw, 'rgba(225,190,90,.75)', false, 3.8 * VS);
      } else line(mid, 'rgba(225,190,90,.7)', true, 3.8 * VS);
      if (main && halfM >= 5.5) for (const sg of [-1, 1]) line(mid + sg * 3.4 * VS, TAC_MARK, true, 7.3 * VS);
      for (const l of [L0 + 1 * VS, L1 - 1 * VS]) line(l, 'rgba(236,234,226,.45)', false, 4.3 * VS);
    }
    for (const [j0, j1] of J) {
      for (const dir of [-1, 1]) {
        // dir -1：路口前（a 較小）一側；+1：路口後一側
        const e = dir < 0 ? j0 : j1;
        const c0 = e + dir * 0.8 * VS,
          c1 = e + dir * 3.8 * VS;
        // 枕木紋行人穿越道：先蓋路面，再畫縱向白色粗線
        g.fillStyle = d.big ? '#2a2a27' : '#232320';
        R(c0, c1, L0 + 0.2 * VS, L1 - 0.2 * VS);
        g.fillStyle = 'rgba(232,230,222,.5)';
        for (let l = L0 + 0.5 * VS; l + 0.45 * VS <= L1 - 0.3 * VS; l += 1.05 * VS) R(c0, c1, l, l + 0.45 * VS);
        // 停止線：駛向路口的車道（右側通行；東、南行分別在路的南、西半邊）
        const toward = -dir; // 行進方向（a 軸）
        const rightHi = hz ? toward > 0 : toward < 0;
        const st = e + dir * 4.3 * VS;
        g.fillStyle = TAC_MARK;
        if (!minor || d.road === 1)
          R(
            st - 0.2 * VS,
            st + 0.2 * VS,
            rightHi ? mid + 0.2 * VS : L0 + 0.3 * VS,
            rightHi ? L1 - 0.3 * VS : mid - 0.2 * VS,
          );
        // 路口 10 公尺內紅線
        g.fillStyle = 'rgba(220,38,38,.75)';
        const rw = Math.max(1, 0.22 * VS);
        R(e, e + dir * 10 * VS, L0, L0 + rw);
        R(e, e + dir * 10 * VS, L1 - rw, L1);
      }
    }
  }
}
function tacRoadDeco(g, b, d, s) {
  const e = tacBandIn(b, s),
    hz = s === 'n' || s === 's',
    dx = hz ? 0 : s === 'w' ? -1 : 1,
    dy = hz ? (s === 'n' ? -1 : 1) : 0;
  if (d.nm !== '碼頭' && d.road !== 4 && d.road !== 7) {
    g.fillStyle = 'rgba(120,116,106,.35)';
    if (hz) g.fillRect(b[0], s === 'n' ? b[1] + b[3] - 7 : b[1], b[2], 7);
    else g.fillRect(s === 'w' ? b[0] + b[2] - 7 : b[0], b[1], 7, b[3]);
  }
  g.strokeStyle = 'rgba(236,234,227,.35)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(e[0] + dx * 7, e[1] + dy * 7);
  g.lineTo(e[2] + dx * 7, e[3] + dy * 7);
  g.stroke();
  const far =
    s === 'n'
      ? [b[0], b[1] + 3, b[0] + b[2], b[1] + 3]
      : s === 's'
        ? [b[0], b[1] + b[3] - 3, b[0] + b[2], b[1] + b[3] - 3]
        : s === 'w'
          ? [b[0] + 3, b[1], b[0] + 3, b[1] + b[3]]
          : [b[0] + b[2] - 3, b[1], b[0] + b[2] - 3, b[1] + b[3]];
  if (d.road === 4) {
    g.strokeStyle = 'rgba(200,200,190,.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(far[0], far[1]);
    g.lineTo(far[2], far[3]);
    g.stroke();
  }
  if (d.nm === '碼頭') {
    g.fillStyle = '#4a4a46';
    const L = hz ? b[2] : b[3];
    for (let u = 20; u < L; u += 46) {
      g.beginPath();
      g.arc(hz ? b[0] + u : far[0], hz ? far[1] : b[1] + u, 3.5, 0, TAU);
      g.fill();
    }
    g.strokeStyle = 'rgba(233,200,90,.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(far[0], far[1]);
    g.lineTo(far[2], far[3]);
    g.stroke();
  }
}
