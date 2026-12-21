// 戰術指揮：高危 RTF 疊加層繪製（熱／暖／冷區、乾粉雲與煙霧、俯視警員編組動畫、武裝威脅、彈道、外圍警車與封鎖線）
// 模擬狀態由 tac-sc6.js 更新；本檔只讀取 B.rtf 繪圖
'use strict';
// 警員／警車外觀（TAC_POL_LOOK、tacRtfOfficer、tacRtfCar、tacRtfMoto）見 tac-pol-draw.js
const TAC_POL_TAG = {
  standoff: '對峙',
  engage: '交火',
  escort: '護衛',
  sweep: '清場',
  search: '搜索',
  breach: '破門',
  aid: '急救',
  carry: '搬運',
  advance: '推進',
  intel: '情蒐',
  cordon: '警戒',
  clear: '淨空',
};

function tacRtfOverlay(g, G, B, vf, t) {
  const R = B.rtf,
    ur = tacPR(G.t);
  const toPx = (gx, gy) => [G.bx + gx * G.t, G.by + gy * G.t];
  // 0) 外圍：封鎖線、警車／特勤車、外圍戒護警力、冷區集結點（每一層都畫：樓上看的是同一條街）
  tacRtfDrawPerimeter(g, G, B, R, t);
  // 1) 區域底色、清場標記、乾粉粉塵、乾粉雲／煙霧、反鎖房門、警方通報倒人
  for (const n of B.L.N) {
    const r = G.r(n.c);
    if (!r) continue;
    const k = vf * B.W + n.c;
    if (!R.cleared) {
      const z = typeof tacRtfKnownZone === 'function' ? tacRtfKnownZone(B, vf, n.c) : tacRtfZone(B, vf, n.c);
      if (z !== 'cold') {
        const flashHot = z === 'hot' && R.justHot && R.justHot.has(k) && Math.floor(t * 6) % 2 === 0;
        g.fillStyle = z === 'hot' ? (flashHot ? 'rgba(239,68,68,.36)' : 'rgba(239,68,68,.22)') : 'rgba(245,158,11,.14)';
        g.fillRect(r[0] + 1, r[1] + 1, r[2] - 2, r[3] - 2);
        g.strokeStyle =
          z === 'hot' ? (flashHot ? 'rgba(254,202,202,.92)' : 'rgba(248,113,113,.55)') : 'rgba(251,191,36,.35)';
        g.lineWidth = flashHot ? 2 : 1.2;
        g.strokeRect(r[0] + 1.5, r[1] + 1.5, r[2] - 3, r[3] - 3);
        if (flashHot) {
          g.fillStyle = '#fecaca';
          g.font = '700 9px ' + FONT;
          g.textAlign = 'center';
          g.textBaseline = 'top';
          g.fillText('⚠熱區擴張', r[0] + r[2] / 2, r[1] + 3);
        }
      }
    } else if (n.ty === 'room' && R.swept.has(k)) {
      g.fillStyle = 'rgba(59,130,246,.08)';
      g.fillRect(r[0] + 1, r[1] + 1, r[2] - 2, r[3] - 2);
      g.fillStyle = 'rgba(134,239,172,.82)';
      g.font = '700 9px ' + FONT;
      g.textAlign = 'right';
      g.textBaseline = 'bottom';
      g.fillText('✓淨空', r[0] + r[2] - 4, r[1] + r[3] - 3);
    }
    const du = R.dust.get(k);
    if (du) tacRtfDust(g, r, du, n.c);
    for (const nb of n.nb) {
      if (n.c > nb || !R.locks.has(tacRtfEdge(vf, n.c, nb))) continue;
      const [mx, my] = tacDoorMid(G, n.c, nb);
      g.save();
      g.fillStyle = '#dc2626';
      g.beginPath();
      g.arc(mx, my, 6.5, 0, TAU);
      g.fill();
      g.fillStyle = '#fff';
      g.font = '700 8px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('🔒', mx, my);
      g.restore();
    }
    const x = tacCel(B, vf, n.c);
    if (x && x.polRep && x.vic > 0) {
      g.fillStyle = 'rgba(59,130,246,.9)';
      g.font = '700 9px ' + FONT;
      g.textAlign = 'left';
      g.textBaseline = 'bottom';
      g.fillText('📡警通報倒人', r[0] + 4, r[1] + r[3] - 3);
    }
  }
  for (const sm of R.smokes) if (sm.f === vf) tacRtfCloud(g, G, B, sm, t);
  for (const sp of R.sprays) if (sp.f === vf) tacRtfSpray(g, sp, toPx(sp.x, sp.y), ur, t);
  // 嫌犯按下火警發信機：建物外框紅閃
  if (R.alarmT > 0 && Math.floor(t * 4) % 2 === 0) {
    g.save();
    g.strokeStyle = 'rgba(239,68,68,.85)';
    g.lineWidth = 3;
    g.strokeRect(G.bx - 2, G.by - 2, G.bw + 4, G.bh + 4);
    g.fillStyle = 'rgba(220,38,38,.9)';
    g.fillRect(G.bx + G.bw / 2 - 92, G.by - 16, 184, 15);
    g.fillStyle = '#fff';
    g.font = '700 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('🚨 嫌犯按下火警發信機（無火煙）', G.bx + G.bw / 2, G.by - 8.5);
    g.restore();
  }
  // 震撼彈白光
  for (const fl of R.flashes) {
    if (fl.f !== vf) continue;
    const fr = Math.max(0, Math.min(1, fl.t / (fl.maxT || 0.75))),
      [fx, fy] = toPx(fl.x, fl.y);
    g.fillStyle = 'rgba(255,255,255,' + (fr * 0.85).toFixed(2) + ')';
    g.beginPath();
    g.arc(fx, fy, G.t * (0.25 + (1 - fr) * 0.85), 0, TAU);
    g.fill();
  }
  // 2) RTF 消防組與護衛警組連線，以及熱區突變察覺延遲／急撤標記
  for (const q of B.sq) {
    if (q.f === vf && !q.down && (q.hotLagT > 0 || q.rtfPh === 'retreat')) {
      const pq = G.ctr(q.c);
      const txt = q.hotLagT > 0 ? '⚠察覺熱區異狀…' : '⚡熱區急撤';
      g.save();
      g.font = '700 9px ' + FONT;
      const tw = g.measureText(txt).width + 8;
      g.fillStyle = q.hotLagT > 0 ? 'rgba(180,83,9,.92)' : 'rgba(185,28,28,.94)';
      g.fillRect(pq[0] - tw / 2, pq[1] - ur * 4.2 - 13, tw, 13);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(txt, pq[0], pq[1] - ur * 4.2 - 6.5);
      g.restore();
    }
    if (!q.rtfLock || q.f !== vf || !q.rtfPol) continue;
    const p = R.pol.find((x) => x.id === q.rtfPol);
    if (!p || p.f !== vf) continue;
    const pq = G.ctr(q.c),
      pp = p.vgx !== undefined ? toPx(p.vgx, p.vgy) : G.ctr(p.c);
    g.save();
    g.strokeStyle = q.rtfPh === 'retreat' ? '#f87171' : '#60a5fa';
    g.lineWidth = 2;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.moveTo(pq[0], pq[1]);
    g.lineTo(pp[0], pp[1]);
    g.stroke();
    g.restore();
  }
  // 2.5) RTF 現場可行走民眾（Run 逃離／Hide 躲藏／Fight 反擊）
  if (R.civs && R.civs.length) tacRtfDrawCivs(g, G, B, R, vf, ur, t);
  // 3) 俯視警員編組
  const memPx = new Map();
  for (const p of R.pol) {
    if (p.f !== vf) continue;
    const [px, py] = p.vgx !== undefined ? toPx(p.vgx, p.vgy) : G.ctr(p.c);
    memPx.set(p.id, tacRtfDrawPol(g, B, R, p, px, py, ur, t));
  }
  // 4) 武裝威脅（目視／狙擊觀測／已制伏才顯示真實位置；否則只顯示最後目擊位置 LKP）
  const spec = R.pol.some((x) => x.tier !== 'patrol');
  for (const th of R.threats) {
    if (th.state === 'down' || th.seen) {
      if (th.f !== vf) continue;
      const [tx, ty] = th.vgx !== undefined ? toPx(th.vgx, th.vgy) : G.ctr(th.c);
      if (th.seenBy === 'sniper' && spec && th.state !== 'down') {
        const sx = G.bx + G.bw + 26,
          sy = G.by + 18;
        g.save();
        g.strokeStyle = 'rgba(74,222,128,.65)';
        g.lineWidth = 1.4;
        g.setLineDash([5, 4]);
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(tx, ty);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = '#15803d';
        g.beginPath();
        g.arc(sx, sy, 5, 0, TAU);
        g.fill();
        g.fillStyle = '#86efac';
        g.font = '700 8px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'bottom';
        g.fillText('🎯狙擊觀測', sx, sy - 6);
        g.restore();
      }
      const tp = tacRtfPos(B, th),
        fire = R.shots.some(
          (s) =>
            !s.fromPol &&
            s.tier === 'threat' &&
            !s.melee &&
            s.f === th.f &&
            s.t > s.maxT - 0.1 &&
            Math.hypot(s.x0 - tp[0], s.y0 - tp[1]) < 0.05,
        );
      tacRtfDrawThreat(
        g,
        th,
        tx,
        ty,
        ur,
        t,
        R.sprays.some((s) => s.tid === th.id),
        fire,
      );
    } else {
      if (th.lkpF !== vf) continue;
      const [lx, ly] = G.ctr(th.lkpC),
        pulse = (t * 1.4) % 1;
      g.save();
      g.strokeStyle = 'rgba(251,191,36,' + (0.85 - pulse * 0.5).toFixed(2) + ')';
      g.lineWidth = 1.8;
      g.setLineDash([4, 3]);
      g.beginPath();
      g.arc(lx, ly, ur * 2.2 + pulse * ur * 1.4, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#fde047';
      g.font = '700 9px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('？ LKP', lx, ly);
      g.fillStyle = 'rgba(254,240,138,.85)';
      g.font = '500 8px ' + FONT;
      g.textBaseline = 'top';
      g.fillText('最後目擊（未目視・可能躲藏）', lx, ly + ur * 2.2);
      g.restore();
    }
  }
  // 搜出躲藏者的位置標記
  for (const m of R.marks) {
    if (m.f !== vf) continue;
    const [mx, my] = toPx(m.x, m.y),
      a = Math.min(1, m.t / 2);
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = '#f472b6';
    g.lineWidth = 1.6;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.arc(mx, my, ur * 3.2, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(15,23,42,.85)';
    g.font = '700 9px ' + FONT;
    const tw = g.measureText(m.txt).width + 8;
    g.fillRect(mx - tw / 2, my - ur * 3.2 - 15, tw, 13);
    g.fillStyle = '#f9a8d4';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(m.txt, mx, my - ur * 3.2 - 8.5);
    g.restore();
  }
  // 5) 彈道、槍口火光（警方彈道從實際開槍的組員槍口射出）與彈著火花
  for (const s of R.shots) {
    if (s.f !== vf) continue;
    const frac = Math.max(0, Math.min(1, s.t / (s.maxT || 0.26)));
    let [x0, y0] = toPx(s.x0, s.y0);
    const [x1, y1] = toPx(s.x1, s.y1);
    const mp = s.fromPol && memPx.get(s.pid);
    if (mp && mp[s.mi || 0]) {
      x0 = mp[s.mi || 0][0];
      y0 = mp[s.mi || 0][1];
    }
    // 互毆（含徒手／持械）：沒有槍火——滋事者為近身揮打弧，警方近身用警棍、辣椒水／電擊槍
    if (tacRtfIsBrawl(R.mode) || s.melee) {
      tacRtfMeleeFx(g, s, x0, y0, x1, y1, frac, ur);
      continue;
    }
    const ang = Math.atan2(y1 - y0, x1 - x0),
      mx = x0 + Math.cos(ang) * ur * 1.9,
      my = y0 + Math.sin(ang) * ur * 1.9;
    g.save();
    g.strokeStyle = s.fromPol
      ? 'rgba(253,224,71,' + (frac * 0.95).toFixed(2) + ')'
      : 'rgba(251,113,133,' + (frac * 0.95).toFixed(2) + ')';
    g.lineWidth = s.tier !== 'patrol' && s.tier !== 'threat' ? 1.9 : 1.5;
    g.beginPath();
    g.moveTo(mx, my);
    g.lineTo(x1, y1);
    g.stroke();
    if (frac > 0.38) {
      const fr = ur * (0.9 + frac * 0.8);
      g.save();
      g.translate(mx, my);
      g.rotate(ang);
      g.fillStyle = 'rgba(254,240,138,' + Math.min(1, frac * 1.3).toFixed(2) + ')';
      g.beginPath();
      g.moveTo(fr * 1.6, 0);
      g.lineTo(fr * 0.3, -fr * 0.55);
      g.lineTo(fr * 0.6, -fr * 0.12);
      g.lineTo(-fr * 0.2, -fr * 0.45);
      g.lineTo(0, 0);
      g.lineTo(-fr * 0.2, fr * 0.45);
      g.lineTo(fr * 0.6, fr * 0.12);
      g.lineTo(fr * 0.3, fr * 0.55);
      g.closePath();
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(fr * 0.2, 0, fr * 0.28, 0, TAU);
      g.fill();
      g.restore();
    }
    if (frac < 0.72) {
      const sr = ur * (0.9 + (1 - frac) * 0.8);
      g.strokeStyle = s.fromPol
        ? 'rgba(251,191,36,' + (frac * 1.1).toFixed(2) + ')'
        : 'rgba(248,113,113,' + (frac * 1.1).toFixed(2) + ')';
      g.lineWidth = 1.2;
      g.beginPath();
      for (let k = 0; k < 4; k++) {
        const a2 = ang + Math.PI + (k - 1.5) * 0.7;
        g.moveTo(x1, y1);
        g.lineTo(x1 + Math.cos(a2) * sr, y1 + Math.sin(a2) * sr);
      }
      g.stroke();
    }
    g.restore();
  }
  tacRtfHazDraw(g, G, B, vf, t);
}

// 近身揮砍弧（滋事者紅、警棍藍白）、辣椒水橘霧（s.spray）與電擊槍（兩條細導線＋電弧）
function tacRtfMeleeFx(g, s, x0, y0, x1, y1, frac, ur) {
  const d = Math.hypot(x1 - x0, y1 - y0),
    ang = Math.atan2(y1 - y0, x1 - x0);
  g.save();
  if (s.spray) {
    const len = Math.min(Math.max(ur * 3.2, d * 0.9), ur * 6);
    for (let k = 0; k < 10; k++) {
      const u = (1 - frac + k * 0.08) % 1,
        dist = ur * 0.7 + u * len,
        sp = (k % 2 ? 1 : -1) * (0.08 + u * 0.28) * Math.sin(k * 2.1 + frac * 8);
      g.fillStyle = 'rgba(251,146,60,' + ((1 - u * 0.65) * frac * 0.82).toFixed(2) + ')';
      g.beginPath();
      g.arc(
        x0 + Math.cos(ang) * dist - Math.sin(ang) * dist * sp,
        y0 + Math.sin(ang) * dist + Math.cos(ang) * dist * sp,
        ur * (0.28 + u * 0.62),
        0,
        TAU,
      );
      g.fill();
    }
  } else if (s.fromPol && !s.fist && d > ur * 4.5) {
    const a = frac.toFixed(2);
    g.strokeStyle = 'rgba(253,224,71,' + a + ')';
    g.lineWidth = 0.8;
    for (const o of [-1, 1]) {
      g.beginPath();
      g.moveTo(x0, y0);
      for (let k = 1; k <= 6; k++) {
        const u = k / 6,
          j = (k % 2 ? 1 : -1) * ur * 0.25;
        g.lineTo(
          x0 + (x1 - x0) * u - Math.sin(ang) * (o * ur * 0.18 + j),
          y0 + (y1 - y0) * u + Math.cos(ang) * (o * ur * 0.18 + j),
        );
      }
      g.stroke();
    }
    g.strokeStyle = 'rgba(191,219,254,' + a + ')';
    g.lineWidth = 1.3;
    g.beginPath();
    for (let k = 0; k < 5; k++) {
      const a2 = k * 1.26 + frac * 9;
      g.moveTo(x1, y1);
      g.lineTo(x1 + Math.cos(a2) * ur * 1.1, y1 + Math.sin(a2) * ur * 1.1);
    }
    g.stroke();
  } else {
    const sw = 1 - frac,
      cx = s.fromPol ? x0 : x0 + (x1 - x0) * 0.35,
      cy = s.fromPol ? y0 : y0 + (y1 - y0) * 0.35,
      r = Math.min(d, ur * 3) * 0.9 + ur;
    g.strokeStyle = s.fromPol
      ? 'rgba(191,219,254,' + (frac * 0.9).toFixed(2) + ')'
      : 'rgba(248,113,113,' + (frac * 0.95).toFixed(2) + ')';
    g.lineWidth = ur * 0.45;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, cy, r, ang - 1.1 + sw * 1.6, ang - 0.3 + sw * 1.6);
    g.stroke();
    if (frac < 0.6) {
      g.fillStyle = s.fromPol ? 'rgba(255,255,255,.8)' : 'rgba(254,202,202,.85)';
      g.font = '700 ' + Math.round(ur * 2) + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(s.fromPol ? '✱' : '✶', x1, y1 - ur * 1.6);
    }
  }
  g.restore();
}

// 乾粉滅火器雲（淡黃白 ABC 乾粉，快速膨脹後緩慢沉降、溢到相鄰空間）或制式煙霧彈（灰白濃煙）
function tacRtfCloud(g, G, B, sm, T) {
  const r = G.r(sm.c);
  if (!r) return;
  const life = 1 - sm.t / sm.maxT,
    grow = Math.min(1, life * 5),
    fade = Math.pow(sm.t / sm.maxT, 0.55);
  const ext = sm.kind === 'ext',
    col = ext ? '250,246,214' : '203,213,225';
  const cx = r[0] + r[2] / 2,
    cy = r[1] + r[3] / 2,
    R0 = Math.min(r[2], r[3]);
  g.save();
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + sm.c,
      d = R0 * (0.08 + (i % 4) * 0.07) * grow;
    const ox = Math.cos(a + T * 0.35) * d + Math.sin(T * 1.3 + i) * R0 * 0.04,
      oy = Math.sin(a + T * 0.3) * d * 0.85 + (ext ? life * R0 * 0.06 : 0);
    const rr = R0 * (0.14 + (i % 3) * 0.06) * (0.5 + grow * 0.6) * (ext ? 1 + life * 0.25 : 1);
    g.fillStyle = 'rgba(' + col + ',' + (fade * (ext ? 0.5 : 0.42)).toFixed(3) + ')';
    g.beginPath();
    g.arc(cx + ox, cy + oy, rr, 0, TAU);
    g.fill();
  }
  // 乾粉溢到相鄰空間（較淡）
  if (ext && grow > 0.6)
    for (const nb of B.L.N[sm.c].nb) {
      const r2 = G.r(nb);
      if (!r2) continue;
      const [dx, dy] = tacDoorMid(G, sm.c, nb);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = 'rgba(' + col + ',' + (fade * 0.22).toFixed(3) + ')';
        g.beginPath();
        g.arc(
          dx + Math.sin(T + i * 2) * R0 * 0.06 + (r2[0] + r2[2] / 2 - dx) * 0.18 * i,
          dy + (r2[1] + r2[3] / 2 - dy) * 0.18 * i,
          R0 * (0.1 + i * 0.03),
          0,
          TAU,
        );
        g.fill();
      }
    }
  g.fillStyle = ext ? '#fef3c7' : '#e2e8f0';
  g.font = '700 9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillText(ext ? '🧯 乾粉瀰漫（視線受阻）' : '💨 煙霧彈', cx, r[1] + 3);
  g.restore();
}

