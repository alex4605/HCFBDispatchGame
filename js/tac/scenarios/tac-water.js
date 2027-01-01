// 戰術指揮：水域與急流救助（救溺／暴漲／落海／獨木舟／釣客消波塊／潛水意外）——版面、尋路、初始化與漂流漲水物理
'use strict';
Object.assign(TACK, {
  drown: { f: [1, 1], lay: 'yard', yard: 'water', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'water', wmode: 'drown' },
  swift: { f: [1, 1], lay: 'yard', yard: 'water', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'water', wmode: 'swift' },
  mob: { f: [1, 1], lay: 'yard', yard: 'water', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'water', wmode: 'mob' },
  kayak: { f: [1, 1], lay: 'yard', yard: 'water', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'water', wmode: 'kayak' },
  fishing: { f: [1, 1], lay: 'yard', yard: 'water', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'water', wmode: 'fishing' },
  diveacc: { f: [1, 1], lay: 'yard', yard: 'water', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'water', wmode: 'diveacc' },
});
Object.assign(TAC_SCY, { water: 1 });
Object.assign(TAC_RK, {
  bank: { n: '岸際堤防', fk: 0.1, sr: 0.4 },
  launch: { n: '下水坡道', fk: 0.1, sr: 0.3 },
  pier: { n: '防波堤', fk: 0.1, sr: 0.4 },
  bar: { n: '溪中沙洲', fk: 0.1, sr: 0.7 },
  tetra: { n: '消波塊群', fk: 0.1, sr: 0.8 },
  shallow: { n: '淺水區', fk: 0, sr: 1 },
  rapid: { n: '急流區', fk: 0, sr: 1.3 },
  deep: { n: '深水區', fk: 0, sr: 1.4 },
  eddy: { n: '迴流漩渦', fk: 0, sr: 1.4 },
  surf: { n: '碎浪區', fk: 0, sr: 1.3 },
  sea: { n: '外海海域', fk: 0, sr: 1.5 },
  reef: { n: '暗礁潛點', fk: 0, sr: 1.6 },
});
Object.assign(TAC_YFU, {
  bank: 0,
  launch: 0,
  pier: 0,
  bar: 0,
  tetra: 0,
  shallow: 0,
  rapid: 0,
  deep: 0,
  eddy: 0,
  surf: 0,
  sea: 0,
  reef: 0,
});
Object.assign(TAC_TASK, { bsrch: '水面搜救', throw: '拋繩救援', trv: '橫渡繩索' });

