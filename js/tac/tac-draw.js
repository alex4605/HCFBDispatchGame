// 戰術指揮繪製：主繪製流程 drawTac() 與各圖層繪製函式（周邊、車輛、屋頂、樓層、水帶、小組、側欄與檢視卡）
'use strict';

function tacDrawSurroundings(g, G, B, T) {
  // 四周：道路（含名稱與大型車限制）、鄰棟、水域
  for (const s of ['w', 'e', 'n', 's']) {
    const b = G.band[s],
      d = B.sd[s];
    if (d.road) {
      g.fillStyle = d.big ? '#2a2a27' : '#232320';
      g.fillRect(b[0], b[1], b[2], b[3]);
      tacRoadDeco(g, b, d, s);
      TAC.hits.push({ t: 'side', s, x: b[0], y: b[1], w: b[2], h: b[3] });
    } else {
      tacBandBg(g, b, d, s, T);
      if (B.exp[s] !== undefined) {
        const ex = B.exp[s];
        if (ex > 0.02) {
          g.fillStyle = B.expL[s]
            ? 'rgba(255,90,30,' + (0.35 + 0.15 * Math.sin(T * 6)).toFixed(2) + ')'
            : 'rgba(255,110,40,' + (ex * 0.5).toFixed(2) + ')';
          g.fillRect(b[0], b[1], b[2], b[3]);
        }
        TAC.hits.push({ t: 'side', s, x: b[0], y: b[1], w: b[2], h: b[3] });
      }
      if (!TAC_BANDT[d.nm]) {
        g.strokeStyle = 'rgba(255,255,255,.05)';
        g.lineWidth = 1;
        g.beginPath();
        for (let k = -b[3]; k < b[2]; k += 10) {
          g.moveTo(b[0] + k, b[1] + b[3]);
          g.lineTo(b[0] + k + b[3], b[1]);
        }
        g.save();
        g.rect(b[0], b[1], b[2], b[3]);
        g.clip();
        g.stroke();
        g.restore();
      }
    }
  }
  // 標線畫在所有路面之後（路口轉角由兩條路共用）
  tacRoadMarks(g, G, B);
  for (const s of TAC_SIDES) {
    const b = G.band[s],
      d = B.sd[s];
    g.font = '11px ' + FONT;
    g.fillStyle = d.road ? (d.big ? '#9d9a92' : '#e9a13b') : '#6b6960';
    g.textBaseline = 'middle';
    const showExp = B.exp[s] !== undefined && (!tacNoFire(B) || B.exp[s] > 0 || B.expL[s]);
    const lb =
      TAC_SDN[s] +
      '側 ' +
      d.nm +
      (d.road && !d.big ? '（大型車禁入）' : '') +
      (showExp ? (B.expL[s] ? ' 已延燒！' : ' 受熱 ' + Math.round(B.exp[s] * 100) + '%') : '');
    if (B.exp[s] > 0.5) g.fillStyle = '#ff8a6a';
    if (s === 'n' || s === 's') {
      g.textAlign = 'left';
      g.fillText(lb, b[0] + 6, b[1] + b[3] / 2);
    } else {
      g.save();
      g.translate(b[0] + b[2] / 2, b[1] + b[3] - 8);
      g.rotate(-Math.PI / 2);
      g.textAlign = 'left';
      g.fillText(lb, 0, 0);
      g.restore();
    }
  }
}

// 戰術畫面：計算車輛車尾出水／進水口座標 p 與向車尾後方延伸的導引點 out（車頭朝 hd，車尾朝 -hd）
function tacVehRear(uId, tp, latOff, ext) {
  const tv = TAC.tv && TAC.tv[uId];
  if (!tv || !tp) return { p: tp, out: tp };
  const hd = tv.vert ? -Math.PI / 2 : Math.PI;
  const rx = -Math.cos(hd),
    ry = -Math.sin(hd);
  const lx = -ry,
    ly = rx;
  const lat = Math.max(-tv.wid * 0.36, Math.min(tv.wid * 0.36, latOff || 0));
  const p = [tp[0] + rx * (tv.len * 0.5) + lx * lat, tp[1] + ry * (tv.len * 0.5) + ly * lat];
  const d = ext === undefined ? 9 : ext;
  const out = [p[0] + rx * d, p[1] + ry * d];
  return { p, out };
}

