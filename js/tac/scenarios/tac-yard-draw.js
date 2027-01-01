// 戶外場區的繪製：地面、設施、頂層與危害範圍
'use strict';

// 繪製：場區地面與圍籬（僅封閉場區繪製圍籬護欄與立柱，開放式露天區域不畫圍牆）
function tacYardBase(g, G, B) {
  // 街道類現場的路面已經跟四周道路一起畫好（tacStreetDraw）
  if (tacStreet(B)) return;
  g.fillStyle = '#24231f';
  g.fillRect(G.bx - 5, G.by - 5, G.bw + 10, G.bh + 10);
  g.save();
  if (B.fenced) {
    g.strokeStyle = 'rgba(205,198,180,.78)';
    g.lineWidth = 2.5;
    g.setLineDash([6, 3]);
    g.strokeRect(G.bx - 3, G.by - 3, G.bw + 6, G.bh + 6);
    g.setLineDash([]);
    g.fillStyle = 'rgba(215,208,190,.85)';
    const step = Math.max(22, G.t * 0.65);
    for (let x = G.bx - 3; x <= G.bx + G.bw + 4; x += step) {
      g.fillRect(x - 1.5, G.by - 5, 3, 4);
      g.fillRect(x - 1.5, G.by + G.bh + 1, 3, 4);
    }
    for (let y = G.by - 3; y <= G.by + G.bh + 4; y += step) {
      g.fillRect(G.bx - 5, y - 1.5, 4, 3);
      g.fillRect(G.bx + G.bw + 1, y - 1.5, 4, 3);
    }
  } else {
    g.strokeStyle = 'rgba(170,166,154,.22)';
    g.lineWidth = 1;
    g.setLineDash([3, 6]);
    g.strokeRect(G.bx - 2, G.by - 2, G.bw + 4, G.bh + 4);
    g.setLineDash([]);
  }
  g.restore();
}
/** 油池 @param {any} g @param {number[]} r */
function tacYardPool(g, r) {
  g.fillStyle = 'rgba(120,90,160,.28)';
  g.beginPath();
  g.ellipse(r[0] + r[2] / 2, r[1] + r[3] / 2, r[2] * 0.4, r[3] * 0.38, 0, 0, TAU);
  g.fill();
}
// 繪製：各區（堆置物、化學桶、鋼瓶、辦公室、加油島、油槽、便利商店、車道）
function tacYardCell(g, G, B, n, x, r) {
  // 道路現場：路面、店面與事故車由道路畫布畫，這裡只加油池與受困標示
  if (G.rs && !G.rd.st) {
    if (x.pool) tacYardPool(g, r);
    tacScPostDraw(g, B, x, r);
    return;
  }
  const t = G.t,
    ch = x.char || 0,
    burnt = (x.fu < 0.05 || ch >= 0.8) && n.ty === 'room',
    st = tacStreet(B),
    road = !!st && st.on.has(n.c); // 底下是 tacStreetDraw 畫好的路面
  if (n.ty === 'hall' && road) {
    if (x.pool) tacYardPool(g, r);
    tacScDraw(g, G, B, n, x, r, undefined, false, () => 0.5);
    return;
  }
  if (n.ty === 'hall' && n.walk && G.rs) {
    tacScDraw(g, G, B, n, x, r, undefined, false, () => 0.5); // 人行道由道路畫布畫
    return;
  }
  if (n.ty === 'hall' && n.walk) {
    // 騎樓／人行道：地磚
    g.fillStyle = '#45423b';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.strokeStyle = 'rgba(255,255,255,.06)';
    g.lineWidth = 1;
    const gap = Math.max(8, t * 0.22);
    g.beginPath();
    for (let xx = r[0] + gap; xx < r[0] + r[2]; xx += gap) {
      g.moveTo(xx, r[1]);
      g.lineTo(xx, r[1] + r[3]);
    }
    g.stroke();
    tacScDraw(g, G, B, n, x, r, undefined, false, () => 0.5);
    return;
  }
  if (n.ty === 'hall') {
    g.fillStyle = '#33322e';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.strokeStyle = 'rgba(233,200,90,.25)';
    g.setLineDash([8, 8]);
    g.lineWidth = 1.5;
    g.beginPath();
    if (r[2] >= r[3]) {
      g.moveTo(r[0], r[1] + r[3] / 2);
      g.lineTo(r[0] + r[2], r[1] + r[3] / 2);
    } else {
      g.moveTo(r[0] + r[2] / 2, r[1]);
      g.lineTo(r[0] + r[2] / 2, r[1] + r[3]);
    }
    g.stroke();
    g.setLineDash([]);
    if (x.pool) tacYardPool(g, r);
    tacScDraw(g, G, B, n, x, r, undefined, false, () => 0.5);
    return;
  }
  g.fillStyle = burnt ? '#13110f' : ch > 0.35 ? '#1e1b18' : '#2a2823';
  if (road) g.fillStyle = burnt ? 'rgba(12,10,8,.7)' : ch > 0.35 ? 'rgba(18,15,12,.5)' : 'rgba(0,0,0,0)';
  g.fillRect(r[0], r[1], r[2], r[3]);
  let sd = n.c * 9301 + 49297;
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const k = n.kind,
    dark = burnt || x.fu < 0.3 || ch >= 0.5;
  const heap = (cols, nb) => {
    for (let i = 0; i < nb; i++) {
      const cx = r[0] + r[2] * (0.15 + 0.7 * rnd()),
        cy = r[1] + r[3] * (0.18 + 0.64 * rnd()),
        rx = r[2] * (0.12 + 0.12 * rnd()),
        ry = r[3] * (0.1 + 0.1 * rnd());
      g.fillStyle = dark ? '#181613' : cols[i % cols.length];
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, rnd() * 3, 0, TAU);
      g.fill();
    }
  };
  if (k === 'plastic') heap(['#4a6a8a', '#7a5a4a', '#5a7a5a', '#8a8a6a'], 14);
  else if (k === 'paper') heap(['#8a7a5a', '#9a8a6a', '#7a6a4a'], 12);
  else if (k === 'metal') heap(['#6a6e74', '#55595e', '#7a7e84'], 12);
  else if (k === 'ewaste') heap(['#3a3e44', '#4a4e54', '#2f6f4a'], 12);
  else if (k === 'drum') {
    const nx = Math.max(2, Math.floor(r[2] / (t * 0.2))),
      ny = Math.max(2, Math.floor(r[3] / (t * 0.2)));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        if (rnd() < 0.2) continue;
        g.fillStyle = dark ? '#1a1816' : ['#2f5f9a', '#c9a03a', '#3a3e44'][(i + j) % 3];
        g.beginPath();
        g.arc(r[0] + (r[2] * (i + 0.5)) / nx, r[1] + (r[3] * (j + 0.5)) / ny, t * 0.07, 0, TAU);
        g.fill();
      }
  } else if (k === 'cylz') {
    for (let i = 0; i < 12; i++) {
      g.fillStyle = dark ? '#1a1816' : '#8a9096';
      g.beginPath();
      g.arc(r[0] + r[2] * (0.15 + 0.7 * rnd()), r[1] + r[3] * (0.2 + 0.6 * rnd()), t * 0.045, 0, TAU);
      g.fill();
    }
  } else if (k === 'yoff' || k === 'mart') {
    g.fillStyle = dark ? '#1a1816' : '#3f3b35';
    g.fillRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    g.strokeStyle = '#8a857a';
    g.lineWidth = 3;
    g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    if (k === 'mart') {
      g.fillStyle = dark ? '#1a1816' : '#4a443c';
      for (let i = 0; i < 3; i++) g.fillRect(r[0] + r[2] * 0.15, r[1] + r[3] * (0.25 + i * 0.2), r[2] * 0.6, t * 0.05);
    }
  } else if (k === 'island') {
    g.fillStyle = dark ? '#1a1816' : '#5a5650';
    g.fillRect(r[0] + r[2] * 0.2, r[1] + r[3] * 0.1, r[2] * 0.6, r[3] * 0.8);
    for (let i = 0; i < 2; i++) {
      g.fillStyle = dark ? '#1a1816' : '#c8332c';
      g.fillRect(r[0] + r[2] * 0.3, r[1] + r[3] * (0.2 + i * 0.4), r[2] * 0.4, r[3] * 0.18);
    }
  } else if (k === 'tank') {
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = dark ? '#1a1816' : '#9a958a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(r[0] + r[2] * (0.25 + i * 0.25), r[1] + r[3] * 0.5, t * 0.08, 0, TAU);
      g.stroke();
    }
    g.fillStyle = 'rgba(236,234,227,.45)';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText('地下油槽注油口', r[0] + r[2] / 2, r[1] + r[3] - 4);
  } else if (x.brk) {
    g.fillStyle = '#4a3a2a';
    g.fillRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4);
    g.strokeStyle = 'rgba(160,130,90,.5)';
    g.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      g.beginPath();
      g.moveTo(r[0] + (r[2] * i) / 6, r[1] + 3);
      g.lineTo(r[0] + (r[2] * i) / 6, r[1] + r[3] - 3);
      g.stroke();
    }
    g.fillStyle = '#e9c85a';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('防火線', r[0] + r[2] / 2, r[1] + r[3] / 2);
  } else if (k === 'grass' || k === 'reed' || k === 'shrub') {
    if (burnt) {
      g.fillStyle = '#141210';
      g.fillRect(r[0], r[1], r[2], r[3]);
      for (let i = 0; i < 14; i++) {
        g.fillStyle = 'rgba(135,130,120,.38)';
        g.fillRect(r[0] + r[2] * rnd(), r[1] + r[3] * rnd(), 3, 2);
      }
    } else {
      g.fillStyle = k === 'reed' ? '#4a4a2c' : k === 'shrub' ? '#2e4028' : '#3b4a2a';
      g.fillRect(r[0], r[1], r[2], r[3]);
      g.strokeStyle = k === 'reed' ? '#9a9a5a' : k === 'shrub' ? '#4e6a3a' : '#6a7a3a';
      g.lineWidth = 1;
      const nn = k === 'shrub' ? 10 : 28;
      for (let i = 0; i < nn; i++) {
        const tx = r[0] + r[2] * rnd(),
          ty = r[1] + r[3] * rnd();
        if (k === 'shrub') {
          g.fillStyle = '#3e5a32';
          g.beginPath();
          g.arc(tx, ty, t * 0.06, 0, TAU);
          g.fill();
        } else {
          g.beginPath();
          g.moveTo(tx, ty);
          g.lineTo(tx - 2, ty - (k === 'reed' ? 9 : 5));
          g.moveTo(tx, ty);
          g.lineTo(tx + 2, ty - (k === 'reed' ? 8 : 4));
          g.stroke();
        }
      }
    }
  } else if (k === 'forest') {
    if (burnt) {
      g.fillStyle = '#141210';
      g.fillRect(r[0], r[1], r[2], r[3]);
      for (let i = 0; i < 10; i++) {
        g.fillStyle = '#26201a';
        g.beginPath();
        g.arc(r[0] + r[2] * rnd(), r[1] + r[3] * rnd(), t * 0.05, 0, TAU);
        g.fill();
      }
    } else {
      g.fillStyle = '#1a2e1e';
      g.fillRect(r[0], r[1], r[2], r[3]);
      for (let i = 0; i < 14; i++) {
        g.fillStyle = ['#24402a', '#2c4c30', '#1f3824'][i % 3];
        g.beginPath();
        g.arc(r[0] + r[2] * (0.1 + 0.8 * rnd()), r[1] + r[3] * (0.1 + 0.8 * rnd()), t * (0.09 + 0.06 * rnd()), 0, TAU);
        g.fill();
      }
    }
  } else if (k === 'home' && !dark) tacNbCell(g, G.L, n, r, 6, !!(G.rd && G.rd.fl));
  else if (k === 'home') {
    g.fillStyle = dark ? '#1a1816' : '#4a3530';
    g.fillRect(r[0] + 6, r[1] + 6, r[2] - 12, r[3] - 12);
    g.strokeStyle = dark ? '#2a221c' : '#8a5a4a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(r[0] + 6, r[1] + r[3] / 2);
    g.lineTo(r[0] + r[2] - 6, r[1] + r[3] / 2);
    g.stroke();
    g.strokeStyle = '#8a857a';
    g.lineWidth = 3;
    g.strokeRect(r[0] + 6, r[1] + 6, r[2] - 12, r[3] - 12);
  } else if (k === 'shack') {
    g.fillStyle = dark ? '#1a1816' : '#5a6268';
    g.fillRect(r[0] + 6, r[1] + 6, r[2] - 12, r[3] - 12);
    g.strokeStyle = 'rgba(200,205,210,.35)';
    g.lineWidth = 1;
    for (let yy = r[1] + 10; yy < r[1] + r[3] - 8; yy += 5) {
      g.beginPath();
      g.moveTo(r[0] + 7, yy);
      g.lineTo(r[0] + r[2] - 7, yy);
      g.stroke();
    }
  } else if (k === 'cars') tacCarRow(g, r, dark, rnd);
  else if (k === 'wash') {
    g.strokeStyle = 'rgba(125,179,232,.3)';
    g.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      g.beginPath();
      g.moveTo(r[0] + (r[2] * i) / 5, r[1] + 4);
      g.lineTo(r[0] + (r[2] * i) / 5, r[1] + r[3] - 4);
      g.stroke();
    }
  }
  tacCharFloor(g, r, n, x, n.c * 11 + 3);
  tacWaterFloor(g, r, x, n.c * 13 + 2);
  tacScDraw(g, G, B, n, x, r, k, dark, rnd);
  tacScPostDraw(g, B, x, r);
  g.strokeStyle = road ? 'rgba(190,185,170,.1)' : 'rgba(190,185,170,.18)';
  g.lineWidth = 1;
  g.strokeRect(r[0] + 1, r[1] + 1, r[2] - 2, r[3] - 2);
}
// 繪製：遮雨棚、化學品危害區、風向
function tacYardTop(g, G, B, T) {
  const L = B.L,
    t = G.t;
  if (L.canopy) {
    const c = L.canopy;
    g.fillStyle = 'rgba(200,200,195,.08)';
    g.fillRect(G.bx + c[0] * t, G.by + c[1] * t, c[2] * t, c[3] * t);
    g.strokeStyle = 'rgba(200,200,195,.3)';
    g.lineWidth = 1;
    g.setLineDash([6, 4]);
    g.strokeRect(G.bx + c[0] * t, G.by + c[1] * t, c[2] * t, c[3] * t);
    g.setLineDash([]);
    g.fillStyle = 'rgba(236,234,227,.4)';
    g.font = '10px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText('遮雨棚', G.bx + c[0] * t + 4, G.by + c[1] * t + 2);
  }
  // 煙流：順風飄出場外
  if (B.wind)
    for (const n of L.N) {
      const x = tacCel(B, 0, n.c);
      if (x.h < 0.2) continue;
      const r = G.r(n.c);
      for (let k = 0; k < 4; k++) {
        const ph = (T * 0.25 + k / 4 + n.c * 0.17) % 1,
          d = ph * t * 2.2;
        g.fillStyle = 'rgba(70,70,74,' + ((1 - ph) * 0.45 * x.h).toFixed(3) + ')';
        g.beginPath();
        g.arc(r[0] + r[2] / 2 + B.wind.d[0] * d, r[1] + r[3] / 2 + tacWindY(B) * d, t * (0.12 + ph * 0.3), 0, TAU);
        g.fill();
      }
    }
  // 建物防護：外圍山火逼近的方向（林地那側）
  if (B.wui && B.fside && B.wh > 0.03) {
    const s = B.fside,
      a = Math.min(1, B.wh),
      pl = 0.6 + 0.4 * Math.sin(T * 3),
      hz = s === 'n' || s === 's';
    const r =
      s === 'n'
        ? [G.bx, G.by - 28, G.bw, 22]
        : s === 's'
          ? [G.bx, G.by + G.bh + 6, G.bw, 22]
          : s === 'w'
            ? [G.bx - 28, G.by, 22, G.bh]
            : [G.bx + G.bw + 6, G.by, 22, G.bh];
    const out = s === 'n' || s === 'w' ? 0 : 1,
      gr = hz ? g.createLinearGradient(0, r[1], 0, r[1] + r[3]) : g.createLinearGradient(r[0], 0, r[0] + r[2], 0);
    gr.addColorStop(out, 'rgba(255,90,30,' + (0.6 * a * pl).toFixed(2) + ')');
    gr.addColorStop(1 - out, 'rgba(255,90,30,0)');
    g.fillStyle = gr;
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.fillStyle = '#ffb08a';
    g.font = '600 11px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lb = '外圍山火自' + TAC_SDN[s] + '側逼近 ' + Math.round(a * 100) + '%';
    if (hz) g.fillText(lb, r[0] + r[2] / 2, r[1] + r[3] / 2);
    else {
      g.save();
      g.translate(r[0] + r[2] / 2, r[1] + r[3] / 2);
      g.rotate(s === 'w' ? -Math.PI / 2 : Math.PI / 2);
      g.fillText(lb, 0, 0);
      g.restore();
    }
  }
  // 風向標：道路現場的上方是按鈕列，改在 tacRoadDraw 畫在按鈕下面
  if (!tacRsOn(B)) tacWindMark(g, B, G.bx + G.bw - 28, G.by - 34);
}
/** 風在畫面上的上下方向：街道火燒車的版面會上下翻面（rd.fl），風也要跟著翻 @param {any} B */
const tacWindY = (B) => (B.traf && B.traf.rd && B.traf.rd.fl ? -B.wind.d[1] : B.wind.d[1]);
/** 風向標（火災或化災顯示） @param {CanvasRenderingContext2D} g @param {any} B @param {number} cx @param {number} cy */
function tacWindMark(g, B, cx, cy) {
  const W = B.wind;
  if (!W || (tacNoFire(B) && !B.chem)) return;
  const dy = tacWindY(B);
  g.save();
  g.translate(cx, cy);
  g.fillStyle = 'rgba(12,12,11,.8)';
  g.beginPath();
  g.arc(0, 0, 18, 0, TAU);
  g.fill();
  g.strokeStyle = '#7db3e8';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(-W.d[0] * 12, -dy * 12);
  g.lineTo(W.d[0] * 12, dy * 12);
  g.stroke();
  g.fillStyle = '#7db3e8';
  g.beginPath();
  const a = Math.atan2(dy, W.d[0]);
  g.moveTo(W.d[0] * 14, dy * 14);
  g.lineTo(W.d[0] * 14 - Math.cos(a - 0.5) * 8, dy * 14 - Math.sin(a - 0.5) * 8);
  g.lineTo(W.d[0] * 14 - Math.cos(a + 0.5) * 8, dy * 14 - Math.sin(a + 0.5) * 8);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = '#cfe0f2';
  g.font = '600 11px ' + FONT;
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.fillText(W.nm, cx - 24, cy);
}
// 危害區（室內外共用）：辨識前為紫色「疑似化學品」，辨識後依等級標示熱區／暖區
function tacHazDraw(g, G, B, vf) {
  if (!B.chem || vf >= B.F) return;
  for (const n of B.L.N) {
    const x = tacCel(B, vf, n.c);
    if (!((x.hz || 0) > 0)) continue;
    const r = G.r(n.c);
    const col = !B.chemK
      ? '160,110,220'
      : (x.hz || 0) >= 3
        ? '226,86,79'
        : (x.hz || 0) >= 2
          ? '233,161,59'
          : '233,200,90';
    g.fillStyle = 'rgba(' + col + ',' + (0.1 + 0.1 * Math.min(1, x.cz || 0)).toFixed(3) + ')';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.save();
    g.beginPath();
    g.rect(r[0], r[1], r[2], r[3]);
    g.clip();
    g.strokeStyle = 'rgba(' + col + ',.35)';
    g.lineWidth = 1;
    for (let k = -r[3]; k < r[2]; k += 12) {
      g.beginPath();
      g.moveTo(r[0] + k, r[1] + r[3]);
      g.lineTo(r[0] + k + r[3], r[1]);
      g.stroke();
    }
    g.restore();
    g.fillStyle = 'rgba(' + col + ',.95)';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(
      !B.chemK
        ? '疑似化學品'
        : B.chem.zone
          ? B.chem.zone
          : (x.hz || 0) >= B.chem.lv
            ? '熱區（' + ['', 'C', 'B', 'A'][B.chem.lv] + '級）'
            : '暖區',
      r[0] + r[2] / 2,
      r[1] + r[3] * 0.42,
    );
  }
  if (B.leak && B.leak.on && B.leak.f === vf) {
    const r = G.r(B.leak.c),
      pl = 0.5 + 0.5 * Math.sin(S.t * 6);
    g.strokeStyle = 'rgba(160,110,220,' + (0.5 + 0.5 * pl).toFixed(2) + ')';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(r[0] + r[2] / 2, r[1] + r[3] * 0.7, 8 + pl * 6, 0, TAU);
    g.stroke();
    g.fillStyle = '#d8c4f6';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(B.chem.srcN || (B.chem.fuel ? '油料外洩' : '洩漏源'), r[0] + r[2] / 2, r[1] + r[3] * 0.7 + 14);
  }
}
