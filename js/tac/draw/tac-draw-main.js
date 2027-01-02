// 戰術畫面：警方／國軍支援圖層與繪製進入點 drawTac、drawTacView（自 tac-draw.js 拆出）
'use strict';

/** 演練或重大災害時，由國軍接手的那個路口是步兵還是後備；立繪也看這裡 @param {number} si 第幾個路口 @param {any} inc */
const drillSideTier = (si, inc) => (((inc.id | 0) + si) % 4 === 0 ? 'infantry' : 'reserve');

/** 韌性演練時現場有沒有國軍警戒哨：還沒進戰術畫面時一律算有，進去後以實際畫出來的路口為準 @param {any} inc */
function drillGuardOn(inc) {
  const B = inc.tac;
  if (!inc.drill || inc.pol < POL_ST.here || (B && (B.rtf || B.psych))) return false;
  if (!B) return true;
  const roads = TAC_SIDES.filter((s) => B.sd && B.sd[s] && B.sd[s].road).length;
  return roads > (inc.id & 1);
}

// 非 RTF／非精神急症戰術場景的警方／國軍支援圖層：巡邏車／軍用越野車、交通錐與指揮棒交管、外圍警戒封鎖線、明顯死亡現場保全
function tacDrawPoliceSupport(g, inc, B, G, vf, T) {
  if (!inc || B.rtf || B.psych) return;
  const roadSides = TAC_SIDES.filter((s) => B.sd && B.sd[s] && B.sd[s].road);
  if (!roadSides.length) return;
  G = tacQuayG(G); // 船被拖走之後，岸上的管制還在原位
  const bd = G.band,
    ur = tacPR(G.t),
    flash = Math.floor(tacLightClock() * 6) % 2;
  // 國軍救災支援班（非假想敵場）若搭軍用越野車抵達，停放於進場側道路旁
  if (B.mil && B.mil.on && !B.mil.gone && B.mil.veh) {
    const s = B.arr && B.sd[B.arr] && B.sd[B.arr].road ? B.arr : roadSides[0],
      b = bd[s],
      hz = s === 'n' || s === 's';
    const len = Math.max(22, (G.vs || 8) * 4.2),
      wid = Math.max(10, (G.vs || 8) * 1.95);
    const vx = hz ? b[0] + Math.min(b[2] * 0.16, 48) : b[0] + b[2] * 0.5,
      vy = hz ? b[1] + b[3] * 0.5 : b[1] + Math.min(b[3] * 0.16, 48);
    g.save();
    g.translate(vx, vy);
    g.rotate(hz ? 0 : Math.PI / 2);
    tacRtfCar(g, B.mil.tier || 'infantry', len, wid, flash, 1, 77, T, B.mil.veh, 1);
    g.restore();
  }
  if (inc.pol < POL_ST.here) return;
  const role = polRoleOf(inc);
  const lineIn = role === 'doa' || (B.sc && (B.sc.k === 'crowd' || B.sc.k === 'odor' || B.sc.k === 'forced')),
    // 警戒、保全與下風疏散：路的兩頭拉封鎖線；單純交管只擺交通錐
    dwPol = !!(B.dwn && (B.dwn.polAsk || B.dwn.mode === 'evac' || B.dwn.mode === 'evac0')),
    tape = role === 'cordon' || lineIn || dwPol || !!B.hj;
  g.save();
  if (lineIn) tacPolFrontTape(g, B, G, roadSides);
  const name = role === 'doa' ? '封鎖・現場保全' : B.sc?.k === 'crowd' ? '警戒疏導' : dwPol ? '下風處疏散管制' : B.sc?.k === 'forced' ? '會同破門' : role === 'traffic' ? '交通管制' : '外圍警戒'; // prettier-ignore
  // 交管點在車輛與站點的最外圈（tac-stn-spots.js）
  for (const c of tacStnPlan(inc, B, G).ctl) {
    const si = roadSides.indexOf(c.s);
    if (role !== 'traffic' && !tape && si > 1) continue;
    tacPolCtl(g, inc, B, G, c, si, { tape, name, flash, T, ur, wave: role === 'traffic' || role === 'cordon', both: role === 'traffic' }); // prettier-ignore
  }
  g.restore();
}
/** 黃黑警戒帶 @param {any} g @param {number[][]} pts */
function tacPolTape(g, pts) {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.strokeStyle = '#facc15';
  g.lineWidth = 2.4;
  g.stroke();
  g.strokeStyle = '#111827';
  g.setLineDash([5, 6]);
  g.stroke();
  g.setLineDash([]);
}
/** 內圈封鎖線：露天場區圍一圈，建物只拉在臨路的門前 @param {any} g @param {any} B @param {any} G @param {string[]} roadSides */
function tacPolFrontTape(g, B, G, roadSides) {
  const m = 11,
    x0 = G.bx - m,
    y0 = G.by - m,
    x1 = G.bx + G.bw + m,
    y1 = G.by + G.bh + m,
    /** @type {Record<string, number[][]>} */
    E = {
      n: [[x0, y0], [x1, y0]],
      s: [[x0, y1], [x1, y1]],
      w: [[x0, y0], [x0, y1]],
      e: [[x1, y0], [x1, y1]],
    }; // prettier-ignore
  for (const s of B.out ? TAC_SIDES : roadSides) tacPolTape(g, E[s]);
}
/** 一個交管點：交通錐（或封鎖線）橫過路面，外側停警車，員警站在管制點內側 @param {any} g @param {any} inc @param {any} B @param {any} G @param {any} c @param {number} si 第幾條路 @param {any} o */
function tacPolCtl(g, inc, B, G, c, si, o) {
  const b = G.band[c.s],
    hz = tacSsHz(c.s),
    w = hz ? b[3] : b[2],
    { at, dir } = c,
    { T, ur } = o,
    /** @param {number} al @param {number} f 橫過路面的比例 */
    P = (al, f) => (hz ? [al, b[1] + w * f] : [b[0] + w * f, al]);
  for (let j = 0; j < 4; j++) {
    const [cx, cy] = P(at, 0.08 + j * 0.28);
    g.fillStyle = '#f97316';
    g.beginPath();
    g.arc(cx, cy, 2.8, 0, TAU);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 0.9;
    g.beginPath();
    g.arc(cx, cy, 1.4, 0, TAU);
    g.stroke();
  }
  if (o.tape) tacPolTape(g, [P(at, 0.02), P(at, 0.98)]);
  // 城鎮韌性防空演習或重大災害期間，一定比例換成國軍步兵班／後備步兵班的軍用越野車協助交管
  const day = inc.sd && S.sday && [S.sday.cur, S.sday.wrap].some((x) => x && x.id === inc.sd && x.lv >= 1),
    n = (inc.id | 0) + si,
    mil = (inc.drill && n % 2 === 0) || (day && !inc.drill && n % 3 === 0),
    tier = mil ? drillSideTier(si, inc) : 'patrol';
  if (c.car) {
    const hv = mil ? (inc.drill ? ['open', 'hardtop', 'turret'] : ['open', 'hardtop'])[n % (inc.drill ? 3 : 2)] : undefined, // prettier-ignore
      len = Math.max(22, (G.vs || 8) * (mil ? 4.2 : 3.8)),
      wid = Math.max(10, (G.vs || 8) * (mil ? 1.95 : 1.65)),
      ar = tacHere('pol') ? 1 : Math.min(1, Math.max(0, (S.t - (inc.polAt ?? -99) - si * 0.25) / 1.5)),
      // 從外面開過來，斜停擋住一半路面
      [vx, vy] = P(at - dir * (len * 0.62 + 8 + 260 * Math.pow(1 - ar, 3)), 0.36);
    g.save();
    g.translate(vx, vy);
    g.rotate((hz ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2) + (ar < 1 ? 0 : 0.3));
    tacRtfCar(g, tier, len, wid, o.flash, 0, si + 1, T, hv, dir);
    g.restore();
  }
  if (c.car || o.both) {
    // 值勤員警面向來車揮指揮棒；韌性演習的警戒哨持槍
    const [ox, oy] = P(at + dir * 9, 0.68);
    g.save();
    g.translate(ox, oy);
    g.rotate(hz ? (dir > 0 ? Math.PI : 0) : dir > 0 ? -Math.PI / 2 : Math.PI / 2);
    tacRtfOfficer(g, tier, ur * 0.92, {
      id: n * 4 + (dir < 0 ? 1 : 0),
      viz: 1,
      step: 0,
      gun: mil && inc.drill ? 'rifle' : null,
    });
    if (o.wave && !(mil && inc.drill)) {
      const wv = Math.sin(T * 4.5 + si + (dir < 0 ? 1 : 0)) * 0.7;
      g.strokeStyle = 'rgba(251,146,60,.95)';
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(ur * 0.75, ur * 0.65);
      g.lineTo(ur * 0.75 + Math.cos(wv) * ur * 2.0, ur * 0.65 + Math.sin(wv) * ur * 2.0);
      g.stroke();
      g.lineCap = 'butt';
    }
    g.restore();
  }
  const tl = '🚓 ' + o.name,
    [lx, ly] = P(at - dir * (hz ? 0 : 1), 0.5);
  g.font = '700 8.5px ' + FONT;
  const tw = g.measureText(tl).width + 10;
  g.fillStyle = '#facc15';
  g.fillRect(lx - tw / 2, ly - 6, tw, 12);
  g.fillStyle = '#111827';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(tl, lx, ly);
}