// 地上的水線（B.dl）轉成水線繪製用的物件：沒充水、從供水車出水口經入口拉到放下的位置
// 瞄子圖示：黃銅握把＋瞄頭（open：出水中，瞄頭亮藍並帶一小段水霧）；onFloor：放在地上（只有本體，偏移到水帶末端）
function tacNozzle(g, x, y, a, open, onFloor) {
  g.save();
  g.translate(x, y);
  g.rotate(a || 0);
  // 手上的瞄子畫在人員前方一點，避免被人員圖示蓋住
  if (!onFloor) g.translate(7, 0);
  g.scale(1.3, 1.3);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(-1, -1.6, 10, 4.6);
  g.fillStyle = '#d6ae4a';
  g.fillRect(-1, -2.2, 6, 4.4);
  g.fillRect(1, 2.2, 1.6, 2.4); // 握把
  g.fillStyle = open ? '#7cc4ff' : '#1f2328';
  g.fillRect(5, -2.8, 3.2, 5.6);
  if (open) {
    g.fillStyle = 'rgba(150,205,250,.35)';
    g.beginPath();
    g.moveTo(8, 0);
    g.lineTo(15, -4.5);
    g.lineTo(15, 4.5);
    g.closePath();
    g.fill();
  }
  g.restore();
}
function tacDlDraw(B) {
  return (B.dl || []).map((d) => ({
    dlx: d.live ? 1 : 2,
    u: 'dl' + d.id,
    lu: d.lu,
    lent: d.ent,
    ent: d.ent,
    inEnt: null,
    line: 0,
    task: 'attack',
    ty: 'pump',
    f: d.f,
    c: d.c,
    src: d.src,
    pf: 0,
  }));
}
function tacDrawVehicles(g, inc, B, G, T) {
  // 車輛：依真實車長與間距停在建物各側道路上（見 tacParkPlan）；停不下的列為「已抵達（畫面外）」
  const TP = {},
    PL = tacParkPlan(inc, B, G);
  TAC.off = PL.off;
  TAC.tp = TP;
  TAC.tv = {};
  // 這一幀車輛名稱與「畫面外 N 輛」標示的文字框，小組名牌與進度標籤會避開（見 tacDrawSquads）
  const preL = (TAC.lblPre = []);
  const bd = G.band;
  tacGearSides(PL.cars);
  for (const v of PL.cars) {
    const u = v.u;
    // 駛入動畫：到場（u.at）後約 1.5 秒遊戲時間內，從畫面外那一端沿道路滑入並減速停進車位
    const ar = Math.min(1, Math.max(0, (S.t - (u.at ?? -99)) / 1.5)),
      ease = 1 - Math.pow(1 - ar, 3);
    const from = (v.vert ? bd.s[1] : bd.e[0]) + v.len * 0.6;
    const x = v.vert ? v.x : from + (v.x - from) * ease,
      y = v.vert ? from + (v.y - from) * ease : v.y;
    TP[u.id] = [x, y];
    g.save();
    if (v.ghost) g.globalAlpha = 0.45;
    g.translate(x, y);
    g.rotate(v.vert ? -Math.PI / 2 : Math.PI); // 車頭朝行駛方向
    tacVeh(g, u, T, v.len, v.wid, ar < 1 ? 0.35 + (1 - ease) * 0.65 : 0);
    if (!v.ghost) {
      TAC.tv[u.id] = { x: v.x, y: v.y, vert: v.vert, s: v.s, len: v.len, wid: v.wid, gs: v.gs, ar };
      if (ar >= 1 && typeof tacVehOps === 'function') tacVehOps(g, inc, B, u, v, T, tacPR(G.t));
    } // 停妥位置（整裝隊員站位用）
    g.restore();
    g.fillStyle = 'rgba(236,234,227,' + (0.55 * ar).toFixed(2) + ')';
    g.font = '9px ' + FONT;
    g.textAlign = 'center';
    const lo = v.wid / 2 + 4;
    if (v.vert) {
      g.save();
      g.translate(x + (v.s === 'w' ? lo + 6 : -lo - 6), y);
      g.rotate(-Math.PI / 2);
      g.textBaseline = 'middle';
      g.fillText(u.cs, 0, 0);
      g.restore();
    } else {
      g.textBaseline = v.s === 'n' ? 'bottom' : 'top';
      g.fillText(u.cs, x, v.s === 'n' ? y - lo : y + lo);
      const cw = g.measureText(u.cs).width;
      preL.push([x - cw / 2, v.s === 'n' ? y - lo - 10 : y + lo, cw, 10]);
    }
  }
  // 畫面外的車：在各側道路末端標示數量
  for (const s of TAC_SIDES) {
    const n = PL.off.filter((o) => o.s === s).length;
    if (!n) continue;
    const e = PL.edge[s];
    TP.off = TP.off || {};
    g.fillStyle = 'rgba(10,10,9,.8)';
    const lb = '畫面外 ' + n + ' 輛 ' + (s === 'n' || s === 's' ? '→' : '↓');
    g.font = '600 10px ' + FONT;
    const tw = g.measureText(lb).width + 10;
    scRR(g, e[0] - tw / 2, e[1] - 8, tw, 16, 4);
    g.fill();
    preL.push([e[0] - tw / 2, e[1] - 8, tw, 16]);
    g.fillStyle = '#e9a13b';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(lb, e[0], e[1]);
  }
  // 畫面外的車：各自分配道路末端附近的一個位置（往畫面外方向排開，避免全部疊在標示點上）
  {
    const cnt = {};
    for (const o of PL.off) {
      const i = (cnt[o.s] = (cnt[o.s] || 0) + 1),
        e = PL.edge[o.s],
        hz = o.s === 'n' || o.s === 's',
        col = (i - 1) % 6,
        row = Math.floor((i - 1) / 6) % 3;
      const along = -16 - col * 13,
        lat = (row - 1) * 11;
      TP[o.u.id] = hz
        ? [e[0] + along, e[1] + lat + (o.s === 'n' ? -4 : 4)]
        : [e[0] + lat + (o.s === 'w' ? -4 : 4), e[1] + along];
    }
  }
  // 消防栓與供水管（非火災且非化災不顯示）：栓在該側道路外側路緣（地上式在人行道、地下式在車道邊），
  // 水帶由栓的出水口接出、沿路面拉到佔水車車尾，接在靠水帶那一側的側後方進水口
  if (B.hyd && (!tacNoFire(B) || (B.chem && !B.chem.nochem))) {
    const b = G.band[B.hyd.side],
      s = B.hyd.side,
      hz = s === 'n' || s === 's';
    const VS = G.vs || 4;
    const hAt = wspSrc(inc).at,
      ty = B.hyd.draft ? 'd' : hAt && typeof mapHydType === 'function' ? mapHydType(hAt[0], hAt[1]) : 'a';
    // 遠離建物的外側路緣與往路內的法向量
    const edge = s === 'n' ? b[1] : s === 's' ? b[1] + b[3] : s === 'w' ? b[0] : b[0] + b[2];
    const inN = s === 'n' || s === 'w' ? 1 : -1;
    const dep = ty === 'u' ? 1.5 * VS : ty === 'a' ? 0.7 * VS : b[hz ? 3 : 2] / 2;
    // 沿路位置：建物轉角外約 40 px；地下式在車道上，若被停妥的車輛壓住就沿路緣挪到車間空檔
    const a0 = hz ? b[0] + 20 : b[1] + 20,
      a1 = hz ? b[0] + b[2] - 20 : b[1] + b[3] - 20;
    let al = Math.min(a1, hz ? G.bx + G.bw + 40 : G.by + G.bh + 40);
    if (ty === 'u') {
      const lat = edge + inN * dep,
        rr = 1.4 * VS;
      const hit = (a) =>
        Object.values(TAC.tv || {}).some((v) => {
          const hx = hz ? a : lat,
            hy = hz ? lat : a;
          const hw = (v.vert ? v.wid : v.len) / 2 + rr,
            hh = (v.vert ? v.len : v.wid) / 2 + rr;
          return Math.abs(hx - v.x) < hw && Math.abs(hy - v.y) < hh;
        });
      for (let k = 0, base = al; k < 80 && hit(al); k++) {
        const t = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 6;
        if (t >= a0 && t <= a1) al = t;
      }
    }
    const hp = hz ? [al, edge + inN * dep] : [edge + inN * dep, al];
    const ang = hz ? 0 : Math.PI / 2,
      hs = VS * 1.25;
    const sup = B.sq.find((q) => q.ty === 'pump' && q.tside === s && !q.tmv);
    const tv = sup && TAC.tv && TAC.tv[sup.u];
    // 佔水車就位後，地下式栓掀蓋插上立管，水帶改接立管出水口
    const use = !!(sup && TP[sup.u]);
    const outs = ty === 'd' ? [hp] : mapHydOuts(ty, hp[0], hp[1], ang, hs, use);
    if (ty !== 'd') {
      const cp = hz ? [al, edge] : [edge, al];
      mapHydCurbLine(g, cp[0], cp[1], { ax: hz ? 1 : 0 }, VS, ty === 'a' ? '#dc2626' : '#facc15');
      if (ty === 'a') mapHydAbove(g, hp[0], hp[1], hs, ang);
      else mapHydUnder(g, hp[0], hp[1], hs, ang, use);
    }
    if (use) {
      // 佔水車接在靠消防栓一側的側後方進水口
      const r0 = tacVehRear(sup.u, TP[sup.u], 0, 10);
      const rx = r0.out[0] - r0.p[0],
        ry = r0.out[1] - r0.p[1];
      const sd = (hp[0] - r0.p[0]) * -ry + (hp[1] - r0.p[1]) * rx >= 0 ? 1 : -1;
      const rr = tacVehRear(sup.u, TP[sup.u], tv ? sd * tv.wid * 0.36 : -3, 10);
      const ob = mapHydPickOut(outs, rr.out[0], rr.out[1]);
      g.strokeStyle = 'rgba(125,179,232,.85)';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(ob[0], ob[1]);
      // 水帶沿兩排停車之間的路中央鋪設，到車尾後方再轉進進水口，不壓過停妥的車輛
      const lats = Object.values(TAC.tv || {})
        .filter((v) => v.s === s)
        .map((v) => (hz ? v.y : v.x));
      const midL = lats.length ? (Math.min(...lats) + Math.max(...lats)) / 2 : hz ? b[1] + b[3] / 2 : b[0] + b[2] / 2;
      const P = (a, l) => (hz ? g.lineTo(a, l) : g.lineTo(l, a));
      const oa = hz ? ob[0] : ob[1],
        ra = hz ? rr.out[0] : rr.out[1];
      P(oa, midL);
      P(ra, midL);
      g.lineTo(rr.out[0], rr.out[1]);
      g.lineTo(rr.p[0], rr.p[1]);
      g.stroke();
      g.lineCap = 'butt';
      g.lineJoin = 'miter';
      // 出水口接頭、車尾進水口座與黃銅快速接頭
      g.fillStyle = WCOL.coupling;
      g.beginPath();
      g.arc(ob[0], ob[1], 2.2, 0, TAU);
      g.fill();
      hoseIntake(g, rr.p[0], rr.p[1], 2.7);
    }
    if (ty === 'd') {
      g.fillStyle = '#2563eb';
      g.beginPath();
      g.arc(hp[0], hp[1], 8, 0, TAU);
      g.fill();
      g.fillStyle = '#fff';
      g.font = '600 9px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('吸', hp[0], hp[1]);
    }
    g.fillStyle = sup ? '#7db3e8' : '#e2564f';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const hTxt = tacHydN(B) + ' ' + B.hyd.d + 'm' + (sup ? '' : B.hyd.draft ? '（未吸水）' : '（未佔水）');
    const hW = g.measureText(hTxt).width;
    const cw = typeof tW === 'number' ? tW : g.canvas.clientWidth;
    let hx = hz ? hp[0] : hp[0] - inN * 34;
    let hy = hz ? hp[1] - inN * 16 : hp[1] + 18;
    // 不要貼到畫面頂端的樓層標題列，也不要超出左右邊界（手機窄螢幕）
    if (hy < 24) hy = hp[1] + 16;
    hx = Math.max(hW / 2 + 4, Math.min(cw - hW / 2 - 4, hx));
    g.fillText(hTxt, hx, hy);
  }
  return TP;
}

