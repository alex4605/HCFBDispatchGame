// 戰術現場繪圖：從車尾接出、沿道路與入室路線拉到人員身上的水帶與瞄子
'use strict';

// 充水時飽滿鮮明（線越粗水壓越高）；未出水（沒水、燒破、壓力不足、尚未分到水）就扁掉變淡
function tacDrawHoses(g, inc, B, G, TP, vf, t, T) {
  let li = 0;
  const entN = {};
  const vehN = {};
  const rearDot = (p) => {
    g.save();
    g.setLineDash([]);
    g.fillStyle = '#d6ae4a';
    g.beginPath();
    g.arc(p[0], p[1], 2.2, 0, TAU);
    g.fill();
    g.restore();
  };
  for (const q of B.sq.concat(tacDlDraw(B))) {
    if (!(q.line || q.dlx || (tacHandLine(B, q) ? q.hl : TAC_WET[q.task] && q.task !== 'master'))) continue;
    li++;
    const eK = ((q.line && q.lent) || q.inEnt || q.ent || { side: q.ws || 'x' }).side,
      eI = (entN[eK] = (entN[eK] || 0) + 1),
      eo = (eI - 1) * 5;
    const off = ((li % 4) - 1.5) * 3,
      charged = q.line && q.pf > 0 && !(q.burst > 0) && waterOK(inc);
    const col =
      q.burst > 0
        ? (T * 4) % 1 < 0.5
          ? 'rgba(226,86,79,.9)'
          : 'rgba(226,86,79,.25)'
        : charged
          ? tacPfCol(q.pf, 0.95)
          : q.dlx === 1
            ? 'rgba(214,190,130,.8)'
            : q.dlx
              ? 'rgba(150,150,150,.35)'
              : q.hl
                ? 'rgba(214,190,130,.7)'
                : 'rgba(150,170,190,.3)';
    // 充水：粗、流動虛線（壓力色）；手上的水線還沒充水：扁平帆布色短虛線（等水）；
    // 地上的水線（沒充水、扁平的帆布色水帶）比還沒出水的水線醒目，關閉出水口的空水帶更淡
    const flat = !charged && !q.dlx && q.hl;
    const lw = charged ? 2 + 2.2 * q.pf : q.dlx === 1 ? 1.8 : flat ? 1.6 : 1.1;
    const pen = (c2) => {
      g.strokeStyle = c2;
      g.lineWidth = lw;
      if (charged) {
        g.setLineDash([10, 4]);
        g.lineDashOffset = -T * 30 * Math.max(0.2, q.pf);
      } else if (flat) {
        g.setLineDash([4, 3]);
        g.lineDashOffset = 0;
      } else g.setLineDash([]);
    };
    pen(col);
    if (B.ship && q.task === 'cover' && q.hull !== undefined && TP[q.u]) {
      // 從碼頭冷卻船殼或鄰船：雲梯車用車頂水砲，幫浦組由車尾接出
      const rr = tacVehRear(q.u, TP[q.u], 2.5, 9),
        a = q.ty === 'ladder' ? tacLadBase(q, TP[q.u]) : rr.out;
      if (q.ty !== 'ladder') {
        g.beginPath();
        g.moveTo(rr.p[0], rr.p[1]);
        g.lineTo(a[0], a[1]);
        g.stroke();
        rearDot(rr.p);
      }
      g.setLineDash([]);
      if (charged) tacShipCoolJet(g, G, B, q, a, T);
      continue;
    }
    if (q.ty === 'ladder') {
      // 梯上水帶：由車尾接出經轉台沿梯身接到窗口
      if (q.lf === vf && TP[q.u] && q.ext >= 1 && q.lside) {
        const w = tacWinPt(G, q.lc, q.lside),
          tp = TP[q.u],
          rr = tacVehRear(q.u, tp, 0, 5),
          bs = tacLadBase(q, tp);
        g.beginPath();
        g.moveTo(rr.p[0], rr.p[1]);
        g.lineTo(bs[0], bs[1]);
        g.lineTo(w[0], w[1]);
        g.stroke();
        rearDot(rr.p);
      }
      g.setLineDash([]);
      continue;
    }
    const sp = q.line && q.src === 'sp',
      lu = q.lu || q.u,
      tp = TP[lu];
    const vIdx = (vehN[lu] = (vehN[lu] || 0) + 1);
    const latOff = vIdx === 1 ? 2.5 : vIdx === 2 ? -2.5 : vIdx === 3 ? 0 : ((vIdx % 3) - 1) * 3;
    const rr = tp ? tacVehRear(lu, tp, latOff, 9) : null;
    const ts = (B.sq.find((x) => x.u === lu) || q).tside;
    if (q.task === 'cover') {
      const b = G.band[q.cside];
      if (tp && rr && b) {
        const org = q.vol ? tacSqPos(B, G, q, 0) || rr.out : rr.out;
        if (q.vol && org !== rr.out) {
          g.beginPath();
          const ps = tacHoseOut(B, G, ts, rr.p, q.ws || q.side, org, eo, rr.out);
          g.moveTo(ps[0][0], ps[0][1]);
          for (let k = 1; k < ps.length; k++) g.lineTo(ps[k][0], ps[k][1]);
          g.stroke();
        } else {
          g.beginPath();
          g.moveTo(rr.p[0], rr.p[1]);
          g.lineTo(rr.out[0], rr.out[1]);
          g.stroke();
        }
        rearDot(rr.p);
        const cx = Math.max(b[0], Math.min(b[0] + b[2], org[0])),
          cy = Math.max(b[1], Math.min(b[1] + b[3], org[1]));
        g.setLineDash([]);
        if (charged) {
          tacWaterJet(g, org[0], org[1], cx, cy, 3.4, 0, T, tacUidN(q.u), tacNzOf(inc, B, q) === 'fog');
        }
      }
      g.setLineDash([]);
      continue;
    }
    // 過渡射水：車尾 → 延伸出車尾沿道路 → 窗外的射水手
    if (q.task === 'sky') {
      g.setLineDash([]);
      continue;
    } // 車頂砲塔：不拉水帶
    if (q.task === 'trans') {
      const pp = tacSqPos(B, G, q, 0);
      if (tp && rr && pp) {
        g.beginPath();
        const ps = tacHoseOut(B, G, ts, rr.p, q.ws || q.side, pp, eo, rr.out);
        g.moveTo(ps[0][0], ps[0][1]);
        for (let k = 1; k < ps.length; k++) g.lineTo(ps[k][0], ps[k][1]);
        g.stroke();
        rearDot(rr.p);
      }
      g.setLineDash([]);
      continue;
    }
    const ent = (q.line && q.lent) || q.inEnt || q.ent;
    g.beginPath();
    const ef = ent ? tacEF(B, ent) : B.bf;
    if (!sp && ent && tp && rr) {
      const d = tacEDoor(G, ent);
      if (vf !== ef) {
        g.stroke();
        pen(charged ? tacPfCol(q.pf, 0.35) : 'rgba(150,170,190,.15)');
        g.beginPath();
      } // 地面段在其他樓層畫淡
      const ps = G.rs ? tacRsHose(rr.p, rr.out, d, eo) : tacHoseOut(B, G, ts, rr.p, ent.side, d, eo, rr.out);
      g.moveTo(ps[0][0], ps[0][1]);
      for (let k = 1; k < ps.length; k++) g.lineTo(ps[k][0], ps[k][1]);
      if (q.f < 0) {
        const pp = tacSqPos(B, G, q, 0);
        if (pp && vf === ef) g.lineTo(pp[0], pp[1]);
      }
      if (vf !== ef) {
        g.stroke();
        pen(col);
        g.beginPath();
      }
    }
    // 本層經過的節點：從入口（或送水口出水的樓梯間）沿入室路線到人員（含 RF 屋頂）
    let nzA = null,
      nzP = null; // 瞄子的位置與方向（水帶最後一段）
    const f0 = sp ? q.f : ef,
      c0 = sp ? tacNearStair(B, q.f, q.c) : ent ? ent.c : 0;
    if (q.f >= 0 && vf <= B.F) {
      const pts = [[f0, c0]].concat(tacPath(B, f0, c0, q.f, q.c, { noLad: true })).filter((p) => p[0] === vf);
      let first = !(vf === ef && !sp && ent && tp);
      let lx = null;
      // 人就在最後一格：最後一格的中央由人的位置代替，水帶不用先繞到房間中央
      const ln = tacDoorLine(B, G, pts);
      if (q.f === vf && !q.dlx && ln.length > 1) ln.pop();
      for (const c of ln) {
        if (first) {
          g.moveTo(c[0] + off, c[1] + off);
          first = false;
        } else g.lineTo(c[0] + off, c[1] + off);
        lx = [c[0] + off, c[1] + off];
      }
      if (q.f === vf) {
        const pp = q.dlx ? [G.ctr(q.c)[0] + off, G.ctr(q.c)[1] + off] : tacSqPos(B, G, q, 0);
        if (pp && pts.length) {
          const pv = ln.length > 1 ? ln[ln.length - 2] : null,
            fr = pp[0] !== lx[0] || pp[1] !== lx[1] ? lx : pv ? [pv[0] + off, pv[1] + off] : null;
          if (q.dlx) {
            nzP = lx;
            nzA = fr && fr !== lx ? Math.atan2(lx[1] - fr[1], lx[0] - fr[0]) : 0.6;
          } else {
            g.lineTo(pp[0], pp[1]);
            nzP = pp;
            nzA = fr ? Math.atan2(pp[1] - fr[1], pp[0] - fr[0]) : 0;
          }
        }
      } else if (pts.length === 1 && vf !== B.bf) {
        const c = G.ctr(pts[0][1]);
        g.lineTo(c[0] + off, c[1] - t * 0.5);
      }
    }
    g.stroke();
    g.setLineDash([]);
    if (!sp && ent && tp && rr && vf === ef) rearDot(rr.p);
    // 瞄子：地上的水線（關閉）、手上的水線（充水時瞄頭亮藍）
    if (nzP && q.f === vf && (q.dlx === 1 || (q.hl && !q.dlx)))
      tacNozzle(g, nzP[0], nzP[1], nzA, q.dlx ? 0 : charged ? 1 : 0, !!q.dlx);
  }
}
