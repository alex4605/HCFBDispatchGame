// 大地圖上的標記：園區圖示與選取框、公務點、定位圈、案件圖示與車輛；呼叫順序見 map-draw.js 的 draw()
'use strict';
/** 遠景的方塊圖示 @param {number} m 標記尺寸上限 @param {string} t 圖示上的字 */
function mapBoxIcon(c, m, x0, y0, w, h, col, t) {
  const pad = Math.min(2, c * 0.12),
    px = x0 * c + pad,
    py = y0 * c + pad,
    pw = Math.max(2, w * c - pad * 2),
    ph = Math.max(2, h * c - pad * 2);
  const s2 = Math.min(pw, ph),
    cx = px + pw / 2,
    cy = py + ph / 2;
  ctx.fillStyle = col;
  rr(px, py, pw, ph, Math.max(1.5, Math.min(s2 * 0.2, m * 0.2)));
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (s2 >= 10) {
    ctx.fillStyle = '#fff';
    ctx.font = '500 ' + Math.min(s2 * (t.length > 1 ? 0.36 : 0.44), m * 0.76) + 'px ' + FONT;
    ctx.fillText(t, cx, cy);
  }
}
/** 選取中的園區：虛線外框 @param {{ x0: number, y0: number, w: number, h: number }} F */
function mapSelBox(c, m, F, col, lw = 1.5) {
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.setLineDash([4, 4]);
  rr(F.x0 * c - 2, F.y0 * c - 2, F.w * c + 4, F.h * c + 4, Math.max(3, m * 0.2));
  ctx.stroke();
  ctx.setLineDash([]);
}
/** 學校、分隊、醫院與地標：遠景依實際格數畫成色塊圖示；中、近景改畫俯視圖（map-sites.js、site-kit.js） @param {Set<number>} hospDrawnU 收集畫在醫院裡的車 */
function mapSitesDraw(c, m, far, x0, x1, y0, y1, hospDrawnU) {
  const box = (x, y, w, h, col, t) => mapBoxIcon(c, m, x, y, w, h, col, t),
    selBox = (F, col) => mapSelBox(c, m, F, col);
  // 消防學校（楠林）與緊鄰之警訓中心（依實際佔地格數繪製，隨縮放等比例縮放）
  if (SCHOOL) {
    schoolLive(c, x0, x1, y0, y1);
    if (far) box(SCHOOL.x0, SCHOOL.y0, SCHOOL.w || 2, SCHOOL.h || 2, '#6a4fb0', '校');
    if (sel === SCHOOL_ID) selBox(SCHOOL, '#fff');
  }
  if (POL_TC) {
    if (far) box(POL_TC.x0, POL_TC.y0, POL_TC.w || 1, POL_TC.h || 2, '#1d4ed8', '警');
    if (sel === POL_TC_ID) selBox(POL_TC, '#93c5fd');
  }
  if (MTN_TC) {
    if (far) box(MTN_TC.x0, MTN_TC.y0, MTN_TC.w || 2, MTN_TC.h || 2, '#2f7d4a', '山');
    if (sel === MTN_TC_ID) selBox(MTN_TC, '#86efac');
  }
  // 遠景：分隊、醫院與地標依實際格數畫成色塊圖示；中、近景改畫俯視圖（map-sites.js、site-kit.js）
  drawTHSR(c, x0, x1, y0, y1);
  thsrTrainsDraw(c, x0, x1, y0, y1);
  if (c >= 12) lmkLabels(c, x0, x1, y0, y1);
  if (far)
    for (const lm of LMK) {
      if (lm.hid || siteBig(lm)) continue;
      if (lm.k === 'lake' && lm.w * lm.h > 3) lakeFar(lm, c);
      else box(lm.x0, lm.y0, lm.w || 1, lm.h || 1, lm.col, lm.ic);
    }
  const pl = placeSel();
  if (pl) selBox(pl, '#93c5fd');
  ST_TURN_U.clear();
  gateTick();
  hospTick();
  if (!far) siteOverlay(c, x0, x1, y0, y1, hospDrawnU);
  if (far) HOSP.forEach((h) => box(h.p[0], h.p[1], h.w || 1, h.h || 1, '#1a6bb8', '醫'));
  if (far) hospIcons(c);
  if (far)
    for (let i = 0; i < S.nst; i++) {
      const s = SPOT[i];
      if (s.cells && s.cells[1]) box(s.cells[1][0], s.cells[1][1], 1, 1, '#4d5d72', '局');
      box(s.p[0], s.p[1], 1, 1, s.kind === 'air' ? '#b8902a' : s.kind === 'port' ? '#1f7a8c' : '#a8431f', s.n);
    }
  if (sel === HQ_ID) {
    const hq = SPOT.find((s) => s.kind === 'hq'),
      cs = (hq && (hq.cells || (hq.p ? [hq.p] : null))) || [];
    if (cs.length) {
      const hx = Math.min(...cs.map((q) => q[0])),
        hy = Math.min(...cs.map((q) => q[1])),
        w = Math.max(...cs.map((q) => q[0])) + 1 - hx,
        h = Math.max(...cs.map((q) => q[1])) + 1 - hy;
      mapSelBox(c, m, { x0: hx, y0: hy, w, h }, '#e9a13b', 1.8);
    }
  }
}
/** 公務點 */
function mapDutiesDraw(c, m) {
  for (const d of S.duties) {
    const x = (d.x + 0.5) * c,
      y = (d.y + 0.5) * c;
    ctx.fillStyle = d.unit ? '#7f77dd' : '#46443f';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, m * 0.33), 0, TAU);
    ctx.fill();
    if (c >= 13) {
      ctx.fillStyle = '#eceae3';
      ctx.font = '500 ' + m * 0.3 + 'px ' + FONT;
      ctx.fillText('公', x, y);
    }
    if (sel === d.id) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(x, y, m * 0.66, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}
