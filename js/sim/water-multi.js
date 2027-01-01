// 多水源供水：同一案可以同時從好幾個水源接水。wsp.chains[0] 是主鏈，後面每一條各有自己的水源、車與佔水時間；
// 水源部署圖上每一條接得通的線就是一條鏈，匯進同一台車的線共用後半段。這裡一律不呼叫 rng()
'use strict';
const WSP_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
/** 第幾條供水鏈 @param {number} i */
const wspNo = (i) => '第' + (WSP_NUM[i] || i + 1) + '條供水鏈';
/** 這個水源已經有別條鏈在用 @param {Incident} inc @param {WaterSource} s */
const wspUsed = (inc, s) => wspOf(inc).chains.some((c, i) => i > 0 && c.src === s.id);
/** 排在圖上、不能再自動編組的幫浦車（不含水庫車） @param {Incident} inc */
function wspFixedN(inc) {
  const ids = new Set(wspOf(inc).chains.flatMap((c) => c.ids || []));
  return [...ids].filter((id) => (findUnit(id) || {}).code !== '61').length;
}
/** 第 i 條鏈（i ≥ 1）實際編得到幾台車；自動編的要等前面的鏈編滿，並留至少一台攻擊車 @param {Incident} inc @param {number} i */
function wspExtraPumps(inc, i) {
  const ch = wspOf(inc).chains,
    us = wmpUnits(inc);
  if (ch[i].ids) return ch[i].ids.every((id) => us.some((u) => u.id === id)) ? ch[i].n : 0;
  let left = wspPumpN(inc) - 1 - wspFixedN(inc),
    p = 0;
  for (let j = 0; j <= i; j++) {
    if (ch[j].ids) continue;
    p = j ? Math.max(0, Math.min(ch[j].n, left)) : ch[0].n;
    left -= p;
  }
  return p;
}
/** 每條鏈各送多少水；匯進別條線的，合計不能超過共用那一段送得了的量 @param {Incident} inc @param {number} [P] 主鏈幫浦車數 */
function wspFlows(inc, P) {
  const w = wspOf(inc),
    /** @type {number[]} */
    sum = [];
  return w.chains.map((c, i) => {
    const s = w.src[c.src],
      p = i ? wspExtraPumps(inc, i) : 1;
    let v = 0;
    if (!i) v = wspMainSup(inc, P);
    else if (c.on && !((c.open || 0) > 0) && s && p)
      v = wspSrcSup(inc, s, Math.min(c.n, p), c.hose, wspShareOf(inc, s));
    const g = c.join === undefined ? i : c.join;
    if (g !== i) v = Math.min(v, Math.max(0, wspChainCap(c.trunk || 10, 1, 0, c.hose) - sum[g]));
    sum[g] = (sum[g] || 0) + v;
    return v;
  });
}
/** 主鏈以外送來的水 @param {Incident} inc */
const wspExtraSupply = (inc) =>
  wspFlows(inc)
    .slice(1)
    .reduce((a, v) => a + v, 0);

/**
 * 再加開一條鏈的候選水源：還沒用到、有水、現場幫浦車夠編（已開的鏈＋新的鏈＋至少一台攻擊車），
 * 優先不同管網（同管網會互相分流）
 * @param {Incident} inc
 */
function wspTwinPick(inc) {
  const w = wspOf(inc),
    used = w.chains.map((c) => w.src[c.src]),
    n0 = wspFixedN(inc) + w.chains.reduce((a, c) => a + (c.ids ? 0 : c.n), 0),
    p = wspPumpN(inc);
  let best = null,
    bv = 0;
  for (const s of wspAlts(inc)) {
    if (used.includes(s) || wspNoUse(s) || !(s.kind === 'draft' || /^hyd/.test(s.kind))) continue;
    const n = 1 + wspNeedRelay(s, w.chains[0].hose);
    if (n > WS_RELAY_MAX + 1 || n0 + n + 1 > p) continue;
    const v = wspSrcEst(inc, s, n) * (s.main && used.some((o) => o.main === s.main) ? 0.67 : 1);
    if (v > bv + 1) {
      bv = v;
      best = s;
    }
  }
  return best;
}
/**
 * 加開一條供水鏈：另一支消防栓或吸水點，自己的佔水時間，送來的水與其他鏈相加
 * @param {Incident} inc @param {string} [who]
 * @returns {string} 不能開的原因；空字串表示成功
 */
