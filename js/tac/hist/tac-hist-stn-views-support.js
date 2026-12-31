// 歷史火場：站點 2D 俯視圖（聯訪處、遺體暫置、氣瓶充填、家屬等候、降落場）
'use strict';

/** 站點視圖：media 站 */
function tacHistStnMedia(g, W, H, inc, T, X) {
  const { Mm, Bs, VS } = X;
  {
    const wmF = tacHistFitW(22, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, hpx);
    tacHistDrawModule(g, 'media', mx, my, wmF, T, Bs[0]);
  }
}

/** 站點視圖：morgue 站 */
function tacHistStnMorgue(g, W, H, inc, T, X) {
  const { Mm, Bs, VS } = X;
  {
    const wmF = tacHistFitW(16, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, hpx);
    tacHistDrawModule(g, 'morgue', mx, my, wmF, T, Bs[0]);
  }
}

/** 站點視圖：air 站 */
function tacHistStnAir(g, W, H, inc, T, X) {
  const { Mm, Bs, VS } = X;
  {
    const wmF = tacHistFitW(14, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, hpx);
    tacHistDrawModule(g, 'air', mx, my, wmF, T, Bs[0]);
    const u71P = tacSecRaw(inc).find((u) => u.st === 'work' && u.code === '71');
    if (u71P) {
      const d = tacVehDim(u71P.code, TAC_HIST_PPM, 0, u71P);
      const vx = mx + wpx / 2 + Mm(2) + d[1] / 2;
      g.save();
      g.translate(vx, my);
      g.rotate(-Math.PI / 2);
      tacHistVeh(g, u71P, T, d);
      g.restore();
      g.fillStyle = '#e2e8f0';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(u71P.cs, vx, my + d[0] / 2 + 3);
    }
  }
}

/** 站點視圖：family 站 */
function tacHistStnFamily(g, W, H, inc, T, X) {
  const { HS, Mm, VS } = X;
  {
    const wmF = tacHistFitW(12, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, hpx);
    // 家屬等候帳篷（約 12 × 7.6 m）：服務桌、6 排折疊椅、陪伴志工；就座人數依實際等候家屬
    const F0 = HS.family || { waiting: 0 };
    const s0 = (wmF * TAC_HIST_PPM) / 84;
    g.save();
    g.translate(mx, my);
    g.scale(s0, s0);
    g.fillStyle = 'rgba(15,23,42,.35)';
    g.fillRect(-42, -27, 84, 54);
    tacCanopy(g, -40, -25, 80, 50, 'rgba(244,114,182,.14)', '#f472b6', 1);
    g.fillStyle = '#e2e8f0';
    g.fillRect(-14, -22, 28, 6);
    tacStnMan(g, -7, -12, -Math.PI / 2, '#be185d', '#f8fafc', 'clip', T);
    tacStnMan(g, 7, -12, -Math.PI / 2, '#be185d', '#f8fafc', '', T);
    let seat = 0;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 10; c++) {
        const x = -33 + c * 7.4,
          y = -2 + r * 7;
        g.fillStyle = '#475569';
        g.fillRect(x - 2.2, y - 1.4, 4.4, 3.6);
        if (seat < Math.min(40, F0.waiting || 0))
          civAt(g, x, y, -Math.PI / 2, 3, {
            seed: r * 10 + c,
            T,
            crouch: 1,
            arms: ['lap', 'phone', 'headhold', 'lap'][(r + c * 3) % 4],
          });
        seat++;
      }
    g.restore();
  }
}

