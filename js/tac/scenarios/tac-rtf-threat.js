// 武裝威脅、互毆者與民眾俯視圖
// 由 tac-rtf-draw.js 拆出：載入順序緊接在 tac-rtf-draw.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// 武裝威脅俯視圖（活動／壓制中／已制伏）；噴灑乾粉時手持紅色滅火器
// 威脅移動步態（依繪製位置變化估算，不寫入存檔物件）
const TAC_TH_VIS = new WeakMap();
function tacRtfThGait(th, tx, ty, T) {
  let v = TAC_TH_VIS.get(th);
  if (!v) {
    v = { x: tx, y: ty, mv: 0, ph: 0, T };
    TAC_TH_VIS.set(th, v);
  }
  const dt = Math.max(1e-3, Math.min(0.2, T - v.T)),
    sp = Math.hypot(tx - v.x, ty - v.y) / dt;
  v.mv += ((sp > 3 ? 1 : 0) - v.mv) * Math.min(1, dt * 8);
  v.ph += dt * 11;
  v.x = tx;
  v.y = ty;
  v.T = T;
  return v.mv > 0.05 ? Math.sin(v.ph) * v.mv : 0;
}
function tacRtfDrawThreat(g, th, tx, ty, ur, T, spraying, fire) {
  if (th.wpn || th.unarmed) {
    tacRtfDrawBrawler(g, th, tx, ty, ur, T);
    return;
  }
  g.save();
  if (th.state === 'down') {
    g.save();
    g.translate(tx, ty);
    g.rotate(th.ang || 0);
    g.fillStyle = th.opfor ? '#94a3b8' : 'rgba(100,116,139,.75)';
    g.beginPath();
    g.ellipse(0, 0, ur * 1.3, ur * 0.6, 0, 0, TAU);
    g.fill();
    if (th.opfor) {
      g.fillStyle = '#334155';
      g.fillRect(-ur * 0.7, -ur * 0.35, ur * 0.55, ur * 0.35);
      g.fillRect(ur * 0.1, 0, ur * 0.5, ur * 0.32);
    }
    g.fillStyle = th.opfor ? '#dc2626' : '#334155';
    g.beginPath();
    g.arc(ur * 1.3, 0, ur * 0.48, 0, TAU);
    g.fill();
    g.restore();
    g.fillStyle = th.opfor ? '#fca5a5' : '#94a3b8';
    g.font = '600 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(th.opfor ? '紅軍已判出局' : '嫌犯已制伏', tx, ty + ur * 1.3);
    g.restore();
    return;
  }
  const pulse = (T * 1.8) % 1;
  g.strokeStyle = 'rgba(239,68,68,' + (1 - pulse) * 0.9 + ')';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(tx, ty, ur * 1.6 + pulse * ur * 2.6, 0, TAU);
  g.stroke();
  const step = tacRtfThGait(th, tx, ty, T),
    rc = fire ? ur * 0.22 : 0;
  g.save();
  g.translate(tx, ty);
  g.rotate(th.ang || 0);
  tacPShadow(g, ur);
  tacPFeet(g, ur, step, '#1c1917');
  // 假想敵紅軍（反特攻演習）：城市迷彩服（灰白／岩灰／炭黑迷彩塊）＋鮮紅識別頭盔
  tacPTorso(g, ur, th.opfor ? '#94a3b8' : th.armor ? '#2f3328' : '#3f3f46', th.opfor ? '#ef4444' : '#f87171');
  if (th.opfor) {
    // 城市迷彩服數位迷彩塊（深炭灰＋淺水泥灰＋象牙白）
    g.fillStyle = '#334155';
    scRR(g, -ur * 0.55, -ur * 0.88, ur * 0.65, ur * 0.55, ur * 0.1);
    g.fill();
    scRR(g, -ur * 0.1, ur * 0.22, ur * 0.62, ur * 0.6, ur * 0.1);
    g.fill();
    g.fillStyle = '#e2e8f0';
    scRR(g, ur * 0.08, -ur * 0.62, ur * 0.45, ur * 0.44, ur * 0.08);
    g.fill();
    scRR(g, -ur * 0.52, ur * 0.1, ur * 0.42, ur * 0.48, ur * 0.08);
    g.fill();
    // 灰色戰術背心＋彈匣袋
    g.fillStyle = '#475569';
    scRR(g, -ur * 0.48, -ur * 0.72, ur * 0.98, ur * 1.44, ur * 0.2);
    g.fill();
    g.strokeStyle = 'rgba(15,23,42,.55)';
    g.lineWidth = Math.max(0.5, ur * 0.09);
    g.stroke();
    g.fillStyle = '#1e293b';
    for (let j = -1; j <= 1; j++) {
      scRR(g, ur * 0.18, j * ur * 0.4 - ur * 0.13, ur * 0.26, ur * 0.26, ur * 0.05);
      g.fill();
    }
  } else if (th.armor) {
    // 恐怖分子：板甲背心＋胸掛彈匣
    g.fillStyle = '#4a4536';
    scRR(g, -ur * 0.62, -ur * 0.94, ur * 1.2, ur * 1.88, ur * 0.24);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.lineWidth = Math.max(0.5, ur * 0.09);
    g.stroke();
    g.fillStyle = '#2b281f';
    for (let j = -1; j <= 1; j++) {
      scRR(g, ur * 0.2, j * ur * 0.46 - ur * 0.15, ur * 0.3, ur * 0.3, ur * 0.05);
      g.fill();
    }
  } else {
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath();
    g.ellipse(-ur * 0.42, 0, ur * 0.3, ur * 0.48, 0, 0, TAU);
    g.fill();
  } // 帽兜
  g.strokeStyle = th.opfor ? '#64748b' : '#27272a';
  g.lineWidth = ur * 0.4;
  g.lineCap = 'round';
  if (spraying) {
    g.beginPath();
    g.moveTo(ur * 0.1, -ur * 0.7);
    g.lineTo(ur * 0.9, -ur * 0.35);
    g.moveTo(ur * 0.1, ur * 0.7);
    g.lineTo(ur * 0.8, ur * 0.4);
    g.stroke();
    g.fillStyle = '#dc2626';
    scRR(g, ur * 0.55, -ur * 0.45, ur * 1.25, ur * 0.9, ur * 0.4);
    g.fill(); // 滅火器鋼瓶
    g.strokeStyle = '#111';
    g.lineWidth = ur * 0.2;
    g.beginPath();
    g.moveTo(ur * 1.8, 0);
    g.lineTo(ur * 2.3, -ur * 0.15);
    g.stroke();
  } else {
    if (th.knife) {
      // 持刀：單手前伸握刀，另一手護身
      const sw = th.swT > 0 ? Math.sin(T * 22) * 0.6 : 0;
      g.beginPath();
      g.moveTo(ur * 0.2, ur * 0.65);
      g.lineTo(ur * 0.95, ur * 0.45);
      g.moveTo(ur * 0.2, -ur * 0.65);
      g.lineTo(ur * 0.6, -ur * 0.85);
      g.stroke();
      g.save();
      g.translate(ur * 0.6, ur * 0.45);
      g.rotate(sw - 0.15);
      tacRtfWeapon(g, '西瓜刀', ur * 0.9);
      g.restore();
    } else {
      const gl = th.armor ? 2.5 : 2.05; // 步槍較長、手槍較短；開火時後座
      g.beginPath();
      g.moveTo(ur * 0.2, -ur * 0.65);
      g.lineTo(ur * 1.15 - rc, 0);
      g.moveTo(ur * 0.2, ur * 0.65);
      g.lineTo((th.armor ? ur * 0.6 : ur * 1.15) - rc, th.armor ? ur * 0.2 : 0);
      g.stroke();
      g.strokeStyle = th.armor ? '#1c1917' : '#fecaca';
      g.lineWidth = th.armor ? ur * 0.3 : 2;
      g.beginPath();
      g.moveTo(ur * (th.armor ? 0.2 : 0.95) - rc, th.armor ? ur * 0.12 : 0);
      g.lineTo(ur * gl - rc, 0);
      g.stroke();
      if (th.armor) {
        g.fillStyle = '#1c1917';
        g.fillRect(ur * 0.75 - rc, ur * 0.05, ur * 0.22, ur * 0.42);
      } // 彈匣
      if (fire) {
        g.fillStyle = 'rgba(253,186,116,.95)';
        g.beginPath();
        for (let k = 0; k < 8; k++) {
          const an = (k * Math.PI) / 4,
            rr = k % 2 ? ur * 0.2 : ur * 0.55;
          g.lineTo(ur * (gl + 0.28) - rc + Math.cos(an) * rr, Math.sin(an) * rr);
        }
        g.closePath();
        g.fill();
        g.fillStyle = '#fff7ed';
        g.beginPath();
        g.arc(ur * (gl + 0.25) - rc, 0, ur * 0.15, 0, TAU);
        g.fill();
      }
    }
  }
  g.lineCap = 'butt';
  if (th.opfor) {
    // 鮮紅色假想敵鋼盔＋頂部高光與盔緣
    g.fillStyle = '#dc2626';
    g.beginPath();
    g.arc(ur * 0.1, 0, ur * 0.56, 0, TAU);
    g.fill();
    g.strokeStyle = '#7f1d1d';
    g.lineWidth = Math.max(0.6, ur * 0.11);
    g.stroke();
    g.fillStyle = 'rgba(254,202,202,.55)';
    g.beginPath();
    g.ellipse(-ur * 0.06, -ur * 0.16, ur * 0.24, ur * 0.13, -0.4, 0, TAU);
    g.fill();
  } else {
    g.fillStyle = '#18181b';
    g.beginPath();
    g.arc(ur * 0.1, 0, ur * 0.52, 0, TAU);
    g.fill(); // 戴帽兜／口罩的頭部
  }
  g.fillStyle = '#e8c6ad';
  g.beginPath();
  g.ellipse(ur * 0.5, 0, ur * 0.1, ur * 0.24, 0, 0, TAU);
  g.fill();
  g.restore();
  const bw = ur * 4.6,
    bh = 3.5,
    bx = tx - bw / 2,
    by = ty - ur * 2.4 - 6;
  g.fillStyle = 'rgba(15,23,42,.85)';
  g.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  g.fillStyle = '#ef4444';
  g.fillRect(bx, by, bw * Math.max(0, Math.min(1, th.hp / (th.hpM || 1))), bh);
  g.fillStyle = th.opfor ? '#fca5a5' : '#fecaca';
  g.font = '700 9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.fillText(
    th.stunT > 0
      ? '⚡震懾中！'
      : spraying
        ? '噴灑滅火器！'
        : th.opfor
          ? th.state === 'pinned'
            ? '🪖 紅軍（壓制）'
            : '🪖 紅軍假想敵！'
          : th.state === 'pinned'
            ? th.knife
              ? '持刀（壓制）'
              : '武裝威脅（壓制）'
            : th.knife
              ? '持刀攻擊者！'
              : '武裝威脅！',
    tx,
    by - 2,
  );
  g.restore();
}