/** 現場模式：畫面內的案件直接在地圖上畫出現場圖層（車輛、水線、人員、火煙），與現場面板共用繪製 @param {number} fa 淡入程度 */
function mapLiveScenes(c, fa, x0, x1, y0, y1) {
  const live = new Set(),
    liveU = new Set();
  mapSkyFires(c, x0, x1, y0, y1, fa);
  if (!(fa > 0)) airportLights(c, x0, x1, y0, y1);
  if (fa > 0) {
    const X = (v) => v * c,
      nf = dayNF() * fa;
    if (nf > 0.01) mapNight(c, x0, x1, y0, y1, nf);
    airportLights(c, x0, x1, y0, y1);
    const g = fontCap(ctx, 15);
    for (const inc of S.inc) {
      if (inc.wf || inc.x < x0 - 3 || inc.x > x1 + 3 || inc.y < y0 - 3 || inc.y > y1 + 3) continue;
      live.add(inc.id);
      for (const u of onScene(inc)) if (u.st !== 'idle' && u.st !== 'oos' && u.st !== 'back') liveU.add(u.id);
      ctx.save();
      ctx.globalAlpha = fa;
      try {
        sceneLayers(inc, g, c, X, X, x0, x1, y0, y1, nf, true);
      } catch (e) {
        console.error(e);
      }
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
    }
  }
  return { live, liveU };
}
/** 報案人尚未報出地址前：以基地台模糊定位圈顯示大致區域，避免提早洩露精確座標 */
function mapIncLocating(inc, c, m) {
  const jx = (((inc.id * 37) % 7) - 3) * 0.45,
    jy = (((inc.id * 53) % 7) - 3) * 0.45;
  const fx = (inc.x + 0.5 + jx) * c,
    fy = (inc.y + 0.5 + jy) * c,
    fr2 = Math.max(18, c * 3.2),
    pl = 0.5 + 0.5 * Math.sin(S.t * 4.5);
  ctx.save();
  ctx.fillStyle = 'rgba(233,161,59,' + (0.06 + 0.05 * pl) + ')';
  ctx.beginPath();
  ctx.arc(fx, fy, fr2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = sel === inc.id ? '#fff' : 'rgba(233,161,59,.75)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(fx, fy, fr2, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  if (c >= 9) {
    ctx.fillStyle = '#f6c97a';
    ctx.font = '500 ' + Math.max(10, m * 0.32) + 'px ' + FONT;
    ctx.fillText('📍 定位中', fx, fy);
  }
  ctx.restore();
}
/** 由消防栓沿道路接到進場口的水帶；改接水源後沒有原本的道路路徑，不畫 */
function mapIncHose(inc, c, m) {
  const hAt = inc.rev && inc.hp && inc.hooked && !(inc.wsp && inc.wsp.sel) ? wspHookAt(inc) : null;
  if (hAt) {
    ctx.strokeStyle = 'rgba(93,202,165,.85)';
    ctx.lineWidth = Math.max(1.5, m * 0.12);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 由消防栓沿道路接到進場口（hp 已依序由栓往進場口排列）
    ctx.beginPath();
    if (c >= 34) {
      // 近看：由消防栓本體的出水口（地上式在人行道上，先下到路緣外的車道）接出
      const bx = hAt[0] * c,
        by = hAt[1] * c,
        nx = inc.hp[0] ? (inc.hp[0][0] + 0.5) * c : bx + c / 2,
        ny = inc.hp[0] ? (inc.hp[0][1] + 0.5) * c : by + c / 2;
      const st = mapHydHoseStart(mapHydGeom(hAt[0], hAt[1], c, true), bx, by, nx, ny);
      ctx.moveTo(st[0][0], st[0][1]);
      for (let i = 1; i < st.length; i++) ctx.lineTo(st[i][0], st[i][1]);
    } else ctx.moveTo((hAt[0] + 0.5) * c, (hAt[1] + 0.5) * c);
    for (const p of inc.hp) ctx.lineTo((p[0] + 0.5) * c, (p[1] + 0.5) * c);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}
/** 案件圖示：底色光圈、案類字、進度環與受困標籤 */
function mapIncMark(inc, c, m) {
  const d = KIND[inc.k];
  const [hx, hy] = incOff(inc),
    cx = (inc.x + hx + 0.5) * c,
    cy = (inc.y + hy + 0.5) * c,
    pl = 0.5 + 0.5 * Math.sin(S.t * 4.5);
  const col = inc.rev ? d.col : C.unk;
  const sz = inc.rev && d.fire ? Math.min(1.8, 0.85 + inc.pm.area / 420) : 0.85;
  ctx.fillStyle = col;
  ctx.globalAlpha = 0.16 + 0.14 * pl;
  ctx.beginPath();
  ctx.arc(cx, cy, m * sz, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(4, m * 0.38), 0, TAU);
  ctx.fill();
  if (c >= 12) {
    ctx.fillStyle = '#100f0e';
    ctx.font = '500 ' + m * 0.42 + 'px ' + FONT;
    ctx.fillText(inc.rev || ldgWait(inc) ? d.ch : '？', cx, cy);
  }
  const rad = Math.max(6, m * 0.55);
  ctx.strokeStyle = 'rgba(255,255,255,.12)';
  ctx.lineWidth = Math.max(1.5, m * 0.09);
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, TAU);
  ctx.stroke();
  const fr = Math.max(0, Math.min(1, inc.work > 0 ? inc.work / inc.dur : inc.left / inc.max));
  ctx.strokeStyle = col;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + TAU * fr);
  ctx.stroke();
  if (inc.rev && c >= 16 && (inc.pm.trap > 0 || inc.pm.lvl > 1)) {
    const lb = (inc.pm.lvl > 1 ? '第' + inc.pm.lvl + '報 ' : '') + (inc.pm.trap > 0 ? '困' + inc.pm.trap : '');
    ctx.font = '500 ' + m * 0.28 + 'px ' + FONT;
    const tw = ctx.measureText(lb).width + 7;
    ctx.fillStyle = 'rgba(0,0,0,.8)';
    rr(cx - tw / 2, cy - m * 1.02, tw, m * 0.34, 3);
    ctx.fill();
    ctx.fillStyle = '#f0dcdc';
    ctx.fillText(lb, cx, cy - m * 0.85);
  }
  if (sel === inc.id) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 1.6, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