function wspTwinOpen(inc, who) {
  const w = wspOf(inc),
    s0 = wspSrc(inc);
  if (!w.chains[0].n || !(s0.kind === 'draft' || /^hyd/.test(s0.kind))) return '水庫車循環或往返運水不能另開供水鏈';
  const s = wspTwinPick(inc);
  if (!s) return '沒有其他可用的水源，或現場幫浦車不夠（每條供水鏈都要有車，另外至少留一台攻擊車）';
  const r = wspNeedRelay(s, w.chains[0].hose),
    same = s.main && w.chains.some((c) => w.src[c.src].main === s.main),
    hk = s.kind === 'draft' ? HOOKT * 2.5 : HOOKT;
  w.chains.push({
    src: s.id,
    n: 1 + r,
    relayN: r,
    hook: null,
    relay: [],
    atk: [],
    hose: w.chains[0].hose,
    hk,
    on: 0,
  });
  if (who === 'player') w.auto = false;
  radio(
    inc,
    '水源組',
    '加開' +
      wspNo(w.chains.length - 1) +
      '：' +
      wspSrcName(s) +
      '（約 ' +
      s.m +
      ' m' +
      (r ? '，' + r + ' 輛中繼' : '') +
      (same ? '，與使用中的水源同管網，會互相分流' : '') +
      '），約 ' +
      Math.round(hk) +
      ' 秒後送水。',
  );
  return '';
}
/** 收回最後加開的一條供水鏈 @param {Incident} inc */
function wspTwinClose(inc) {
  const w = wspOf(inc),
    i = w.chains.length - 1;
  if (!i) return '沒有另外加開的供水鏈';
  if (w.chains[i].ids) return '供水線由指揮官配置，請在水源部署圖上調整';
  w.chains.pop();
  radio(inc, '水源組', wspNo(i) + '收線，幫浦車回到攻擊或待命。');
  return '';
}
/** 主鏈以外各條鏈的佔水進度 @param {Incident} inc @param {number} dt */
function wspStepExtra(inc, dt) {
  const w = wspOf(inc);
  for (let i = 1; i < w.chains.length; i++) {
    const c = w.chains[i],
      s = w.src[c.src];
    if (c.on || wspExtraPumps(inc, i) < 1) continue;
    c.hk = (c.hk || 0) - dt;
    if (c.hk > 0) continue;
    if (s.kind === 'draft' && c.ids && !wspLift(inc, s, c)) {
      c.hk = HOOKT;
      continue;
    }
    c.on = 1;
    if (/^hyd/.test(s.kind) && !s.chk) wspFltRoll(inc, s, '水源組');
    if (!wspNoUse(s)) radio(inc, '水源組', wspNo(i) + '完成佔水，開始送水。');
  }
}

/** 一段供水線裡最長的一節；消防栓自己的壓力只送得了一小段 @param {WaterMapLine[]} ls */
const wmpSeg = (ls) => Math.max(10, ...ls.map((l) => wmpLen(l) * (l.from.t === 'hyd' ? 2.2 : 1)));
/**
 * 從每個水源往火場走：all 是每一條接得通的線，c 是第一條；
 * 都接不通時 gap 說明斷在哪裡，有接通的但還有沒接完的線時說明寫在 loose
 * @param {Incident} inc @param {{ lines: WaterMapLine[], cars: Record<string, number[]> }} [V] 省略時看圖上的配置
 * @returns {{ c: WaterPath | null, all: WaterPath[], gap: string, loose: string }}
 */
