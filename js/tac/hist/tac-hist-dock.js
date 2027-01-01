// 歷史性案件總覽：文字縮放、拖放站點與點擊
'use strict';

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

/** 放錯地方：站點彈回原處 @param {Incident} inc @param {{stnKey:string,x0:number,y0:number,x:number,y:number}} d */
function tacHistBounce(inc, d) {
  if (inc.hist) inc.hist.back = { k: d.stnKey, x: d.x, y: d.y, x0: d.x0, y0: d.y0, t: performance.now() };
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
      H.routes.auto = 0;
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

  // 工具盤：按住拖到地圖，或點一下拿起、再點場地放下
  if (hit && hit.t === 'htool') {
    H.drag = { stnKey: hit.k, x0: x, y0: y, x, y, moved: false, fromUI: true };
    if (H.routes) H.routes.mode = null;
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
    if (!d.moved && d.fromUI) {
      H.map.selStn = H.map.selStn === d.stnKey ? null : d.stnKey;
      tSideH = tBotH = '';
      tacUI();
      return true;
    }
    if (!d.moved) {
      tacHistOpenStation(inc, d.stnKey);
      tacUI();
      return true;
    }
    const sp = tacHistSpAt(inc, x, y);
    if (sp) {
      if (tacHistPlaceStation(inc, d.stnKey, sp.id)) {
        H.map.selSpace = sp.id;
        H.map.selStn = null;
      } else tacHistBounce(inc, d);
    } else {
      if (tacHistGridAt(inc, x, y)) msg = '這裡不能設站，請放到亮綠色的場地';
      if (d.x0 !== x || d.y0 !== y) tacHistBounce(inc, d);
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
