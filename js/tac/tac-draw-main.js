// 戰術畫面：警方／國軍支援圖層與繪製進入點 drawTac、drawTacView（自 tac-draw.js 拆出）
'use strict';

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
  if (inc.pol < 2) return;
  const role = polRoleOf(inc);
  const seg = {
    n: [bd.w[0] + bd.w[2], bd.e[0]],
    s: [bd.w[0] + bd.w[2], bd.e[0]],
    w: [bd.n[1] + bd.n[3], bd.s[1]],
    e: [bd.n[1] + bd.n[3], bd.s[1]],
  };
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
      const pTier = drillMil ? (((inc.id | 0) + si) % 4 === 0 ? 'infantry' : 'reserve') : 'patrol';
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
  const inc = S.inc.find((i) => i.id === TAC.id);
  const vz = inc && inc.tac ? tacVz(inc) : null;
  if (vz && viewZoomed(vz) && !tacRoadOn(inc)) {
    viewClamp(vz, tW, tH);
    const k = dpr * TAC_UIS;
    tctx.save();
    tctx.setTransform(k * vz.z, 0, 0, k * vz.z, -vz.x * k * vz.z, -vz.y * k * vz.z);
    drawTacView();
    tctx.restore();
  } else drawTacView();
  tacFxFrame();
  tacZoomSync();
}

