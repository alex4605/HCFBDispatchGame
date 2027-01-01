// 戰術指揮繪製：主繪製流程 drawTac() 與各圖層繪製函式（周邊、車輛、屋頂、樓層、水帶、小組、側欄與檢視卡）
'use strict';

function tacDrawSurroundings(g, G, B, T) {
  // 四周：道路（含名稱與大型車限制）、鄰棟、水域
  tacFarCached(g, G, B, T);
  if (B.ship) tacShipSea(g, G, B, T);
  // 先畫鄰棟等地塊，道路疊在上面往外接續
  for (const s of ['w', 'e', 'n', 's'].sort((a, b) => (B.sd[a].road ? 1 : 0) - (B.sd[b].road ? 1 : 0))) {
    const b = G.far[s],
      d = B.sd[s];
    if (d.road) {
      TAC.hits.push({ t: 'side', s, x: b[0], y: b[1], w: b[2], h: b[3] });
    } else if (!B.ship) {
      if (!TAC_NB_HOUSE.has(d.nm)) tacBandBg(g, b, d, s, T);
      if (B.exp[s] !== undefined) {
        tacNbHeat(g, G, B, s, T);
        const r = tacNbFront(G, s);
        TAC.hits.push({ t: 'side', s, x: r[0], y: r[1], w: r[2], h: r[3] });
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
  // 道路畫在所有地塊之後（路口轉角由兩條路共用）
  tacRoadCached(g, G, B);
  for (const s of TAC_SIDES) {
    if (B.ship && s !== B.ship.sea && s !== B.ship.quay) continue; // 艏艉兩端是同一片海
    const b = G.band[s],
      d = B.sd[s];
    g.font = '11px ' + FONT;
    g.fillStyle = d.road ? (d.big ? '#9d9a92' : '#e9a13b') : '#6b6960';
    g.textBaseline = 'middle';
    const showExp = B.exp[s] !== undefined && (!tacNoFire(B) || B.exp[s] > 0 || B.expL[s]);
    const lb =
      TAC_SDN[s] +
      '側 ' +
      tacSideNm(B, s) +
      (d.road && !d.big ? '（大型車禁入）' : '') +
      (showExp ? (B.expL[s] ? ' 已延燒！' : ' 受熱 ' + Math.round(B.exp[s] * 100) + '%') : '');
    if (B.exp[s] > 0.5) g.fillStyle = '#ff8a6a';
    if (!d.road && TAC_NB_HOUSE.has(d.nm)) tacNbLabel(g, G, s, lb, B.exp[s] > 0.5);
    else if (s === 'n' || s === 's') {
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

// 鏡頭停住時每幀都一樣的圖層（遠處街廓、四周道路）：存成一張圖直接貼；鏡頭正在動時照常重畫
/** @type {Record<string, { cv: HTMLCanvasElement | null, key: string, last: string, B: any }>} */
const TAC_STILL = {};
/** @param {any} g @param {string} id @param {string} sub 內容的識別 @param {(q: any) => void} draw */
function tacStill(g, id, sub, draw) {
  const cv = g.canvas,
    m = cv ? g.getTransform() : null;
  if (!m) return draw(g);
  const C = TAC_STILL[id] || (TAC_STILL[id] = { cv: null, key: '', last: '', B: null }),
    inc = findInc(TAC.id),
    v = TAC.vr,
    key = [TAC.id, cv.width, cv.height, m.a, m.b, m.c, m.d, m.e, m.f, v.x, v.y, v.w, v.h, sub].join('|');
  // 換了一場（快速戰術每場的案件編號可能相同）就不能沿用
  if (C.B !== (inc && inc.tac)) {
    C.B = inc && inc.tac;
    C.key = C.last = '';
  }
  if (C.key !== key) {
    const still = C.last === key; // 連續兩幀停在同一處才存
    C.last = key;
    if (!still) return draw(g);
    if (!C.cv) C.cv = document.createElement('canvas');
    C.cv.width = cv.width;
    C.cv.height = cv.height;
    const q = C.cv.getContext('2d');
    q.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    draw(q);
    C.key = key;
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(C.cv, 0, 0);
  g.restore();
}
/** 遠處街廓；有水面（會動）時不存 */
function tacFarCached(g, G, B, T) {
  if (TAC_SIDES.some((s) => B.sd[s].nm === '水域' || B.sd[s].nm === '海面')) {
    tacStill(g, 'nb', tacNbKey(G, B), (q) => tacNbDraw(q, G, B));
    return tacFarTiles(g, G, B, T);
  }
  tacStill(g, 'far', tacNbKey(G, B) + TAC_SIDES.map((s) => G.far[s].join()).join('|'), (q) => {
    tacNbDraw(q, G, B);
    tacFarTiles(q, G, B, T);
  });
}
/** 四周道路與街道現場的路面 */
function tacRoadCached(g, G, B) {
  const sub = TAC_SIDES.map((s) => B.sd[s].road + B.sd[s].nm + G.far[s].join() + G.band[s].join())
    .concat(G.bx, G.by, G.t, G.vs, (B.traf && B.traf.up) || '')
    .join('|');
  tacStill(g, 'road', sub, (q) => tacRoadLayer(q, G, B));
}
/** 四周再往外：移動地圖時看得到的街廓，比現場暗一階 */
function tacFarTiles(g, G, B, T) {
  const v = TAC.vr,
    seen = (r) => r[0] < v.x + v.w && r[0] + r[2] > v.x && r[1] < v.y + v.h && r[1] + r[3] > v.y;
  // 對街：跟其他沒有路的一側同類（農地邊的路，對面也是田），都沒有就畫民宅
  const over = tacNbOver(B);
  for (const s of ['w', 'e', 'n', 's']) {
    const d = B.sd[s],
      hz = s === 'n' || s === 's',
      nm = d.road ? over : d.nm,
      b = G.far[s],
      w = 46,
      sg = s === 'n' || s === 'w' ? -1 : 1,
      e0 = sg < 0 ? (hz ? b[1] : b[0]) - w - (d.road ? 6 : 0) : (hz ? b[1] + b[3] : b[0] + b[2]) + (d.road ? 6 : 0);
    if (!nm || TAC_NB_HOUSE.has(nm)) continue; // 房子由 tacNbDraw 整片畫
    for (let i = 0; i < 12; i++) {
      const p = e0 + sg * i * w,
        x = -((i * 37) % 90),
        r = hz ? [b[0] + x, p, b[2] - x, w] : [p, b[1] + x, w, b[3] - x];
      if (!seen(r)) break;
      tacBandBg(g, r, { nm }, s, T);
      g.fillStyle = 'rgba(8,10,14,.45)';
      g.fillRect(r[0], r[1], r[2], r[3]);
    }
  }
}

// 戰術畫面：計算車輛車尾出水／進水口座標 p 與向車尾後方延伸的導引點 out（車頭朝 hd，車尾朝 -hd）
function tacVehRear(uId, tp, latOff, ext) {
  const tv = TAC.tv && TAC.tv[uId];
  if (!tv || !tp) return { p: tp, out: tp };
  const hd = tv.rot !== undefined ? tv.rot : tv.vert ? -Math.PI / 2 : Math.PI;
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
    // 駛入動畫：到場或報到後約 1.5 秒遊戲時間內，從畫面外那一端沿道路滑入並減速停進車位
    const ot = tacAlightTime(
        u,
        B.sq.find((q) => q.u === u.id),
      ),
      ar = Math.min(1, Math.max(0, (S.t - ot.t0) / ot.arr)),
      ease = 1 - Math.pow(1 - ar, 3);
    const from = (v.vert ? bd.s[1] : bd.e[0]) + v.len * 0.6;
    const x = v.vert ? v.x : from + (v.x - from) * ease,
      y = v.vert ? from + (v.y - from) * ease : v.y;
    TP[u.id] = [x, y];
    g.save();
    if (v.ghost) g.globalAlpha = 0.45;
    g.translate(x, y);
    g.rotate(v.vert ? -Math.PI / 2 : Math.PI); // 車頭朝行駛方向
    tacVehOut(g, u, T, v.len, v.wid, ar < 1 ? 0.35 + (1 - ease) * 0.65 : 0);
    if (!v.ghost) {
      TAC.tv[u.id] = { x: v.x, y: v.y, vert: v.vert, s: v.s, len: v.len, wid: v.wid, gs: v.gs, ar };
      if (ar >= 1) tacVehOps(g, inc, B, u, v, T, tacPR(G.t));
    } // 停妥位置（整裝隊員站位用）
    g.restore();
    g.fillStyle = 'rgba(236,234,227,' + (0.55 * ar).toFixed(2) + ')';
    g.font = 9 * tacCardK() + 'px ' + FONT;
    g.textAlign = 'center';
    const lo = v.wid / 2 + 4;
    if (v.vert) {
      g.save();
      g.translate(x + (v.s === 'w' ? lo + 6 : -lo - 6), y);
      g.rotate(-Math.PI / 2);
      g.textBaseline = 'middle';
      g.fillText(u.cs, 0, 0);
      const cl = g.measureText(u.cs).width;
      g.restore();
      preL.push([x + (v.s === 'w' ? lo + 1 : -lo - 11), y - cl / 2, 10, cl]);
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
  TAC.hydP = null;
  // 消防栓與供水管（非火災且非化災不顯示）：栓在該側道路外側路緣（地上式在人行道、地下式在車道邊），
  // 水帶由栓的出水口接出、沿路面拉到佔水車車尾，接在靠水帶那一側的側後方進水口
  if (B.hyd && (!tacNoFire(B) || (B.chem && !B.chem.nochem))) {
    const b = G.band[B.hyd.side],
      s = B.hyd.side,
      hz = s === 'n' || s === 's';
    const VS = G.vs || 4;
    const hAt = wspSrc(inc).at,
      ty = B.hyd.draft ? 'd' : hAt ? mapHydType(hAt[0], hAt[1]) : 'a';
    // 遠離建物的外側路緣與往路內的法向量
    const edge = s === 'n' ? b[1] : s === 's' ? b[1] + b[3] : s === 'w' ? b[0] : b[0] + b[2];
    const inN = s === 'n' || s === 'w' ? 1 : -1;
    const dep = ty === 'u' ? 1.5 * VS : ty === 'a' ? (tacRoadLook(B, s).walk ? -0.7 : 0.7) * VS : b[hz ? 3 : 2] / 2;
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
    TAC.hydP = hp; // 站點避開消防栓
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
    const cw = TAC.pl ? TAC.pl.w : tW;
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
  for (const e of B.ship && tacShipLoose(B) ? [] : B.ents) {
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
    if (e.ajar && !e.lock && vf === B.bf && !(B.dcS && B.dcS.has(e.side))) {
      g.fillStyle = '#fdba74';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('門沒關', d[0] + TAC_SDV[e.side][0] * 30, d[1] + TAC_SDV[e.side][1] * 28);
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
      g.fillText(tacEntNm(e), d[0] + TAC_SDV[e.side][0] * 14, d[1] + TAC_SDV[e.side][1] * 12);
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
