// 戰術指揮繪製：屋頂分區（RF）與樓層平面（站點、隔間、牆門、標記、鐵窗、民眾與架梯出入口）
'use strict';

function tacDrawRoof(g, inc, B, G, L, t, T) {
  g.fillStyle = '#4a463f';
  g.fillRect(G.bx - 6, G.by - 6, G.bw + 12, G.bh + 12);
  g.strokeStyle = '#bdb6a8';
  g.lineWidth = 4;
  g.strokeRect(G.bx - 3, G.by - 3, G.bw + 6, G.bh + 6);
  let openHost = null,
    anySolFire = false;
  for (const n of L.N) {
    const r = G.r(n.c),
      x = tacCel(B, B.F, n.c) || /** @type {Cell} */ ({}),
      rk = x.rfKind || (n.ty === 'stair' ? 'stair' : 'open'),
      topC = tacCel(B, B.F - 1, n.c);
    TAC.hits.push({ t: 'cell', f: B.F, c: n.c, x: r[0], y: r[1], w: r[2], h: r[3] });
    if (rk === 'open' && !openHost) openHost = r;
    // 屋頂分區底色與伸縮縫
    g.fillStyle =
      rk === 'stair'
        ? '#2b2f38'
        : rk === 'tank'
          ? '#2e3539'
          : rk === 'ac'
            ? '#343632'
            : rk === 'solar'
              ? '#242c3c'
              : '#3a3833';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.strokeStyle = 'rgba(255,255,255,.08)';
    g.lineWidth = 1;
    g.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1);
    if (rk === 'solar') {
      // 太陽能光電板陣列
      const p = Math.max(4, Math.min(r[2], r[3]) * 0.09);
      g.fillStyle = x.h > 0.02 ? '#2c3552' : '#182742';
      g.fillRect(r[0] + p, r[1] + p, r[2] - 2 * p, r[3] - 2 * p);
      g.strokeStyle = 'rgba(125,179,232,.42)';
      g.lineWidth = 1;
      g.strokeRect(r[0] + p, r[1] + p, r[2] - 2 * p, r[3] - 2 * p);
      for (let k = r[0] + p + 10; k < r[0] + r[2] - p; k += 10) {
        g.beginPath();
        g.moveTo(k, r[1] + p);
        g.lineTo(k, r[1] + r[3] - p);
        g.stroke();
      }
      for (let k = r[1] + p + 14; k < r[1] + r[3] - p; k += 14) {
        g.beginPath();
        g.moveTo(r[0] + p, k);
        g.lineTo(r[0] + r[2] - p, k);
        g.stroke();
      }
      const elecOn = inc.pow < 2;
      g.fillStyle = elecOn ? 'rgba(245,158,11,.92)' : 'rgba(93,202,165,.9)';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(elecOn ? '⚡帶電' : '✓斷電', r[0] + 4, r[1] + 3);
      g.fillStyle = 'rgba(236,234,227,.82)';
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText('太陽能板', r[0] + r[2] / 2, r[1] + r[3] - 3);
      if (x.h > 0.02) anySolFire = true;
    } else if (rk === 'ac') {
      // 空調機組（可燃機電負載，含雙風扇）
      const p = Math.max(5, Math.min(r[2], r[3]) * 0.12),
        uw = r[2] - 2 * p,
        uh = r[3] - 2 * p;
      g.fillStyle = '#4b525c';
      g.fillRect(r[0] + p, r[1] + p, uw, uh * 0.68);
      g.strokeStyle = '#8b95a5';
      g.lineWidth = 1.2;
      g.strokeRect(r[0] + p, r[1] + p, uw, uh * 0.68);
      const fr2 = Math.max(4, Math.min(uw * 0.18, uh * 0.24));
      for (let k = 0; k < 2; k++) {
        const fx = r[0] + p + uw * (0.28 + k * 0.44),
          fy = r[1] + p + uh * 0.34;
        g.fillStyle = '#1f2329';
        g.beginPath();
        g.arc(fx, fy, fr2, 0, TAU);
        g.fill();
        g.strokeStyle = '#aeb6c2';
        g.lineWidth = 1.2;
        g.beginPath();
        for (let j = 0; j < 3; j++) {
          const a2 = (x.h > 0.2 ? 0 : T * 5) + (j * TAU) / 3;
          g.moveTo(fx, fy);
          g.lineTo(fx + Math.cos(a2) * (fr2 - 1), fy + Math.sin(a2) * (fr2 - 1));
        }
        g.stroke();
      }
      g.fillStyle = '#e2e0d8';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText('空調機組', r[0] + r[2] / 2, r[1] + r[3] - 3);
    } else if (rk === 'tank') {
      // 不鏽鋼蓄水塔（不燃障礙＋熱遮蔽）
      const tr = Math.max(7, Math.min(r[2], r[3]) * 0.22);
      for (let k = 0; k < 2; k++) {
        const cx2 = r[0] + r[2] * (0.32 + k * 0.36),
          cy2 = r[1] + r[3] * 0.44;
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.beginPath();
        g.arc(cx2 + 2, cy2 + 2, tr, 0, TAU);
        g.fill();
        g.fillStyle = '#9aa6b2';
        g.beginPath();
        g.arc(cx2, cy2, tr, 0, TAU);
        g.fill();
        g.strokeStyle = '#d8e2ec';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(cx2, cy2, tr * 0.72, -Math.PI * 0.85, -Math.PI * 0.15);
        g.stroke();
        g.fillStyle = '#52606d';
        g.beginPath();
        g.arc(cx2, cy2, tr * 0.24, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#7db3e8';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText('水塔・遮蔽', r[0] + r[2] / 2, r[1] + r[3] - 3);
    } else if (rk === 'stair') {
      // 屋頂樓梯間凸出屋與排煙蓋板
      g.fillStyle = '#464a54';
      g.fillRect(r[0] + r[2] * 0.1, r[1] + r[3] * 0.18, r[2] * 0.8, r[3] * 0.64);
      g.fillStyle = B.roof ? '#07080a' : '#5b574f';
      g.fillRect(r[0] + r[2] * 0.2, r[1] + r[3] * 0.36, r[2] * 0.6, r[3] * 0.28);
      if (B.roof && topC && topC.s > 0.05)
        for (let k = 0; k < 3; k++) {
          const ph = (T * 0.5 + k / 3) % 1;
          g.fillStyle = 'rgba(120,122,128,' + (topC.s * 0.6 * (1 - ph) + 0.05).toFixed(3) + ')';
          g.beginPath();
          g.arc(r[0] + r[2] / 2 + (k - 1) * 8, r[1] + r[3] / 2 - ph * 36, 5 + ph * 9, 0, TAU);
          g.fill();
        }
      g.fillStyle = '#eceae3';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(B.roof ? '排煙口 開' : '屋頂出入口', r[0] + r[2] / 2, r[1] + r[3] * 0.24);
    } else {
      // 屋頂空地（水泥鋪面＋垂直排煙口）
      g.strokeStyle = 'rgba(255,255,255,.04)';
      g.lineWidth = 1;
      for (let k = r[0] + 14; k < r[0] + r[2]; k += 14) {
        g.beginPath();
        g.moveTo(k, r[1]);
        g.lineTo(k, r[1] + r[3]);
        g.stroke();
      }
      if (topC && topC.vv) {
        g.fillStyle = '#07080a';
        g.fillRect(r[0] + r[2] * 0.35, r[1] + r[3] * 0.35, r[2] * 0.3, r[3] * 0.3);
        for (let k = 0; k < 3; k++) {
          const ph = (T * 0.6 + k / 3) % 1;
          g.fillStyle = 'rgba(140,142,148,' + ((1 - ph) * 0.6).toFixed(2) + ')';
          g.beginPath();
          g.arc(r[0] + r[2] / 2, r[1] + r[3] / 2 - ph * 28, 5 + ph * 9, 0, TAU);
          g.fill();
        }
        g.fillStyle = '#eceae3';
        g.font = '9.5px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.fillText('垂直排煙口', r[0] + r[2] / 2, r[1] + r[3] * 0.68);
      }
    }
    // 屋頂分區火勢、焦痕、餘燼、煙羽
    if ((x.char || 0) > 0.15) {
      g.fillStyle = 'rgba(16,14,12,' + Math.min(0.6, (x.char || 0) * 0.65).toFixed(2) + ')';
      g.fillRect(r[0], r[1], r[2], r[3]);
    }
    tacWaterFloor(g, r, x, n.c * 13 + 5);
    if (B.fmOn) tacFoamCell(g, r, x, n.c * 17 + 3, t);
    if (x.h > 0.02) {
      g.fillStyle = 'rgba(255,' + ((110 - x.h * 60) | 0) + ',30,' + (x.h * 0.42).toFixed(3) + ')';
      g.fillRect(r[0], r[1], r[2], r[3]);
      const nF = Math.max(1, Math.ceil(x.h * 5));
      for (let k = 0; k < nF; k++) {
        const fx = r[0] + r[2] * (0.2 + 0.6 * (((n.c * 7 + k * 13) % 11) / 11)),
          fy = r[1] + r[3] * (0.2 + 0.6 * (((n.c * 3 + k * 5) % 7) / 7)),
          fr = t * (0.06 + 0.09 * x.h) * (0.8 + 0.25 * Math.sin(T * 9 + k));
        tacFlameGlow(g, fx, fy, fr * 1.6);
      }
    }
    if (x.emb && x.h < 0.05) {
      for (let k = 0; k < 3; k++) {
        const pu = 0.5 + 0.5 * Math.sin(T * 6 + k * 2);
        g.fillStyle = 'rgba(255,100,40,' + (0.5 + 0.4 * pu).toFixed(2) + ')';
        g.beginPath();
        g.arc(r[0] + r[2] * (0.25 + k * 0.25), r[1] + r[3] * 0.5, 2.5 + pu * 1.4, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#ff9a5a';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'right';
      g.textBaseline = 'top';
      g.fillText('餘燼', r[0] + r[2] - 3, r[1] + 3);
    }
    if (x.s > 0.04) {
      g.fillStyle = 'rgba(76,78,84,' + (0.1 + 0.48 * x.s).toFixed(3) + ')';
      g.fillRect(r[0], r[1], r[2], r[3]);
    }
  }
  // 屋頂避難民眾（安置於屋頂空地或中央）
  const vc = openHost
    ? [openHost[0] + openHost[2] / 2, openHost[1] + openHost[3] / 2]
    : [G.bx + G.bw * 0.62, G.by + G.bh * 0.5];
  if (B.roofV > 0) {
    if (B.roofS) {
      for (let k = 0; k < B.roofV; k++) {
        const a = k * 1.3;
        tacVicDraw(g, vc[0] + Math.cos(a) * t * 0.22, vc[1] + Math.sin(a) * t * 0.22, tacPR(t), a, {
          pose: 'stand',
          wave: 1,
          seed: k + 3,
          T,
        });
      }
      g.fillStyle = '#ff5a4a';
      g.font = '600 11px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText('屋頂避難 ' + B.roofV + ' 名', vc[0], vc[1] - t * 0.32);
    } else {
      g.fillStyle = '#e9a13b';
      g.font = '600 11px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('通報：有民眾逃往屋頂（尚未確認）', vc[0], vc[1]);
    }
  }
  // 屋頂帶電警示橫條
  if (anySolFire || (B.rf && B.rf.h > 0)) {
    g.fillStyle = 'rgba(16,18,22,.84)';
    g.fillRect(G.bx + 8, G.by + G.bh - 24, G.bw - 16, 18);
    g.fillStyle = inc.pow >= 2 ? '#5dcaa5' : '#fbbf24';
    g.font = '600 11px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(
      inc.pow >= 2
        ? '屋頂光電板：電力公司已斷電，可正常水線壓制'
        : '⚡ 屋頂太陽能光電板帶電中：水柱射水受限，建議通知電力公司斷電或使用滅火器',
      G.bx + G.bw / 2,
      G.by + G.bh - 15,
    );
  }
}

// 現場站點（2D 俯視裝備與帳篷）：在樓層格與牆面之後繪製，避免被場區地面蓋住
function tacDrawStations(g, inc, B, G, T) {
  // 排在各自那側道路的末端路口
  {
    // 每個路口依大小排成格子（每格 64×50；歷史性案件正式設站放大為 96×74），大的路口先用
    const hist = tacIsHistoric(inc, B),
      SW0 = hist ? 96 : 64,
      SH0 = hist ? 74 : 50;
    const need = TAC_STN.filter(
      (d) => B.st[d.k] && d.k !== 'decon' && d.k !== 'mdecon' && !(d.k === 'fwd' && B.fwd && !B.out),
    ).length;
    const cors = tacCorners(G, B.arr);
    // 站點多、路口小時逐步縮小格子（最小 6 成），讓每個站點都有自己的位置、不互相重疊
    let sc = 1,
      slots = [];
    for (; sc >= 0.6; sc -= 0.05) {
      const SW = SW0 * sc,
        SH = SH0 * sc;
      slots = [];
      cors
        .map((cr, o) => ({ cr, o, cap: Math.max(1, Math.floor(cr[2] / SW)) * Math.max(1, Math.floor(cr[3] / SH)) }))
        .sort((p, q) => q.cap - p.cap || p.o - q.o)
        .forEach(({ cr }) => {
          const cl = Math.max(1, Math.floor(cr[2] / SW)),
            rw = Math.max(1, Math.floor(cr[3] / SH));
          for (let j = 0; j < rw; j++)
            for (let i = 0; i < cl; i++)
              slots.push([cr[0] + (cr[2] * (i + 0.5)) / cl, cr[1] + (cr[3] * (j + 0.5)) / rw - 6]);
        });
      if (slots.length >= need) break;
    }
    sc = Math.max(0.6, Math.min(1, sc));
    let i = 0;
    for (const d of TAC_STN) {
      const o = B.st[d.k];
      if (!o || d.k === 'decon' || d.k === 'mdecon') continue;
      if (d.k === 'fwd' && B.fwd && !B.out) continue; // 室內建物前進指揮所畫在目標樓層樓梯間旁
      // 歷史性案件作業區為純作戰區，不顯示 ICS 戰區站點 2D 圖（站點已獨立設於總指揮總覽周邊空間，但效果同步套用）
      if (inc && inc.hist && d.k !== 'fwd') continue;
      const sp = slots[i++ % slots.length],
        x = sp[0],
        y = sp[1];
      const dw = hist && tacHistStnDown(inc, B, d.k) ? ' ⚠下風' : '';
      const lbl = tacStnLabel(d.k, inc, B) + dw;
      g.save();
      g.translate(x, y);
      g.scale(sc, sc);
      tacStnDraw(g, d.k, 0, 0, T, B, inc);
      g.restore();
      const ck = tacCardK();
      g.font = '600 ' + 9.5 * ck + 'px ' + FONT;
      const tw2 = g.measureText(lbl).width + 8 * ck;
      g.fillStyle = dw ? 'rgba(127,29,29,.9)' : 'rgba(18,18,16,.84)';
      const ly = y + (hist && d.k !== 'fwd' ? 29 : 15) * sc;
      scRR(g, x - tw2 / 2, ly, tw2, 13 * ck, 3 * ck);
      g.fill();
      g.fillStyle = dw ? '#fca5a5' : '#eceae3';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(lbl, x, ly + 6.5 * ck);
    }
  }
}

function tacDrawFloorCells(g, inc, B, G, L, vf, t, T, burnt) {
  // 已安全搬離至屋外的桶裝瓦斯
  if (B.gas !== undefined && B.gasOut === 2) {
    const sd = B.gasOutSide || B.arr,
      e = B.ents.find((x) => x.side === sd) || B.ents[0],
      d = tacDoor(G, e.side),
      dv = TAC_SDV[e.side];
    const gx = d[0] + dv[0] * 34 - (dv[0] ? 0 : G.t * 0.65),
      gy = d[1] + dv[1] * 34 - (dv[1] ? 0 : G.t * 0.65);
    tacGasCylDraw(g, gx, gy, 1, 'safe', T);
  }
  // 傷患集結處（一般案件）／傷患轉運交接口（歷史性案件：轉送至總覽集中醫療站登記後送）
  const histMedQ = inc && inc.hist ? tacHistTotalMedQueue(inc) : 0;
  if (B.pts.length || (inc && inc.hist && histMedQ > 0) || onScene(inc).some((u) => u.load > 0)) {
    const e = B.ents.find((x) => x.side === B.arr) || B.ents[0],
      d = tacDoor(G, e.side),
      dv = TAC_SDV[e.side];
    const bx = d[0] + dv[0] * 34 + (dv[0] ? 0 : G.t * 0.6),
      by = d[1] + dv[1] * 34 + (dv[1] ? 0 : G.t * 0.6);
    if (inc && inc.hist) {
      g.fillStyle = 'rgba(16,185,129,.18)';
      scRR(g, bx - 44, by - 14, 118, 28, 5);
      g.fill();
      g.strokeStyle = 'rgba(52,211,153,.6)';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#a7f3d0';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText('🚑 轉送總覽醫療站 (' + (histMedQ + B.pts.length) + ')', bx - 38, by);
    } else {
      g.fillStyle = 'rgba(236,234,227,.12)';
      g.fillRect(bx - 36, by - 16, 90, 32);
      B.pts.forEach((p, i) => {
        g.fillStyle = p.sev === 'red' ? '#e2564f' : p.sev === 'yellow' ? '#e9a13b' : '#5dcaa5';
        g.beginPath();
        g.arc(bx - 28 + (i % 8) * 10, by - 6 + Math.floor(i / 8) * 10, 4, 0, TAU);
        g.fill();
      });
      g.fillStyle = '#eceae3';
      g.font = '10px ' + FONT;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText('傷患集結 ' + B.pts.length, bx - 34, by + 6);
    }
  }
  // 建物外牆底與 1F 騎樓
  if (B.out) tacYardBase(g, G, B);
  else if (B.ship) tacShipHull(g, G, B, T);
  else {
    g.fillStyle = '#4a463f';
    g.fillRect(G.bx - 5, G.by - 5, G.bw + 10, G.bh + 10);
    tacArcadeDraw(g, G, B, vf);
  }
  for (const n of L.N) {
    const x = tacCel(B, vf, n.c),
      r = G.r(n.c),
      ch = x.char || 0;
    TAC.hits.push({ t: 'cell', f: vf, c: n.c, x: r[0], y: r[1], w: r[2], h: r[3] });
    const kd = vf < B.F ? tacK(B, vf, n.c) : n.kind;
    if (n.ev) {
      tacLiftDraw(g, B, n, r, vf);
      if (!B.lift) continue;
    } else if (B.out) tacYardCell(g, G, B, n, x, r);
    else {
      g.fillStyle = burnt(x)
        ? '#13110f'
        : ch > 0.4
          ? '#1d1916'
          : n.ty === 'room'
            ? '#2b2722'
            : n.ty === 'hall'
              ? '#38352f'
              : '#23262c';
      g.fillRect(r[0], r[1], r[2], r[3]);
      if (ch < 0.72) tacFloorPat(g, r, n, kd);
      tacCharFloor(g, r, n, x, n.c * 11 + vf * 5 + 3);
      if (n.ty === 'room') tacFurn(g, r, kd, n.c * 7 + vf * 3 + 1, burnt(x) || x.fu < 0.3, ch);
      if (B.duct && n.c === B.duct.c) tacDuctDraw(g, B, r, vf);
      if (B.hoist && n.c === B.hoist.c && vf === B.bf) tacHoistDraw(g, B, r);
      if (B.mrow && n.c === B.mrow.c && vf === B.bf) tacMrowDraw(g, B, r);
      if (B.sand) tacSandDraw(g, B, r, n.c);
      if (B.cine && n.c === B.cine.c && vf === B.cine.f) tacCineDraw(g, B, r, burnt(x));
      if (B.pop && n.c === B.pop.c && vf === B.bf) tacPopDraw(g, B, r);
      if (B.barn && !burnt(x)) tacBarnDraw(g, B, r, n.c);
      tacWaterFloor(g, r, x, n.c * 13 + vf * 7 + 2);
      if (B.sc && n.ty === 'room') tacScPostDraw(g, B, x, r);
      if (n.atr) tacAtr(g, r, vf === B.F - 1);
      if (n.sky) tacCourtDraw(g, r, n);
      else if (n.ty === 'hall') {
        g.strokeStyle = 'rgba(255,255,255,.05)';
        g.lineWidth = 1;
        for (let k = 1; k < 4; k++) {
          g.beginPath();
          g.moveTo(r[0] + (r[2] * k) / 4, r[1]);
          g.lineTo(r[0] + (r[2] * k) / 4, r[1] + r[3]);
          g.stroke();
        }
      }
    }
    if (B.fmOn || x.foam) tacFoamCell(g, r, x, n.c * 17 + vf * 5, t);
    if (n.ty === 'stair') {
      g.strokeStyle = 'rgba(200,200,190,.25)';
      g.lineWidth = 1;
      for (let k = 1; k < 10; k++) {
        const yy = r[1] + (r[3] * k) / 10;
        g.beginPath();
        g.moveTo(r[0] + r[2] * 0.12, yy);
        g.lineTo(r[0] + r[2] * 0.88, yy);
        g.stroke();
      }
      g.fillStyle = 'rgba(236,234,227,.55)';
      g.font = '600 11px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(
        '▲ ' + (vf < B.F - 1 ? tacFlr(B, vf + 1) : B.ship ? '頂甲板' : B.roof ? '屋頂 開' : '屋頂'),
        r[0] + r[2] / 2,
        r[1] + 14,
      );
      g.fillText(
        vf === B.bf ? '▼ 出口' + (B.bf ? '／' + tacFlr(B, B.bf - 1) : '') : vf > 0 ? '▼ ' + tacFlr(B, vf - 1) : '',
        r[0] + r[2] / 2,
        r[1] + r[3] - 14,
      );
      if (B.sp && !tacNoFire(B)) {
        g.fillStyle = B.sp.on ? '#7db3e8' : '#6b6960';
        g.font = '10px ' + FONT;
        g.fillText(B.sp.on ? '出水口 ●' : '出水口', r[0] + r[2] / 2, r[1] + r[3] * 0.32);
      }
      // 多座樓梯：編號與攻擊梯／避難梯
      const sts = L.N.filter((m) => m.ty === 'stair');
      if (sts.length > 1) {
        const no = sts.indexOf(n) + 1,
          nf2 = tacNoFire(B),
          ev = !nf2 && (B.evS !== undefined ? n.c === B.evS : !!(B.atkS && B.atkS.size && !B.atkS.has(n.c))),
          atk = !nf2 && !ev && (B.evS !== undefined || (B.atkS && B.atkS.has(n.c)));
        g.font = '600 10px ' + FONT;
        g.fillStyle = atk ? '#e9a13b' : ev ? '#5dcaa5' : 'rgba(236,234,227,.45)';
        const full = no + '號梯' + (atk ? '・攻擊' : ev ? '・避難' : '');
        // 樓梯間窄（手機）時改用短的，不要被牆蓋掉半個字
        g.fillText(
          g.measureText(full).width <= r[2] - 6 ? full : atk ? '攻擊梯' : ev ? '避難梯' : no + '梯',
          r[0] + r[2] / 2,
          r[1] + r[3] * (r[3] < 90 ? 0.5 : 0.68),
        );
      }
    }
    if (x.h > 0.02) {
      g.fillStyle = 'rgba(255,' + ((110 - x.h * 60) | 0) + ',30,' + (x.h * 0.45).toFixed(3) + ')';
      g.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (x.h > 0.15) {
      const nF = Math.ceil(x.h * 6);
      for (let k = 0; k < nF; k++) {
        const [fx, fy] = tacFlamePt(n.c, r, k),
          fr = t * (0.06 + 0.1 * x.h) * (0.8 + 0.25 * Math.sin(T * 9 + k * 2));
        tacFlameGlow(g, fx, fy, fr * 1.6);
      }
    }
    if (n.ty === 'room') {
      if (x.srch >= 1) {
        if (x.vic > 0) {
          const cols = Math.min(x.vic, x.vic > 2 ? 2 : x.vic),
            rows = Math.ceil(x.vic / cols),
            sc = tacVicSc(t);
          for (let k = 0; k < x.vic; k++) {
            const ci = k % cols,
              ri = Math.floor(k / cols),
              isBed = k < (x.bedv || 0);
            const vx = r[0] + r[2] * (((ci + 0.5) / cols) * 0.68 + 0.16),
              vy = r[1] + r[3] * (rows === 1 ? 0.62 : 0.34 + ((ri + 0.5) / rows) * 0.46);
            const ang = isBed ? 0 : (((n.c * 11 + k * 17) % 5) - 2) * 0.28;
            tacVicDraw(g, vx, vy, sc, ang, {
              pose: isBed ? 'bed' : 'lie',
              vh: x.vh,
              seed: n.c * 7 + k,
              uni: B.T.uni,
              T,
            });
          }
          if ((T * 2) % 1 < 0.75) {
            if (x.triT) {
              tacTriDrawTag(g, x, r[0] + r[2] / 2, r[1] + r[3] - 11);
            } else {
              const lb = '受困 ' + x.vic + (x.bedv ? '（臥床 ' + x.bedv + '）' : x.why && !x.comp ? '（' + TAC_WHY[x.why] + '）' : ''); // prettier-ignore
              const ck = tacCardK();
              g.font = '600 ' + 10 * ck + 'px ' + FONT;
              const tw = g.measureText(lb).width + 8 * ck,
                tx = r[0] + r[2] / 2,
                ty = r[1] + r[3] - 11 * ck;
              g.fillStyle = 'rgba(16,12,12,.82)';
              scRR(g, tx - tw / 2, ty - 7 * ck, tw, 14 * ck, 3 * ck);
              g.fill();
              g.fillStyle = x.vh < 0.5 ? '#ff5a4a' : '#fbbf24';
              g.textAlign = 'center';
              g.textBaseline = 'middle';
              g.fillText(lb, tx, ty);
            }
          }
        }
        if (x.doa) {
          const dcx = r[0] + r[2] * 0.5,
            dcy = r[1] + r[3] * 0.55;
          tacVicDraw(g, dcx, dcy, tacVicSc(t), 0.12, { pose: 'doa', pol: inc.pol >= POL_ST.here, seed: n.c, T });
          if (inc.pol >= POL_ST.here) {
            g.save();
            g.strokeStyle = '#facc15';
            g.lineWidth = 2;
            g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
            g.strokeStyle = '#111827';
            g.setLineDash([4, 4]);
            g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
            g.restore();
            // 警方進入現場：員警守在門側、鑑識人員（白色防護衣）蹲在遺體旁拍照採證
            const ur = tacPR(t),
              VL = tacVicSc(t);
            g.save();
            g.translate(r[0] + Math.max(ur * 1.6, r[2] * 0.16), r[1] + r[3] * 0.3);
            g.rotate(0.5);
            tacRtfOfficer(g, 'patrol', ur * 0.92, { step: 0, gun: null });
            g.restore();
            tacForensic(g, dcx + VL * 0.4, dcy - VL * 0.95, ur, T + n.c);
          }
          const dlb = inc.pol >= POL_ST.here ? '明顯死亡・警方保全' : '明顯死亡・待警保全';
          const ck = tacCardK();
          g.font = '600 ' + 9.5 * ck + 'px ' + FONT;
          const dtw = g.measureText(dlb).width + 8 * ck;
          g.fillStyle = 'rgba(15,23,42,.88)';
          scRR(g, dcx - dtw / 2, r[1] + r[3] - 18 * ck, dtw, 14 * ck, 3 * ck);
          g.fill();
          g.fillStyle = inc.pol >= POL_ST.here ? '#facc15' : '#e2e8f0';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(dlb, dcx, r[1] + r[3] - 11 * ck);
        }
        if (!x.vic && !x.doa && !B.wild && !(B.sc && B.out) && !n.court) {
          g.fillStyle = x.sl >= 2 ? 'rgba(93,202,165,.75)' : 'rgba(233,161,59,.75)';
          g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
          g.textAlign = 'left';
          g.textBaseline = 'top';
          g.fillText(x.sl >= 2 ? '次搜✓' : '初搜', r[0] + 4, r[1] + 4);
        }
        if (x.sl === 1 && x.s2 > 0 && x.s2 < 1) {
          g.fillStyle = 'rgba(93,202,165,.85)';
          g.fillRect(r[0] + 4, r[1] + r[3] - 6, (r[2] - 8) * x.s2, 3);
        }
      } else {
        if (x.srch > 0) {
          g.fillStyle = 'rgba(125,179,232,.85)';
          g.fillRect(r[0] + 4, r[1] + r[3] - 6, (r[2] - 8) * x.srch, 3);
        }
        g.fillStyle = 'rgba(236,234,227,.2)';
        g.font = '600 ' + Math.max(12, (t * 0.22) | 0) + 'px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('?', r[0] + r[2] / 2, r[1] + r[3] / 2);
      }
      g.fillStyle = 'rgba(236,234,227,.45)';
      g.font = 10 * tacCardK() + 'px ' + FONT;
      g.textAlign = 'right';
      g.textBaseline = 'top';
      if (B.out) {
        g.textAlign = 'left';
        g.fillStyle = 'rgba(236,234,227,.6)';
        // 左上角已經寫了「初搜」而旁邊放不下名稱時，名稱移到第二行
        const nm = tacYardNm(B, n.c),
          yx = x.srch >= 1 && !x.vic ? 36 : 5,
          tight = yx > 5 && g.measureText(nm).width > r[2] - yx - 4,
          low = tight && r[3] > 32;
        // 連第二行都放不下的小格子（手機的停車格）搜完就不寫名稱，免得只剩一個字母
        if (!tight || low)
          g.fillText(tacYardFit(g, nm, r[2] - (low ? 5 : yx) - 4), r[0] + (low ? 5 : yx), r[1] + (low ? 17 : 4));
      } else if (!n.court) {
        // 房間縮得很小（手機、抽屜展開）時：放不下就只留房號，再小連房號也不畫，避免文字疊在一起
        const rmT = B.ship ? '' : tacRm(B, vf, vf < B.bf ? n.bi : n.no),
          kdT = B.ship ? tacShipRm(B, vf, n.c) : TAC_RK[kd].n;
        const rmW = g.measureText(rmT).width;
        const kx = x.srch >= 1 && !x.vic ? 36 : 5;
        const kW = g.measureText(kdT).width;
        if (rmW + 10 <= r[2]) g.fillText(rmT, r[0] + r[2] - 5, r[1] + 4);
        if (kx + kW + rmW + 12 <= r[2]) {
          g.textAlign = 'left';
          g.fillStyle = 'rgba(236,234,227,.4)';
          g.fillText(kdT, r[0] + kx, r[1] + 4);
        }
      }
    }
    if (x.s > 0.03) {
      const sc = tacSmokeCol(x);
      g.fillStyle = 'rgba(' + sc.base + ',' + (0.12 + (0.68 - 0.2 * sc.w) * x.s).toFixed(3) + ')';
      g.fillRect(r[0], r[1], r[2], r[3]);
      for (let k = 0; k < 3; k++) {
        const ph = (T * 0.15 + k / 3 + n.c * 0.13) % 1;
        g.fillStyle = 'rgba(' + sc.puff + ',' + (x.s * (0.18 + 0.14 * sc.w)).toFixed(3) + ')';
        g.beginPath();
        g.arc(
          r[0] + r[2] * (0.2 + 0.6 * ph),
          r[1] + r[3] * (0.3 + 0.4 * ((k * 0.37 + n.c * 0.21) % 1)),
          t * 0.18,
          0,
          TAU,
        );
        g.fill();
      }
    }
    tacSteamDraw(g, r, x, t, n.c + vf * 31);
  }
}