function wmpWalk(inc, V = wmpOf(inc)) {
  /** @type {WaterPath[]} */
  const all = [];
  let gap = '',
    far = -1;
  for (const s of wmpStarts(inc, V)) {
    const ids = [],
      seen = new Set(),
      path = [];
    let l = s.line,
      car = s.car,
      hose = s.hose,
      done = false;
    while (l || car) {
      if (l) {
        path.push(l);
        if (!l.to) break;
        if (l.to.t === 'fire') {
          done = true;
          break;
        }
        car = l.to.id || 0;
      }
      if (seen.has(car)) break;
      seen.add(car);
      ids.push(car);
      l = V.lines.find((v) => v.from.t === 'car' && v.from.id === car) || null;
      // 車就停在消防栓旁：水帶種類看它往下拉的那一條
      if (l && ids.length === 1 && s.line && (s.line.cells.length === 1 || s.src.hard)) hose = l.hose;
      car = 0;
    }
    if (done) {
      all.push({ ...s.src, ids, path, seg: wmpSeg(path), hose: /** @type {'65' | 'ldh'} */ (hose) });
      continue;
    }
    if (ids.length <= far) continue;
    far = ids.length;
    const u = !l && findUnit(ids.at(-1));
    gap = l && !l.to ? '有一條水帶還沒接到車或攻擊車' : u ? u.cs + ' 還沒往下接到攻擊車' : '水帶繞回同一台車了';
  }
  if (all.length) return { c: all[0], all, gap: '', loose: gap };
  return { c: null, all, gap: gap || '還沒接水源：把車停到消防栓旁，或從消防栓拉水帶', loose: '' };
}
/**
 * 每個可能的起點：接在消防栓、抽水幫浦或吸水點上的水帶，停在岸邊用硬管吸水的車（已經有水帶接進來的不算）
 * @param {Incident} inc @param {{ lines: WaterMapLine[], cars: Record<string, number[]> }} V
 */
function wmpStarts(inc, V) {
  const o = [];
  for (const l of V.lines) {
    if (l.from.t === 'car') continue;
    const at = /** @type {[number, number]} */ ([l.cells[0][0], l.cells[0][1]]),
      c = RD[K(at[0], at[1])],
      port = l.from.t === 'port';
    o.push({
      line: l,
      car: 0,
      hose: l.hose === 'hard' ? '65' : l.hose,
      src:
        l.from.t === 'hyd'
          ? {
              hard: l.hose === 'hard' ? 1 : 0,
              kind: c === 3 ? 'hyd3' : c === 2 ? 'hyd2' : 'hyd1',
              at,
              nm: '消防栓',
              q: c === 3 ? 600 : c === 2 ? 480 : 340,
              port,
            }
          : {
              kind: 'draft',
              at,
              nm: (port ? '' : wmpWater(at[0], at[1])) || wmpShore(at[0], at[1]),
              q: port ? WMP_PORT_Q : DRAFT_IN,
              port,
            },
    });
  }
  for (const u of wmpUnits(inc)) {
    if (!WMP_HARD[u.code] || !V.cars[u.id]) continue;
    if (V.lines.some((v) => v.to && v.to.t === 'car' && v.to.id === u.id)) continue;
    const at = /** @type {[number, number]} */ (wmpCellOf(V.cars[u.id])),
      nm = wmpShore(at[0], at[1]),
      l = V.lines.find((v) => v.from.t === 'car' && v.from.id === u.id);
    if (nm && l)
      o.push({ line: null, car: u.id, hose: l.hose, src: { kind: 'draft', at, nm, q: DRAFT_IN, port: false } });
  }
  return o;
}

