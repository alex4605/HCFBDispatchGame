// 戰術指揮：高危 RTF 疊加層繪製（熱／暖／冷區、乾粉雲與煙霧、俯視警員編組動畫、武裝威脅、彈道、外圍警車與封鎖線）
// 模擬狀態由 tac-watrtf.js 更新；本檔只讀取 B.rtf 繪圖
// 接續檔：tac-rtf-draw-fx.js（近身打鬥、乾粉與煙霧、辣椒水、警員）
'use strict';
// 警員／警車外觀（TAC_POL_LOOK、tacRtfOfficer、tacRtfCar、tacRtfMoto）見 tac-pol-draw.js
const TAC_POL_TAG = {
  standoff: '對峙',
  engage: '交火',
  escort: '護衛',
  sweep: '清場',
  search: '搜索',
  breach: '破門',
  unbar: '拆路障',
  aid: '急救',
  carry: '搬運',
  advance: '推進',
  intel: '情蒐',
  cordon: '警戒',
  clear: '淨空',
  meet: '確認民眾',
  guide: '陪同疏散',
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
      const z = tacRtfKnownZone(B, vf, n.c);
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
      g.fillText('？ 最後看到', lx, ly);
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