// 乾粉散去後的地板粉塵（固定點位，逐漸淡去）
function tacRtfDust(g, r, a, seed) {
  g.fillStyle = 'rgba(250,240,190,' + (a * 0.35).toFixed(3) + ')';
  for (let i = 0; i < 18; i++) {
    const h = Math.sin(seed * 91.7 + i * 12.9898) * 43758.5453,
      fx = h - Math.floor(h),
      h2 = Math.sin(seed * 17.3 + i * 78.233) * 12543.21,
      fy = h2 - Math.floor(h2);
    g.beginPath();
    g.arc(r[0] + r[2] * (0.15 + fx * 0.7), r[1] + r[3] * (0.15 + fy * 0.7), 1.2 + (i % 3) * 1.1, 0, TAU);
    g.fill();
  }
}

// 嫌犯持滅火器噴灑：乾粉噴流（粒子沿噴嘴方向擴散）
function tacRtfSpray(g, sp, pt, ur, T) {
  const fr = sp.t / sp.maxT,
    len = ur * 9;
  g.save();
  g.translate(pt[0], pt[1]);
  g.rotate(sp.ang);
  for (let j = 0; j < 16; j++) {
    const u = (T * 2.6 + j / 16) % 1,
      d = ur * 1.6 + u * len,
      spread = (0.08 + u * 0.42) * Math.sin(j * 1.7 + T * 5);
    g.fillStyle = 'rgba(254,249,215,' + ((1 - u) * 0.7 * Math.min(1, fr * 2)).toFixed(3) + ')';
    g.beginPath();
    g.arc(d, d * spread, ur * (0.35 + u * 1.1), 0, TAU);
    g.fill();
  }
  g.restore();
}

