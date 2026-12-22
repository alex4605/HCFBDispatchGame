// 歷史性案件總覽：待進駐站點列、拖放與點擊
'use strict';

// 底部集結區＋輜重列（桌面）
function tacHistDrawDock(g, inc, HS, W, pad, dockY, dockH, staged, R, ld, T) {
  const logiW = Math.max(216, Math.min(290, (W - pad * 2) * 0.36));
  const stgW = W - pad * 2 - logiW - 10;

  g.save();
  g.fillStyle = '#151b23';
  scRR(g, pad, dockY, stgW, dockH, 8);
  g.fill();
  g.strokeStyle = staged.length ? 'rgba(251,191,36,.7)' : 'rgba(148,163,184,.3)';
  g.lineWidth = 1.2;
  g.setLineDash([7, 4]);
  g.stroke();
  g.setLineDash([]);

  const volTxt = HS.vol ? ' · 志工 ' + HS.vol.pool + '/' + HS.vol.total : '';
  g.fillStyle = '#fbbf24';
  g.font = '700 11px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  tacTxtFit(
    g,
    '🅿 集結區（' + TAC_SDN[HS.stageSide] + '側 · 待命 ' + staged.length + ' 車' + volTxt + '）',
    pad + 10,
    dockY + 14,
    stgW - 122,
  );

  const bw = 102,
    bh = 20,
    bx = pad + stgW - bw - 8,
    by = dockY + 4;
  g.fillStyle = staged.length ? 'rgba(217,119,6,.92)' : 'rgba(51,65,85,.7)';
  scRR(g, bx, by, bw, bh, 4);
  g.fill();
  g.strokeStyle = staged.length ? '#fbbf24' : 'rgba(148,163,184,.4)';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = staged.length ? '#fff' : '#94a3b8';
  g.font = '600 10px ' + FONT;
  g.textAlign = 'center';
  g.fillText('⚡ 一鍵平衡分派', bx + bw / 2, by + bh / 2);
  TAC.hits.push({ t: 'hbal', x: bx, y: by, w: bw, h: bh });

  const bayY = dockY + 27;
  const bayH = dockH - 32;
  if (staged.length) {
    const slots = Math.min(8, Math.max(4, Math.floor((stgW - 16) / 66)));
    const slotW = (stgW - 16) / slots;
    for (let k = 0; k < Math.min(slots, staged.length); k++) {
      const u = staged[k];
      const ux = pad + 8 + k * slotW;
      g.fillStyle = 'rgba(30,41,59,.8)';
      scRR(g, ux + 2, bayY, slotW - 4, bayH, 4);
      g.fill();
      g.save();
      g.translate(ux + slotW / 2, bayY + bayH * 0.42);
      tacVeh(g, u, T, Math.min(slotW * 0.56, 30), Math.min(bayH * 0.34, 12), 0);
      g.restore();
      g.fillStyle = '#e2e8f0';
      g.font = '600 9.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      tacTxtFit(g, u.cs, ux + slotW / 2, bayY + bayH - 2, slotW - 8);
    }
  } else {
    g.fillStyle = '#94a3b8';
    g.font = '10px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const rStat = R.metrics ? R.metrics.status : '';
    tacTxtFit(
      g,
      '🚑 ' +
        rStat +
        ' · 二檢 ' +
        (HS.med ? HS.med.intake.length : 0) +
        ' · 待送 ' +
        (HS.med ? HS.med.queue.length : 0),
      pad + 10,
      bayY + bayH / 2,
      stgW - 20,
    );
  }
  g.restore();

  // 右側：輜重存量與搬運距離狀態
  const lx = pad + stgW + 10;
  const L = HS.logi;
  g.save();
  g.fillStyle = 'rgba(18,26,38,.95)';
  scRR(g, lx, dockY, logiW, dockH, 8);
  g.fill();
  g.strokeStyle = Math.min(L.air, L.med, L.rehab) <= 25 || (ld && ld.warnFar) ? '#f59e0b' : 'rgba(56,189,248,.4)';
  g.lineWidth = 1.2;
  g.stroke();

  g.fillStyle = '#7dd3fc';
  g.font = '700 10.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  tacTxtFit(
    g,
    '📦 氣' + Math.round(L.air) + '% · 醫' + Math.round(L.med) + '% · 飲' + Math.round(L.rehab) + '%',
    lx + 10,
    dockY + 14,
    logiW - 20,
  );
  const distLine =
    ld && ld.airSp
      ? '輜重距：醫' + ld.toMed.lbl + ' · 照' + ld.toRehab.lbl + ' · 作' + ld.toCore.lbl
      : '尚未設氣瓶暨輜重區';
  g.fillStyle = ld && ld.warnFar ? '#fbbf24' : '#94a3b8';
  g.font = '600 9.5px ' + FONT;
  tacTxtFit(g, distLine, lx + 10, dockY + 31, logiW - 20);

  const sbH = 22,
    sbY = dockY + dockH - sbH - 6,
    sbW = logiW - 20;
  g.fillStyle = L.reqT > 0 ? 'rgba(30,41,59,.95)' : 'rgba(217,119,6,.92)';
  scRR(g, lx + 10, sbY, sbW, sbH, 5);
  g.fill();
  g.strokeStyle = L.reqT > 0 ? '#38bdf8' : '#fbbf24';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = '#fff';
  g.font = '600 10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(
    L.reqT > 0 ? '🚚 補給車途中（' + Math.ceil(L.reqT) + 's）' : '🚚 請求後勤輜重補給',
    lx + logiW / 2,
    sbY + sbH / 2,
  );
  if (L.reqT <= 0) TAC.hits.push({ t: 'hsup', x: lx + 10, y: sbY, w: sbW, h: sbH });
  g.restore();
}