// ===== 版面：水域（溪流急流／海岸消波塊／開放水域） =====
function tacWatRtfLay(T, K, L, add, room, cuts, R) {
  if (T.yard !== 'water') return false;
  const lane = (gx, gy, gw, gh, o) => add(Object.assign({ ty: 'hall', gx, gy, gw, gh, lane: 1, shore: 1 }, o || {}));
  const lanes = (x0, x1, y0, y1, o) => {
    const hs = cuts(x0, x1, 1, 1.5);
    for (let i = 0; i < hs.length - 1; i++) lane(hs[i], y0, hs[i + 1] - hs[i], y1 - y0, o);
  };
  const wm = T.wmode || 'drown';
  if (wm === 'flood') {
    L.var = 'flood';
    L.varN = '積水地下道';
    L.GW = 4.2 + K * 0.35;
    L.GH = 3.2;
    const y1 = 0.55,
      y2 = 1.6,
      y3 = 2.65;
    lanes(0, L.GW, 0, y1); // 北側高處道路
    const xs1 = cuts(0, L.GW, 0.85, 1.25),
      ci1 = Math.floor((xs1.length - 1) / 2);
    for (let i = 0; i < xs1.length - 1; i++) {
      const isCar = i === ci1;
      const n = room(xs1[i], y1, xs1[i + 1] - xs1[i], y2 - y1, isCar ? 'car' : 'shallow');
      n.water = 1;
      n.shallow = 1;
      n.flood = 1;
    }
    const xs2 = cuts(0, L.GW, 0.85, 1.25),
      ci2 = Math.max(0, Math.floor((xs2.length - 1) / 2) - 1);
    for (let i = 0; i < xs2.length - 1; i++) {
      const isCar = i === ci2 && R() < 0.6;
      const n = room(xs2[i], y2, xs2[i + 1] - xs2[i], y3 - y2, isCar ? 'car' : 'shallow');
      n.water = 1;
      n.shallow = 1;
      n.flood = 1;
    }
    lanes(0, L.GW, y3, L.GH); // 南側高處道路
    return true;
  }
  const v = (L.var =
    T.wv ||
    (wm === 'swift'
      ? 'river'
      : wm === 'fishing' || wm === 'mob'
        ? 'coast'
        : wm === 'diveacc'
          ? R() < 0.7
            ? 'coast'
            : 'lake'
          : R() < 0.45
            ? 'river'
            : 'lake'));
  L.varN = { river: '溪流急流', coast: '海岸與防波堤', lake: '開放水域' }[v];
  L.GW = 4.4 + K * 0.35;
  L.GH = 3.35;
  const y1 = 0.55,
    y2 = 1.1,
    y3 = 1.95,
    y4 = 2.8;
  lanes(0, L.GW, 0, y1); // 北側為岸際道路（消防車／救生艇停靠與下水）
  const xs1 = cuts(0, L.GW, 0.85, 1.25),
    li = Math.floor((xs1.length - 1) / 2);
  if (v === 'river') {
    for (let i = 0; i < xs1.length - 1; i++) {
      const n = room(xs1[i], y1, xs1[i + 1] - xs1[i], y2 - y1, i === li ? 'launch' : 'bank');
      n.shore = 1;
      if (i === li) n.launch = 1;
    }
    const xs2 = cuts(0, L.GW, 0.85, 1.25),
      bi = Math.max(1, Math.min(xs2.length - 2, Math.floor((xs2.length - 1) / 2)));
    for (let i = 0; i < xs2.length - 1; i++) {
      const isBar = (wm === 'swift' || R() < 0.35) && i === bi;
      const n = room(xs2[i], y2, xs2[i + 1] - xs2[i], y3 - y2, isBar ? 'bar' : 'rapid');
      if (isBar) {
        n.bar = 1;
        n.shallow = 1;
        n.water = 1;
      } else {
        n.water = 1;
        n.swift = 1;
      }
    }
    const xs3 = cuts(0, L.GW, 0.9, 1.3);
    for (let i = 0; i < xs3.length - 1; i++) {
      const n = room(xs3[i], y3, xs3[i + 1] - xs3[i], y4 - y3, i === xs3.length - 2 ? 'eddy' : 'deep');
      n.water = 1;
    }
    const xs4 = cuts(0, L.GW, 0.95, 1.35);
    for (let i = 0; i < xs4.length - 1; i++) {
      const n = room(xs4[i], y4, xs4[i + 1] - xs4[i], L.GH - y4, 'bank');
      n.farbank = 1;
    }
    return true;
  }
  if (v === 'coast') {
    for (let i = 0; i < xs1.length - 1; i++) {
      const isT = i === 0 || i === xs1.length - 2;
      const k = i === li ? 'launch' : isT && wm === 'fishing' ? 'tetra' : 'pier';
      const n = room(xs1[i], y1, xs1[i + 1] - xs1[i], y2 - y1, k);
      if (k === 'tetra') {
        n.tetra = 1;
        n.shallow = 1;
        n.water = 1;
      } else {
        n.shore = 1;
        if (k === 'launch') n.launch = 1;
      }
    }
    const xs2 = cuts(0, L.GW, 0.85, 1.25),
      ti = wm === 'fishing' ? Math.floor((xs2.length - 1) / 2) : -1;
    for (let i = 0; i < xs2.length - 1; i++) {
      const isT = i === ti || (wm === 'fishing' && i === Math.max(0, ti - 1));
      const n = room(xs2[i], y2, xs2[i + 1] - xs2[i], y3 - y2, isT ? 'tetra' : 'surf');
      if (isT) {
        n.tetra = 1;
        n.shallow = 1;
        n.water = 1;
      } else {
        n.water = 1;
        n.surf = 1;
      }
    }
    const xs3 = cuts(0, L.GW, 0.9, 1.35),
      ri = Math.floor((xs3.length - 1) / 2);
    for (let i = 0; i < xs3.length - 1; i++) {
      const n = room(xs3[i], y3, xs3[i + 1] - xs3[i], L.GH - y3, wm === 'diveacc' && i === ri ? 'reef' : 'sea');
      n.water = 1;
      if (n.kind === 'reef') n.dive = 1;
    }
    return true;
  }
  // 開放水域（湖泊／港灣／魚塭）
  for (let i = 0; i < xs1.length - 1; i++) {
    const n = room(xs1[i], y1, xs1[i + 1] - xs1[i], y2 - y1, i === li ? 'launch' : 'bank');
    n.shore = 1;
    if (i === li) n.launch = 1;
  }
  const xs2 = cuts(0, L.GW, 0.85, 1.25);
  for (let i = 0; i < xs2.length - 1; i++) {
    const n = room(xs2[i], y2, xs2[i + 1] - xs2[i], y3 - y2, 'shallow');
    n.water = 1;
    n.shallow = 1;
  }
  const xs3 = cuts(0, L.GW, 0.9, 1.35),
    ei = Math.floor((xs3.length - 1) / 2);
  for (let i = 0; i < xs3.length - 1; i++) {
    const n = room(xs3[i], y3, xs3[i + 1] - xs3[i], L.GH - y3, i === ei ? 'eddy' : 'deep');
    n.water = 1;
  }
  return true;
}