/** 這條水帶現在歸哪幾個水源用（src 編號） @param {{ own?: Record<string, number[]> | null }} W @param {WaterMapLine} l @returns {number[]} */
const wmpOwner = (W, l) => (W.own && W.own[JSON.stringify(l)]) || [];
/** 記下每條水帶歸哪些水源 @param {{ src: number, path: WaterMapLine[] }[]} list */
function wmpOwnOf(list) {
  /** @type {Record<string, number[]>} */
  const own = {};
  for (const p of list) for (const l of p.path) (own[JSON.stringify(l)] ||= []).push(p.src);
  return own;
}
/** 第 i 條鏈還要幾秒接好：0 已經接好、-1 還沒開始 @param {Incident} inc @param {number} i */
function wmpLeft(inc, i) {
  const c = wspOf(inc).chains[i];
  if (i) return c.on ? 0 : c.hk && c.hk > 0 && wspExtraPumps(inc, i) ? c.hk : -1;
  return inc.hooked ? 0 : inc.hook > 0 ? inc.hook : -1;
}
/** 這條水帶裡有水在流 @param {Incident} inc @param {number} i 第幾條鏈 */
function wmpWet(inc, i) {
  const w = wspOf(inc),
    c = w.chains[i];
  if (!inc.hooked) return false;
  if (!i) return !wspDown(inc) && !((w.open || 0) > 0);
  return !!c.on && !((c.open || 0) > 0) && !wspNoUse(w.src[c.src]) && wspExtraPumps(inc, i) > 0;
}
/** 圖上這條線對應到的水源：沿用已知的，沒有就新增 @param {Incident} inc @param {WaterPath} p @param {Set<number>} used @returns {WaterSource} */
function wmpSrcOf(inc, p, used) {
  const w = wspOf(inc);
  let s = w.src.find((v) => v.at && v.at[0] === p.at[0] && v.at[1] === p.at[1] && v.kind === p.kind && !used.has(v.id));
  if (!s) {
    s = /** @type {WaterSource} */ ({
      id: w.src.length,
      kind: p.kind,
      at: p.at,
      d: 0,
      m: 0,
      q: p.q,
      nm: p.nm,
      main: null,
      elev: 0,
    });
    if (p.kind !== 'draft')
      s.main = p.kind + ':' + ((p.at[0] / WS_MAIN_GRID) | 0) + ',' + ((p.at[1] / WS_MAIN_GRID) | 0);
    w.src.push(s);
  }
  used.add(s.id);
  return s;
}
/**
 * 把一組車與水帶變成供水鏈。沒動到的線照常送水，只有新拉或改過的要重新鋪；最快有水的當主鏈，沒水的消防栓排最後
 * @param {Incident} inc @param {{ lines: WaterMapLine[], cars: Record<string, number[]> }} V
 * @returns {{ s: WaterSource, n: number }[]} 每條鏈的水源與車數；空的表示沒有一條接得通
 */
function wmpApply(inc, V) {
  const W = wmpOf(inc),
    w = wspOf(inc),
    all = wmpWalk(inc, V).all,
    old = w.chains,
    /** @type {Set<number>} */
    used = new Set();
  if (!all.length) return [];
  wspAlts(inc);
  const list = all.map((p) => {
    const s = wmpSrcOf(inc, p, used),
      i = old.findIndex((c) => c.src === s.id && p.path.every((l) => wmpOwner(W, l).includes(s.id))),
      left = i < 0 ? -1 : wmpLeft(inc, i);
    // 只換了進水方式（一般水帶或硬管），後面的水帶沒動：長度照原來的算
    const k =
        left < 0
          ? old.find((c) => c.src === s.id && p.path.slice(1).every((l) => wmpOwner(W, l).includes(s.id)))
          : null,
      seg = k && p.path.length > 1 ? k.seg || Math.ceil(wspHoses(s.m) / Math.max(1, k.n)) * WS_HOSE_M : 0;
    const fit = wmpFit(inc, p);
    if (left < 0 && !seg) {
      s.m = fit.m;
      if (p.kind === 'draft') s.q = p.q;
    }
    s.hard = p.hard || 0;
    return {
      ...p,
      src: s.id,
      s,
      T: left < 0 ? wmpLayT(inc, p, V) : left,
      hose: left ? p.hose : old[i].hose,
      seg: seg || fit.seg,
    };
  });
  const dry = (p) => (wspNoUse(p.s) ? 1 : 0),
    main = w.sel || 0;
  list.sort((a, b) => dry(a) - dry(b) || a.T - b.T);
  delete W.wait;
  // 每台車要開多久：之後 wmpDrive 照這個時間開過去
  W.mvT = {};
  for (const id of Object.keys(V.cars)) {
    const u = findUnit(+id),
      t = u ? wmpMoveT(inc, u, V.cars[id]).T : 0;
    if (t) W.mvT[id] = t;
  }
  const same = !list[0].T && list[0].src === main;
  w.chains = [];
  list.forEach((_, i) => w.chains.push(wmpChainOf(list, i, w.chains)));
  w.sel = list[0].src;
  if (!same) Object.assign(w, { burst: 0, clog: 0, open: 0, swN: (w.swN || 0) + 1 });
  inc.hooked = list[0].T ? 0 : 1;
  inc.hook = 0;
  Object.assign(W, { on: 1, by: 'player', n: W.n + 1, t0: S.t, T: list[0].T, smk: 0, mir: null, own: wmpOwnOf(list) });
  if (V !== W.live)
    W.live = JSON.parse(JSON.stringify({ cars: V.cars, lines: V.lines, port: W.ports.length, ports: W.ports }));
  wmpRampKeep(W, V.lines);
  if (inc.tac) tacHydPlace(inc, inc.tac);
  for (const u of onScene(inc)) if (u.foot && !wmpShut(inc, u)) u.foot = 0;
  return list.map((p) => ({ s: p.s, n: p.ids.length }));
}
/**
 * 圖上這條線算多長、最長一節等於多少公尺。圖上照格子畫，跟自動接水用的行車距離差一點：
 * 以照路走的那條線為準換算，接得跟自動一樣就算出一樣的水，繞遠或分段不平均才會變少
 * @param {Incident} inc @param {WaterPath} p
 */
