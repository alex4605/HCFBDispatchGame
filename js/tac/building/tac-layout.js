// 戰術指揮：建物版面產生。依格局擺房間與走廊（tac-layout-house／-open／-corridor.js），再開門窗、定入口、編房號
'use strict';

/** 版面積木：加房間、切段、樓梯核、住宅單元 @param {any} T @param {number} K 開間數 @param {string} kind @param {boolean} two 是否有第二座樓梯 @param {number} ev 電梯車廂數 */
function tacLayBlocks(T, K, kind, two, ev) {
  const R = rng,
    N = [],
    L = { N, door: {}, ent: {}, nu: 0 },
    SW = 0.6,
    unit = (T.unit || TAC_UNIT[kind]) && T.lay === 'corridor';
  const add = (o) => {
    o.c = N.length;
    o.nb = [];
    o.wl = [];
    N.push(o);
    return o;
  };
  const kinds = T.kinds || TAC_KINDS[kind] || ['bed'];
  const room = (gx, gy, gw, gh, k) => {
    const small = Math.min(gw, gh) < 0.75 || gw * gh < 0.55;
    return add({
      ty: 'room',
      gx,
      gy,
      gw,
      gh,
      kind:
        k ||
        (small
          ? T.lay === 'open'
            ? R() < 0.5
              ? 'office'
              : 'store'
            : R() < 0.5
              ? 'bath'
              : 'store'
          : kinds[Math.floor(R() * kinds.length)]),
      small,
    });
  };
  // 把 [a,b] 隨機切成寬 lo~hi 的段落，尾段太短就併入前一段
  const cuts = (a, b, lo, hi) => {
    const r = [a];
    let x = a;
    while (b - x > hi) {
      const w = lo + R() * (hi - lo);
      if (b - x - w < lo) break;
      x += w;
      r.push(x);
    }
    r.push(b);
    return r;
  };
  // 樓梯核：樓梯間只佔一小塊，同一條邊的其餘空間是門廳走廊
  // （先加樓梯間：第一座樓梯一定是節點 0，其他程式以此當主樓梯）
  const core = (x, ya, yb, sy, sh) => {
    add({ ty: 'stair', gx: x, gy: sy, gw: SW, gh: sh });
    if (sy - ya > 0.2) add({ ty: 'hall', gx: x, gy: ya, gw: SW, gh: sy - ya });
    if (yb - sy - sh > 0.2) add({ ty: 'hall', gx: x, gy: sy + sh, gw: SW, gh: yb - sy - sh });
  };
  // 走廊式的樓梯核：樓梯間在門廳一側（北或南），入口進門廳直通走廊，樓梯不擋在門口
  const coreL = (x, y0, y1, top) => {
    if (top) {
      add({ ty: 'stair', gx: x, gy: 0, gw: SW, gh: y0 });
      add({ ty: 'hall', gx: x, gy: y0, gw: SW, gh: L.GH - y0, lob: 1 });
    } else {
      add({ ty: 'stair', gx: x, gy: y1, gw: SW, gh: L.GH - y1 });
      add({ ty: 'hall', gx: x, gy: 0, gw: SW, gh: y1, lob: 1 });
    }
  };
  // 一戶住宅（客廳玄關＋臥室廚房衛浴）；用於一般走廊、回字型、十字型與 L 型
  const mkUnit = (g, ya, yb, nearTop) => {
    const u = L.nu++;
    if (yb - ya > 1.55) {
      const fd = 0.85 + R() * 0.25,
        fy = nearTop ? ya : yb - fd,
        by0 = nearTop ? ya + fd : ya,
        by1 = nearTop ? yb : yb - fd,
        x0 = g[0][0],
        x1 = g[g.length - 1][0] + g[g.length - 1][1];
      const lv = room(x0, fy, x1 - x0, fd, 'living');
      lv.u = u;
      lv.uent = 1;
      let kit = 0;
      g.forEach((x) => {
        const k = x[1] < 0.62 ? 'bath' : !kit && R() < 0.5 ? ((kit = 1), 'kitchen') : 'bed';
        const n = room(x[0], by0, x[1], by1 - by0, k);
        n.u = u;
      });
      return;
    }
    const wi = g.reduce((a, x, j) => (x[1] > g[a][1] ? j : a), 0);
    let kit = 0;
    g.forEach((x, j) => {
      let k;
      if (j === wi) k = 'living';
      else if (x[1] < 0.62) k = 'bath';
      else if (!kit && R() < 0.6) {
        k = 'kitchen';
        kit = 1;
      } else k = 'bed';
      const n = room(x[0], ya, x[1], yb - ya, k);
      n.u = u;
      if (j === wi) n.uent = 1;
    });
  };
  const fillBand = (x0, x1, ya, yb, nearTop, allowUnit, allowCt) => {
    if (x1 - x0 < 0.35 || yb - ya < 0.3) return;
    if (!allowUnit) {
      const cs = cuts(x0, x1, 0.6, 1.35);
      for (let i = 0; i < cs.length - 1; i++) {
        const w = cs[i + 1] - cs[i];
        if (yb - ya > 1.6 && R() < 0.5) {
          const fd = (yb - ya) * (0.45 + R() * 0.15);
          if (nearTop) {
            room(cs[i], ya, w, fd);
            room(cs[i], ya + fd, w, yb - ya - fd);
          } else {
            room(cs[i], yb - fd, w, fd);
            room(cs[i], ya, w, yb - ya - fd);
          }
        } else if (allowCt && L.wc && !L.ct && i > 0 && i < cs.length - 2 && w >= 0.8) {
          L.ct = 1;
          room(cs[i], ya, w, yb - ya, 'court').court = 1;
        } else room(cs[i], ya, w, yb - ya);
      }
      return;
    }
    const cs = cuts(x0, x1, 0.5, 1.05),
      rs = [];
    for (let i = 0; i < cs.length - 1; i++) rs.push([cs[i], cs[i + 1] - cs[i]]);
    const gs = [];
    for (let i = 0; i < rs.length;) {
      let k = rs.length - i <= 3 ? rs.length - i : R() < 0.5 ? 2 : 3;
      if (rs.length - i - k === 1) k--;
      gs.push(rs.slice(i, i + k));
      i += k;
    }
    for (const g of gs) mkUnit(g, ya, yb, nearTop);
  };
  // 橫走廊：從 x0 到 x1 切成幾段
  const hallRow = (x0, x1, lo, hi, gy, gh) => {
    const xs = cuts(x0, x1, lo, hi);
    for (let i = 0; i < xs.length - 1; i++) add({ ty: 'hall', gx: xs[i], gy, gw: xs[i + 1] - xs[i], gh });
  };
  return { T, K, kind, two, ev, R, N, L, SW, kinds, unit, add, room, cuts, core, coreL, fillBand, hallRow };
}