// ===== 工具：水域與 RTF 輔助 =====
function tacWCanLand(B, c) {
  const n = B.L.N[c];
  if (!n) return false;
  if (n.shore || n.lane) return true;
  if (
    B.water &&
    B.water.mode === 'flood' &&
    (B.water.floodLv || 0) <= 0.25 &&
    (n.flood || n.shallow || n.kind === 'car')
  )
    return true;
  const x = tacCel(B, 0, c);
  return !!(x && x.rope);
}
function tacWCanBoat(B, c) {
  const n = B.L.N[c];
  if (!n) return false;
  return !!(n.water || n.launch || n.lane || n.shallow || n.bar || n.tetra);
}
function tacWAdjShore(B, c) {
  const n = B.L.N[c];
  if (!n) return null;
  if (tacWCanLand(B, c)) return c;
  for (const m of n.nb) if (tacWCanLand(B, m)) return m;
  return null;
}

// 客製化 BFS（救生艇走下水坡道＋水域；陸地小組在水域模式僅走乾燥岸際或已架設橫渡繩索的格子）
function tacWatRtfPath(B, f0, c0, tf, tc, allow) {
  if (f0 === tf && c0 === tc) return [];
  const W = B.W,
    q = [[f0, c0]],
    prev = new Map(),
    st = f0 * W + c0,
    gl = tf * W + tc;
  prev.set(st, -1);
  for (let i = 0; i < q.length; i++) {
    const [f, c] = q[i],
      k = f * W + c;
    for (const [nf, nc] of tacAdj(B, f, c)) {
      const nk = nf * W + nc;
      if (prev.has(nk)) continue;
      if (!allow(nf, nc) && nk !== gl) continue;
      prev.set(nk, k);
      if (nk === gl) {
        const p = [];
        for (let cur = nk; cur !== st; cur = prev.get(cur)) p.push([Math.floor(cur / W), cur % W]);
        return p.reverse();
      }
      q.push([nf, nc]);
    }
  }
  return [];
}