function tacDrawEntrances(g, B, G, TP, vf, t, T) {
  // 出入口（1F）、送水口、正壓排煙送風機
  const accEnt = B.ents.find((x) => x.side === B.arr) || B.ents[0];
  for (const e of B.ents) {
    const d = tacEDoor(G, e),
      hz = e.side === 'n' || e.side === 's',
      ef = tacEF(B, e);
    if (tacAcc(B) && vf === B.bf && e === accEnt) {
      const dv = TAC_SDV[e.side],
        bx2 = d[0] + dv[0] * 40 + (dv[0] ? 0 : -34),
        by2 = d[1] + dv[1] * 40 + (dv[1] ? 0 : -34);
      g.fillStyle = '#e9e7e0';
      g.fillRect(bx2 - 9, by2 - 7, 18, 14);
      g.fillStyle = '#2a2a27';
      for (let k = 0; k < 3; k++) g.fillRect(bx2 - 7, by2 - 5 + k * 4, 14, 2);
      g.fillStyle = '#e9a13b';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText('管制板', bx2, by2 + 8);
    }
    if (e.free) continue;
    if (e.gate) {
      if (vf === B.bf) {
        g.fillStyle = e.lock && e.known ? '#b91c1c' : e.open ? '#2f855a' : '#d97706';
        if (hz) g.fillRect(d[0] - t * 0.22, d[1] - 3.5, t * 0.44, 7);
        else g.fillRect(d[0] - 3.5, d[1] - t * 0.22, 7, t * 0.44);
        g.strokeStyle = 'rgba(255,255,255,.55)';
        g.lineWidth = 1;
        if (hz) g.strokeRect(d[0] - t * 0.22, d[1] - 3.5, t * 0.44, 7);
        else g.strokeRect(d[0] - 3.5, d[1] - t * 0.22, 7, t * 0.44);
        g.fillStyle = e.lock && e.known ? '#fca5a5' : '#e5e0d4';
        g.font = '600 9.5px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(
          (e.gateNm || '閘門') + (e.lock && e.known ? '（鎖）' : ''),
          d[0] + TAC_SDV[e.side][0] * 20,
          d[1] + TAC_SDV[e.side][1] * 14,
        );
      }
      continue;
    }
    if (e.shop || e.ramp) {
      if (vf === ef) {
        g.fillStyle = e.lock && e.known ? '#8a2f2a' : '#6b6960';
        if (hz) g.fillRect(d[0] - t * 0.22, d[1] - 3, t * 0.44, 6);
        else g.fillRect(d[0] - 3, d[1] - t * 0.22, 6, t * 0.44);
        g.fillStyle = '#cfc9bb';
        g.font = '9px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(
          (e.ramp ? '車道' : '鐵捲門') + (e.lock && e.known ? '（鎖）' : ''),
          d[0] + TAC_SDV[e.side][0] * 22,
          d[1] + TAC_SDV[e.side][1] * 12,
        );
      }
      continue;
    }
    if (e.lock && e.known && vf === B.bf) {
      g.fillStyle = '#8a2f2a';
      if (hz) g.fillRect(d[0] - t * 0.18, d[1] - 4, t * 0.36, 8);
      else g.fillRect(d[0] - 4, d[1] - t * 0.18, 8, t * 0.36);
      g.fillStyle = '#ff8a6a';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('上鎖', d[0] - TAC_SDV[e.side][0] * 16, d[1] - TAC_SDV[e.side][1] * 14);
    }
    if (B.dcS && B.dcS.has(e.side) && vf === B.bf) {
      g.fillStyle = '#e9a13b';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('門控', d[0] + TAC_SDV[e.side][0] * 30, d[1] + TAC_SDV[e.side][1] * 28);
    }
    g.fillStyle = vf === B.bf ? '#e9a13b' : 'rgba(233,161,59,.35)';
    if (hz) g.fillRect(d[0] - t * 0.16, d[1] - 3, t * 0.32, 6);
    else g.fillRect(d[0] - 3, d[1] - t * 0.16, 6, t * 0.32);
    if (vf === B.bf) {
      g.font = '10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('入口', d[0] + TAC_SDV[e.side][0] * 14, d[1] + TAC_SDV[e.side][1] * 12);
    }
  }
  if (B.sp && !tacNoFire(B)) {
    const d = tacDoor(G, B.sp.side),
      dv = TAC_SDV[B.sp.side],
      hz = B.sp.side === 'n' || B.sp.side === 's';
    const p = [d[0] + (hz ? t * 0.45 : 0) + dv[0] * 6, d[1] + (hz ? 0 : t * 0.45) + dv[1] * 6];
    const su = B.sq.find((q) => q.u === B.sp.u);
    if (B.sp.on && su && TP[su.u]) {
      const rr = tacVehRear(su.u, TP[su.u], 2.5, 9);
      g.strokeStyle = 'rgba(125,179,232,.9)';
      g.lineWidth = 3.5;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(rr.p[0], rr.p[1]);
      g.lineTo(rr.out[0], rr.out[1]);
      g.lineTo(p[0], p[1]);
      g.stroke();
      g.lineCap = 'butt';
      g.lineJoin = 'miter';
      g.fillStyle = '#d6ae4a';
      g.beginPath();
      g.arc(rr.p[0], rr.p[1], 2.2, 0, TAU);
      g.fill();
    }
    g.fillStyle = B.sp.on ? '#7db3e8' : '#8d8a81';
    g.beginPath();
    g.arc(p[0], p[1], 6, 0, TAU);
    g.fill();
    g.fillStyle = '#eceae3';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(
      B.sp.on ? '送水口 加壓中' : '送水口',
      p[0] + dv[0] * 30 + (hz ? 0 : 0),
      p[1] + dv[1] * 14 + (hz ? 0 : -14),
    );
  }
  if (B.ppv && B.ppvSide) {
    // 正壓送風機：門外約 3 公尺、對準入口送風
    const d = tacDoor(G, B.ppvSide),
      dv = TAC_SDV[B.ppvSide],
      fx = d[0] + dv[0] * 24,
      fy = d[1] + dv[1] * 24;
    tacFanDraw(g, fx, fy, 9, Math.atan2(-dv[1], -dv[0]), T, 'ppv');
  }
}