// 戰術畫布繪製：雙指縮放時整張畫布套用檢視變換（點擊座標由 tacPt 反推）
function drawTac() {
  if (tacOutroDraw()) {
    tfxShakeStep(performance.now());
    return;
  }
  tacPanStep();
  const inc = findInc(TAC.id),
    vz = inc && inc.tac ? tacVz(inc) : null,
    map = !!vz && tacMapOn(inc);
  if (map) tacCamBox(vz, inc);
  if (vz) {
    viewClamp(vz, tW, tH);
    vz.snap = vz.z0 === vz.z;
    vz.z0 = vz.z;
  }
  const cam = vz && inc && !tacRoadOn(inc) ? vz : null;
  tacCamVis(cam, inc && map ? inc.tac : null);
  // 總覽與站點畫面整張跟著縮放；平面圖自己分地圖與固定在螢幕上的介面
  if (cam && !map && viewZoomed(cam)) tacInCam(tctx, cam, drawTacView);
  else drawTacView();
  tacFxFrame();
  tacZoomSync();
}

/** 完成後離開戰術畫面的一句摘要 */
const tacDoneTxt = (b) =>
  (b.burnt > b.R * b.F * 0.5 ? '建物燒毀' : '戰術指揮完成') +
  '：救出 ' +
  b.resc +
  ' 名' +
  (b.burnt ? '、燒毀 ' + b.burnt + ' 室' : '') +
  (b.lost ? '、罹難 ' + b.lost + ' 名' : '') +
  (b.lodd ? '、殉職 ' + b.lodd + ' 組' : '');