function tacWatRtfNext(B, q) {
  if (!B.water) return undefined;
  if (q.f < 0 && q.tf < 0) return null;
  const allow = q.ty === 'boat' ? (f, c) => tacWCanBoat(B, c) : (f, c) => tacWCanLand(B, c);
  if (q.f < 0) {
    if (!B.ents.length) return null;
    if (q.ty === 'boat') {
      const ln = B.L.N.find((n) => n.launch);
      if (ln) return [0, ln.c];
    }
    let best = B.ents[0],
      bd = INF;
    if (q.tf >= 0)
      for (const e of B.ents) {
        const p = tacWatRtfPath(B, 0, e.c, q.tf, q.tc, allow);
        const d = p.length || (e.c === q.tc ? 0 : 999);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
    q.ent = best;
    return [0, best.c];
  }
  if (q.tf < 0) {
    if (!B.ents.length) return [-1, 0];
    if (q.ty === 'boat') {
      const exitC = (B.L.N.find((n) => n.launch) || B.ents[0]).c;
      if (q.f === 0 && q.c === exitC) return [-1, 0];
      const p = tacWatRtfPath(B, q.f, q.c, 0, exitC, allow);
      return p[0] || [-1, 0];
    }
    if (q.f === 0 && B.ents.some((e) => e.c === q.c)) return [-1, 0];
    let bestP = null;
    for (const e of B.ents) {
      const p = tacWatRtfPath(B, q.f, q.c, 0, e.c, allow);
      if (p.length && (!bestP || p.length < bestP.length)) bestP = p;
    }
    return bestP ? bestP[0] : [-1, 0];
  }
  if (q.f === q.tf && q.c === q.tc) return null;
  const p = tacWatRtfPath(B, q.f, q.c, q.tf, q.tc, allow);
  return p[0] || null;
}

function tacWaterInit(inc, B, T, put) {
  const R = rng,
    N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court);
  const cel = (f, c) => tacCel(B, f, c),
    pk = (a) => a[Math.floor(R() * a.length)];
  B.lk.clear();
  B.cd.clear();
  const v = B.L.var,
    wm = T.wmode || 'drown';
  const lns = N.filter((n) => n.lane),
    lcy = lns.reduce((a, n) => a + n.gy + n.gh / 2, 0) / (lns.length || 1),
    rs = lcy < B.L.GH / 2 ? 'n' : 's',
    os = rs === 'n' ? 's' : 'n';
  const sd = {};
  sd[rs] = { road: 2, big: true, nm: v === 'coast' ? '防波堤道路' : v === 'river' ? '河岸防汛道' : '岸際道路' };
  sd[os] = { road: 0, big: false, nm: v === 'coast' ? '外海' : v === 'river' ? '對岸' : '對岸水域' };
  sd.e = { road: 0, big: false, nm: v === 'river' ? '下游' : '水域' };
  sd.w = { road: 0, big: false, nm: v === 'river' ? '上游' : '水域' };
  tacIndusSides(B, sd);
  B.hyd = null;
  const dir = R() < 0.5 ? 1 : -1;
  const flow =
    wm === 'swift'
      ? 0.85
      : wm === 'mob'
        ? 0.65
        : wm === 'kayak'
          ? 0.55
          : wm === 'fishing'
            ? 0.5
            : wm === 'diveacc'
              ? 0.35
              : 0.4;
  B.water = { mode: wm, var: v, dir, flow, rise: wm === 'swift' ? 0.18 : 0, lkp: -1, sub: 0, ropes: [], roadSide: rs };
  if (v === 'river') {
    B.sd.w.nm = dir > 0 ? '上游' : '下游';
    B.sd.e.nm = dir > 0 ? '下游' : '上游';
  }
  let vt = 0;
  const pickC = (fn) => {
    const a = rooms.filter(fn);
    return a.length ? pk(a) : pk(rooms.filter((n) => n.water) || rooms);
  };
  if (wm === 'flood') {
    tacIndusSides(B, {
      n: { road: 2, big: true, nm: '北側高處道路' },
      s: { road: 2, big: true, nm: '南側高處道路' },
      e: { road: 0, big: false, nm: '地下道護牆' },
      w: { road: 0, big: false, nm: '地下道護牆' },
    });
    B.pwScn = 1;
    B.water.floodLv = 0.85;
    B.water.flow = 0.15;
    const cars = rooms.filter((n) => n.kind === 'car');
    const tg = cars.length ? cars : [rooms[0]];
    for (const o of tg) {
      put(0, o.c, 1, 0.74 + R() * 0.14, 1);
      const cx = cel(0, o.c);
      cx.pin = 1;
      cx.stab = 1;
      vt++;
    }
    B.oc = tg[0].c;
    B.water.lkp = B.oc;
    B.of = 0;
    B.vtot = vt;
    B.sc.brief =
      '積水地下道受困抽水：強降雨造成車行地下道嚴重積水（深度 85%），' +
      vt +
      ' 輛汽車拋錨進水、駕駛受困車內且配電箱帶電！請先在「概況」通知電力公司斷電，派幫浦車執行「抽水排水」將水位降至 25% 以下，再派員進入車道「破壞救援」脫困（亦可先以救生艇或岸際拋繩應急）。';
    B.sc.done = '地下道積水抽排完成，受困車輛與駕駛安全脫困';
    return true;
  }
  if (wm === 'fishing') {
    const ts = rooms.filter((n) => n.tetra),
      n = tacRint(1, 2);
    for (let i = 0; i < n; i++) {
      const o = ts.length ? ts[i % ts.length] : pickC((x) => x.water);
      put(0, o.c, 1, 0.82 + R() * 0.12, 1);
      vt++;
    }
    B.oc = (ts[0] || rooms[0]).c;
    B.water.lkp = B.oc;
    B.sc.brief =
      '釣客受困消波塊：浪潮拍打防波堤，' +
      vt +
      ' 名釣客受困外側消波塊，漲潮浪勢漸強。可由救助組架設「橫渡繩索」跨上消波塊救援、由防波堤「拋繩救援」，或由救生艇「水面搜救」接近接駁。';
  } else if (wm === 'swift') {
    const bars = rooms.filter((n) => n.bar),
      raps = rooms.filter((n) => n.swift || n.kind === 'deep');
    const b0 = bars.length ? bars[0] : pickC((x) => x.water),
      cnt = inc.train === 5 ? 2 : tacRint(2, 3);
    put(0, b0.c, Math.max(1, cnt - 1), inc.train === 5 ? 0.86 : 0.8 + R() * 0.12, 1);
    vt += Math.max(1, cnt - 1);
    if (cnt >= 2 && raps.length && (inc.train === 5 || R() < 0.65)) {
      const r0 = pk(raps);
      put(0, r0.c, 1, inc.train === 5 ? 0.82 : 0.72 + R() * 0.12, 1);
      vt++;
      cel(0, r0.c).drift = 1;
    }
    B.oc = b0.c;
    B.water.lkp = b0.c;
    B.sc.brief =
      '溪流暴漲受困：上游暴雨造成溪水暴漲，' +
      vt +
      ' 名民眾受困沙洲／急流中，水位持續上升！嚴禁人員徒步涉水：由救助組對沙洲架設「橫渡繩索」、岸際「拋繩救援」，並派遣救生艇下水執行「水面搜救」攔截漂流者。';
  } else if (wm === 'diveacc') {
    const rf = pickC((x) => x.dive || x.kind === 'sea' || x.kind === 'deep' || x.kind === 'eddy');
    put(0, rf.c, 1, 0.68 + R() * 0.15, 1);
    vt++;
    const cx = cel(0, rf.c);
    cx.sub = 1;
    cx.hid = 1;
    B.water.sub = 1;
    B.water.lkp = rf.c;
    B.oc = rf.c;
    if (R() < 0.45) {
      const near = pickC((x) => x.water && x.c !== rf.c);
      put(0, near.c, 1, 0.78 + R() * 0.12, 1);
      vt++;
      cel(0, near.c).drift = 1;
    }
    B.sc.brief =
      '潛水意外：潛水員於最後目擊點（LKP）失聯未浮出水面（' +
      vt +
      ' 名待救）。請派遣救生艇由下水坡道出海，針對 LKP 與下流水域執行「水面搜救」搜索水下失聯者並拉上艇後送。';
  } else if (wm === 'mob') {
    const far = pickC((x) => x.kind === 'sea' || x.kind === 'surf');
    const n = tacRint(1, 2);
    for (let i = 0; i < n; i++) {
      const o = i === 0 ? far : pickC((x) => x.water);
      put(0, o.c, 1, 0.7 + R() * 0.16, 1);
      cel(0, o.c).drift = 1;
      vt++;
    }
    B.oc = far.c;
    B.water.lkp = far.c;
    B.sc.brief =
      '人員落海：' +
      vt +
      ' 名落海者隨海流漂移，體溫逐漸流失。岸邊若距落水點過遠無法拋繩，立即派遣救生艇下水執行「水面搜救」追截打撈，返岸交由救護車後送。';
  } else if (wm === 'kayak') {
    const mid = pickC((x) => x.kind === 'rapid' || x.kind === 'shallow' || x.kind === 'deep');
    const n = tacRint(2, 3);
    for (let i = 0; i < n; i++) {
      const o = i === 0 ? mid : pickC((x) => x.water);
      put(0, o.c, 1, 0.78 + R() * 0.14, 1);
      cel(0, o.c).drift = 1;
      vt++;
    }
    B.oc = mid.c;
    B.water.lkp = mid.c;
    B.sc.brief =
      '獨木舟翻覆：' +
      vt +
      ' 名民眾翻船落水、隨水流漂散。近岸者可先由岸際「拋繩救援」拉回，水域中央漂流者須由救生艇「水面搜救」接駁上岸。';
  } else {
    // drown
    const o = pickC((x) => x.kind === 'deep' || x.kind === 'eddy' || x.kind === 'rapid' || x.kind === 'shallow');
    put(0, o.c, 1, 0.68 + R() * 0.16, 1);
    vt++;
    const cx = cel(0, o.c);
    if (R() < 0.4) {
      cx.sub = 1;
      cx.hid = 1;
      B.water.sub = 1;
    } else cx.drift = 1;
    B.oc = o.c;
    B.water.lkp = o.c;
    B.sc.brief =
      '水域救溺：民眾於' +
      tacNm(B, 0, o.c) +
      '溺水' +
      (cx.sub ? '並已沉入水中（標記最後目擊點 LKP）' : '、隨水流漂移') +
      '。岸際近處可用「拋繩救援」，深水與下水搜索須由救生艇執行「水面搜救」。';
  }
  B.of = 0;
  B.vtot = vt;
  return true;
}