// 手拉站點時於游標位置繪製半透明拖曳浮標
function tacHistDrawDragGhost(g, HS) {
  if (HS.drag && HS.drag.moved) {
    const dm = tacHistStnMeta(HS.drag.stnKey);
    if (dm) {
      const gx = HS.drag.x,
        gy = HS.drag.y;
      g.save();
      g.fillStyle = 'rgba(15,23,42,.94)';
      scRR(g, gx - 52, gy - 16, 104, 32, 6);
      g.fill();
      g.strokeStyle = dm.col;
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = '#fff';
      g.font = '700 11.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(dm.ic + ' ' + dm.n, gx, gy);
      g.restore();
    }
  }
}

// 文字超出寬度時截斷加「…」（不用 fillText 的 maxWidth，避免字被壓扁）
function tacHistFit(g, s, w) {
  if (w <= 0) return '';
  if (g.measureText(s).width <= w) return s;
  const arr = Array.from(s);
  while (arr.length > 1 && g.measureText(arr.join('') + '…').width > w) arr.pop();
  return arr.join('') + '…';
}

/**
 * 寫一行不超過 w 的字：太長先等比例縮小字級（最多縮到八成），還是放不下才截斷加「…」
 * @param {CanvasRenderingContext2D} g @param {string} s @param {number} x @param {number} y @param {number} w
 */
function tacTxtFit(g, s, x, y, w) {
  const n = g.measureText(s).width;
  if (!(n > w)) return g.fillText(s, x, y);
  const f = g.font;
  g.font = f.replace(/([\d.]+)px/, (_, p) => Math.max(p * 0.8, (p * w) / n).toFixed(2) + 'px');
  g.fillText(tacHistFit(g, s, w), x, y);
  g.font = f;
}

/**
 * 寫一行；放不下就縮小一點折成兩行，回傳第二行多占的高度（一行就放得下時為 0）
 * @param {CanvasRenderingContext2D} g @param {string} s @param {number} x @param {number} y @param {number} w
 */
function tacTxtWrap(g, s, x, y, w) {
  if (g.measureText(s).width <= w * 1.25) {
    tacTxtFit(g, s, x, y, w);
    return 0;
  }
  const f = g.font,
    arr = Array.from(s);
  g.font = f.replace(/([\d.]+)px/, (_, p) => Math.max(8, p * 0.85).toFixed(1) + 'px');
  let n = arr.length;
  while (n > 1 && g.measureText(arr.slice(0, n).join('')).width > w) n--;
  g.fillText(arr.slice(0, n).join(''), x, y - 1);
  g.fillText(tacHistFit(g, arr.slice(n).join('').trim(), w), x, y + 10);
  g.font = f;
  return 10;
}