// 俯視警員編組：每位組員依隊形槽位、步伐、蹲姿、裝備與動作繪製；回傳各組員畫面座標（供彈道起點）
function tacRtfDrawPol(g, B, R, p, px, py, ur, T) {
  const L = TAC_POL_LOOK[p.tier] || TAC_POL_LOOK.patrol,
    mem = p.mem || [{ x: 0, y: 0, a: 0, k: 0 }],
    n = mem.length,
    sp = ur * 1.95;
  const a = p.fAng || p.ang || 0,
    ca = Math.cos(a),
    sa = Math.sin(a);
  let mx = 0,
    my = 0;
  for (const m of mem) {
    mx += m.x;
    my += m.y;
  }
  mx /= n;
  my /= n; // 以隊形重心置中
  const pos = mem.map((m) => {
    const lx = (m.x - mx) * sp,
      ly = (m.y - my) * sp;
    return [px + lx * ca - ly * sa, py + lx * sa + ly * ca];
  });
  const st = p.state,
    aid = st === 'aid',
    carry = st === 'carry',
    srch = st === 'search' || st === 'sweep',
    aiming = st === 'engage' || st === 'standoff' || st === 'breach' || st === 'escort';
  g.save();
  // 隊形底層：交火壓制弧、對峙警戒弧
  if (st === 'engage' || st === 'standoff') {
    g.save();
    g.translate(px, py);
    g.rotate(a);
    g.strokeStyle = st === 'engage' ? 'rgba(96,165,250,.5)' : 'rgba(250,204,21,.6)';
    g.lineWidth = 1.4;
    if (st === 'standoff') g.setLineDash([4, 3]);
    g.beginPath();
    g.arc(0, 0, ur * 4.2, -0.6, 0.6);
    g.stroke();
    g.setLineDash([]);
    g.restore();
  }
  // 搬運：擔架與傷患在兩名抬運組員之間
  if (carry && n >= 2) {
    const [x0, y0] = pos[0],
      [x1, y1] = pos[1],
      cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2,
      ang = Math.atan2(y1 - y0, x1 - x0);
    g.save();
    g.translate(cx, cy);
    g.rotate(ang);
    g.fillStyle = '#e2e8f0';
    g.fillRect(-sp * 0.75, -ur * 0.75, sp * 1.5, ur * 1.5);
    g.fillStyle = '#7a4a9a';
    g.beginPath();
    g.ellipse(0, 0, sp * 0.5, ur * 0.48, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#d9bfae';
    g.beginPath();
    g.arc(sp * 0.55, 0, ur * 0.36, 0, TAU);
    g.fill();
    g.restore();
  }
  // 急救：中央傷患＋進度環＋綠十字
  if (aid) {
    g.fillStyle = '#7a4a9a';
    g.beginPath();
    g.ellipse(px, py, ur * 1.3, ur * 0.55, a, 0, TAU);
    g.fill();
    g.fillStyle = '#d9bfae';
    g.beginPath();
    g.arc(px + Math.cos(a) * ur * 1.35, py + Math.sin(a) * ur * 1.35, ur * 0.38, 0, TAU);
    g.fill();
  }
  // 每位組員
  for (let i = 0; i < n; i++) {
    const m = mem[i],
      [ox, oy] = pos[i];
    const busy = (aid && i < 2) || (carry && i < 2),
      radioL = i === 0 && !busy && (st === 'intel' || st === 'cordon' || st === 'clear');
    const gun = busy
      ? null
      : tacRtfIsBrawl(R.mode)
        ? (i === 0 && st !== 'clear') || (p.tier !== 'patrol' && i < 2)
          ? 'shield'
          : 'baton'
        : p.tier === 'patrol'
          ? 'pistol'
          : p.tier === 'swat' && i === 0 && st !== 'clear'
            ? 'shield'
            : 'rifle';
    const step = p.mv > 0.05 ? Math.sin(p.walk + i * 1.9) * p.mv : 0;
    const light = !busy && gun !== 'shield' && (srch || (st === 'advance' && i < 2) || (st === 'breach' && i < 2));
    g.save();
    g.translate(ox, oy);
    g.rotate(a + (busy && aid ? (i ? 0 : Math.PI) : m.a));
    tacRtfOfficer(g, p.tier, ur, {
      step: busy && aid ? 0 : step,
      kneel: m.k,
      gun,
      hands: busy,
      light,
      bv: R.mode === 'brawl' && p.tier === 'swat',
      laser: (p.tier === 'npasog' || p.tier === 'marine') && aiming && i < 3,
      lead: i === 0,
      saw: p.tier === 'infantry' && i === 1,
      cbrn: !!R.terror,
      rec: p.recT > 0 && (p.recI || 0) === i ? p.recT / 0.12 : 0,
      cpr: aid && i === 0 ? T : 0,
      radio: radioL ? T : 0,
      flash: p.recT > 0 && (p.recI || 0) === i,
    });
    g.restore();
  }
  // 進度環：急救／清場／搜索／破門
  const prog =
    aid && p.aidT > 0
      ? p.aidT / 3.2
      : st === 'sweep' && p.swT > 0
        ? p.swT / (p.swMax || 3)
        : st === 'search' && p.srT > 0
          ? p.srT / (TAC_POL_SRCH[p.tier] || 4)
          : st === 'breach' && p.brT > 0
            ? p.brT / (p.tier === 'npasog' || p.tier === 'marine' ? 1.8 : 2.5)
            : 0;
  if (prog > 0) {
    g.strokeStyle = aid ? '#22c55e' : st === 'breach' ? '#f97316' : st === 'search' ? '#fde047' : '#60a5fa';
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(px, py, sp * 1.9, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, prog));
    g.stroke();
    if (aid) {
      g.fillStyle = '#22c55e';
      g.fillRect(px - 1.5, py - sp * 1.9 - 7, 3, 8);
      g.fillRect(px - 4, py - sp * 1.9 - 4.5, 8, 3);
    }
  }
  // 破門：撞門錘撞擊動畫
  if (st === 'breach' && n) {
    const [bx, by] = pos[0],
      hit = Math.abs(Math.sin(T * 9));
    g.save();
    g.translate(bx, by);
    g.rotate(a);
    g.strokeStyle = '#9ca3af';
    g.lineWidth = ur * 0.5;
    g.beginPath();
    g.moveTo(ur * 0.6 + hit * ur * 0.6, -ur * 0.9);
    g.lineTo(ur * 1.9 + hit * ur * 0.6, -ur * 0.9);
    g.stroke();
    g.restore();
  }
  // 乾粉嗆咳／遭突襲壓制
  if (p.blindT > 0) {
    g.fillStyle = 'rgba(254,249,215,' + (Math.min(1, p.blindT / 2) * 0.45).toFixed(2) + ')';
    for (let i = 0; i < 5; i++) {
      const u = (T * 1.5 + i / 5) % 1;
      g.beginPath();
      g.arc(px + Math.cos(i * 1.3) * sp * (0.4 + u), py - sp * 0.3 - u * sp, ur * (0.5 + u * 0.6), 0, TAU);
      g.fill();
    }
  }
  if (p.supT > 0 && Math.floor(T * 8) % 2 === 0) {
    g.strokeStyle = 'rgba(248,113,113,.9)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(px, py, sp * 2.2, 0, TAU);
    g.stroke();
  }
  // 標籤
  let maxY = py;
  for (const q of pos) maxY = Math.max(maxY, q[1]);
  const tag =
      R.mode === 'fist' && st === 'engage'
        ? '壓制'
        : R.mode === 'fist' && st === 'search'
          ? '盤查'
          : TAC_POL_TAG[st] || '',
    lbl = L.nm + p.n + (tag ? '・' + tag : '') + (p.blindT > 0 ? '・乾粉嗆咳' : p.supT > 0 ? '・遭突襲' : '');
  g.font = '700 9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  const tw = g.measureText(lbl).width + 10,
    ly = maxY + ur * 1.6;
  g.fillStyle = 'rgba(15,23,42,.82)';
  scRR(g, px - tw / 2, ly, tw, 12, 6);
  g.fill();
  g.fillStyle = L.tag;
  scRR(g, px - tw / 2, ly, 4, 12, 2);
  g.fill();
  g.fillStyle =
    aid || carry
      ? '#86efac'
      : st === 'engage'
        ? '#fde047'
        : st === 'standoff' || st === 'breach'
          ? '#fbbf24'
          : st === 'search'
            ? '#fef08a'
            : '#bfdbfe';
  g.fillText(lbl, px + 2, ly + 1.5);
  g.restore();
  return pos;
}
