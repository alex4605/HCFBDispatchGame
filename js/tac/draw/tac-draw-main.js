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

// 非 RTF／非精神急症戰術場景的警方／國軍支援圖層：巡邏車／悍馬車、交通錐與指揮棒交管、外圍警戒封鎖線、明顯死亡現場保全
function tacDrawPoliceSupport(g, inc, B, G, vf, T) {
  if (!inc || B.rtf || B.psych) return;
  const roadSides = TAC_SIDES.filter((s) => B.sd && B.sd[s] && B.sd[s].road);
  if (!roadSides.length) return;
  const bd = G.band,
    ur = tacPR(G.t),
    flash = Math.floor(tacLightClock() * 6) % 2;
  // 國軍救災支援班（非假想敵場）若搭悍馬車抵達，停放於進場側道路旁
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
  const seg = tacBandSeg(bd);
  g.save();
  // 外圍黃黑警戒封鎖線（警戒／人潮／大傷／DOA 現場）
  const dwPol = !!(B.dwn && (B.dwn.polAsk || B.dwn.mode === 'evac' || B.dwn.mode === 'evac0'));
  if (
    role === 'cordon' ||
    role === 'doa' ||
    dwPol ||
    B.sc?.k === 'crowd' ||
    B.sc?.k === 'odor' ||
    B.sc?.k === 'forced'
  ) {
    const m = 11,
      x0 = G.bx - m,
      y0 = G.by - m,
      x1 = G.bx + G.bw + m,
      y1 = G.by + G.bh + m;
    g.strokeStyle = '#facc15';
    g.lineWidth = 2.4;
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.strokeStyle = '#111827';
    g.setLineDash([5, 6]);
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.setLineDash([]);
    const tl =
      role === 'doa'
        ? '🚓 警方封鎖・現場保全'
        : B.sc?.k === 'crowd'
          ? '🚓 警方警戒疏導'
          : dwPol
            ? '🚓 警方下風處疏散管制'
            : B.sc?.k === 'forced'
              ? '🚓 警方會同破門'
              : '🚓 警方外圍警戒';
    g.font = '700 8.5px ' + FONT;
    const tw = g.measureText(tl).width + 10;
    const lx = (x0 + x1) / 2,
      ly = y1;
    g.fillStyle = '#facc15';
    g.fillRect(lx - tw / 2, ly - 6, tw, 12);
    g.fillStyle = '#111827';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(tl, lx, ly);
  }
  // 道路端點：巡邏車＋交通錐＋值勤員警（交管揮動指揮棒／警戒戒護）
  const maxSides = role === 'traffic' ? roadSides.length : Math.min(2, roadSides.length);
  for (let si = 0; si < maxSides; si++) {
    const s = roadSides[si],
      b = bd[s],
      [A, Z] = seg[s],
      hz = s === 'n' || s === 's';
    const ends =
      role === 'traffic'
        ? [
            [A + 16, 1],
            [Z - 16, -1],
          ]
        : [[A + 18, 1]];
    for (let ei = 0; ei < ends.length; ei++) {
      const [end, dir] = ends[ei];
      // 交通錐（道路／車禍／交管／警戒）
      for (let j = 0; j < 3; j++) {
        const w = hz ? b[3] : b[2],
          o = w * (0.22 + j * 0.28);
        const cx = hz ? end : b[0] + o,
          cy = hz ? b[1] + o : end;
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
      // 警車（城鎮韌性防空演習或重大災害期間，一定比例替換為國軍步兵班／後備步兵班悍馬車協助交管）停於道路外側端點
      const majorDis =
        inc.sd &&
        S.sday &&
        ((S.sday.cur && S.sday.cur.id === inc.sd && S.sday.cur.lv >= 1) ||
          (S.sday.wrap && S.sday.wrap.id === inc.sd && S.sday.wrap.lv >= 1));
      const drillMil =
        (inc.drill && ((inc.id | 0) + si) % 2 === 0) || (majorDis && !inc.drill && ((inc.id | 0) + si) % 3 === 0);
      const pTier = drillMil ? drillSideTier(si, inc) : 'patrol';
      const hvVar = drillMil
        ? (inc.drill ? ['open', 'hardtop', 'turret'] : ['open', 'hardtop'])[((inc.id | 0) + si) % (inc.drill ? 3 : 2)]
        : undefined;
      if (ei === 0) {
        const len = Math.max(22, (G.vs || 8) * (drillMil ? 4.2 : 3.8)),
          wid = Math.max(10, (G.vs || 8) * (drillMil ? 1.95 : 1.65));
        const ar = Math.min(1, Math.max(0, (S.t - (inc.polAt ?? -99) - si * 0.25) / 1.5));
        const ease = 1 - Math.pow(1 - ar, 3);
        const tx = hz ? end + dir * (len * 0.68) : b[0] + b[2] * 0.5,
          ty = hz ? b[1] + b[3] * 0.5 : end + dir * (len * 0.68);
        const from = hz
          ? dir > 0
            ? bd.w[0] - len * 0.7
            : bd.e[0] + bd.e[2] + len * 0.7
          : dir > 0
            ? bd.n[1] - len * 0.7
            : bd.s[1] + bd.s[3] + len * 0.7;
        const vx = hz ? from + (tx - from) * ease : tx,
          vy = hz ? ty : from + (ty - from) * ease;
        const rot = hz ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.save();
        g.translate(vx, vy);
        g.rotate(rot);
        tacRtfCar(g, pTier, len, wid, flash, 0, si + 1, T, hvVar, dir);
        g.restore();
      }
      // 值勤員警／國軍警戒哨（重大災害交管揮指揮棒；韌性演習警戒持槍）
      {
        const ox = hz ? end + dir * 10 : b[0] + b[2] * 0.5,
          oy = hz ? b[1] + b[3] * 0.5 : end + dir * 10;
        const fa = hz ? (dir > 0 ? Math.PI : 0) : dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        g.save();
        g.translate(ox, oy);
        g.rotate(fa);
        tacRtfOfficer(g, pTier, ur * 0.92, { step: 0, gun: drillMil && inc.drill ? 'rifle' : null });
        if ((role === 'traffic' || role === 'cordon') && !(drillMil && inc.drill)) {
          const wv = Math.sin(T * 4.5 + si + ei) * 0.7;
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
    }
  }
  g.restore();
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
  if (vz) viewClamp(vz, tW, tH);
  const cam = vz && !tacRoadOn(inc) ? vz : null;
  tacCamVis(cam, map ? inc.tac : null);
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
  if (tacRoadOn(inc)) {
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
  tacDrawSurroundings(g, G, B, T);
  tacSkyGround(g, inc, B, G);
  tacRunoffOut(g, B, G, vf);
  skyCrewStart(g);
  skyScene(
    g,
    't' + inc.id,
    B.out || vf >= B.F ? null : (x, y) => x > G.bx && y > G.by && x < G.bx + G.bw && y < G.by + G.bh,
  );
  tacIllegalDraw(g, G, inc, B);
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
  skySceneEnd();
  tacQuakeDust(g, B, G, vf);
  tacTicDraw(g, B, G, vf);
  tacSkyWeather(g, B, G, vf);
  tacDrawCollapsed(g, B, G, vf);
  tacDrawStairTags(g, B, G, vf, T);
  tacDrawDragBox(g);
}