// ===== 總覽畫布點擊、拖放站點與手拉路線互動 =====
function tacHistStartDragFromUI(inc, stnKey, e) {
  const H = tacHistEnsure(inc);
  if (!H) return false;
  tacHistMapEnsure(inc);
  const { x, y } = tacPt(e);
  H.drag = { stnKey, x0: x, y0: y, x, y, moved: true, fromUI: true };
  H.map.selStn = stnKey;
  if (H.routes) H.routes.mode = null;
  return true;
}

function tacHistPtrDown(inc, x, y, e) {
  const H = tacHistEnsure(inc);
  if (!H || H.view !== 'ov') return false;
  tacHistMapEnsure(inc);

  // 1) 手拉／兩點接線路線模式（支援 fireIn / in / out / out2，自動 BFS 繞過封路格）
  if (H.routes && H.routes.mode) {
    const gPos = tacHistGridAt(inc, x, y);
    if (gPos && tacHistIsRoadBase(gPos.gx, gPos.gy)) {
      const blk = tacHistRoadBlockInfo(inc, gPos.gx, gPos.gy);
      if (blk) {
        msg = '🚧 該路段封閉（' + blk.why + '），請改走外環替代道或設第二醫療站分流';
        tacUI();
        return true;
      }
      const which = H.routes.mode;
      const curArr = tacHistRouteArr(H.routes, which);
      // 兩點接線快捷：若前一點已定為單一起點，第二次點擊另一道路格立即 BFS 自動接線並完成！
      if (
        H.routes._anchorMode === which &&
        curArr &&
        curArr.length === 1 &&
        (curArr[0][0] !== gPos.gx || curArr[0][1] !== gPos.gy)
      ) {
        tacHistRoutePush(inc, which, gPos.gx, gPos.gy);
        H.routes._anchorMode = null;
        H.routes._drawing = null;
        H.routes.mode = null;
        tacHistRouteEval(inc);
        msg = '已連線：' + (H.routes.metrics ? H.routes.metrics.status : '動線更新完成');
        tSideH = tBotH = '';
        tacUI();
        return true;
      }
      if (which === 'fireIn') H.routes.fireIn = [[gPos.gx, gPos.gy]];
      else if (which === 'out') H.routes.outbound = [[gPos.gx, gPos.gy]];
      else if (which === 'out2') H.routes.outbound2 = [[gPos.gx, gPos.gy]];
      else H.routes.inbound = [[gPos.gx, gPos.gy]];
      H.routes._drawing = which;
      H.routes._anchorMode = null;
      tacHistRouteEval(inc);
      if (e && tcv.setPointerCapture) {
        try {
          tcv.setPointerCapture(e.pointerId);
        } catch (_err) {
          /* ignore */
        }
      }
      return true;
    }
  }

  // 2) 檢查是否點到已設置站點徽章（輕點進 2D 視圖，拖曳超過 7px 改移至其他空間）
  const hit = TAC.hits.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
  if (hit && hit.t === 'hstn_badge') {
    H.drag = { stnKey: hit.k, x0: x, y0: y, x, y, moved: false, fromUI: false };
    if (e && tcv.setPointerCapture) {
      try {
        tcv.setPointerCapture(e.pointerId);
      } catch (_err) {
        /* ignore */
      }
    }
    return true;
  }

  if (hit) return tacHistCanvasClick(inc, hit);

  // 3) 非路線繪製模式時，直接點擊任一可通行路口道路格即可部署／切換交通隊警員或義交！
  if (!H.map || !H.map.selStn) {
    const gPos = tacHistGridAt(inc, x, y);
    if (gPos && tacHistIsRoad(gPos.gx, gPos.gy, inc)) {
      tacHistToggleTrafficPost(inc, gPos.gx, gPos.gy);
      tacUI();
      return true;
    }
  }
  return false;
}