function mapIncsDraw(c, m, fa, live) {
  for (const inc of S.inc) {
    if (!addrKnown(inc)) mapIncLocating(inc, c, m);
    else if (live.has(inc.id) && fa >= 1) mapIncTag(inc, KIND[inc.k], c, m);
    else {
      mapIncHose(inc, c, m);
      mapIncMark(inc, c, m);
    }
  }
}
/** 車旁的小牌：塞車、綠燈優先、等紅燈 @returns {[string, string, string] | null} 字、底色、字色 */
function mapUnitBadge(u, c) {
  if (u.jam && u.jam >= 2 && c >= 10) return ['塞', 'rgba(240,90,84,.92)', '#fff'];
  if (u.evp && (c >= 14 || (mapTrafficOn && c >= 10))) return ['綠', 'rgba(56,211,159,.92)', '#072219'];
  if (u.sigWait === 2 && u.st !== 'go' && u.st !== 'tx' && u.st !== 'hosp' && c >= 14)
    return ['燈', 'rgba(226,86,79,.88)', '#fff'];
  return null;
}
/** 名條上緣離車輛中心多遠：依車頭方向算車身在畫面上的高度，直向停的車也不會被名條蓋住 @param {number} L 車長 @param {number} W 車寬 @param {number} hd 車頭方向 */
const vehTagDy = (L, W, hd) => Math.max(10, (Math.abs(Math.sin(hd)) * L + Math.abs(Math.cos(hd)) * W) / 2 + 4);
/**
 * 拖車與艇前後相連：在畫面上方的那一台名條放到車身上方，才不會蓋住另一台
 * @param {any} u @param {number} cy @param {number} c @param {any[]} towed 全市被拖著的艇
 */