// 雲梯轉台在現場座標的位置（車尾約 36% 車長處）
function tacLadBase(q, tp) {
  const tv = TAC.tv[q.u],
    hd = tv ? (tv.vert ? -Math.PI / 2 : Math.PI) : 0,
    vl = tv ? tv.len : 40;
  return [tp[0] - Math.cos(hd) * vl * 0.36, tp[1] - Math.sin(hd) * vl * 0.36];
}
function tacDrawRoutesAndHoses(g, inc, B, G, TP, vf, t, T) {
  // 預計路線與指定空間：小組往目標走的路線（虛點線），目標空間外框閃動；選取中的小組最明顯
  const TCOL = {
    attack: '125,179,232',
    trans: '125,179,232',
    guard: '125,179,232',
    hydro: '125,179,232',
    hold: '125,179,232',
    search: '93,202,165',
    search2: '93,202,165',
    pitchlad: '93,202,165',
    aeriallad: '250,204,21',
    bsrch: '56,189,248',
    throw: '56,189,248',
    trv: '250,204,21',
    rtf: '96,165,250',
    roofres: '226,86,79',
    ritgo: '226,86,79',
    carry: '226,86,79',
    confine: '233,161,59',
    force: '233,161,59',
    dctrl: '233,161,59',
    carrygas: '233,161,59',
    overhaul: '240,120,60',
    vent: '175,169,236',
    npv: '175,169,236',
    vvent: '175,169,236',
    move: '236,234,227',
    deesc: '56,189,248',
    assess: '167,139,250',
    guide: '52,211,153',
    restrain: '249,115,22',
  };
  if (vf <= B.F)
    for (const q of B.sq) {
      const cc = q.escort && q.carry ? '56,189,248' : TCOL[q.task];
      if (!cc || q.down) continue;
      const sel = TAC.sq === q.u,
        al = sel ? 0.85 : 0.35;
      // 路線（包含徒步引導可行動民眾的避煙安全撤出路線）
      if (q.tf >= 0 && (q.f !== q.tf || q.c !== q.tc)) {
        let pts = [];
        if (q.f >= 0) pts = [[q.f, q.c]].concat(tacPath(B, q.f, q.c, q.tf, q.tc, q));
        else {
          const e = q.ent || tacBestEnt(B, q.side, q.tf, q.tc, false, q);
          if (e) pts = [[tacEF(B, e), e.c]].concat(tacPath(B, tacEF(B, e), e.c, q.tf, q.tc, q));
        }
        const on = pts.filter((p) => p[0] === vf);
        if (on.length) {
          g.strokeStyle = 'rgba(' + cc + ',' + al + ')';
          g.lineWidth = sel ? 2 : 1.4;
          g.setLineDash([2, 5]);
          g.lineDashOffset = -T * 12;
          g.beginPath();
          if (q.f === vf) {
            const pp = tacSqPos(B, G, q, 0);
            if (pp) g.moveTo(pp[0], pp[1]);
          } else if (q.f < 0 && vf === tacEF(B, q.ent || {}) && q.ent) {
            const d = tacEDoor(G, q.ent);
            g.moveTo(d[0], d[1]);
          }
          on.forEach((p, k) => {
            const c = G.ctr(p[1]);
            if (k === 0 && q.f !== vf && !(q.f < 0 && q.ent && vf === tacEF(B, q.ent))) g.moveTo(c[0], c[1]);
            else g.lineTo(c[0], c[1]);
          });
          g.stroke();
          g.setLineDash([]);
        }
      } else if (
        q.escort &&
        q.carry > 0 &&
        q.f >= 0 &&
        q.tf < 0 &&
        !q.escWait &&
        typeof tacEscortExitPath === 'function'
      ) {
        const ep = tacEscortExitPath(B, q),
          on = ep.filter((p) => p[0] === vf);
        const lastIdx = ep.findIndex((p) => p[0] < 0),
          prevExit = lastIdx >= 0 ? (lastIdx > 0 ? ep[lastIdx - 1] : [q.f, q.c]) : null;
        const exitHere = !!(prevExit && prevExit[0] === vf);
        if (on.length || exitHere) {
          g.strokeStyle = 'rgba(' + (q.buddyMask ? '56,189,248' : '93,202,165') + ',' + (sel ? 0.9 : 0.48) + ')';
          g.lineWidth = sel ? 2.2 : 1.5;
          g.setLineDash([3, 5]);
          g.lineDashOffset = -T * 12;
          g.beginPath();
          let started = false;
          if (q.f === vf) {
            const pp = tacSqPos(B, G, q, 0);
            if (pp) {
              g.moveTo(pp[0], pp[1]);
              started = true;
            }
          }
          for (const p of on) {
            const c = G.ctr(p[1]);
            if (!started) {
              g.moveTo(c[0], c[1]);
              started = true;
            } else g.lineTo(c[0], c[1]);
          }
          if (exitHere && started) {
            const lads = typeof tacLadderOpenAt === 'function' ? tacLadderOpenAt(B, vf, prevExit[1]) : [];
            const ent =
              vf <= B.bf ? B.ents.find((e) => e.c === prevExit[1] && tacEF(B, e) === vf && !(e.shop && e.lock)) : null;
            const exPt = ent ? tacEDoor(G, ent) : lads.length ? tacWinPt(G, prevExit[1], lads[0].side) : null;
            if (exPt) g.lineTo(exPt[0], exPt[1]);
          }
          g.stroke();
          g.setLineDash([]);
        }
      }
      // 指定空間
      const ex = q.task === 'trans' || q.task === 'sky' || q.task === 'pitchlad' || q.ty === 'ladder';
      const tf = ex ? q.lf : q.task === 'vvent' ? B.F - 1 : q.tf,
        tc = ex ? q.lc : q.task === 'vvent' ? q.vc : q.tc;
      if (tf === vf && tc !== undefined && tf >= 0 && q.task !== 'idle' && q.task !== 'rit' && q.task !== 'exit') {
        const r = G.r(tc),
          pu = 0.5 + 0.5 * Math.sin(T * 5 + tacUidN(q.u));
        g.strokeStyle = 'rgba(' + cc + ',' + (al * (0.5 + 0.5 * pu)).toFixed(2) + ')';
        g.lineWidth = sel ? 3 : 2;
        g.setLineDash([6, 4]);
        g.lineDashOffset = T * 20;
        g.strokeRect(r[0] + 4 + pu * 2, r[1] + 4 + pu * 2, r[2] - 8 - pu * 4, r[3] - 8 - pu * 4);
        g.setLineDash([]);
      }
      if ((q.task === 'force' || q.task === 'dctrl') && q.dside && vf === B.bf) {
        const d = tacDoor(G, q.dside),
          pu = 0.5 + 0.5 * Math.sin(T * 5);
        g.strokeStyle = 'rgba(' + cc + ',' + (al * (0.6 + 0.4 * pu)).toFixed(2) + ')';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(d[0], d[1], 10 + pu * 4, 0, TAU);
        g.stroke();
      }
      // 架梯遇一般鐵窗自動剪除火花效果
      if (
        (q.task === 'pitchlad' || q.task === 'aeriallad') &&
        q.ladCut &&
        q.cutSide &&
        q.lf === vf &&
        q.lc !== undefined
      ) {
        const wp = tacWinPt(G, q.lc, q.cutSide);
        for (let k = 0; k < 5; k++) {
          const a2 = T * 18 + k * 1.3,
            d2 = 3 + ((T * 40 + k * 7) % 9);
          g.fillStyle = k % 2 ? '#fef08a' : '#f97316';
          g.beginPath();
          g.arc(wp[0] + Math.cos(a2) * d2, wp[1] + Math.sin(a2) * d2, 1.6, 0, TAU);
          g.fill();
        }
      }
    }
  // 水線：從供水車車尾出水口接出延伸，沿道路拉到入口，再沿入室路線拉到人員身上。
  // 充水時飽滿鮮明（線越粗水壓越高）；未出水（沒水、燒破、壓力不足、尚未分到水）就扁掉變淡
  let li = 0;
  const entN = {};
  const vehN = {};
  const rearDot = (p) => {
    g.save();
    g.setLineDash([]);
    g.fillStyle = '#d6ae4a';
    g.beginPath();
    g.arc(p[0], p[1], 2.2, 0, TAU);
    g.fill();
    g.restore();
  };
  for (const q of B.sq.concat(tacDlDraw(B))) {
    if (!(q.line || q.dlx || (tacHandLine(B, q) ? q.hl : TAC_WET[q.task] && q.task !== 'master'))) continue;
    li++;
    const eK = ((q.line && q.lent) || q.inEnt || q.ent || { side: q.ws || 'x' }).side,
      eI = (entN[eK] = (entN[eK] || 0) + 1),
      eo = (eI - 1) * 5;
    const off = ((li % 4) - 1.5) * 3,
      charged = q.line && q.pf > 0 && !(q.burst > 0) && waterOK(inc);
    const col =
      q.burst > 0
        ? (T * 4) % 1 < 0.5
          ? 'rgba(226,86,79,.9)'
          : 'rgba(226,86,79,.25)'
        : charged
          ? tacPfCol(q.pf, 0.95)
          : q.dlx === 1
            ? 'rgba(214,190,130,.8)'
            : q.dlx
              ? 'rgba(150,150,150,.35)'
              : q.hl
                ? 'rgba(214,190,130,.7)'
                : 'rgba(150,170,190,.3)';
    // 充水：粗、流動虛線（壓力色）；手上的水線還沒充水：扁平帆布色短虛線（等水）；
    // 地上的水線（沒充水、扁平的帆布色水帶）比還沒出水的水線醒目，關閉出水口的空水帶更淡
    const flat = !charged && !q.dlx && q.hl;
    const lw = charged ? 2 + 2.2 * q.pf : q.dlx === 1 ? 1.8 : flat ? 1.6 : 1.1;
    const pen = (c2) => {
      g.strokeStyle = c2;
      g.lineWidth = lw;
      if (charged) {
        g.setLineDash([10, 4]);
        g.lineDashOffset = -T * 30 * Math.max(0.2, q.pf);
      } else if (flat) {
        g.setLineDash([4, 3]);
        g.lineDashOffset = 0;
      } else g.setLineDash([]);
    };
    pen(col);
    if (q.ty === 'ladder') {
      // 梯上水帶：由車尾接出經轉台沿梯身接到窗口
      if (q.lf === vf && TP[q.u] && q.ext >= 1 && q.lside) {
        const w = tacWinPt(G, q.lc, q.lside),
          tp = TP[q.u],
          rr = tacVehRear(q.u, tp, 0, 5),
          bs = tacLadBase(q, tp);
        g.beginPath();
        g.moveTo(rr.p[0], rr.p[1]);
        g.lineTo(bs[0], bs[1]);
        g.lineTo(w[0], w[1]);
        g.stroke();
        rearDot(rr.p);
      }
      g.setLineDash([]);
      continue;
    }
    const sp = q.line && q.src === 'sp',
      lu = q.lu || q.u,
      tp = TP[lu];
    const vIdx = (vehN[lu] = (vehN[lu] || 0) + 1);
    const latOff = vIdx === 1 ? 2.5 : vIdx === 2 ? -2.5 : vIdx === 3 ? 0 : ((vIdx % 3) - 1) * 3;
    const rr = tp ? tacVehRear(lu, tp, latOff, 9) : null;
    const ts = (B.sq.find((x) => x.u === lu) || q).tside;
    if (q.task === 'cover') {
      const b = G.band[q.cside];
      if (tp && rr && b) {
        const org = q.vol ? tacSqPos(B, G, q, 0) || rr.out : rr.out;
        if (q.vol && org !== rr.out) {
          g.beginPath();
          const ps = tacHoseOut(B, G, ts, rr.p, q.ws || q.side, org, eo, rr.out);
          g.moveTo(ps[0][0], ps[0][1]);
          for (let k = 1; k < ps.length; k++) g.lineTo(ps[k][0], ps[k][1]);
          g.stroke();
        } else {
          g.beginPath();
          g.moveTo(rr.p[0], rr.p[1]);
          g.lineTo(rr.out[0], rr.out[1]);
          g.stroke();
        }
        rearDot(rr.p);
        const cx = Math.max(b[0], Math.min(b[0] + b[2], org[0])),
          cy = Math.max(b[1], Math.min(b[1] + b[3], org[1]));
        g.beginPath();
        g.moveTo(org[0], org[1]);
        g.lineTo(cx, cy);
        g.stroke();
        g.setLineDash([]);
        if (charged) {
          g.fillStyle = 'rgba(170,210,245,.5)';
          for (let k = 0; k < 6; k++) {
            const ph = (T * 2 + k / 6) % 1;
            g.beginPath();
            g.arc(org[0] + (cx - org[0]) * ph, org[1] + (cy - org[1]) * ph, 3 + ph * 8, 0, TAU);
            g.fill();
          }
        }
      }
      g.setLineDash([]);
      continue;
    }
    // 過渡射水：車尾 → 延伸出車尾沿道路 → 窗外的射水手
    if (q.task === 'sky') {
      g.setLineDash([]);
      continue;
    } // 車頂砲塔：不拉水帶
    if (q.task === 'trans') {
      const pp = tacSqPos(B, G, q, 0);
      if (tp && rr && pp) {
        g.beginPath();
        const ps = tacHoseOut(B, G, ts, rr.p, q.ws || q.side, pp, eo, rr.out);
        g.moveTo(ps[0][0], ps[0][1]);
        for (let k = 1; k < ps.length; k++) g.lineTo(ps[k][0], ps[k][1]);
        g.stroke();
        rearDot(rr.p);
      }
      g.setLineDash([]);
      continue;
    }
    const ent = (q.line && q.lent) || q.inEnt || q.ent;
    g.beginPath();
    const ef = ent ? tacEF(B, ent) : B.bf;
    if (!sp && ent && tp && rr) {
      const d = tacEDoor(G, ent);
      if (vf !== ef) {
        g.stroke();
        pen(charged ? tacPfCol(q.pf, 0.35) : 'rgba(150,170,190,.15)');
        g.beginPath();
      } // 地面段在其他樓層畫淡
      const ps = tacHoseOut(B, G, ts, rr.p, ent.side, d, eo, rr.out);
      g.moveTo(ps[0][0], ps[0][1]);
      for (let k = 1; k < ps.length; k++) g.lineTo(ps[k][0], ps[k][1]);
      if (q.f < 0) {
        const pp = tacSqPos(B, G, q, 0);
        if (pp && vf === ef) g.lineTo(pp[0], pp[1]);
      }
      if (vf !== ef) {
        g.stroke();
        pen(col);
        g.beginPath();
      }
    }
    // 本層經過的節點：從入口（或送水口出水的樓梯間）沿入室路線到人員（含 RF 屋頂）
    let nzA = null,
      nzP = null; // 瞄子的位置與方向（水帶最後一段）
    const f0 = sp ? q.f : ef,
      c0 = sp ? tacNearStair(B, q.f, q.c) : ent ? ent.c : 0;
    if (q.f >= 0 && vf <= B.F) {
      const pts = [[f0, c0]].concat(tacPath(B, f0, c0, q.f, q.c, { noLad: true })).filter((p) => p[0] === vf);
      let first = !(vf === ef && !sp && ent && tp);
      let lx = null;
      for (const p of pts) {
        const c = G.ctr(p[1]);
        if (first) {
          g.moveTo(c[0] + off, c[1] + off);
          first = false;
        } else g.lineTo(c[0] + off, c[1] + off);
        lx = [c[0] + off, c[1] + off];
      }
      if (q.f === vf) {
        const pp = q.dlx ? [G.ctr(q.c)[0] + off, G.ctr(q.c)[1] + off] : tacSqPos(B, G, q, 0);
        if (pp && pts.length) {
          const pv = pts.length > 1 ? G.ctr(pts[pts.length - 2][1]) : null,
            fr = pp[0] !== lx[0] || pp[1] !== lx[1] ? lx : pv ? [pv[0] + off, pv[1] + off] : null;
          if (q.dlx) {
            nzP = lx;
            nzA = fr && fr !== lx ? Math.atan2(lx[1] - fr[1], lx[0] - fr[0]) : 0.6;
          } else {
            g.lineTo(pp[0], pp[1]);
            nzP = pp;
            nzA = fr ? Math.atan2(pp[1] - fr[1], pp[0] - fr[0]) : 0;
          }
        }
      } else if (pts.length === 1 && vf !== B.bf) {
        const c = G.ctr(pts[0][1]);
        g.lineTo(c[0] + off, c[1] - t * 0.5);
      }
    }
    g.stroke();
    g.setLineDash([]);
    if (!sp && ent && tp && rr && vf === ef) rearDot(rr.p);
    // 瞄子：地上的水線（關閉）、手上的水線（充水時瞄頭亮藍）
    if (nzP && q.f === vf && (q.dlx === 1 || (q.hl && !q.dlx)))
      tacNozzle(g, nzP[0], nzP[1], nzA, q.dlx ? 0 : charged ? 1 : 0, !!q.dlx);
  }
  // 雲梯：目標樓層實線，其他樓層半透明；轉台→起梯旋轉→三節梯伸出（雲梯消防車另有工作籃）
  for (const q of B.sq) {
    if (q.ty !== 'ladder' || !q.lside || q.task === 'idle' || !TP[q.u] || q.tmv || !(q.ext >= 0.15)) continue;
    const here = q.lf === vf;
    const mid = {
      n: [G.bx + G.bw / 2, G.by],
      s: [G.bx + G.bw / 2, G.by + G.bh],
      w: [G.bx, G.by + G.bh / 2],
      e: [G.bx + G.bw, G.by + G.bh / 2],
    };
    const tp = TP[q.u],
      tv = TAC.tv[q.u],
      hd = tv ? (tv.vert ? -Math.PI / 2 : Math.PI) : 0,
      vl = tv ? tv.len : 40,
      uu = S.units.find((y) => y.id === q.u),
      plat = !!(uu && TAC_VSTYLE[uu.code] === 'platform'),
      w = q.task === 'roofres' ? mid[q.lside] : q.task === 'roof' ? tacDoor(G, q.lside) : tacWinPt(G, q.lc, q.lside);
    const [bx, by] = tacLadBase(q, tp),
      aT = Math.atan2(w[1] - by, w[0] - bx),
      full = Math.hypot(w[0] - bx, w[1] - by),
      stow = vl * 0.62;
    const e = q.ext,
      kr = e < 0.35 ? (e - 0.15) / 0.2 : 1,
      ke = e < 0.35 ? 0 : (e - 0.35) / 0.65,
      ez = (k) => k * k * (3 - 2 * k);
    let da = aT - hd;
    while (da > Math.PI) da -= TAU;
    while (da < -Math.PI) da += TAU;
    const a = hd + da * ez(Math.max(0, Math.min(1, kr))),
      len = stow + (full - stow) * ez(Math.max(0, Math.min(1, ke))),
      ex = bx + Math.cos(a) * len,
      ey = by + Math.sin(a) * len;
    g.save();
    if (!here) g.globalAlpha *= 0.3;
    // 三節伸縮梯：基節最寬、飛節最窄，節與節重疊
    const S0 = Math.min(len, stow) * 0.9,
      e2 = len - S0,
      secs = [
        [0, S0, 6.5],
        [S0 * 0.15 + e2 / 2, S0 + e2 / 2, 5.2],
        [S0 * 0.3 + e2, S0 + e2, 4],
      ];
    const ca = Math.cos(a),
      sa = Math.sin(a),
      nxu = -sa,
      nyu = ca,
      rail = q.task === 'aeriallad' ? ['#ca8a04', '#eab308', '#facc15'] : ['#a8a29e', '#cbd5e1', '#e5e7eb'];
    secs.forEach(([s0, s1, hw2], i) => {
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.beginPath();
      g.moveTo(bx + ca * s0 + nxu * hw2 + 2, by + sa * s0 + nyu * hw2 + 2);
      g.lineTo(bx + ca * s1 + nxu * hw2 + 2, by + sa * s1 + nyu * hw2 + 2);
      g.lineTo(bx + ca * s1 - nxu * hw2 + 2, by + sa * s1 - nyu * hw2 + 2);
      g.lineTo(bx + ca * s0 - nxu * hw2 + 2, by + sa * s0 - nyu * hw2 + 2);
      g.fill();
      g.strokeStyle = rail[i];
      g.lineWidth = i === 0 ? 2.2 : 1.8;
      g.beginPath();
      g.moveTo(bx + ca * s0 + nxu * hw2, by + sa * s0 + nyu * hw2);
      g.lineTo(bx + ca * s1 + nxu * hw2, by + sa * s1 + nyu * hw2);
      g.moveTo(bx + ca * s0 - nxu * hw2, by + sa * s0 - nyu * hw2);
      g.lineTo(bx + ca * s1 - nxu * hw2, by + sa * s1 - nyu * hw2);
      g.stroke();
      g.lineWidth = 1;
      g.beginPath();
      for (let k = s0 + 4; k < s1; k += 6) {
        g.moveTo(bx + ca * k + nxu * hw2, by + sa * k + nyu * hw2);
        g.lineTo(bx + ca * k - nxu * hw2, by + sa * k - nyu * hw2);
      }
      g.stroke();
    });
    // 轉台與起伏油壓缸
    g.fillStyle = '#374151';
    g.beginPath();
    g.arc(bx, by, 7, 0, TAU);
    g.fill();
    g.strokeStyle = '#9ca3af';
    g.lineWidth = 1.2;
    g.stroke();
    g.fillStyle = '#6b7280';
    g.fillRect(bx + ca * 4 - 1.5, by + sa * 4 - 1.5, ca * 10 + 3, sa * 10 + 3);
    // 伸梯中：節與節交接處的警示燈閃爍
    if (ke > 0 && ke < 1 && Math.sin(T * 10) > 0) {
      g.fillStyle = '#f59e0b';
      g.beginPath();
      g.arc(bx + ca * (S0 + e2 / 2), by + sa * (S0 + e2 / 2), 2.2, 0, TAU);
      g.fill();
    }
    if (plat) {
      // 工作籃（欄杆＋踏板），籃內兩名隊員
      g.save();
      g.translate(ex, ey);
      g.rotate(a);
      g.fillStyle = '#e5e7eb';
      g.fillRect(-2, -9, 13, 18);
      g.strokeStyle = '#475569';
      g.lineWidth = 1.4;
      g.strokeRect(-2, -9, 13, 18);
      g.restore();
    }
    g.restore();
    if (here && q.ext >= 1) {
      const fr2 = tacPR(G.t);
      tacMan(g, ex + ca * (plat ? 4 : 0), ey + sa * (plat ? 4 : 0), fr2, '#f3c43b', a, {
        scba: 1,
        rookie: !!q.rookie,
      });
      if (plat)
        tacMan(g, ex + ca * 4 + nxu * 5, ey + sa * 4 + nyu * 5, fr2, '#f3c43b', a, { scba: 1, act: 'radio', t: T });
      if (q.task === 'master' && q.line && q.pf > 0) {
        const c = G.ctr(q.lc),
          fm = !!q.foam;
        if (fm) tacFoamPad(g, c[0], c[1], G.t * 0.22, T, q.u);
        for (let k = 0; k < 6; k++) {
          const ph = (T * (fm ? 1.3 : 2) + k / 6) % 1;
          tacJetDot(g, ex + (c[0] - ex) * ph, ey + (c[1] - ey) * ph, fm ? 4 + ph * 5 : 3 + ph * 7, fm, k, ph);
        }
      }
    }
    if (!here) continue;
    const lpr = tacTaskProg(inc, B, q);
    if (lpr) tacDrawTaskBar(g, ex, ey + 10, lpr, T);
  }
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
  if (B.mil && B.mil.on && !B.mil.gone && B.mil.veh && typeof tacRtfCar === 'function') {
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
  const role = typeof polRoleOf === 'function' ? polRoleOf(inc) : '';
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
      if (ei === 0 && typeof tacRtfCar === 'function') {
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
      if (typeof tacRtfOfficer === 'function') {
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
  const inc = S.inc.find((i) => i.id === TAC.id);
  const vz = inc && inc.tac && typeof tacVz === 'function' ? tacVz(inc) : null;
  if (vz && viewZoomed(vz) && !tacRoadOn(inc)) {
    viewClamp(vz, tW, tH);
    const k = dpr * TAC_UIS;
    tctx.save();
    tctx.setTransform(k * vz.z, 0, 0, k * vz.z, -vz.x * k * vz.z, -vz.y * k * vz.z);
    drawTacView();
    tctx.restore();
  } else drawTacView();
  if (typeof tacZoomSync === 'function') tacZoomSync();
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
  if (inc.hist && inc.hist.view === 'ov' && typeof tacHistDrawOverview === 'function') {
    tacHistDrawOverview(g, tW, tH, inc, T);
    return;
  }
  if (inc.hist && inc.hist.view === 'stn' && typeof tacHistDrawStationView === 'function') {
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
  const TP = tacDrawVehicles(g, inc, B, G, T);
  if (vf >= B.F) tacDrawRoof(g, inc, B, G, L, t, T);
  else tacDrawFloor(g, inc, B, G, L, vf, t, T);
  tacDrawPoliceSupport(g, inc, B, G, vf, T);
  tacDrawEntrances(g, B, G, TP, vf, t, T);
  tacDrawRoutesAndHoses(g, inc, B, G, TP, vf, t, T);
  tacDrawSquads(g, inc, B, G, TP, vf, t, T);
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
}
