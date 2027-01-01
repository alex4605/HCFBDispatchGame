// 戰術小組身邊的東西：水柱與泡沫、引導與搬運的民眾、進度條與名牌、喊話泡泡、車輛選取框（由 tac-draw-squads.js 呼叫）
'use strict';

/** 由外往內的水：雲梯射水、對窗射水 */
function tacSquadJetOut(X, Q) {
  const { g, G, vf, T } = X;
  const { q, p } = Q;
  if (tacCoverOn(X.B, q)) tacCoverJet(X, Q);
  if (q.task === 'sky' && wagOpen(q) > 0 && q.lf === vf) {
    const tp2 = TAC.tp && TAC.tp[q.u],
      c2 = G.ctr(q.lc);
    if (tp2) {
      const fk = tacFoamK(X.B, q, tacCel(X.B, vf, q.lc));
      if (fk) tacFoamJet(g, fk, tp2[0], tp2[1], c2[0], c2[1], 5 * tacFoamJetK(q), 16, T, tacUidN(q.u), tacFoamGen(q));
      else tacWaterJet(g, tp2[0], tp2[1], c2[0], c2[1], 5, 22, T, tacUidN(q.u));
    }
  }
  if (q.task === 'trans' && wagOpen(q) > 0 && q.lf === vf && q.side === q.ws) {
    const c2 = G.ctr(q.lc);
    if (q.tHold) {
      const w = tacWinPt(G, q.lc, q.ws);
      g.save();
      g.strokeStyle = 'rgba(125,179,232,.55)';
      g.lineWidth = 1.4;
      g.setLineDash([4, 4]);
      g.beginPath();
      g.moveTo(p[0], p[1]);
      g.lineTo(w[0], w[1]);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(16,22,30,.82)';
      const lb = '警戒・' + (q.tWhy || '待射');
      g.font = '600 9px ' + FONT;
      const tw = g.measureText(lb).width + 8;
      const mx = (p[0] + w[0]) / 2,
        my = (p[1] + w[1]) / 2 - 8;
      g.fillRect(mx - tw / 2, my - 6, tw, 13);
      g.fillStyle = '#9ecbf2';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(lb, mx, my + 0.5);
      g.restore();
    } else {
      const fk = tacFoamK(X.B, q, tacCel(X.B, vf, q.lc));
      if (fk) tacFoamJet(g, fk, p[0], p[1], c2[0], c2[1], 3.4 * tacFoamJetK(q), 9, T, tacUidN(q.u), tacFoamGen(q));
      else tacWaterJet(g, p[0], p[1], c2[0], c2[1], 3.4, 12, T, tacUidN(q.u), tacNzOf(X.inc, X.B, q) === 'fog');
    }
  }
}
/** 室內水線：清水畫法見 tac-draw-water.js，泡沫見 tac-draw-foam.js */
function tacSquadJetIn(X, Q) {
  const { g, G, t, T, fr } = X;
  const { q, p, a, tgt, aim } = Q;
  if (
    (q.task === 'attack' || q.task === 'confine' || q.task === 'guard' || q.task === 'hydro') &&
    wagOpen(q) > 0 &&
    tgt
  ) {
    const fog = tacNzOf(X.inc, X.B, q) === 'fog',
      fk = q.f >= 0 ? tacFoamK(X.B, q, tacCel(X.B, q.f, q.c)) : '',
      pf = Math.max(0.25, q.pf),
      // 壓力越高射得越遠；瞄準火時打到火為止，而且不穿牆
      // 水霧散得快，射程比水柱短
      far = aim
        ? Math.min(Math.hypot(aim[0] - p[0], aim[1] - p[1]), fr * 2 + t * (fog ? 0.6 : 0.95) * pf)
        : fr * 2 + t * 0.4 * pf,
      // 火就在腳邊時也往後面掃過去，不然看不出在射水
      d = Math.max(fr * 2.6, Math.min(Math.max(far, t * 0.42 * pf), tacJetWall(p, a, G.r(q.c)) - fr * 0.4)),
      ca = Math.cos(a),
      sa = Math.sin(a);
    if (fk) {
      tacFoamJet(
        g,
        fk,
        p[0] + ca * fr * 1.6,
        p[1] + sa * fr * 1.6,
        p[0] + ca * d,
        p[1] + sa * d,
        fr * 0.42 * tacFoamJetK(q),
        0,
        T,
        tacUidN(q.u),
        tacFoamGen(q),
      );
      return;
    }
    tacWaterJet(
      g,
      p[0] + ca * fr * 1.6,
      p[1] + sa * fr * 1.6,
      p[0] + ca * d,
      p[1] + sa * d,
      fr * 0.4,
      0,
      T,
      tacUidN(q.u),
      fog,
    );
  }
}
/** 帶著走的人與物：引導的民眾、搬運的傷者、瓦斯桶 */
function tacSquadEscort(X, Q) {
  const { g, B, t, T, fr } = X;
  const { q, p, a, moving } = Q;
  // 精神急症的當事人由場景疊圖畫在編組旁邊（tac-psych-carry.js），這裡不再畫擔架或跟隨的民眾
  if (q.carry && q.escort && !q.psychCarry) {
    const cnt = Math.min(2, q.carry);
    for (let ci = 0; ci < cnt; ci++) {
      const gait = moving ? Math.sin(T * 11 + ci * 2.3 + 1.4) : 0;
      const back = (1.55 + ci * 1.45) * fr,
        lat = (ci === 0 ? 1.25 : -1.25) * fr;
      const cx = p[0] - Math.cos(a) * back + Math.cos(a + Math.PI / 2) * lat,
        cy = p[1] - Math.sin(a) * back + Math.sin(a + Math.PI / 2) * lat;
      if (q.buddyMask) {
        // 共生面罩高壓呼吸管：從消防員氣瓶連接至民眾面罩
        const sx = p[0] - Math.cos(a) * fr * 0.45,
          sy = p[1] - Math.sin(a) * fr * 0.45,
          tx = cx + Math.cos(a) * fr * 0.52,
          ty = cy + Math.sin(a) * fr * 0.52;
        const mx = (sx + tx) / 2 + Math.cos(a + Math.PI / 2) * fr * 0.45,
          my = (sy + ty) / 2 + Math.sin(a + Math.PI / 2) * fr * 0.45;
        g.strokeStyle = 'rgba(56,189,248,.92)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(sx, sy);
        g.quadraticCurveTo(mx, my, tx, ty);
        g.stroke();
      }
      tacVicDraw(g, cx, cy, fr, a + gait * 0.15, {
        pose: 'stand',
        walk: gait,
        buddyMask: !!q.buddyMask,
        low: Q.v ? tacLowEase(Q.v, 20 + ci, Math.min(1, Q.low), X.fdt) : 0, // 被帶著走的人跟著彎腰，不爬行
        ...tacCarryWho(B, q, ci),
        T,
      });
    }
  } else if (q.carry && !q.psychCarry) {
    tacVicDraw(g, p[0] - Math.cos(a) * fr * 1.9, p[1] - Math.sin(a) * fr * 1.9, tacVicSc(t), a, {
      pose: 'carry',
      pack: q.cbed ? '' : emsPack(X.inc || S.inc.find((i) => i.tac === B), tacCarryWho(B, q, 0).seed, q.vcfg),
      ...tacCarryWho(B, q, 0),
      T,
    });
  }
  if (q.carryGas) {
    tacGasCylDraw(
      g,
      p[0] + Math.cos(a + Math.PI / 2) * fr * 1.8,
      p[1] + Math.sin(a + Math.PI / 2) * fr * 1.8,
      0.7,
      'carry',
      T,
    );
  }
}
/** 作業進度條與名牌；擠在一起時往上下讓位 */
function tacSquadTag(X, Q) {
  const { g, inc, B, T, fr, LBL } = X;
  const { q, sel } = Q,
    p = Q.tagP || Q.p;
  const pr = tacTaskProg(inc, B, q),
    // 在自己的車旁整裝：車名已標在車上、步驟寫在看板，平面圖只畫進度條
    atVeh = q.f < 0 && !sel && !q.down && !q.off && !tacReady(q);
  // 車還在駛入：人在車上，車位上不先出現進度條
  const tv = TAC.tv && TAC.tv[q.u],
    inCar = atVeh && tv && (tv.ar ?? 1) < 1;
  if (pr && !inCar)
    tacCard(g, p[0], p[1] + fr * 2.2, () =>
      tacDrawTaskBar(g, p[0], p[1] + fr * 2.2, pr, T, sel ? undefined : LBL, atVeh),
    );
  g.font = '10px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'bottom';
  const dcTag = q.task === 'decon' ? (q.dqw ? '⏳排隊除污 ' : '🚿除污中 ') : '';
  const escTag = q.escort && q.carry ? (q.escWait ? '🔥避熱待援 ' : q.buddyMask ? '🫧共生面罩 ' : '🚶引導民眾 ') : '';
  const lt =
      (q.down ? 'MAYDAY ' : '') +
      (q.rtfLock ? 'RTF🔒 ' : '') +
      escTag +
      (q.carryGas ? '🛢️搬瓦斯 ' : '') +
      dcTag +
      (q.task === 'rit' || q.task === 'ritgo' ? 'RIT ' : '') +
      q.cs +
      (q.line && q.f >= 0 ? ' ' + Math.round(q.pf * 100) + '%' : ''),
    ck = tacCardK(),
    lw = g.measureText(lt).width * ck,
    lh = 11 * ck;
  let lx = p[0] - fr * 2,
    ly = p[1] - fr * 3,
    shown = true;
  const hitL = (y) => LBL.some((r) => lx < r[0] + r[2] && lx + lw > r[0] && y - lh < r[1] + r[3] && y > r[1]);
  if (atVeh) shown = false;
  else if (hitL(ly) && !sel && !q.down && q.task !== 'decon' && !q.escort) {
    if (q.f < 0 && q.task === 'idle') shown = false;
    else if (!hitL(ly - lh)) ly -= lh;
    else if (!hitL(ly + fr * 6 + lh)) ly += fr * 6 + lh;
    else shown = false;
  } // 擠在一起時往上下讓位（屋外待命組不讓位），仍重疊就不寫名字（選取、倒地、除污或引導民眾時一定顯示）
  if (shown) {
    LBL.push([lx, ly - lh, lw, lh]);
    g.save();
    g.translate(lx * (1 - ck), ly * (1 - ck));
    g.scale(ck, ck);
    g.fillStyle = q.down
      ? '#ff5a4a'
      : q.escort && q.escWait
        ? '#fca5a5'
        : q.escort && q.buddyMask
          ? '#7dd3fc'
          : q.escort
            ? '#86efac'
            : q.rtfLock
              ? '#93c5fd'
              : q.task === 'decon'
                ? '#7dd3fc'
                : sel
                  ? '#e9a13b'
                  : 'rgba(236,234,227,.9)';
    g.fillText(lt, lx, ly);
    if (
      q.ty !== 'robot' &&
      q.ty !== 'boat' &&
      q.ty !== 'ems' &&
      (tacAcc(B) || (q.vcfg && q.vcfg.scbaTele) || hqGearStats().fire.telePass)
    ) {
      g.fillStyle = 'rgba(0,0,0,.6)';
      g.fillRect(lx, ly + 1, 26, 3);
      g.fillStyle =
        tacIn(q) && !q.mk && !B.wild ? '#7a7870' : q.air < 0.25 ? '#e2564f' : q.air < 0.5 ? '#e9a13b' : '#5dcaa5';
      g.fillRect(lx, ly + 1, 26 * q.air, 3);
    }
    g.restore();
  }
}
/** 入室小組喊話（約 3 秒）；泡泡重疊就往上疊 */
function tacSquadsSay(X) {
  const { g, B, vf, fr } = X;
  // 放大或移動時只看得到一部分，泡泡收進可見範圍
  const ck = tacCardK(),
    now = performance.now(),
    BB = [],
    say = B.sq.filter((q) => q.say && now >= q.say.t && now - q.say.t <= 3000 && !tacAckOn(q.u));
  // 同時開口的太多會蓋住平面圖：選取的小組優先，其餘留最近開口的
  const sel = (q) => (TAC.sq === q.u || TAC.ms.indexOf(q.u) >= 0 ? 1 : 0),
    cap = tW <= 680 ? 3 : 6;
  if (say.length > cap) say.sort((a, b) => sel(b) - sel(a) || b.say.t - a.say.t).splice(cap);
  for (const q of say) {
    const p = TAC.sqp[q.u];
    if (!p || (tacIn(q) ? q.f !== vf : vf !== B.bf && !B.out)) continue;
    g.font = '600 11px ' + FONT;
    // 泡泡以人頭上方為定點縮放；座標都是縮放前的
    const oy = p[1] - fr * 4,
      vr = tacCardVr(p[0], oy),
      w = g.measureText(q.say.s).width + 12,
      bx = Math.max(vr.xl + 3, Math.min(vr.x + vr.w - w - 3, p[0] - w / 2)),
      X = p[0] + (bx - p[0]) * ck,
      tip = Math.max(bx + 8, Math.min(bx + w - 8, p[0]));
    let Y = oy - 24 * ck;
    while (BB.some((r) => X < r[0] + r[2] && X + w * ck > r[0] && Y < r[1] + 20 * ck && Y + 20 * ck > r[1]))
      Y -= 22 * ck;
    BB.push([X, Y, w * ck]); // 泡泡重疊就往上疊
    const by = oy + (Y - oy) / ck;
    g.save();
    g.translate(p[0] * (1 - ck), oy * (1 - ck));
    g.scale(ck, ck);
    const a = Math.min(1, (3000 - (now - q.say.t)) / 400);
    g.globalAlpha = a;
    g.fillStyle = 'rgba(250,248,240,.95)';
    scRR(g, bx, by, w, 18, 6);
    g.fill();
    g.beginPath();
    g.moveTo(tip - 4, by + 18);
    g.lineTo(tip + 4, by + 18);
    g.lineTo(tip, by + 24);
    g.fill();
    g.fillStyle = '#1a1a18';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(q.say.s, bx + w / 2, by + 9.5);
    g.restore();
  }
}
/** 雲梯組、幫浦組、救生艇與救護組也可以點車輛選取 */
function tacSquadsVeh(X) {
  const { g, B, TP } = X;
  // 雲梯組、幫浦組、救生艇與救護組也可以點車輛選取
  for (const q of B.sq) {
    const p = TP[q.u];
    if (p && (q.ty === 'ladder' || q.ty === 'pump' || q.ty === 'boat' || q.ty === 'ems'))
      TAC.hits.push({ t: 'sq', veh: 1, id: q.u, x: p[0] - 14, y: p[1] - 14, w: 28, h: 28 });
    if (p && (q.ty === 'ladder' || q.ty === 'pump' || q.ty === 'boat' || q.ty === 'ems') && !TAC.sqp[q.u])
      TAC.sqp[q.u] = p;
    if (p && (TAC.sq === q.u || TAC.ms.indexOf(q.u) >= 0)) {
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 2;
      g.strokeRect(p[0] - 28, p[1] - 14, 56, 28);
    }
  }
}