function mapTagUp(u, cy, c, towed) {
  const o = mapTowOf(u) || towed.find((b) => b.towBy === u.id && mapTowOf(b) === u);
  return !!o && mapUnitVisual(o, c).cy > cy;
}
/** 車輛呼號；up 為名條放在車身上方，cy 為車輛中心 */
function mapUnitTag(u, c, vehLod, cx, cy, labelY, up) {
  const lb = u.cs + (u.mode ? ' ' + u.mode : '');
  const fsz = vehLod === 2 ? 10.5 * mapTagK(c) : Math.max(9.5, Math.min(11, c * 0.32));
  ctx.font = '600 ' + fsz + 'px ' + FONT;
  const tw = ctx.measureText(lb).width + 6;
  const th = Math.round(fsz + 4);
  if (up) labelY = 2 * cy - labelY - th;
  ctx.fillStyle = 'rgba(0,0,0,.8)';
  rr(cx - tw / 2, labelY, tw, th, 3);
  ctx.fill();
  ctx.fillStyle = '#ece9e1';
  ctx.fillText(lb, cx, labelY + th / 2);
}
function mapUnitsDraw(c, m, fa, far, liveU, hospDrawnU) {
  const vehLod = mapLod(c);
  skyScene(ctx, 'map' + c);
  const towed = S.units.filter((b) => b.towBy),
    // 車在畫面外多遠就不必畫：車身、名條與光暈的範圍；夜晚與雨天的光柱最長 190 像素，照得進畫面
    pad = 2 * c + (SKY_OUT ? 240 : 120);
  for (const u of S.units) {
    // 回隊中：俯視圖由分隊那層畫倒車入庫，縮小時圖示滑進分隊
    const gi = far ? gateInVis(u, c) : null;
    if (!gi && (u.st === 'idle' || u.st === 'oos' || (u.st === 'away' && !mrOnRoad(u)))) {
      _MAP_VEH_VIS.delete(u.id);
      continue;
    }
    if (hospDrawnU.has(u.id) || ST_TURN_U.has(u.id) || (fa >= 1 && liveU.has(u.id))) continue;
    // 整裝出動中（分隊門口倒數未完）：車還在車庫裡，跑完出勤進度環才出現在馬路上
    if (mapInGarage(u)) continue;
    const vis0 = gi || mapUnitVisual(u, c),
      gt = gi || hospInVis(u, vis0, c) || gateOutVis(u, vis0, c),
      vis = gt || vis0;
    const cx = vis.cx,
      cy = vis.cy,
      uhd = vis.hd;
    const wk = K(Math.round(u.x), Math.round(u.y)),
      afloat = !RD[wk] && TR[wk] === 1;
    const mv = MAP_MOVING_ST.has(u.st),
      lightOn = MAP_LIGHT_ST.has(u.st) && !unitNoLamp(u);
    // 現場畫面淡入途中，車輛與名條仍只由這裡畫；到門檻才整批交給現場畫面（scVehicles），不會疊成兩份
    const fadeOut = gt ? gt.a : 1,
      gk = gt ? gt.k : 1;
    if (fadeOut <= 0.01) continue;
    if (cx < cam.x - pad || cx > cam.x + cw + pad || cy < cam.y - pad || cy > cam.y + ch + pad) continue;
    ctx.save();
    // 在隧道裡：畫成水面下或山體裡的淡影
    const under = inTunnel(wk) ? 0.4 : 1;
    if (fadeOut * under < 1) ctx.globalAlpha = fadeOut * under;
    if (lightOn) mapSkyBeacon(u, cx, cy, c);
    let badgeDx = 0,
      badgeDy = 0,
      labelY = 0;
    if (vehLod === 2) {
      // 最放大（c >= SC_MAP）：車輛細節俯視圖，嚴格對齊 20m/格 真實道路標線比例與平滑車頭方向
      const ppm = c / MAP_SIG_CELL_M;
      const [vl, vw] = tacVehDim(u.code, ppm, 0, u, true);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(uhd);
      if (gk !== 1) ctx.scale(gk, gk);
      if (afloat) {
        mapVehSimple(ctx, u, S.t, vl, vw, mv, lightOn, true);
      } else {
        tacVeh(ctx, u, S.t, vl, vw, mv ? 0.75 : 0);
        skyVeh(ctx, u, vl, vw, lightOn);
      }
      ctx.restore();
      labelY = cy + vehTagDy(vl * gk, vw * gk, uhd);
    } else if (vehLod === 1) {
      // 次放大（20 <= c < SC_MAP）：車輛簡化俯視圖、面朝方向、尺寸固定清晰不用對齊車道
      const [sl, sw] = mapVehSimpleDim(u, c);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(uhd);
      if (gk !== 1) ctx.scale(gk, gk);
      mapVehSimple(ctx, u, S.t, sl, sw, mv, lightOn, afloat);
      if (!afloat) skyVeh(ctx, u, sl, sw, lightOn);
      ctx.restore();
      badgeDx = Math.max(8, sl * 0.34);
      badgeDy = -Math.max(11, sw * 0.85 + 5);
      labelY = cy + vehTagDy(sl * gk, sw * gk, uhd);
    } else {
      // 次次放大（c < 20）：車輛 CAD 圖標固定橫放不旋轉，內含車輛呼號（數字代碼）
      const bw = Math.max(16, Math.min(26, c * 1.42 + 4)),
        bh = Math.max(10.5, Math.min(15, c * 0.72 + 4));
      ctx.save();
      ctx.translate(cx, cy);
      if (gk !== 1) ctx.scale(gk, gk);
      mapVehCadIcon(ctx, u, S.t, bw, bh, lightOn);
      ctx.restore();
      badgeDx = bw * 0.5 + 1;
      badgeDy = -bh * 0.5 - 5;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 小牌僅顯示於沒有實體紅綠燈的圖層（vehLod < 2，即 c < SC_MAP）
    const bd = vehLod < 2 && mapUnitBadge(u, c);
    if (bd) {
      ctx.fillStyle = bd[1];
      rr(cx + badgeDx, cy + badgeDy, 13, 12, 3);
      ctx.fill();
      ctx.fillStyle = bd[2];
      ctx.font = '700 8.5px ' + FONT;
      ctx.fillText(bd[0], cx + badgeDx + 6.5, cy + badgeDy + 6);
    }
    if (selU === u.id) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(m * 0.38, 12), 0, TAU);
      ctx.stroke();
    }
    // 次放大與最放大皆顯示完整車輛呼號；次次放大已在橫向 CAD 圖標內顯示呼號數字代碼
    if (vehLod >= 1) mapUnitTag(u, c, vehLod, cx, cy, labelY, mapTagUp(u, cy, c, towed));
    ctx.restore();
  }
  skySceneEnd();
}