/** 隨機鏡射與轉向 @param {any} T @param {any} L */
function tacLayMirror(T, L) {
  const { N } = L,
    R = rng;
  // 隨機鏡射：同一種格局也會左右、上下顛倒（樓梯、入口、房間朝向都會不同）
  // 船：格局以碼頭在北建立，同樣轉到實際方位
  // 農田、魚塭：產業道路固定在北側
  // 港區：碼頭道路固定在北側，水面在南側，只左右鏡射
  // 建物防護：格局以林地在北建立，再依火的來向轉向（東西向時轉置），另一軸仍隨機鏡射
  const fd = T.yard === 'wui' ? T.fdir || 'n' : T.qfd || (T.yard === 'quay' || T.yard === 'farm' ? 'n' : null);
  if (fd === 'e' || fd === 'w') {
    for (const n of N) {
      [n.gx, n.gy] = [n.gy, n.gx];
      [n.gw, n.gh] = [n.gh, n.gw];
    }
    [L.GW, L.GH] = [L.GH, L.GW];
  }
  const mx = fd ? fd === 'e' || ((fd === 'n' || fd === 's') && R() < 0.5) : R() < 0.5,
    my = fd ? fd === 's' || ((fd === 'e' || fd === 'w') && R() < 0.5) : R() < 0.5;
  if (mx) {
    for (const n of N) n.gx = L.GW - n.gx - n.gw;
    if (L.canopy) L.canopy[0] = L.GW - L.canopy[0] - L.canopy[2];
  }
  if (my) {
    for (const n of N) n.gy = L.GH - n.gy - n.gh;
    if (L.canopy) L.canopy[1] = L.GH - L.canopy[1] - L.canopy[3];
  }
}