// 互毆滋事者：甲方紅衣、乙方黑綠衣（工地多戴工程帽），手持各自的器械；揮砍時器械掃過一個弧
const TAC_RTF_FAC = [
  { body: '#9f1239', edge: '#fb7185', tag: '#fecdd3', nm: '甲方' },
  { body: '#1f3b2d', edge: '#4ade80', tag: '#bbf7d0', nm: '乙方' },
];
function tacRtfWeapon(g, wpn, ur) {
  const W = TAC_RTF_WPN[wpn] || TAC_RTF_WPN.棍棒,
    L = W.l * ur * 1.1,
    wd = Math.max(1.7, W.w * ur * 1.1);
  g.lineCap = 'round';
  if (W.box) {
    g.fillStyle = W.c;
    g.fillRect(ur * 0.6, -wd / 2, wd, wd);
    g.strokeStyle = '#2a1a14';
    g.lineWidth = 1;
    g.strokeRect(ur * 0.6, -wd / 2, wd, wd);
    return;
  }
  if (W.round) {
    g.fillStyle = W.c;
    g.beginPath();
    g.ellipse(ur * 1.05, 0, wd * 0.55, wd * 0.5, 0, 0, TAU);
    g.fill();
    g.strokeStyle = '#713f12';
    g.lineWidth = 0.8;
    g.stroke();
    return;
  }
  if (W.blade) {
    g.strokeStyle = '#1f2937';
    g.lineWidth = wd * 0.9;
    g.beginPath();
    g.moveTo(ur * 0.5, 0);
    g.lineTo(ur * 0.9, 0);
    g.stroke();
    g.fillStyle = W.c;
    g.beginPath();
    g.moveTo(ur * 0.9, -wd * 0.6);
    g.lineTo(ur * 0.5 + L, -wd * 0.2);
    g.lineTo(ur * 0.5 + L * 0.92, wd * 0.5);
    g.lineTo(ur * 0.9, wd * 0.5);
    g.closePath();
    g.fill();
    return;
  }
  g.strokeStyle = W.c;
  g.lineWidth = wd;
  g.beginPath();
  g.moveTo(ur * 0.45, 0);
  g.lineTo(ur * 0.45 + L, 0);
  g.stroke();
  if (W.taper) {
    g.lineWidth = wd * 1.35;
    g.beginPath();
    g.moveTo(ur * 0.45 + L * 0.55, 0);
    g.lineTo(ur * 0.45 + L, 0);
    g.stroke();
  }
  if (W.head) {
    g.fillStyle = W.head;
    g.fillRect(ur * 0.45 + L - wd * 0.6, -wd * 1.6, wd * 1.3, wd * 3.2);
  }
  if (wpn === '鋼筋') {
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 0.6;
    for (let k = 1; k < 5; k++) {
      const x = ur * 0.45 + (L * k) / 5;
      g.beginPath();
      g.moveTo(x, -wd * 0.6);
      g.lineTo(x + wd * 0.4, wd * 0.6);
      g.stroke();
    }
  }
}
function tacRtfDrawBrawler(g, th, tx, ty, ur, T) {
  const F = TAC_RTF_FAC[th.fac || 0];
  g.save();
  if (th.state === 'down') {
    g.translate(tx, ty);
    g.rotate(th.ang || 0);
    if (th.inj) {
      g.fillStyle = 'rgba(185,28,28,.5)';
      g.beginPath();
      g.ellipse(ur * 0.3, ur * 0.4, ur * 1.6, ur * 0.9, 0.4, 0, TAU);
      g.fill();
    }
    g.fillStyle = F.body;
    g.beginPath();
    g.ellipse(0, 0, ur * 1.3, ur * 0.6, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#d9bfae';
    g.beginPath();
    g.arc(ur * 1.3, 0, ur * 0.45, 0, TAU);
    g.fill();
    if (!th.inj) {
      g.strokeStyle = '#cbd5e1';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(-ur * 0.6, -ur * 0.4, ur * 0.22, 0, TAU);
      g.moveTo(-ur * 0.38, ur * 0.4);
      g.arc(-ur * 0.6, ur * 0.4, ur * 0.22, 0, TAU);
      g.stroke();
    } // 手銬
    if (th.wpn) {
      g.save();
      g.translate(-ur * 0.2, -ur * 1.5);
      g.rotate(-0.5);
      g.globalAlpha = 0.85;
      tacRtfWeapon(g, th.wpn, ur * 0.8);
      g.restore(); // 掉在地上的器械
    }
    g.rotate(-(th.ang || 0));
    g.fillStyle = th.inj ? '#fca5a5' : '#94a3b8';
    g.font = '600 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(
      th.inj ? '🩸' + F.nm + '受傷倒地' : th.surr ? F.nm + (th.unarmed ? '停止反抗' : '棄械投降') : F.nm + '已上銬',
      0,
      ur * 1.4,
    );
    g.restore();
    return;
  }
  const fight = th.swT > 0,
    pulse = (T * 1.6) % 1;
  g.strokeStyle = 'rgba(251,146,60,' + ((1 - pulse) * 0.75).toFixed(2) + ')';
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(tx, ty, ur * 1.5 + pulse * ur * 1.8, 0, TAU);
  g.stroke();
  const step = tacRtfThGait(th, tx, ty, T);
  g.save();
  g.translate(tx, ty);
  g.rotate(th.ang || 0);
  tacPShadow(g, ur);
  tacPFeet(g, ur, step, '#1c1917');
  tacPTorso(g, ur, F.body, F.edge);
  // 攻擊手臂：持械為揮砍擺臂，徒手則前後出拳揮擊（0.35 秒）
  const k = fight ? 1 - th.swT / 0.35 : 0,
    swing = fight ? -1.3 + k * 2.4 : -0.35 + Math.sin(T * 3 + th.id) * 0.12;
  if (th.wpn) {
    g.strokeStyle = '#d6b49a';
    g.lineWidth = ur * 0.36;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ur * 0.1, -ur * 0.6);
    g.lineTo(ur * 0.55, -ur * 0.95);
    g.moveTo(ur * 0.1, ur * 0.62);
    g.lineTo(ur * 0.6, ur * 0.45);
    g.stroke();
    g.save();
    g.translate(ur * 0.55, ur * 0.45);
    g.rotate(swing);
    tacRtfWeapon(g, th.wpn, ur);
    g.restore();
  } else {
    const punch = fight ? Math.max(0, Math.sin(k * Math.PI)) : Math.max(0, Math.sin(T * 5.2 + th.id)) * 0.28,
      lPunch = Math.max(0, Math.sin(T * 4.7 + th.id * 2 + 1.5)) * 0.24,
      fx = ur * (0.62 + punch * 0.52),
      fy = ur * (0.36 - punch * 0.18),
      lx = ur * (0.52 + lPunch * 0.32),
      ly = -ur * 0.58;
    g.strokeStyle = '#d6b49a';
    g.lineWidth = ur * 0.36;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ur * 0.1, -ur * 0.6);
    g.lineTo(lx, ly);
    g.moveTo(ur * 0.1, ur * 0.62);
    g.lineTo(fx, fy);
    g.stroke();
    g.fillStyle = '#e8c6ad';
    g.strokeStyle = '#9a6b52';
    g.lineWidth = 0.7;
    for (const [hx, hy] of [
      [lx, ly],
      [fx, fy],
    ]) {
      g.beginPath();
      g.arc(hx, hy, ur * 0.21, 0, TAU);
      g.fill();
      g.stroke();
    }
  }
  g.fillStyle = '#e8c6ad';
  g.beginPath();
  g.arc(ur * 0.12, 0, ur * 0.5, 0, TAU);
  g.fill();
  g.fillStyle = '#1c1917';
  g.beginPath();
  g.arc(ur * 0.04, 0, ur * 0.5, Math.PI * 0.52, Math.PI * 1.48);
  g.closePath();
  g.fill();
  g.beginPath();
  g.ellipse(-ur * 0.02, 0, ur * 0.36, ur * 0.47, 0, 0, TAU);
  g.fill();
  if (th.hat) {
    g.fillStyle = '#facc15';
    g.beginPath();
    g.arc(ur * 0.08, 0, ur * 0.6, 0, TAU);
    g.fill();
    g.strokeStyle = '#a16207';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(-ur * 0.5, 0);
    g.lineTo(ur * 0.66, 0);
    g.stroke();
  }
  g.restore();
  const bw = ur * 4,
    bh = 3,
    bx = tx - bw / 2,
    by = ty - ur * 2.2 - 6;
  g.fillStyle = 'rgba(15,23,42,.85)';
  g.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  g.fillStyle = F.edge;
  g.fillRect(bx, by, bw * Math.max(0, Math.min(1, th.hp / (th.hpM || 1))), bh);
  g.fillStyle = F.tag;
  g.font = '700 9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.fillText(
    th.stunT > 0
      ? '⚡電擊制止'
      : th.state === 'pinned'
        ? F.nm + '·遭壓制'
        : th.unarmed
          ? F.nm + '·徒手互毆' + (fight ? '!' : '')
          : F.nm + '·持' + th.wpn + (fight ? '揮砍！' : ''),
    tx,
    by - 2,
  );
  g.restore();
}

