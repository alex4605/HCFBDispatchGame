// 戰術指揮繪製：屋頂分區（RF）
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
          ...tacWho(B, [B.F, 0, k, '', 0]),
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
