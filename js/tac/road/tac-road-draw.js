// 車禍道路場面：道路配置畫面（橫向道路帶狀，真實比例公尺；縮得很小時車道寬度有下限以便操作，放大時長寬一起放大）
// 拖曳車輛改停車位置、點一下切換斜停、拖曳空白處或 A／D 平移，按鈕、＋－ 鍵或滾輪縮放；上方按鈕選封路範本。
// 畫面不標示建議位置或建議預警長度，只畫出實際的車、交通錐、車流與風險等級。
// 接續檔：tac-road-surface.js（路面與車輛）、tac-road-bar.js（按鈕與狀態列）、tac-road-drag.js（拖曳車輛、緩撞車與拖吊車、移車動畫）
'use strict';

/** 畫面是不是道路畫布：道路現場一律是，街道類案件要開「道路配置」 @param {Incident} inc */
const tacRoadOn = (inc) =>
  !!(
    inc &&
    inc.tac &&
    inc.tac.traf &&
    inc.tac.traf.rd &&
    (TAC.road || (tacRsOn(inc.tac) && !(inc.hist && /^(ov|stn)$/.test(inc.hist.view))))
  );

/** 每公尺幾像素的範圍；一條車道連同車身比例相當於幾公尺寬（車身佔車道 0.62，換算剛好是 2.5 m 的車寬） */
const TAC_RD_ZMIN = 0.6,
  TAC_RD_ZMAX = 30,
  TAC_RD_LANE = 4;

/** 道路視圖狀態：s 每公尺幾像素、c 畫面中心（公尺）、oy 上下移動（像素） @param {TacRoad} rd @param {number} W */
function tacRoadView(rd, W) {
  if (TAC.rv && TAC.rv.W === W) return TAC.rv;
  // 道路現場：一開始看作業區，人員看得清楚
  if (tacRsRd(rd) && rd.rec !== 1) {
    TAC.rv = { W, s: tacRsNearS(rd, W), c: 0, oy: 0 };
    return TAC.rv;
  }
  // 恢復交通時拉近到作業區，看得清楚每一台事故車；平時看到整段上游
  const rec = rd.rec === 1,
    lo = -rd.Z - (rec ? 80 : 90),
    hi = rec ? rd.Z + 75 : Math.min(650, Math.max(tacRdNeed(rd) * 1.15, rd.Z + 160));
  TAC.rv = { W, s: (W * 0.92) / (hi - lo), c: (hi + lo) / 2, oy: 0 };
  return TAC.rv;
}
/** 縮放：畫面上這一點（預設中央）的位置不動，道路與車輛長寬一起變 @param {Incident} inc @param {number} f @param {number} [x] @param {number} [y] */
function tacRoadZoom(inc, f, x = tW / 2, y = tH / 2) {
  const v = TAC.rv,
    B = inc.tac;
  if (!v || !tacRdHas(B)) return;
  const T = B.traf;
  const a = tacRoadGeo(T.rd, T.up, tW, tH),
    m = a.mx(x),
    r = (y - a.top) / a.lw;
  v.s = Math.max(TAC_RD_ZMIN, Math.min(TAC_RD_ZMAX, v.s * f));
  v.c += m - tacRoadGeo(T.rd, T.up, tW, tH).mx(x);
  const b = tacRoadGeo(T.rd, T.up, tW, tH);
  v.oy += y - r * b.lw - b.top;
}
/** 移動（螢幕像素）：左右沿路；放大到上下放不下時，上下看其他車道，放得下時上下也當成沿路 */
function tacRoadPan(inc, dx, dy) {
  if (!TAC.rv) return;
  const T = inc.tac.traf,
    sg = T.up === 'w' ? -1 : 1,
    over = tacRoadGeo(T.rd, T.up, tW, tH).over,
    d = over ? dx : dx + dy;
  if (over) TAC.rv.oy -= dy;
  TAC.rv.c = Math.max(-400, Math.min(1500, TAC.rv.c + (sg * d) / TAC.rv.s));
}

/** 版面幾何：x 公尺 ↔ 螢幕 x，車道 ↔ 螢幕 y @param {TacRoad} rd @param {string} up @param {number} W @param {number} H */
function tacRoadGeo(rd, up, W, H) {
  // 路面位置固定，面板縮放時不重排；真的放不下才往上移
  const PH = TAC.pl ? TAC.pl.h : H,
    v = tacRoadView(rd, W),
    rs = tacRsRd(rd),
    sg = up === 'w' ? -1 : 1, // 上游在左（西）時公尺越大越往左
    lw = Math.max(
      18,
      Math.min(28, (PH - 150) / (rd.ln + rd.opp + rd.shd + 1)),
      v.s * (rs ? (rd.st ? tacRsStU(rd) * TAC_RD_M : TAC_RS_LANE) : TAC_RD_LANE),
    ),
    ih = rd.st ? (rd.st > 3 ? 0 : lw) : rs && rd.shd ? lw * TAC_RS_EDGE[rd.k] : 0, // 國道的內側路肩、街道另一側的停車格
    eg = rd.st ? lw * tacRsStEdge(rd) : 0, // 街道兩側的人行道與店面
    eb = rd.st === 4 ? eg * 0.25 : eg, // 溪谷那一側比較窄
    tall = (rd.ln + rd.opp + rd.shd) * lw + (rd.opp ? 8 : 0) + ih,
    hb = (TAC.rdBt || 96) + 8 + (rd.cms ? 44 : rd.st ? eg : rd.shd ? 18 : lw), // 上方按鈕與路外（停車彎）的高度
    over = tall + eb + (rs && !ih ? lw * 0.5 : 0) > H - 52 - hb - 32, // 連同路外與刻度，上下放不下
    mid = PH / 2 - tall / 2 + (eg - eb) / 2;
  // 放得下時路面固定在中間；放不下時可以上下移動，兩側路緣都看得到
  v.oy = over ? Math.max(H - 90 - tall - eb - mid, Math.min(hb - mid, v.oy || 0)) : 0;
  const top = over ? mid + v.oy : Math.max(hb, Math.min(H - 84 - tall - eb, mid));
  const sx = (m) => W / 2 + sg * (m - v.c) * v.s,
    mx = (x) => v.c + (x - W / 2) / (sg * v.s),
    row = (l) => (l < 0 ? 0 : l + rd.shd + (l >= rd.ln ? 0.3 : 0)), // 對向車道前留一點中線間隔
    ly = (l) => top + (row(l) + 0.5) * lw,
    yl = (y) => {
      let best = 0,
        bd = 1e9;
      for (let l = rd.shd ? -1 : 0; l < rd.ln + rd.opp; l++) {
        const d = Math.abs(ly(l) - y);
        if (d < bd) {
          bd = d;
          best = l;
        }
      }
      return best;
    };
  const bot = top + (rd.ln + rd.opp + rd.shd + (rd.opp ? 0.3 : 0)) * lw + ih;
  return { v, sg, lw, over, top, sx, mx, ly, yl, bot, ih };
}