/** 民眾的狀態標示 @param {any} cv */
function tacRtfCivTag(cv) {
  if (cv.state === 'fighting') return '反擊';
  if (cv.state === 'contact') return cv.ct && cv.ct.ph === 'check' ? '確認身分' : '舉手停下';
  if (cv.state === 'hiding') return cv.lock ? '鎖門待命' : '躲藏';
  return cv.gp ? '警方陪同' : cv.vfd ? '已確認，往出口' : '逃離';
}

function tacRtfDrawCivs(g, G, B, R, vf, ur, T) {
  const toPx = (gx, gy) => [G.bx + gx * G.t, G.by + gy * G.t],
    tags = new Map();
  for (const cv of R.civs) {
    if (cv.f !== vf || !tacCvIn(cv)) continue;
    const [cx, cy] = cv.vgx !== undefined ? toPx(cv.vgx, cv.vgy) : G.ctr(cv.c);
    const hiding = cv.state === 'hiding',
      fighting = cv.state === 'fighting',
      stop = cv.state === 'contact';
    const gait = hiding ? 0 : Math.sin(cv.walk || 0) * (cv.mv || 0);
    g.save();
    if (fighting) {
      // 反擊民眾：橘紅光環提示
      g.strokeStyle = 'rgba(251,146,60,' + (0.55 + 0.35 * Math.sin(T * 9)).toFixed(2) + ')';
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(cx, cy, ur * 1.75, 0, TAU);
      g.stroke();
    }
    // 躲藏：蹲低抱頭；逃離：大幅擺臂奔跑；反擊：出拳
    const run = !hiding && !fighting && !stop && !cv.gp,
      wk = !hiding && (cv.mv || 0) > 0.25 ? civStep((cv.walk || 0) / TAU) : -1,
      arms = hiding ? 'headhold' : stop ? 'up' : '',
      look = () => ({
        crouch: hiding,
        walk: wk < 0 ? 0 : CIV_STEP[wk],
        run,
        arms,
        ...(cv.pk ? tacWho(B, cv.pk) : { seed: cv.seed || cv.id }),
      });
    if (fighting) civAt(g, cx, cy, cv.ang || 0, ur, { ...look(), walk: gait, arms: 'punch', T });
    else {
      // 躲著的人已經蹲下；其餘在煙裡彎腰摀口鼻
      const lv = tacFreeLow(B, cv),
        low = tacLowEase(lv.v, 0, hiding ? 0 : lv.to, lv.dt);
      if (low > 0.02) civAt(g, cx, cy, cv.ang || 0, ur, { ...look(), low, T });
      else civStamp(g, ['cv', tacBySite(B), cv.id, wk, run ? 1 : 0, arms].join(), cx, cy, cv.ang || 0, ur, look);
    }
    // 同一間、同樣狀態的人合用一個標示，寫在最上面那一位的頭上
    const tag = tacRtfCivTag(cv),
      k = cv.c + tag,
      o = tags.get(k);
    if (o) {
      o.n++;
      o.x += cx;
      o.y = Math.min(o.y, cy);
    } else tags.set(k, { n: 1, x: cx, y: cy, tag, col: fighting ? '#fdba74' : stop ? '#fde68a' : hiding ? '#cbd5e1' : '#86efac' }); // prettier-ignore
    g.restore();
  }
  g.save();
  g.font = '600 8px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  /** @type {number[][]} */
  const used = [];
  for (const o of tags.values()) {
    const s = o.tag + (o.n > 1 ? ' ' + o.n + ' 人' : ''),
      tw = g.measureText(s).width + 6,
      x = o.x / o.n;
    let y = o.y - ur * 1.5;
    // 跟別的標示疊到就往上移一行
    while (used.some((u) => Math.abs(u[0] - x) < (u[2] + tw) / 2 && Math.abs(u[1] - y) < 10)) y -= 11;
    used.push([x, y, tw]);
    g.fillStyle = 'rgba(15,23,42,.72)';
    g.fillRect(x - tw / 2, y - 10, tw, 10);
    g.fillStyle = o.col;
    g.fillText(s, x, y - 1);
  }
  g.restore();
}