/** 找出相鄰的空間，決定哪裡是門、開口與隔牆 @param {any} T @param {any} L */
function tacLayDoors(T, L) {
  const { N } = L,
    R = rng;
  // 鄰接：共用邊長度超過 0.25 才算相鄰
  const E = 1e-6,
    ov = (a, b) => {
      if (Math.abs(a.gx + a.gw - b.gx) < E || Math.abs(b.gx + b.gw - a.gx) < E)
        return Math.min(a.gy + a.gh, b.gy + b.gh) - Math.max(a.gy, b.gy);
      if (Math.abs(a.gy + a.gh - b.gy) < E || Math.abs(b.gy + b.gh - a.gy) < E)
        return Math.min(a.gx + a.gw, b.gx + b.gw) - Math.max(a.gx, b.gx);
      return 0;
    };
  L.op = new Set(); // 沒有門的開口（相通區塊之間）：永遠關不起來
  const P = [];
  for (let i = 0; i < N.length; i++)
    for (let j = i + 1; j < N.length; j++) {
      const o = ov(N[i], N[j]);
      if (o > 0.25) P.push([N[i], N[j], o]);
    }
  const door = (a, b) => {
    a.wl = a.wl.filter((x) => x !== b.c);
    b.wl = b.wl.filter((x) => x !== a.c);
    if (!a.nb.includes(b.c)) {
      a.nb.push(b.c);
      b.nb.push(a.c);
    }
  };
  const wall = (a, b) => {
    a.wl.push(b.c);
    b.wl.push(a.c);
  };
  const open = T.lay === 'open' || T.lay === 'yard';
  for (const [a, b] of P) {
    if (tacScAdj(a, b, door, wall, L)) continue;
    if (a.ty !== 'room' && b.ty !== 'room') door(a, b);
    else if (a.u !== undefined && a.u === b.u) door(a, b);
    else if (a.walled || b.walled) wall(a, b);
    else if (a.ofc || b.ofc) {
      const o = a.ofc ? a : b,
        q = o === a ? b : a; // 倉儲／廠辦辦公室：一扇門通大廠區，其餘隔牆
      if (q.big && !o.sd && o.kind === 'office') {
        o.sd = 1;
        door(a, b);
      } else if (q.ofc && (q.kind === 'office' || o.kind === 'office')) door(a, b);
      else wall(a, b);
    }
    // 露天場區：車道與任何物件（含車頭、加油島等窄小物件）之間都是開放的，從路面可直接走到
    else if (open && ((!a.small && !b.small) || (T.lay === 'yard' && (a.ty === 'hall' || b.ty === 'hall')))) {
      door(a, b);
      L.op.add(Math.min(a.c, b.c) * 1000 + Math.max(a.c, b.c));
    } else wall(a, b);
  }
  // 每間房開一扇門到接觸最長的走廊
  for (const r of N) {
    if (r.ty !== 'room' || r.court || (r.nb.length && !r.uent)) continue;
    const hs = P.filter((p) => (p[0] === r && p[1].ty === 'hall') || (p[1] === r && p[0].ty === 'hall')).sort(
      (x, y) => y[2] - x[2],
    );
    if (hs.length) door(r, hs[0][0] === r ? hs[0][1] : hs[0][0]);
  }
  // 客廳與廚房常常相通
  for (const [a, b] of P)
    if (
      a.ty === 'room' &&
      b.ty === 'room' &&
      ((a.kind === 'living' && b.kind === 'kitchen') || (b.kind === 'living' && a.kind === 'kitchen')) &&
      R() < 0.6
    )
      door(a, b);
  // 連通：從樓梯出發還走不到的房間，開門到相鄰已走得到的空間
  for (let it = 0; it < 24; it++) {
    const seen = new Set([0]),
      qu = [0];
    let qi = 0;
    while (qi < qu.length) {
      const c = qu[qi++];
      for (const d of N[c].nb)
        if (!seen.has(d)) {
          seen.add(d);
          qu.push(d);
        }
    }
    if (seen.size === N.filter((n) => !n.court).length) break;
    for (const [a, b] of P) {
      if (!a.court && !b.court && seen.has(a.c) !== seen.has(b.c)) {
        door(a, b);
        break;
      }
    }
  }
}