function tacHistPtrMove(inc, x, y) {
  const H = inc && inc.hist;
  if (!H || H.view !== 'ov') return false;
  if (H.routes && H.routes._drawing) {
    const gPos = tacHistGridAt(inc, x, y);
    if (gPos && tacHistIsRoadBase(gPos.gx, gPos.gy)) {
      tacHistRoutePush(inc, H.routes._drawing, gPos.gx, gPos.gy);
    }
    return true;
  }
  if (H.drag) {
    H.drag.x = x;
    H.drag.y = y;
    if (!H.drag.moved && Math.hypot(x - H.drag.x0, y - H.drag.y0) > 7) H.drag.moved = true;
    return true;
  }
  return false;
}

function tacHistPtrUp(inc, x, y) {
  const H = inc && inc.hist;
  if (!H || H.view !== 'ov') return false;
  if (H.routes && H.routes._drawing) {
    const which = H.routes._drawing;
    const arr = tacHistRouteArr(H.routes, which);
    H.routes._drawing = null;
    if (arr && arr.length === 1) {
      // 僅輕點起點未拖曳：保留模式等待玩家點選第二個終點道路格自動連通
      H.routes._anchorMode = which;
      msg = '已定起點，請直接點擊目標道路格完成自動連線（或重新拖曳）';
    } else {
      H.routes._anchorMode = null;
      H.routes.mode = null;
      tacHistRouteEval(inc);
      msg = '交通動線：' + (H.routes.metrics ? H.routes.metrics.status : '已更新');
    }
    tSideH = tBotH = '';
    tacUI();
    return true;
  }
  if (H.drag) {
    const d = H.drag;
    H.drag = null;
    if (!d.moved && !d.fromUI) {
      tacHistOpenStation(inc, d.stnKey);
      tacUI();
      return true;
    }
    const gPos = tacHistGridAt(inc, x, y);
    if (gPos && H.map) {
      const sp = H.map.spaces.find((s) => s.gx === gPos.gx && s.gy === gPos.gy);
      if (sp) {
        if (tacHistPlaceStation(inc, d.stnKey, sp.id)) {
          H.map.selSpace = sp.id;
          H.map.selStn = null;
        }
      }
    }
    tSideH = tBotH = '';
    tacUI();
    return true;
  }
  return false;
}

// 選取分區：右側面板切到指揮分頁、高亮並捲到該分區卡（手機則打開面板）
function tacHistSelSec(inc, i) {
  const H = tacHistEnsure(inc);
  if (!H) return;
  H.selSec = i;
  H.ovTab = 'cmd';
  if (tacMob()) TAC.mPane = 'side';
  tSideH = tBotH = '';
  tacUI();
  requestAnimationFrame(() => {
    const c = document.querySelector('#tacSide #thsc' + i);
    if (c) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}

// 總覽畫布點擊處理
function tacHistCanvasClick(inc, hit) {
  if (!hit || !inc) return false;
  if (hit.t === 'hsec') {
    tacHistSelSec(inc, hit.i);
    return true;
  }
  if (hit.t === 'hbal') {
    tacHistBalanceStage(inc);
    tacUI();
    return true;
  }
  if (hit.t === 'hauto') {
    tacHistAutoUpwind(inc);
    tacUI();
    return true;
  }
  if (hit.t === 'hsup') {
    tacHistReqSupply(inc);
    tacUI();
    return true;
  }
  if (hit.t === 'hsite') {
    const H = tacHistEnsure(inc);
    if (H && H.map) {
      if (hit.spId && H.map.selStn) {
        if (tacHistPlaceStation(inc, H.map.selStn, hit.spId)) {
          H.map.selStn = null;
          H.map.selSpace = hit.spId;
        }
      } else if (hit.spId) {
        H.map.selSpace = hit.spId;
        // 手機：點空間直接打開指揮面板的空間分頁看參數、派員勘查
        if (tacMob()) {
          TAC.mPane = 'side';
          requestAnimationFrame(() => {
            const c = document.querySelector('#tacSide .th-spcard');
            if (c) c.scrollIntoView({ block: 'center' });
          });
        }
      }
      H.ovTab = 'site';
    }
    tSideH = tBotH = '';
    tacUI();
    return true;
  }
  if (hit.t === 'hstn_badge') {
    tacHistOpenStation(inc, hit.k);
    tacUI();
    return true;
  }
  return false;
}
