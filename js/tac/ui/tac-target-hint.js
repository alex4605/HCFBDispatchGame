// 下令時反亮可以執行的目標
'use strict';
// ===== 下令時反亮可執行的目標 =====
// 依指令的目標規則篩出本層可以點的房間或區塊（以第一個可執行此指令的選取小組判斷），每 0.5 秒重算
function tacTgtOK(B, q, k, f, c) {
  const x = tacCel(B, f, c),
    n = B.L.N[c],
    room = n.ty === 'room',
    fl = f - B.bf,
    wins = n.wins && n.wins.length && f >= B.bf,
    road = wins && n.wins.some((w) => B.sd[w] && B.sd[w].road);
  const fireNb = () => tacNb(B, f, c).some((o) => tacCel(B, f, o).h > 0.2);
  switch (k) {
    case 'attack':
      return x.h > 0.05;
    case 'confine':
      return x.h < 0.6 && (x.h > 0.05 || fireNb());
    case 'trans':
      return room && road && fl >= 0 && fl <= 1 && x.h > 0.05;
    case 'sky':
      return x.h > 0.05 && (tacSkyOpen(B, c) ? tacSkySides(B, q, c).length > 0 : room && road && fl >= 0 && fl <= 2);
    case 'cover':
    case 'guard':
      return !!B.out && !!n.walled;
    case 'overhaul':
      return !!x.emb;
    case 'search':
      return (room && x.sl < 1) || x.vic > 0;
    case 'fetch':
      return tacFetchOn(x) || ((x.pin || 0) > 0 && x.vic > 0);
    case 'search2':
      return (room || !!n.trk || x.hid > 0) && x.sl < 2;
    case 'vent':
      return room && wins && !x.v;
    case 'hydro':
      return room && wins && x.s > 0.2;
    case 'npv':
      return room && wins && (x.s > 0.2 || (B.chem && B.chem.vap && (x.cz || 0) > 0.08));
    case 'vvent':
      return f === B.F - 1 && !x.vv;
    case 'ladder':
    case 'master':
      return room && road && (q.ty !== 'ladder' || fl < tacLadMax(q));
    case 'pitchlad':
      return !tacLadCan(B, q, 'pitchlad', f, c);
    case 'aeriallad':
      return !tacLadCan(B, q, 'aeriallad', f, c);
    case 'shore':
      return !!x.rub;
    case 'care':
      return x.vic > 0;
    case 'locate':
      return (!!x.rub || !!B.sar) && !x.loc;
    case 'plug':
    case 'ident':
      return (
        (k === 'ident' && !!B.eod && !B.eod.found && c === B.eod.c) ||
        !!(B.leak && B.leak.f === f && B.leak.c === c) ||
        (x.cz || 0) > 0.05 ||
        (x.hz || 0) > 0
      );
    case 'beat':
      return x.h > 0.05 && /grass|reed|shrub|forest/.test(tacK(B, f, c) || '');
    case 'brk':
      return x.h < 0.02 && /grass|reed|shrub|forest/.test(tacK(B, f, c) || '');
    case 'force':
      return tacNb(B, f, c).some((o) => B.lk.has(tacDK(B, f, c, o)));
    case 'dctrl':
      return tacNb(B, f, c).some(
        (o) =>
          !tacOpn(B, c, o, f) && (B.lk.has(tacDK(B, f, c, o)) || tacCel(B, f, o).h > 0.05 || tacCel(B, f, o).s > 0.4),
      );
    case 'dcool':
      return !tacDcoolCan(B, q, f, c);
    case 'veis':
      return !tacVeisCan(B, q, f, c);
    case 'rope':
      return !!x.ledge && x.vic > 0;
    case 'clear':
      return (x.crowd || 0) > 0.3;
    case 'extg':
      return x.h > 0.03;
    case 'snatch':
      return tacPinFree(x) > 0 && (x.hz || 0) > 0 && !!(x.rep || x.srch >= 1 || B.out);
    case 'stab':
      return (x.pin || 0) > 0 && !x.rub && !x.stab;
    case 'extr':
      return (x.pin || 0) > 0 && (!x.rub || !!x.shore);
    case 'cvl':
      return tacRdCvlOk(B, f, c);
    case 'dike':
    case 'neut':
      return (x.cz || 0) > 0.03 || !!(B.leak && B.leak.f === f && B.leak.c === c);
    case 'bsrch':
      return !!B.water && !!n.water;
    case 'throw':
      return !!B.water && !!n.water && !x.sub && tacWAdjShore(B, c) !== null;
    case 'trv':
      return !!B.water && !!(n.bar || n.tetra) && !x.rope;
    case 'rtf':
      return !!B.rtf && !B.rtf.cleared && tacRtfZone(B, f, c) === 'warm';
    case 'gas':
      return true;
    case 'deesc':
      return (
        !!B.psych &&
        B.psych.pat.f === f &&
        (B.psych.pat.c === c || (!!B.psych.doorLocked && B.psych.lockAdj && B.psych.lockAdj.includes(c)))
      );
    case 'assess':
    case 'restrain':
      return !!B.psych && B.psych.pat.f === f && B.psych.pat.c === c;
    case 'guide':
      return !!(B.psych && TAC.guideTgt) && n.ty !== 'stair';
    default:
      return false;
  }
}
function tacTgtSet(B, qs, k, vf) {
  const q = qs.find((x) => !tacOrdWhy(B, x, k)) || qs[0];
  const ln = (B.ladders || []).length;
  const gk = k === 'guide' && TAC.guideTgt ? TAC.guideTgt.kind + TAC.guideTgt.id : '';
  const C = TAC.tgC;
  if (C && C.k === k && C.vf === vf && C.q === q.u && C.ln === ln && C.gk === gk && S.t - C.t < 0.5 && C.B === B)
    return C;
  const cells = new Set(),
    sides = [],
    wins = [],
    ck = k === 'cover' && B.out ? 'guard' : k;
  const isLadCmd = k === 'pitchlad' || k === 'aeriallad' || k === 'ladder' || k === 'veis';
  if (vf < B.F)
    for (const n of B.L.N) {
      let ok;
      try {
        ok =
          tacTgtOK(B, q, k, vf, n.c) &&
          (k === 'dcool' || k === 'veis' || k === 'pitchlad' || k === 'aeriallad' || !tacCan(B, q, ck, vf, n.c));
      } catch {
        ok = false;
      }
      if (ok) {
        cells.add(n.c);
        if (isLadCmd && n.wins && n.wins.length && vf >= B.bf) {
          const isAer = k === 'aeriallad' || k === 'ladder' || (k === 'veis' && q.ty === 'ladder');
          for (const w of n.wins) {
            if (!(B.sd[w] && B.sd[w].road)) continue;
            if (isAer && tacCanSide(B, q, w)) continue;
            const bar = tacWinBar(B, vf, n.c, w);
            if ((k === 'pitchlad' || k === 'aeriallad') && bar && bar.type === 'protruding') continue;
            if (
              (k === 'pitchlad' || k === 'aeriallad') &&
              (B.ladders || []).some(
                (l) =>
                  l.ready &&
                  l.f === vf &&
                  l.c === n.c &&
                  l.side === w &&
                  (!bar || bar.type === 'none' || bar.cut) &&
                  (!isAer || l.u !== q.u),
              )
            )
              continue;
            wins.push({ c: n.c, side: w, hasBar: !!(bar && bar.type === 'flat' && !bar.cut) });
          }
        }
      }
    }
  if (k === 'cover' || k === 'guard')
    for (const s of ['n', 's', 'w', 'e']) if (B.exp && B.exp[s] !== undefined) sides.push(s);
  if (k === 'force' || k === 'dctrl')
    for (const e of B.ents || [])
      if ((k === 'force' ? e.lock : e.lock || !e.open) && !e.free && !(k === 'dctrl' && e.gate)) sides.push(e.side);
  if (k === 'guide' && TAC.guideTgt && B.psych) sides.push(B.arr || 's');
  return (TAC.tgC = { k, vf, q: q.u, ln, gk, t: S.t, B, cells, sides, wins });
}
/** 已經有人在做的空間：標出再派有沒有幫助 @param {any} g @param {number[]} r @param {any} t */
function tacTeamTag(g, r, t) {
  if (!t || !t.on) return;
  const x = r[0] + r[2] / 2,
    y = r[1] + r[3] - 6;
  tacCard(g, x, y, () => {
    g.save();
    g.font = '600 11px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    const w = g.measureText(t.tx).width + 10;
    g.fillStyle = 'rgba(16,18,24,.9)';
    g.fillRect(x - w / 2, y - 15, w, 17);
    g.fillStyle = t.full ? '#f0b35a' : '#7beabb';
    g.fillText(t.tx, x, y);
    g.restore();
  });
}
function tacTgtDraw(g, G, B, vf, T, qs) {
  const k = TAC.ord;
  if (!k || !qs.length || k === 'move' || k === 'truck' || k === 'ask') return;
  const C = tacTgtSet(B, qs, k, vf),
    a = 0.55 + 0.35 * Math.sin(T * 4),
    pu = 0.5 + 0.5 * Math.sin(T * 5);
  g.save();
  const byDoor = (k === 'force' || k === 'dctrl') && !B.out;
  if (byDoor) tacDrTargets(g, G, B, vf, C.cells, T);
  for (const c of byDoor ? [] : C.cells) {
    const r = G.r(c);
    g.fillStyle = 'rgba(93,202,165,' + (0.2 + 0.08 * Math.sin(T * 4)).toFixed(3) + ')';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.strokeStyle = 'rgba(120,235,190,' + a.toFixed(2) + ')';
    g.lineWidth = 3;
    g.setLineDash([6, 4]);
    g.strokeRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4);
    tacTeamTag(g, r, tacTeamHint(B, qs, k, vf, c));
  }
  g.setLineDash([]);
  // 可架梯窗口（雙節梯／雲梯通道／雲梯救援／VEIS）：在外牆窗位畫出高亮度梯位反亮條與導引箭頭
  if (C.wins && C.wins.length) {
    for (const w of C.wins) {
      const pt = tacWinPt(G, w.c, w.side),
        dv = TAC_SDV[w.side],
        hz = w.side === 'n' || w.side === 's';
      const col = w.hasBar
        ? 'rgba(250,204,21,' + (0.72 + 0.28 * pu).toFixed(2) + ')'
        : 'rgba(74,222,128,' + (0.75 + 0.25 * pu).toFixed(2) + ')';
      g.strokeStyle = col;
      g.lineWidth = 5;
      g.beginPath();
      if (hz) {
        g.moveTo(pt[0] - 10, pt[1]);
        g.lineTo(pt[0] + 10, pt[1]);
      } else {
        g.moveTo(pt[0], pt[1] - 10);
        g.lineTo(pt[0], pt[1] + 10);
      }
      g.stroke();
      // 道路側指向窗口的脈動指標
      const ax = pt[0] + dv[0] * (12 + pu * 4),
        ay = pt[1] + dv[1] * (12 + pu * 4),
        tx = pt[0] + dv[0] * 4,
        ty = pt[1] + dv[1] * 4;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(tx, ty);
      g.stroke();
      g.fillStyle = col;
      g.beginPath();
      g.arc(tx, ty, 3, 0, TAU);
      g.fill();
      g.font = '700 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(w.hasBar ? '🪜✂️' : '🪜', pt[0] + dv[0] * 22, pt[1] + dv[1] * 22);
    }
  }
  if (vf === B.bf || k === 'cover' || k === 'guard') {
    const P = {
      n: [G.bx, G.by, G.bx + G.bw, G.by],
      s: [G.bx, G.by + G.bh, G.bx + G.bw, G.by + G.bh],
      w: [G.bx, G.by, G.bx, G.by + G.bh],
      e: [G.bx + G.bw, G.by, G.bx + G.bw, G.by + G.bh],
    };
    for (const s of C.sides) {
      if (k === 'force' || k === 'dctrl') {
        const d = tacDoor(G, s);
        g.strokeStyle = 'rgba(93,202,165,' + a.toFixed(2) + ')';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(d[0], d[1], 11, 0, TAU);
        g.stroke();
        continue;
      }
      const p = P[s],
        dv = TAC_SDV[s];
      g.strokeStyle = 'rgba(93,202,165,' + a.toFixed(2) + ')';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(p[0] + dv[0] * 10, p[1] + dv[1] * 10);
      g.lineTo(p[2] + dv[0] * 10, p[3] + dv[1] * 10);
      g.stroke();
    }
  }
  g.restore();
  if (!C.cells.size && !C.sides.length) {
    let tip = '本層沒有可執行「' + (tacTN(B, k) || k) + '」的目標';
    if (k === 'guide' && B.psych && !TAC.guideTgt) tip = '① 請先點選要引導的對象（患者／家屬／員警，或右側欄的引導鈕）';
    else if ((k === 'deesc' || k === 'assess' || k === 'restrain') && B.psych && B.psych.pat.f !== vf)
      tip = '患者在 ' + tacNm(B, B.psych.pat.f, B.psych.pat.c) + '，請切換到該樓層';
    else if (k === 'pitchlad' && (vf < B.bf || vf - B.bf > 2))
      tip = '雙節梯僅能架設於 1F～3F 面向道路的窗口，請切換樓層';
    else if (k === 'aeriallad' && vf < B.bf) tip = tacBsm(B) + '無法架設雲梯通道，請切換至地面以上樓層';
    g.fillStyle = 'rgba(233,161,59,.95)';
    g.font = '600 12px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(tip, G.bx + G.bw / 2, G.by + 6);
  }
}
