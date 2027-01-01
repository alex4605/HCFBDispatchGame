// 高危 RTF 疊加層：近身打鬥、乾粉與煙霧、辣椒水、警員
'use strict';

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
    civLie(g, sp * 0.72, civLook(...tacPkLook(B, p.pk)), { pale: p.cvh < 0.5 ? 1 : 0 });
    g.restore();
  }
  // 急救：中央傷患＋進度環＋綠十字
  if (aid) {
    const x = p.f >= 0 && p.f < B.F ? tacCel(B, p.f, p.c) : null;
    g.save();
    g.translate(px, py);
    g.rotate(a);
    civLie(g, ur * 1.7, civLook(...tacPkLook(B, x && x.vic > 0 ? [tacVicKey(x, 0)] : null)), { pale: 1 });
    g.restore();
  }
  // 煙裡壓低：搜索與前進可以爬行，其餘（警戒、交戰、持盾、急救、搬運、破門）最低到跪姿
  const lv = tacFreeLow(B, p),
    lowTo = srch || st === 'advance' ? lv.to : Math.min(1, lv.to);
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
      id: tacUidN(p.id || p.cs || 0) * 8 + i,
      pk: tacPolKd(i),
      step: busy && aid ? 0 : step,
      kneel: m.k,
      low: tacLowEase(lv.v, i, gun === 'shield' ? Math.min(1, lowTo) : lowTo, lv.dt),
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