/** 路面、標線與夜色的內容識別：這些都沒變就貼上一格存好的圖 @param {RoadBoard} B @param {any} G @param {number} W @param {number} H @param {boolean} s0 */
function tacRoadSurfKey(B, G, W, H, s0) {
  const { rd, up } = B.traf,
    wx = sirenWx();
  return [
    ...[G.v.s, G.v.c, G.top, G.bot, G.lw, G.ih, W, H, up, s0, TAC.vs],
    ...[rd.k, rd.ln, rd.opp, rd.shd, rd.st, rd.fl, rd.oc, rd.Z, rd.wk, 'c', rd.cl],
    Math.round(dayNF() * 500),
    wx ? Math.round(wx.rain * 500) : '',
  ].join('|');
}
/**
 * @param {CanvasRenderingContext2D} g @param {number} W @param {number} H
 * @param {Incident} inc @param {RoadBoard} B @param {number} T
 */
function tacRoadDraw(g, W, H, inc, B, T) {
  const rd = B.traf.rd,
    up = B.traf.up,
    G = tacRoadGeo(rd, up, W, H),
    R = tacRoadRisk(inc, B); // 畫面即時重算（拖曳後馬上看到），不影響亂數
  // 道路現場：救援的人員、受困者與水帶也畫在這張圖上（tac-road-scene-draw.js）
  const S0 = tacRsGeo(B);
  if (S0) tacRsFollow(inc, G);
  TAC.hits = [];
  TAC.rdHits = [];
  tacSpriteFrame(B);
  tacStill(g, 'rdsurf', tacRoadSurfKey(B, G, W, H, !!S0), (q) => {
    tacRoadSurface(q, G, W, H, rd, B);
    if (S0 && (!rd.shd || rd.st) && !tacRsFar()) tacRsWear(q, G, B);
    if ((rd.st || 0) > 3) tacRsSlGround(q, G, B, S0); // 崩塌的土石、坍陷的坑
    tacSkyRoadGround(q, G, W);
  });
  if (S0) skyCrewStart(g);
  skyScene(g, 'r' + inc.id);
  // 事故車（邏輯格的車輛節點換算到道路上）：刹車痕、碎片、依分布構造的姿態
  tacRrBayDraw(g, G, inc, B);
  if (!rd.st) tacRdWreckLayer(g, G, B, T); // 街道火燒車的車輛在格子裡畫
  tacRsStuckDraw(g, G, B, T);
  tacRoadCones(g, G, rd, R);
  // 民車車流（依車流模型動態產生）
  tacRdCivLayer(g, G, inc, B, R, T, W, Math.min(G.mx(0), G.mx(W)), Math.max(G.mx(0), G.mx(W)));
  tacRoadPolice(g, G, inc, B, R, T);
  if (rd.cms) tacRoadCms(g, G, W);
  tacRrTowDraw(g, G, B, T);
  if (rd.tma === 2 && rd.tmaP) tacRoadTma(g, G, rd, T);
  if (S0) tacRsGround(g, inc, B, S0, T);
  tacRoadUnits(g, G, inc, rd, R, T);
  tacRoadExtrLines(g, G, B, rd);
  if (S0) tacRsPeople(g, inc, B, S0, T);
  tacRdDragDraw(g, G, inc, B);
  tacSkyRoadTop(g, W, G);
  // 救援中這個位置留給人員與受困者，移車順序在側欄排；進入恢復交通才在路上點
  if (!S0 || rd.rec) tacRrBadges(g, G, inc, B);
  tacRrTags(g, G, inc, B);
  g.lineWidth = 1; // 前面畫的刹車痕、管線會依倍率加粗
  // 放大後路面會伸到按鈕與狀態列底下：墊一層底色
  if (G.over) {
    g.fillStyle = 'rgba(13,16,21,.88)';
    g.fillRect(0, 0, W, (TAC.rdBt || 96) + 8);
    g.fillRect(0, H - 40, W, 40);
  }
  tacRoadBar(g, G, W, inc, B, rd);
  tacRoadStatus(g, W, H, inc, rd, R);
  if (!S0) return;
  tacWindMark(g, B, W - 28, (TAC.rdBt || 96) + 32);
  tacRsTop(g, inc, B, S0, T);
  tacDrawPauseBar(g, S0);
}