function drawTacView() {
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc || !inc.tac) {
    const b = TAC.B;
    tacClose(
      b && b.done
        ? (b.burnt > b.R * b.F * 0.5 ? '建物燒毀' : '戰術指揮完成') +
            '：救出 ' +
            b.resc +
            ' 名' +
            (b.burnt ? '、燒毀 ' + b.burnt + ' 室' : '') +
            (b.lost ? '、罹難 ' + b.lost + ' 名' : '') +
            (b.lodd ? '、殉職 ' + b.lodd + ' 組' : '')
        : tacNoFire(b)
          ? '戰術指揮失敗：案件逾時，未能完成現場處置'
          : '戰術指揮失敗：案件逾時，火勢未能控制',
    );
    return;
  }
  const B = inc.tac,
    g = tctx,
    T = S.t;
  if (inc.hist && inc.hist.view === 'ov') {
    tacHistDrawOverview(g, tW, tH, inc, T);
    return;
  }
  if (inc.hist && inc.hist.view === 'stn') {
    tacHistDrawStationView(g, tW, tH, inc, T);
    return;
  }
  if (tacRoadOn(inc)) {
    tacRoadDraw(g, tW, tH, inc, B, T);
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
  tacDrawSurroundings(g, G, B, T);
  tacSkyGround(g, inc, B, G, vf);
  tacRunoffOut(g, B, G, vf);
  const TP = tacDrawVehicles(g, inc, B, G, T);
  if (vf >= B.F) tacDrawRoof(g, inc, B, G, L, t, T);
  else tacDrawFloor(g, inc, B, G, L, vf, t, T);
  tacRunoff(g, B, G, vf);
  tacFloodDraw(g, B, G);
  tacSkyLight(g, B, G, vf);
  tacFireFx(g, B, G, vf);
  tacDrawPoliceSupport(g, inc, B, G, vf, T);
  tacDrawEntrances(g, B, G, TP, vf, t, T);
  tacDrawRoutesAndHoses(g, inc, B, G, TP, vf, t, T);
  tacDrawSquads(g, inc, B, G, TP, vf, t, T);
  tacQuakeDust(g, B, G, vf);
  tacTicDraw(g, B, G, vf);
  tacSkyWeather(g, B, G, vf);
  tacDrawFloorSidebar(g, B, G, vf, T);
  tacDrawChatter(g, inc, B, G);
  // 提示列（手機窄螢幕改為精簡標題，避免桌面鍵鼠提示文字溢出）
  const isMob = tW <= 680;
  g.font = (isMob ? '11px ' : '12px ') + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillStyle = 'rgba(236,234,227,.85)';
  const sq = B.sq.find((q) => q.u === TAC.sq);
  const titleTxt = B.out
    ? '場區平面' + (B.wind && (!tacNoFire(B) || B.chem) ? '（' + B.wind.nm + '）' : '')
    : vf >= B.F
      ? '屋頂'
      : tacFlr(B, vf) +
        ' 平面' +
        (L.nm ? ' · ' + L.nm : '') +
        (vf < B.bf ? '（地下室：無對外窗）' : vf === B.bf && L.arcade ? '（1F 騎樓店面）' : '');
  const hintTxt = isMob
    ? ''
    : sq
      ? TAC.ord
        ? '【' +
          sq.cs +
          '】' +
          (tacTN(B, TAC.ord) || TAC.ord) +
          '：' +
          ((TAC_ORD.find((o) => o[0] === TAC.ord) || [])[3] || '').split('｜')[1] +
          '（Esc 取消）'
        : '【' + sq.cs + '】左鍵查房況 · 右鍵／雙擊下智慧指令；選下方指令再左鍵點目標'
      : '點選小組或車輛（或按 1–9）；左鍵房間查房況；左側／[ ] 切換樓層';
  const hdrX = G.sw > 0 ? G.sx + G.sw + (isMob ? 8 : 18) : 8;
  g.fillText(hintTxt ? titleTxt + '　' + hintTxt : titleTxt, hdrX, isMob ? 5 : 8, Math.max(60, tW - hdrX - 8));
  // 坍塌樓層：整層斜線遮罩
  if (B.cz && B.cz.has(vf)) {
    g.save();
    g.beginPath();
    g.rect(G.bx, G.by, G.bw, G.bh);
    g.clip();
    g.fillStyle = 'rgba(60,20,15,.55)';
    g.fillRect(G.bx, G.by, G.bw, G.bh);
    g.strokeStyle = 'rgba(255,90,60,.35)';
    g.lineWidth = 3;
    for (let k = -G.bh; k < G.bw; k += 22) {
      g.beginPath();
      g.moveTo(G.bx + k, G.by + G.bh);
      g.lineTo(G.bx + k + G.bh, G.by);
      g.stroke();
    }
    g.restore();
    g.fillStyle = '#ff8a6a';
    g.font = '700 18px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('樓板坍塌・禁止進入', G.bx + G.bw / 2, G.by + G.bh / 2);
  }
  // 樓梯間：前進指揮所（2D 裝備圖示）、消防專用升降機
  if (vf < B.F) {
    const r0 = G.r(0);
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    if (B.fwd && vf === B.fwd.f) {
      if (tacFwdOK(B)) tacStnDraw(g, 'fwd', r0[0] + r0[2] / 2, r0[1] - 14, T, B);
      g.fillStyle = tacFwdOK(B) ? '#5dcaa5' : '#9d9a92';
      g.fillText(
        '前進指揮所' + (tacFwdOK(B) ? '（瓶 ' + (B.st.air ? '∞' : B.fwd.stock) + '）' : ''),
        r0[0] + r0[2] / 2,
        r0[1] - (tacFwdOK(B) ? 27 : 2),
      );
    }
    if (B.elev && vf >= B.bf) {
      g.fillStyle = B.elOn && vf <= tacElevTop(B) ? '#7db3e8' : '#6b6960';
      g.textBaseline = 'top';
      g.fillText(B.elOn && vf <= tacElevTop(B) ? '升降機 ●' : '升降機', r0[0] + r0[2] / 2, r0[1] + r0[3] + 2);
    }
  }
  // 框選框
  if (TAC.drag && Math.hypot(TAC.drag.x1 - TAC.drag.x0, TAC.drag.y1 - TAC.drag.y0) > 8) {
    const d = TAC.drag;
    g.strokeStyle = '#e9a13b';
    g.lineWidth = 1.5;
    g.setLineDash([5, 4]);
    g.strokeRect(Math.min(d.x0, d.x1), Math.min(d.y0, d.y1), Math.abs(d.x1 - d.x0), Math.abs(d.y1 - d.y0));
    g.setLineDash([]);
    g.fillStyle = 'rgba(233,161,59,.08)';
    g.fillRect(Math.min(d.x0, d.x1), Math.min(d.y0, d.y1), Math.abs(d.x1 - d.x0), Math.abs(d.y1 - d.y0));
  }
  // 事件暫停橫幅
  if (paused && TAC.pmsg) {
    g.font = (isMob ? '600 11px ' : '600 12px ') + FONT;
    const tx = '⏸ ' + TAC.pmsg + (isMob ? '' : '　（空白鍵繼續）'),
      sideEnd = G.sw > 0 ? G.sx + G.sw + 8 : 8,
      tw = Math.min(tW - sideEnd - 8, g.measureText(tx).width + 24),
      bx = Math.max(sideEnd, sideEnd + (tW - sideEnd - tw) / 2),
      by = tH - 30;
    g.fillStyle = 'rgba(120,24,20,.9)';
    g.fillRect(bx, by, tw, 22);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(tx, bx + tw / 2, by + 11, tw - 10);
  }
  tacDrawHoverCard(g, inc, B, G, L, vf);
  if (B.mayday) {
    g.fillStyle = 'rgba(226,86,79,' + (0.6 + 0.4 * Math.sin(T * 8)).toFixed(2) + ')';
    g.font = '700 14px ' + FONT;
    g.textAlign = 'right';
    g.fillText(
      'MAYDAY × ' +
        B.mayday +
        '　' +
        B.sq
          .filter((q) => q.down)
          .map((q) => q.cs + ' ' + tacFlr(B, q.f))
          .join('、'),
      tW - 10,
      8,
    );
  }
  tacFxDraw(g, B, G, vf);
}