/** 站點視圖：lz 站 */
function tacHistStnLz(g, W, H, inc, T, X) {
  const { HS, sp, ppm, Mm, Bs, VS } = X;
  // ===== 降落場（Landing Zone / Helipad）2D 俯視圖 =====
  const cx = VS.ax + VS.aw / 2,
    cy = VS.ay + VS.ah / 2;
  // 真實比例（以 UH-60M 黑鷹 D≈19.8 m 為設計機型）：FATO 30 m、TLOF 20 m、安全區 45 m、接地瞄準圈半徑 5 m
  const fato = Mm(30),
    safeA = Mm(45);
  const heli = HS.lz ? HS.lz.heli : { st: 'idle', p: 0 };
  const polOk = (sp.police || 0) >= tacHistSpacePolNeed(sp);

  g.save();
  tacHistDrawHelipad(g, cx, cy, ppm, polOk);

  // 實時風向袋（依戰區真實風向旋轉）
  const B0 = Bs[0];
  const wVec = B0 ? tacOWind(B0) : { d: [1, 0], nm: '微風' };
  const wx = Math.min(VS.ax + VS.aw - 30, cx + safeA / 2 + Mm(2)),
    wy = Math.max(VS.ay + 40, cy - safeA / 2);
  g.save();
  g.translate(wx, wy);
  g.fillStyle = '#94a3b8';
  g.beginPath();
  g.arc(0, 0, 4, 0, TAU);
  g.fill();
  g.rotate(Math.atan2(wVec.d[1], wVec.d[0]));
  g.fillStyle = '#f97316';
  g.beginPath();
  g.moveTo(2, -4);
  g.lineTo(24 + Math.sin(T * 6) * 2, -2);
  g.lineTo(24 + Math.sin(T * 6) * 2, 2);
  g.lineTo(2, 4);
  g.closePath();
  g.fill();
  g.fillStyle = '#fff';
  g.fillRect(9, -3, 5, 6);
  g.restore();
  g.fillStyle = '#bae6fd';
  g.font = '600 9.5px ' + FONT;
  g.textAlign = 'center';
  g.fillText('風向袋 · ' + wVec.nm, wx, wy + 26);

  // 四隅起降誘導閃光燈標＋泡沫滅火戒備小組
  for (let li = 0; li < 4; li++) {
    const la = Math.PI / 4 + (li * Math.PI) / 2;
    const lx = cx + Math.sign(Math.cos(la)) * (fato / 2);
    const ly = cy + Math.sign(Math.sin(la)) * (fato / 2);
    const lit = Math.floor(T * 4 + li) % 2 === 0;
    g.fillStyle = lit ? 'rgba(250,204,21,.34)' : 'rgba(250,204,21,.08)';
    g.beginPath();
    g.arc(lx, ly, lit ? 9 : 5, 0, TAU);
    g.fill();
    g.fillStyle = lit ? '#fde047' : '#854d0e';
    g.beginPath();
    g.arc(lx, ly, 2.5, 0, TAU);
    g.fill();
  }
  // 左側起降安全戒備消防員與輪式乾粉滅火器
  const fx = Math.max(VS.ax + 10, cx - Mm(25)),
    fy = cy + Mm(4);
  g.fillStyle = '#dc2626';
  scRR(g, fx - 5, fy - 4, 10, 8, 2);
  g.fill();
  tacHistDrawPerson2D(g, fx + 14, fy, '#1e293b', '#facc15', 0);
  g.fillStyle = '#94a3b8';
  g.font = '600 8.5px ' + FONT;
  g.textAlign = 'center';
  g.fillText('滅火戒備', fx + 7, fy + 16);

  // 空勤直升機起降與旋翼下洗氣流動畫
  if (heli.st !== 'idle') {
    const appX = Mm(60),
      appY = Mm(40);
    const offX = heli.st === 'inbound' ? (1 - heli.p) * appX : heli.st === 'outbound' ? heli.p * appX : 0;
    const offY = heli.st === 'inbound' ? -(1 - heli.p) * appY : heli.st === 'outbound' ? -heli.p * appY : 0;
    const hx = cx + offX,
      hy = cy + offY;
    const hdg = heli.st === 'outbound' ? Math.atan2(-appY, appX) : Math.atan2(appY, -appX);
    // 下洗氣流圓環（旋翼直徑約 16.4 m，下洗影響半徑約 2D）
    g.strokeStyle = 'rgba(34,211,238,.28)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(hx, hy, Mm(10 + ((T * 14) % 18)), 0, TAU);
    g.stroke();
    const alt = heli.st === 'landed' ? 0 : Math.min(1, Math.hypot(offX, offY) / Mm(50));
    tacHistDrawHeli(g, hx, hy, hdg, ppm, T, heli.st === 'landed' ? 0.7 : 1, alt);
  }

  g.fillStyle = polOk ? '#6ee7b7' : '#fca5a5';
  g.font = '700 11px ' + FONT;
  g.textAlign = 'center';
  tacTxtFit(
    g,
    !polOk
      ? '⚠ 警戒警力不足，請於右側調派警力淨空降落場周邊'
      : heli.st === 'idle'
        ? '✓ 降落場已淨空待命（可於右側呼叫重症空中後送）'
        : '🚁 空勤直升機執行中：重症空中後送',
    cx,
    VS.ay + VS.ah - 18,
    VS.aw - 12,
  );
  g.restore();
}
