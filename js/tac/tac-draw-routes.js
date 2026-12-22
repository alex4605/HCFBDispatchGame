// 戰術現場繪圖：行進路線、水帶、射水與梯具（周圍環境與車輛在 tac-draw.js）
'use strict';

function tacDrawRoutesAndHoses(g, inc, B, G, TP, vf, t, T) {
  // 預計路線與指定空間：小組往目標走的路線（虛點線），目標空間外框閃動；選取中的小組最明顯
  const TCOL = {
    attack: '125,179,232',
    trans: '125,179,232',
    guard: '125,179,232',
    hydro: '125,179,232',
    hold: '125,179,232',
    search: '93,202,165',
    search2: '93,202,165',
    pitchlad: '93,202,165',
    aeriallad: '250,204,21',
    bsrch: '56,189,248',
    throw: '56,189,248',
    trv: '250,204,21',
    rtf: '96,165,250',
    roofres: '226,86,79',
    ritgo: '226,86,79',
    carry: '226,86,79',
    confine: '233,161,59',
    force: '233,161,59',
    dctrl: '233,161,59',
    carrygas: '233,161,59',
    overhaul: '240,120,60',
    vent: '175,169,236',
    npv: '175,169,236',
    vvent: '175,169,236',
    move: '236,234,227',
    deesc: '56,189,248',
    assess: '167,139,250',
    guide: '52,211,153',
    restrain: '249,115,22',
  };
  if (vf <= B.F)
    for (const q of B.sq) {
      const cc = q.escort && q.carry ? '56,189,248' : TCOL[q.task];
      if (!cc || q.down) continue;
      const sel = TAC.sq === q.u,
        al = sel ? 0.85 : 0.35;
      // 路線（包含徒步引導可行動民眾的避煙安全撤出路線）
      if (q.tf >= 0 && (q.f !== q.tf || q.c !== q.tc)) {
        let pts = [];
        if (q.f >= 0) pts = [[q.f, q.c]].concat(tacPath(B, q.f, q.c, q.tf, q.tc, q));
        else {
          const e = q.ent || tacBestEnt(B, q.side, q.tf, q.tc, false, q);
          if (e) pts = [[tacEF(B, e), e.c]].concat(tacPath(B, tacEF(B, e), e.c, q.tf, q.tc, q));
        }
        const on = pts.filter((p) => p[0] === vf);
        if (on.length) {
          g.strokeStyle = 'rgba(' + cc + ',' + al + ')';
          g.lineWidth = sel ? 2 : 1.4;
          g.setLineDash([2, 5]);
          g.lineDashOffset = -T * 12;
          g.beginPath();
          if (q.f === vf) {
            const pp = tacSqPos(B, G, q, 0);
            if (pp) g.moveTo(pp[0], pp[1]);
          } else if (q.f < 0 && vf === tacEF(B, q.ent || {}) && q.ent) {
            const d = tacEDoor(G, q.ent);
            g.moveTo(d[0], d[1]);
          }
          on.forEach((p, k) => {
            const c = G.ctr(p[1]);
            if (k === 0 && q.f !== vf && !(q.f < 0 && q.ent && vf === tacEF(B, q.ent))) g.moveTo(c[0], c[1]);
            else g.lineTo(c[0], c[1]);
          });
          g.stroke();
          g.setLineDash([]);
        }
      } else if (q.escort && q.carry > 0 && q.f >= 0 && q.tf < 0 && !q.escWait) {
        const ep = tacEscortExitPath(B, q),
          on = ep.filter((p) => p[0] === vf);
        const lastIdx = ep.findIndex((p) => p[0] < 0),
          prevExit = lastIdx >= 0 ? (lastIdx > 0 ? ep[lastIdx - 1] : [q.f, q.c]) : null;
        const exitHere = !!(prevExit && prevExit[0] === vf);
        if (on.length || exitHere) {
          g.strokeStyle = 'rgba(' + (q.buddyMask ? '56,189,248' : '93,202,165') + ',' + (sel ? 0.9 : 0.48) + ')';
          g.lineWidth = sel ? 2.2 : 1.5;
          g.setLineDash([3, 5]);
          g.lineDashOffset = -T * 12;
          g.beginPath();
          let started = false;
          if (q.f === vf) {
            const pp = tacSqPos(B, G, q, 0);
            if (pp) {
              g.moveTo(pp[0], pp[1]);
              started = true;
            }
          }
          for (const p of on) {
            const c = G.ctr(p[1]);
            if (!started) {
              g.moveTo(c[0], c[1]);
              started = true;
            } else g.lineTo(c[0], c[1]);
          }
          if (exitHere && started) {
            const lads = tacLadderOpenAt(B, vf, prevExit[1]);
            const ent =
              vf <= B.bf ? B.ents.find((e) => e.c === prevExit[1] && tacEF(B, e) === vf && !(e.shop && e.lock)) : null;
            const exPt = ent ? tacEDoor(G, ent) : lads.length ? tacWinPt(G, prevExit[1], lads[0].side) : null;
            if (exPt) g.lineTo(exPt[0], exPt[1]);
          }
          g.stroke();
          g.setLineDash([]);
        }
      }
      // 指定空間
      const ex = q.task === 'trans' || q.task === 'sky' || q.task === 'pitchlad' || q.ty === 'ladder';
      const tf = ex ? q.lf : q.task === 'vvent' ? B.F - 1 : q.tf,
        tc = ex ? q.lc : q.task === 'vvent' ? q.vc : q.tc;
      if (tf === vf && tc !== undefined && tf >= 0 && q.task !== 'idle' && q.task !== 'rit' && q.task !== 'exit') {
        const r = G.r(tc),
          pu = 0.5 + 0.5 * Math.sin(T * 5 + tacUidN(q.u));
        g.strokeStyle = 'rgba(' + cc + ',' + (al * (0.5 + 0.5 * pu)).toFixed(2) + ')';
        g.lineWidth = sel ? 3 : 2;
        g.setLineDash([6, 4]);
        g.lineDashOffset = T * 20;
        g.strokeRect(r[0] + 4 + pu * 2, r[1] + 4 + pu * 2, r[2] - 8 - pu * 4, r[3] - 8 - pu * 4);
        g.setLineDash([]);
      }
      if ((q.task === 'force' || q.task === 'dctrl') && q.dside && vf === B.bf) {
        const d = tacDoor(G, q.dside),
          pu = 0.5 + 0.5 * Math.sin(T * 5);
        g.strokeStyle = 'rgba(' + cc + ',' + (al * (0.6 + 0.4 * pu)).toFixed(2) + ')';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(d[0], d[1], 10 + pu * 4, 0, TAU);
        g.stroke();
      }
      // 架梯遇一般鐵窗自動剪除火花效果
      if (
        (q.task === 'pitchlad' || q.task === 'aeriallad') &&
        q.ladCut &&
        q.cutSide &&
        q.lf === vf &&
        q.lc !== undefined
      ) {
        const wp = tacWinPt(G, q.lc, q.cutSide);
        for (let k = 0; k < 5; k++) {
          const a2 = T * 18 + k * 1.3,
            d2 = 3 + ((T * 40 + k * 7) % 9);
          g.fillStyle = k % 2 ? '#fef08a' : '#f97316';
          g.beginPath();
          g.arc(wp[0] + Math.cos(a2) * d2, wp[1] + Math.sin(a2) * d2, 1.6, 0, TAU);
          g.fill();
        }
      }
    }
  // 水線：從供水車車尾出水口接出延伸，沿道路拉到入口，再沿入室路線拉到人員身上。
  // 充水時飽滿鮮明（線越粗水壓越高）；未出水（沒水、燒破、壓力不足、尚未分到水）就扁掉變淡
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
        g.beginPath();
        g.moveTo(org[0], org[1]);
        g.lineTo(cx, cy);
        g.stroke();
        g.setLineDash([]);
        if (charged) {
          g.fillStyle = 'rgba(170,210,245,.5)';
          for (let k = 0; k < 6; k++) {
            const ph = (T * 2 + k / 6) % 1;
            g.beginPath();
            g.arc(org[0] + (cx - org[0]) * ph, org[1] + (cy - org[1]) * ph, 3 + ph * 8, 0, TAU);
            g.fill();
          }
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
      const ps = tacHoseOut(B, G, ts, rr.p, ent.side, d, eo, rr.out);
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
      for (const p of pts) {
        const c = G.ctr(p[1]);
        if (first) {
          g.moveTo(c[0] + off, c[1] + off);
          first = false;
        } else g.lineTo(c[0] + off, c[1] + off);
        lx = [c[0] + off, c[1] + off];
      }
      if (q.f === vf) {
        const pp = q.dlx ? [G.ctr(q.c)[0] + off, G.ctr(q.c)[1] + off] : tacSqPos(B, G, q, 0);
        if (pp && pts.length) {
          const pv = pts.length > 1 ? G.ctr(pts[pts.length - 2][1]) : null,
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
  // 雲梯：目標樓層實線，其他樓層半透明；轉台→起梯旋轉→三節梯伸出（雲梯消防車另有工作籃）
  for (const q of B.sq) {
    if (q.ty !== 'ladder' || !q.lside || q.task === 'idle' || !TP[q.u] || q.tmv || !(q.ext >= 0.15)) continue;
    const here = q.lf === vf;
    const mid = {
      n: [G.bx + G.bw / 2, G.by],
      s: [G.bx + G.bw / 2, G.by + G.bh],
      w: [G.bx, G.by + G.bh / 2],
      e: [G.bx + G.bw, G.by + G.bh / 2],
    };
    const tp = TP[q.u],
      tv = TAC.tv[q.u],
      hd = tv ? (tv.vert ? -Math.PI / 2 : Math.PI) : 0,
      vl = tv ? tv.len : 40,
      uu = S.units.find((y) => y.id === q.u),
      plat = !!(uu && TAC_VSTYLE[uu.code] === 'platform'),
      w = q.task === 'roofres' ? mid[q.lside] : q.task === 'roof' ? tacDoor(G, q.lside) : tacWinPt(G, q.lc, q.lside);
    const [bx, by] = tacLadBase(q, tp),
      aT = Math.atan2(w[1] - by, w[0] - bx),
      full = Math.hypot(w[0] - bx, w[1] - by),
      stow = vl * 0.62;
    const e = q.ext,
      kr = e < 0.35 ? (e - 0.15) / 0.2 : 1,
      ke = e < 0.35 ? 0 : (e - 0.35) / 0.65,
      ez = (k) => k * k * (3 - 2 * k);
    let da = aT - hd;
    while (da > Math.PI) da -= TAU;
    while (da < -Math.PI) da += TAU;
    const a = hd + da * ez(Math.max(0, Math.min(1, kr))),
      len = stow + (full - stow) * ez(Math.max(0, Math.min(1, ke))),
      ex = bx + Math.cos(a) * len,
      ey = by + Math.sin(a) * len;
    g.save();
    if (!here) g.globalAlpha *= 0.3;
    // 三節伸縮梯：基節最寬、飛節最窄，節與節重疊
    const S0 = Math.min(len, stow) * 0.9,
      e2 = len - S0,
      secs = [
        [0, S0, 6.5],
        [S0 * 0.15 + e2 / 2, S0 + e2 / 2, 5.2],
        [S0 * 0.3 + e2, S0 + e2, 4],
      ];
    const ca = Math.cos(a),
      sa = Math.sin(a),
      nxu = -sa,
      nyu = ca,
      rail = q.task === 'aeriallad' ? ['#ca8a04', '#eab308', '#facc15'] : ['#a8a29e', '#cbd5e1', '#e5e7eb'];
    secs.forEach(([s0, s1, hw2], i) => {
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.beginPath();
      g.moveTo(bx + ca * s0 + nxu * hw2 + 2, by + sa * s0 + nyu * hw2 + 2);
      g.lineTo(bx + ca * s1 + nxu * hw2 + 2, by + sa * s1 + nyu * hw2 + 2);
      g.lineTo(bx + ca * s1 - nxu * hw2 + 2, by + sa * s1 - nyu * hw2 + 2);
      g.lineTo(bx + ca * s0 - nxu * hw2 + 2, by + sa * s0 - nyu * hw2 + 2);
      g.fill();
      g.strokeStyle = rail[i];
      g.lineWidth = i === 0 ? 2.2 : 1.8;
      g.beginPath();
      g.moveTo(bx + ca * s0 + nxu * hw2, by + sa * s0 + nyu * hw2);
      g.lineTo(bx + ca * s1 + nxu * hw2, by + sa * s1 + nyu * hw2);
      g.moveTo(bx + ca * s0 - nxu * hw2, by + sa * s0 - nyu * hw2);
      g.lineTo(bx + ca * s1 - nxu * hw2, by + sa * s1 - nyu * hw2);
      g.stroke();
      g.lineWidth = 1;
      g.beginPath();
      for (let k = s0 + 4; k < s1; k += 6) {
        g.moveTo(bx + ca * k + nxu * hw2, by + sa * k + nyu * hw2);
        g.lineTo(bx + ca * k - nxu * hw2, by + sa * k - nyu * hw2);
      }
      g.stroke();
    });
    // 轉台與起伏油壓缸
    g.fillStyle = '#374151';
    g.beginPath();
    g.arc(bx, by, 7, 0, TAU);
    g.fill();
    g.strokeStyle = '#9ca3af';
    g.lineWidth = 1.2;
    g.stroke();
    g.fillStyle = '#6b7280';
    g.fillRect(bx + ca * 4 - 1.5, by + sa * 4 - 1.5, ca * 10 + 3, sa * 10 + 3);
    // 伸梯中：節與節交接處的警示燈閃爍
    if (ke > 0 && ke < 1 && Math.sin(T * 10) > 0) {
      g.fillStyle = '#f59e0b';
      g.beginPath();
      g.arc(bx + ca * (S0 + e2 / 2), by + sa * (S0 + e2 / 2), 2.2, 0, TAU);
      g.fill();
    }
    if (plat) {
      // 工作籃（欄杆＋踏板），籃內兩名隊員
      g.save();
      g.translate(ex, ey);
      g.rotate(a);
      g.fillStyle = '#e5e7eb';
      g.fillRect(-2, -9, 13, 18);
      g.strokeStyle = '#475569';
      g.lineWidth = 1.4;
      g.strokeRect(-2, -9, 13, 18);
      g.restore();
    }
    g.restore();
    if (here && q.ext >= 1) {
      const fr2 = tacPR(G.t);
      tacMan(g, ex + ca * (plat ? 4 : 0), ey + sa * (plat ? 4 : 0), fr2, '#f3c43b', a, {
        scba: 1,
        rookie: !!q.rookie,
      });
      if (plat)
        tacMan(g, ex + ca * 4 + nxu * 5, ey + sa * 4 + nyu * 5, fr2, '#f3c43b', a, { scba: 1, act: 'radio', t: T });
      if (q.task === 'master' && q.line && q.pf > 0) {
        const c = G.ctr(q.lc),
          fm = !!q.foam;
        if (fm) tacFoamPad(g, c[0], c[1], G.t * 0.22, T, q.u);
        for (let k = 0; k < 6; k++) {
          const ph = (T * (fm ? 1.3 : 2) + k / 6) % 1;
          tacJetDot(g, ex + (c[0] - ex) * ph, ey + (c[1] - ey) * ph, fm ? 4 + ph * 5 : 3 + ph * 7, fm, k, ph);
        }
      }
    }
    if (!here) continue;
    const lpr = tacTaskProg(inc, B, q);
    if (lpr) tacDrawTaskBar(g, ex, ey + 10, lpr, T);
  }
}