function drawTacView() {
  const inc = findInc(TAC.id);
  if (!inc || !inc.tac) {
    const b = TAC.B;
    tacClose(
      b && b.done
        ? tacDoneTxt(b)
        : tacNoFire(b)
          ? '戰術指揮失敗：案件逾時，未能完成現場處置'
          : '戰術指揮失敗：案件逾時，火勢未能控制',
    );
    return;
  }
  const B = inc.tac,
    g = tctx,
    T = S.t;
  tcv.dataset.tray = '0';
  if (inc.hist && inc.hist.view === 'ov') {
    tacHistDrawOverview(g, tW, tH, inc, T);
    return;
  }
  if (inc.hist && inc.hist.view === 'stn') {
    tacHistDrawStationView(g, tW, tH, inc, T);
    skySceneEnd();
    return;
  }
  if (tacRoadOn(inc) && tacRdHas(B)) {
    tacRoadDraw(g, tW, tH, inc, B, T);
    skySceneEnd();
    return;
  }
  const G = tacGeo(B),
    L = B.L,
    t = G.t;
  if (TAC.vf === undefined || TAC.vf > B.F) TAC.vf = Math.min(B.F - 1, B.of);
  if (B.out) TAC.vf = 0;
  const vf = TAC.vf;
  TAC.hits = [];
  g.fillStyle = '#0d1015';
  g.fillRect(0, 0, tW, tH);
  tacInCam(g, tacVz(inc), () => tacDrawMap(g, inc, B, G, L, vf, t, T));
  // 標題背景的示範不需要樓層列與操作提示
  if (!TSTG.on) tacDrawFloorSidebar(g, B, G, vf, T);
  tacDrawChatter(g, inc, B, G);
  if (!TSTG.on) tacDrawHint(g, B, G, vf);
  tacDrawPauseBar(g, G);
  tacDrawMaydayLine(g, B, T);
  // 房況卡與呼救聚焦跟著地圖位置，但要蓋在樓層列上面
  tacInCam(g, tacVz(inc), () => {
    tacDrawHoverCard(g, inc, B, G, L, vf);
    tacFxDraw(g, B, G, vf);
  });
}
/** 平面圖上會跟著鏡頭移動的一切 */
function tacDrawMap(g, inc, B, G, L, vf, t, T) {
  tacSpriteFrame(B);
  tacDrawSurroundings(g, G, B, T, inc);
  tacSkyGroundVeh(g);
  tacRunoffOut(g, B, G, vf);
  skyCrewStart(g);
  skyScene(
    g,
    't' + inc.id,
    B.out || vf >= B.F ? null : (x, y) => x > G.bx && y > G.by && x < G.bx + G.bw && y < G.by + G.bh,
  );
  tacIllDraw(g, G, inc, B);
  const TP = tacDrawVehicles(g, inc, B, G, T);
  tacDrawByOut(g, B, tacQuayG(G), T);
  if (vf >= B.F) {
    tacDrawRoof(g, inc, B, G, L, t, T);
    if (B.gone) tacMarkRubble(g, B, G, L, vf);
  } else tacDrawFloor(g, inc, B, G, L, vf, t, T);
  tacRunoff(g, B, G, vf);
  tacFloodDraw(g, B, G);
  tacRoomLights(g, inc, B, G, vf);
  tacSkyLight(g, B, G, vf);
  tacFireFx(g, B, G, vf);
  tacDefDraw(g, G, B);
  tacDrawPoliceSupport(g, inc, B, G, vf, T);
  tacDrawEntrances(g, B, G, TP, vf, t, T);
  tacDrawRoutesAndHoses(g, inc, B, G, TP, vf, t, T);
  tacExcDraw(g, G, B, vf, T);
  tacDrawRopes(g, B, G, vf, T);
  tacDrawByIn(g, B, G, vf, T);
  tacDrawCrowd(g, B, G, vf, T);
  tacDrawAskPeople(g, inc, B, tacQuayG(G), vf, T);
  tacDrawSquads(g, inc, B, G, TP, vf, t, T);
  tacDrawBySay(g);
  skySceneEnd();
  tacQuakeDust(g, B, G, vf);
  tacTicDraw(g, B, G, vf);
  tacSkyWeather(g, B, G, vf);
  tacDrawCollapsed(g, B, G, vf);
  tacDrawStairTags(g, B, G, vf, T);
  tacDrawDragBox(g);
}