function wmpFit(inc, p) {
  const n = p.ids.length,
    steps = p.path.reduce((a, l) => a + l.cells.length - 1, 0),
    d = getF(inc, 0).D[K(p.at[0], p.at[1])],
    way = p.kind === 'draft' || d === INF ? [] : wmpRoute(inc, p.at);
  if (!way.length || !steps) return { m: p.path.reduce((a, l) => a + wmpLen(l), 0), seg: p.seg };
  const m = Math.max(10, wspM(Math.round(d)) + (steps - way.length + 1) * WS_CELL_M),
    at = [...wmpSplit(steps, Math.max(1, n)), steps],
    even = Math.max(...at.slice(1).map((v, i) => v - at[i])) * WS_CELL_M;
  return { m, seg: (Math.ceil(wspHoses(m) / Math.max(1, n)) * WS_HOSE_M * p.seg) / even };
}
/** 鋪一條線要多久（模擬秒）：車開過去停好、水帶鋪開、接水 @param {Incident} inc @param {WaterPath} p @param {{ cars: Record<string, number[]> }} V */
function wmpLayT(inc, p, V) {
  const far = p.ids.map((id) => {
    const u = findUnit(id),
      c = V.cars[id];
    return u && c ? wmpMoveT(inc, u, c).T : 0;
  });
  const hoses = p.path.reduce((a, l) => a + wspHoses(wmpLen(l)), 0);
  return HOOKT * 0.6 + Math.max(0, ...far) + hoses * 0.25 + (p.kind === 'draft' ? HOOKT : p.hard ? HOOKT * 0.5 : 0);
}
/**
 * 一條線的供水鏈資料；匯進前面某條線的，記下匯進哪一條與共用段最長的一節
 * @param {{ path: WaterMapLine[], src: number, ids: number[], seg: number, hose: '65'|'ldh', port: boolean, T: number }[]} list
 * @param {number} i @param {WaterChain[]} done 前面已經排好的鏈 @returns {WaterChain}
 */
function wmpChainOf(list, i, done) {
  const p = list[i],
    n = Math.max(1, p.ids.length),
    /** @type {WaterChain} */
    c = { src: p.src, n, relayN: n - 1, hook: null, relay: [], atk: [], hose: p.hose, ids: p.ids, seg: p.seg };
  Object.assign(c, { port: p.port, hk: p.T, on: p.T ? 0 : 1 });
  // 匯合之後一路到火場都是同一段，所以從第一條共用的水帶切開就好
  const cut = p.path.findIndex((l) => list.some((o, j) => j < i && o.path.includes(l)));
  if (cut < 0) return c;
  const j = list.findIndex((o) => o.path.includes(p.path[cut]));
  c.join = done[j].join === undefined ? j : done[j].join;
  c.seg = wmpSeg(p.path.slice(0, cut));
  c.trunk = wmpSeg(p.path.slice(cut));
  return c;
}