/** 外牆方向與對外窗 @param {any} T @param {any} L */
function tacLayWindows(T, L) {
  const { N } = L;
  for (const n of N) {
    n.edge = [];
    if (n.gy < 0.01) n.edge.push('n');
    if (n.gy + n.gh > L.GH - 0.01) n.edge.push('s');
    if (n.gx < 0.01) n.edge.push('w');
    if (n.gx + n.gw > L.GW - 0.01) n.edge.push('e');
    // 房間與臨外牆的走廊都有對外窗（走廊端窗、臨路側走廊的窗：雲梯車可靠窗救援、射水、排煙）；
    // 走廊窗只給建築物：室外與地下場景（人孔、管道、坑洞，lay === 'yard' 或 out）的通道沒有窗
    const hallWin = n.ty === 'hall' && T.lay !== 'yard' && !T.out;
    if ((n.ty === 'room' || hallWin) && n.edge.length && !n.darkRm) {
      n.wins = n.edge.slice();
      n.win = n.wins[0];
    }
  }
}

/** 各側入口：優先走廊，其次樓梯間，再其次客廳或其他房間 @param {any} T @param {any} L */
function tacLayEntries(T, L) {
  const { N } = L;
  const pri =
    T.lay === 'house'
      ? (n) => (n.kind === 'living' ? 0 : n.ty === 'hall' ? 1 : n.ty === 'stair' ? 2 : 3 + (n.small ? 1 : 0))
      : (n) =>
          n.lob ? 0 : n.ty === 'hall' ? 0.5 : n.ty === 'stair' ? 1 : n.kind === 'living' ? 1.5 : 2 + (n.small ? 1 : 0);
  for (const sd of ['n', 'e', 's', 'w']) {
    const cand = N.filter((n) => n.edge.includes(sd) && !n.court).sort(
      (a, b) => pri(a) + (/^(bath|wc)$/.test(a.kind) ? 5 : 0) - pri(b) - (/^(bath|wc)$/.test(b.kind) ? 5 : 0),
    );
    const n = cand[0];
    if (!n) continue;
    L.ent[sd] = n.c;
    const cy = n.cy !== undefined ? n.cy : n.gy + n.gh / 2;
    L.door[sd] =
      sd === 'n' ? [n.gx + n.gw / 2, 0] : sd === 's' ? [n.gx + n.gw / 2, L.GH] : sd === 'w' ? [0, cy] : [L.GW, cy];
  }
}

/** 房號：由北往南、由西往東；分戶住宅同一戶共用門牌 @param {any} L */
function tacLayNumber(L) {
  const { N } = L;
  let no = 0;
  const um = {},
    rooms = N.filter((n) => n.ty === 'room' && !n.court); // 天井與電梯井道沒有房號
  rooms
    .sort((a, b) => a.gy - b.gy || a.gx - b.gx)
    .forEach((n) => {
      if (n.u === undefined) n.no = ++no;
      else n.no = um[n.u] || (um[n.u] = ++no);
    });
  rooms.sort((a, b) => a.gy - b.gy || a.gx - b.gx).forEach((n, i) => (n.bi = i + 1)); // 地下室不分戶，逐區編號
  L.nr = rooms.length;
}

/** @param {any} T @param {number} K @param {string} kind @param {boolean} two @param {number} [ev] 電梯車廂數（tacLiftN） */
function tacLayout(T, K, kind, two, ev) {
  const D = tacLayBlocks(T, K, kind, two, ev || 0),
    { L } = D;
  if (T.lay === 'yard') tacYardLay(T, K, L, D.add, D.room, D.cuts, D.R);
  else if (T.lay === 'house') tacLayHouse(D);
  else if (T.lay === 'open') tacLayOpen(D);
  else if (T.lay === 'term') tacLayTerm(D);
  else tacLayCorridor(D);
  tacLayLift(D, ev || 0);
  tacLayMirror(T, L);
  tacLiftLobby(L);
  if (T.sc === 'lift') for (const c of L.ev) Object.assign(L.N[c], { court: 0, small: true }); // 電梯受困：井道有門可以打開
  tacLayDoors(T, L);
  if (kind === 'coldstore') for (const n of L.N) if (n.kind === 'coldrm') n.darkRm = 1; // 冷凍庫的牆板沒有窗戶，水只能從門進去
  tacLayWindows(T, L);
  tacLayUse(T, kind, L);
  tacLayEntries(T, L);
  tacLayNumber(L);
  return L;
}