function tacWaterStep(inc, B, dt) {
  const W = B.water;
  if (W.mode === 'flood') {
    for (const x of B.cells) if (x.vic > 0 && (W.floodLv || 0) > 0.25) x.vh = Math.max(0.08, x.vh - dt * 0.0011);
    return;
  }
  // 溪流暴漲水位上升
  if (W.mode === 'swift' && W.rise < 1) {
    const prev = W.rise;
    W.rise = Math.min(1, W.rise + dt * 0.0065);
    if (prev < 0.75 && W.rise >= 0.75) {
      radio(inc, '安全官', '上游洪峰抵達，溪中沙洲開始淹水，請加速撤離受困者！');
      tacEvt(inc, B, 'danger', '溪水暴漲淹沒沙洲');
    }
  }
  // 救生人員風險：急流中下水搜救可能被捲入（急流救援證照降低風險）
  if (W.mode === 'swift' || W.mode === 'mob') {
    for (const q of B.sq) {
      if (q.down || q.task !== 'bsrch' || q.f !== 0 || q.ty === 'robot') continue;
      const u = findUnit(q.u);
      const cut = u && u.si >= 0 ? 0.6 * certFrac('r1', u.si) : 0;
      if (rng() < dt * 0.00025 * (W.flow + W.rise) * (1 - cut))
        tacDown(inc, B, q, u && isBoat(u.code) ? '救生艇翻覆落水' : '下水救援時遭急流捲入');
    }
  }
  // 水中失溫／溺水體力流失＋水流漂移
  for (const x of B.cells) {
    // 人已經不在這裡就不算水下失聯，不然會一直「待救」結不了案
    if (x.sub && !x.vic) x.sub = x.hid = 0;
    if (!x.vic) continue;
    const n = B.L.N[x.c];
    if (!n.water) continue;
    const beingSaved = B.sq.some(
      (q) =>
        !q.down &&
        ((q.task === 'bsrch' && q.f === 0 && q.c === x.c) ||
          (q.task === 'throw' && q.tf === 0 && q.tc === x.c && q.f >= 0)),
    );
    if (!beingSaved) {
      const decay = x.sub
        ? 0.0022
        : n.bar
          ? W.rise > 0.75
            ? 0.0026
            : 0.0005
          : n.tetra
            ? 0.0007
            : 0.0014 * (0.7 + W.flow * 0.5);
      x.vh = Math.max(0.08, x.vh - dt * decay * (x.buoy ? 0.45 : 1)); // buoy：抓著員警拋的救生圈
    }
    // 漂流（僅水中未卡住的漂流者，且未正在被救；邊界內夾緊絕不漂出地圖）
    if (x.drift && !x.buoy && !n.bar && !n.tetra && !beingSaved) {
      x.driftT = (x.driftT || 0) + dt * (0.45 + W.flow);
      if (x.driftT >= 18) {
        x.driftT = 0;
        const curX = n.gx + n.gw / 2,
          curY = n.gy + n.gh / 2;
        const cand = n.nb.map((m) => B.L.N[m]).filter((m) => m && m.water && !m.bar && !m.tetra && !m.shore);
        const offDir = W.roadSide === 's' ? -1 : 1;
        const down = cand.filter(
          (m) =>
            (W.dir > 0 ? m.gx + m.gw / 2 > curX + 0.15 : m.gx + m.gw / 2 < curX - 0.15) ||
            (W.mode === 'mob' && (m.gy + m.gh / 2 - curY) * offDir > 0.2),
        );
        // 下游已無水域可漂：溺者被沖出現場範圍，結案後轉岸際搜索
        if (!down.length) {
          x.edgeT = (x.edgeT || 0) + 1;
          if (x.edgeT >= 2) caseXSwept(inc, B, x);
        }
        if (down.length) {
          const dst = down[0],
            y = tacCel(B, 0, dst.c);
          y.vic += x.vic;
          y.vh = Math.min(y.vh || 1, x.vh);
          y.drift = 1;
          y.rep = x.rep || 1;
          y.sl = 0;
          y.srch = 0;
          if (x.sub) {
            y.sub = 1;
            y.hid = 1;
            x.sub = 0;
            x.hid = 0;
          }
          x.vic = 0;
          x.drift = 0;
          x.sl = 2;
          x.srch = 1;
          radio(
            inc,
            '觀察員',
            '水流漂移：落水者已往' + (W.dir > 0 ? '東側下游' : '西側下游') + '漂至' + tacNm(B, 0, dst.c) + '！',
          );
        }
      }
    }
  }
  return;
}