/** 照圖執行：車開過去、水帶鋪開、接水 @param {Incident} inc @returns {string} 不能執行的原因 */
function wmpRun(inc) {
  const W = wmpOf(inc),
    { c, gap } = wmpWalk(inc);
  if (!c) return gap;
  if (W.by !== 'player' && !wmpEdited(W)) return '現在就是照這樣接的';
  const l = wmpApply(inc, W);
  wspOf(inc).auto = false;
  radio(
    inc,
    '水源組',
    '照指揮官的配置拉線：' +
      l.map((o) => wspSrcName(o.s) + '到火場 ' + o.s.m + ' m（' + o.n + ' 台車加壓）').join('、') +
      (l.length > 1 ? '，共 ' + l.length + ' 個水源。' : '。'),
  );
  return '';
}
/**
 * 在指揮官的配置上再加一個水源：把線畫到圖上。圖上沒有其他改動就直接執行，否則等玩家一起執行
 * @param {Incident} inc @returns {string} 提示
 */
function wmpAddSrc(inc) {
  const W = wmpOf(inc),
    s = wspTwinPick(inc);
  if (!s) return '沒有其他可用的水源，或現場幫浦車不夠';
  const edited = wmpEdited(W),
    n = 1 + wspNeedRelay(s, '65'),
    us = wmpUnits(inc)
      .filter((u) => u.code !== '61' && !u.foot && !W.cars[u.id])
      .slice(0, n),
    v =
      us.length < n ? null : s.kind === 'draft' ? wmpDraftLay(inc, s, us) : wmpHydLay(inc, s, us, '65', W.lines.length);
  if (!v) return '現場沒有閒置的幫浦車可以接這個水源';
  Object.assign(W.cars, v.cars);
  W.lines.push(...v.lines);
  return edited ? wspSrcName(s) + '的線已畫到圖上，按「執行」開始鋪設。' : wmpRun(inc) || '開始鋪設。';
}
/** 主水源打開沒有水：圖上還有別的線就改用別的，不必等玩家 @param {Incident} inc */
function wmpRescue(inc) {
  const w = wspOf(inc),
    W = inc.wmp;
  if (!w.chains[0].ids || !W || !W.live || !w.chains.some((c) => !wspNoUse(w.src[c.src]))) return false;
  wmpApply(inc, W.live);
  radio(inc, '水源組', '先用' + wspSrcName(wspSrc(inc)) + '那條線供水。');
  return true;
}
/** 這台車退出供水線：把它和接在它身上的水帶收掉，其他線照常。還有別的線可用回傳 true @param {Incident} inc @param {number} id */
function wmpDrop(inc, id) {
  const W = inc.wmp;
  if (!W) return false;
  wmpStrip(W, id);
  return !!W.live && wmpApply(inc, W.live).length > 0;
}
/** 把這台車和接在它身上的水帶從圖上拿掉 @param {WaterMap} W @param {number} id */
function wmpStrip(W, id) {
  const on = (/** @type {WaterMapLine} */ l) =>
    (l.from.t === 'car' && l.from.id === id) || (l.to && l.to.t === 'car' && l.to.id === id);
  for (const V of [W, W.live]) {
    if (!V) continue;
    V.lines = V.lines.filter((l) => !on(l));
    delete V.cars[id];
  }
}
/** 拆開水帶讓車過：只斷這幾個水源 @param {Incident} inc @param {number[]} src */
function wmpCut(inc, src) {
  const w = wspOf(inc);
  w.chains.forEach((c, i) => {
    if (src.length ? !src.includes(c.src) : i) return;
    if (i) c.open = WMP_OPEN;
    else w.open = WMP_OPEN;
  });
}

