// 歷史火場：站點 2D 俯視圖（指揮站、後勤照護、待命集結；醫療站在 tac-hist-medstn-draw.js，其餘在 tac-hist-stn-views-support.js。自 tac-hist-stn.js 拆出）
'use strict';

/** 站點視圖：icp 站 */
function tacHistStnIcp(g, W, H, inc, T, X) {
  const { Mm, Bs, VS } = X;
  {
    const wmF = tacHistFitW(16, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, hpx);
    tacHistDrawModule(g, 'icp', mx, my, wmF, T, Bs[0]);
    const cvP = tacSecRaw(inc).find((u) => u.st === 'work' && (u.code === '41' || u.code === '指'));
    if (cvP) {
      const d = tacVehDim(cvP.code, TAC_HIST_PPM, 0, cvP);
      const vx = mx + wpx / 2 + Mm(2) + d[1] / 2;
      g.save();
      g.translate(vx, my);
      g.rotate(-Math.PI / 2);
      tacHistVeh(g, cvP, T, d);
      g.restore();
      g.fillStyle = '#e2e8f0';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(cvP.cs, vx, my + d[0] / 2 + 3);
    }
  }
}

/** 站點視圖：rehab 站 */
function tacHistStnRehab(g, W, H, inc, T, X) {
  const { Mm, Bs, VS } = X;
  {
    const wmF = tacHistFitW(16, VS),
      wpx = Mm(wmF),
      hpx = (wpx * 54) / 84;
    const [mx, my] = tacHistModPos(VS, hpx);
    tacHistDrawModule(g, 'rehab', mx, my, wmF, T, Bs[0]);
  }
}

/** 站點視圖：stage 站 */
function tacHistStnStage(g, W, H, inc, T, X) {
  const { HS, sp, ppm, V0, Mm, Bs, VS } = X;
  // ===== 待命集結區 =====
  // 操場／草地／廣場：車輛找空地自由停放（不另鋪柏油劃線）；停車場：沿用既有白線車格，大型車跨兩格
  const staged = tacHistStageUnits(inc);
  const V = HS.vol || { total: 0, pool: 0, asg: { med: 0, rehab: 0, family: 0 } };
  const lined = sp.ty === 'parking';
  const topPad = 30 + Mm(VS.resM || 0);
  g.save();
  g.fillStyle = '#fde68a';
  g.font = '700 11px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  tacTxtFit(
    g,
    (lined ? '🅿 停車場既有車格' : '🅿 空地自由停放') + '（點擊車輛立即投入最缺兵力分區）',
    VS.ax + 10,
    VS.ay + topPad - 12,
    VS.aw - 20,
  );
  const ckH = Math.min(VS.ah * 0.3, Mm(Math.min(12, (VS.aw / ppm) * 0.32) * (54 / 84)) + Mm(3));
  const R = { ax: VS.ax + Mm(1), ay: VS.ay + topPad, aw: VS.aw - Mm(2), ah: VS.ah - topPad - ckH - Mm(1) };
  const gate = { x: V0.ax + V0.aw / 2, y: V0.ay + V0.ah };
  const shown = lined
    ? tacHistDrawStagingLined(g, R, staged, T, ppm, true)
    : tacHistDrawStagingLoose(g, R, staged, T, ppm, gate, true);
  if (staged.length > shown) {
    g.fillStyle = '#fbbf24';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'right';
    g.fillText('另有 ' + (staged.length - shown) + ' 車於場外路邊待命', VS.ax + VS.aw - 10, VS.ay + topPad - 12);
  }
  if (!staged.length) {
    g.fillStyle = '#94a3b8';
    g.font = '600 11px ' + FONT;
    g.textAlign = 'center';
    g.fillText('目前無待命車輛（新到場車輛將先進入此處集結）', R.ax + R.aw / 2, R.ay + R.ah / 2);
  }
  // 志工報到站（制式模組＋排隊志工）與統計
  const ck = tacHistDrawVolCheckin(g, VS, V, T, Bs[0], ppm);
  const info =
    '🦺 志工報到 ' +
    V.total +
    ' 名 · 待命 ' +
    V.pool +
    ' · 醫療 ' +
    V.asg.med +
    ' · 照護 ' +
    V.asg.rehab +
    ' · 家屬 ' +
    V.asg.family;
  g.font = '700 10px ' + FONT;
  const iw = Math.min(VS.aw - 12, g.measureText(info).width + 14);
  const ix = Math.max(VS.ax + 6, ck.x + ck.w - iw);
  g.fillStyle = 'rgba(6,78,59,.9)';
  scRR(g, ix, ck.y - 22, iw, 18, 4);
  g.fill();
  g.fillStyle = '#a7f3d0';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  tacTxtFit(g, info, ix + 7, ck.y - 13, iw - 12);
  g.restore();
}