/** 只留蓋在這些水帶上的護橋，其他的收回車上 @param {WaterMap} W @param {WaterMapLine[]} lines */
function wmpRampKeep(W, lines) {
  W.ramps = W.ramps.filter((r) => lines.some((l) => l.cells.some((c) => wmpSameC(c, r))));
}
/** 自動接好的供水線照樣畫到圖上，可以直接從這裡改；指揮官配置過或正在改的不動 @param {Incident} inc */
function wmpMirror(inc) {
  const W = wmpOf(inc);
  if ((W.on && W.by === 'player') || wmpEdited(W)) return;
  const { key, cars, list } = wmpAutoLay(inc);
  if (W.mir && W.key === key) return;
  Object.assign(W, { cars, lines: list.flatMap((p) => p.path), own: wmpOwnOf(list), key });
  W.mir = JSON.stringify([W.cars, W.lines]);
  // 水帶換了位置，原本蓋著的護橋收回車上
  wmpRampKeep(W, W.lines);
}
/** 自動接好的供水線現在是什麼樣子：車停哪裡、每條鏈的水帶 @param {Incident} inc */
function wmpAutoLay(inc) {
  const w = wspOf(inc),
    { sups } = wspRoles(
      inc,
      onScene(inc).filter((u) => u.st === 'work' && CODE[u.code].cap && u.code !== '61'),
    ),
    key = JSON.stringify(w.chains.map((c, i) => [c.src, c.hose, sups[i].map((u) => u.id)]));
  /** @type {{ src: number, path: WaterMapLine[] }[]} */
  const list = [];
  /** @type {Record<string, number[]>} */
  const cars = {};
  w.chains.forEach((c, i) => {
    const s = w.src[c.src],
      us = sups[i];
    if (!s || !s.at || !us.length) return;
    const v = s.kind === 'draft' ? wmpDraftLay(inc, s, us) : wmpHydLay(inc, s, us, c.hose, i);
    if (!v) return;
    Object.assign(cars, v.cars);
    list.push({ src: c.src, path: v.lines });
  });
  return { key, cars, list };
}
/** @param {Incident} inc @param {WaterSource} s @param {Unit[]} us @param {string} hose @param {number} i */
function wmpHydLay(inc, s, us, hose, i) {
  const path = s.at ? wmpRoute(inc, s.at) : [];
  return path.length ? wmpLay(path, us, hose, i) : null;
}
/** 自動架設的吸水點：一台車在岸邊吸水，往火場送 @param {Incident} inc @param {WaterSource} s @param {Unit[]} us */
function wmpDraftLay(inc, s, us) {
  if (!s.at) return null;
  const u = us.find((v) => WMP_HARD[v.code]) || us[0],
    [x, y] = s.at,
    p = [];
  let cx = x,
    cy = y;
  while (cx !== inc.x || cy !== inc.y) {
    if (cx !== inc.x) cx += Math.sign(inc.x - cx);
    else cy += Math.sign(inc.y - cy);
    p.push([cx, cy]);
  }
  // 水源就在火場那一格（魚塭邊）：車停在門口的路上吸水
  if (!p.length) p.push([inc.ax, inc.ay], [inc.x, inc.y]);
  const off = p.map(() => [0.2, 0.2]);
  return {
    cars: { [u.id]: p[0].slice() },
    lines: /** @type {WaterMapLine[]} */ ([
      {
        from: { t: 'suck' },
        to: { t: 'car', id: u.id },
        cells: [[x, y], p[0]],
        off: [
          [0, 0],
          [0.2, 0.2],
        ],
        hose: '65',
      },
      { from: { t: 'car', id: u.id }, to: { t: 'fire' }, cells: p, off, hose: '65' },
    ]),
  };
}
/** 關圖時，沒改過的自動供水線不留在案件裡（下次打開再照當下的畫） @param {Incident} inc @param {boolean} [force] 改過的也丟掉 */
function wmpUnmirror(inc, force) {
  const W = inc.wmp;
  if (!W || (!force && (!W.mir || wmpEdited(W)))) return;
  Object.assign(W, { mir: null, own: null, key: '' });
  if (W.on && W.live) Object.assign(W, JSON.parse(JSON.stringify({ cars: W.live.cars, lines: W.live.lines })));
  else Object.assign(W, { cars: {}, lines: [] });
}
