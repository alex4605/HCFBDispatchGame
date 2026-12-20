// 戰術指揮：建物周邊（依大地圖決定四面道路、消防栓、送水口）、出入口、車輛停放與移車、水帶佈線與水壓
'use strict';
const TAC_SIDES = ['n', 'e', 's', 'w'];
const TAC_SDN = { n: '北', e: '東', s: '南', w: '西' };
const TAC_SDV = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const TAC_RDN = ['', '巷弄', '一般道路', '主幹道', '國道', '產業道路', '橋', '交流道'];
const TAC_HOSE = 16; // 一條攻擊線最多可接的水帶條數（每條約 20 m）
const TAC_SPMAX = 3; // 連結送水管同時可供的線數
const tacDirOf = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'e' : 'w') : dy >= 0 ? 's' : 'n');
const tacOpp = (a, b) =>
  (a === 'n' && b === 's') || (a === 's' && b === 'n') || (a === 'e' && b === 'w') || (a === 'w' && b === 'e');
// 繞建物走到另一側的秒數、從車輛到入口的水帶條數
// 入口所在樓層（一般入口在 1F；地下車道入口在 B1）
const tacEF = (B, e) => (e.f === undefined ? B.bf : e.f);
const tacWalk = (a, b) => (a === b ? 0 : tacOpp(a, b) ? 14 : 8);
const tacOutLen = (a, b) => (a === b ? 2 : tacOpp(a, b) ? 8 : 5);
// 依大地圖上建物四周的格子判斷道路：巷弄大型車禁入，水域與鄰棟無法停車
function tacSite(inc, B) {
  const sd = {};
  for (const s of TAC_SIDES) {
    const v = TAC_SDV[s],
      x = inc.x + v[0],
      y = inc.y + v[1];
    const ok = x >= 0 && y >= 0 && x < N && y < N,
      k = ok ? K(x, y) : -1,
      r = ok ? RD[k] : 0,
      t = ok ? TR[k] : 0;
    const road = r > 0 && t !== 1 ? r : 0;
    sd[s] = {
      road,
      big: road >= 2 && road !== 5,
      nm: road
        ? RGN[RG[k]] || TAC_RDN[road] || '道路'
        : t === 1
          ? '水域'
          : t === 5
            ? '農田'
            : t === 6
              ? '魚塭'
              : t === 7
                ? '廠區'
                : t === 2 && !inCity(x, y)
                  ? '樹林'
                  : inc.train && inc.train <= 3
                    ? '訓練場'
                    : '鄰棟',
    };
  }
  const arr = tacDirOf(inc.ax - inc.x, inc.ay - inc.y);
  if (!sd[arr].road) sd[arr] = { road: 2, big: true, nm: '道路' };
  B.sd = sd;
  B.arr = arr;
  for (const s of TAC_SIDES) if (!sd[s].road && sd[s].nm === '鄰棟') B.exp[s] = 0;
  const roads = TAC_SIDES.filter((s) => sd[s].road);
  // 出入口：北、南、西側開在樓梯間，東側開在走廊盡頭
  B.ents = roads.map((s) => ({ side: s, c: B.L.ent[s] }));
  tacExtraEnts(B);
  tacHydPlace(inc, B);
  // 送水口在最寬的道路一側
  // 連結送水管：七層以上，或五、六層的大型場所（百貨、醫院、機構、超高層）
  B.sp =
    B.F - B.bf >= 7 || (B.F - B.bf >= 5 && /dept|hosp|sky|nursing/.test(B.k || ''))
      ? { side: roads.slice().sort((a, b) => sd[b].road - sd[a].road)[0], on: 0, u: null }
      : null;
}
// 消防栓：依實際位置方向，落在最近的有路一側；改接水源後也用這個重新放置
function tacHydPlace(inc, B) {
  B.hyd = null;
  const ws = wspSrc(inc),
    sd = B.sd,
    roads = TAC_SIDES.filter((s) => sd[s].road);
  if (ws.at && wspHooks(inc)) {
    let s = tacDirOf(ws.at[0] - inc.x, ws.at[1] - inc.y);
    if (!sd[s].road) s = roads.includes(B.arr) ? B.arr : roads[0];
    B.hyd = tacHydMk(inc, s);
  }
}
// 水源點：消防栓，或河道、湖泊、魚塭的吸水點；位置與距離取自戰略層的供水計畫。
// 供水能力（可供幾線）不在這裡固定，由 tacHydCap 依栓級、分流與供水管線長度即時計算
function tacHydMk(inc, s) {
  const ws = wspSrc(inc),
    dr = ws.kind === 'draft';
  return {
    side: s,
    d: ws.m,
    draft: dr ? 1 : 0,
    nm: dr ? ws.nm : '消防栓',
  };
}
// 水源可供幾線（以一般攻擊線為 1）：供水計畫的主水源水量 ÷ 單線流量；特殊場景（機場消防栓）可自訂 cap
const tacHydCap = (inc, B) =>
  B.hyd && B.hyd.cap ? B.hyd.cap : B.hyd ? Math.round((wspSupply(inc) / LPS) * 10) / 10 : TAC_HYDCAP;
const tacHydN = (B) => (B.hyd && B.hyd.draft ? B.hyd.nm + '吸水點' : B.hyd && B.hyd.nm ? B.hyd.nm : '消防栓');
// 大型車（雲梯、幫浦等）能否停在某側
function tacCanSide(B, q, s) {
  const d = B.sd[s];
  if (!d.road) return '該側為' + d.nm + '，無法停車';
  if (BIG[q.code] && !d.big) return '該側為' + d.nm + '，大型車禁入';
  return '';
}
// 經固定架梯拉水線的垂直水帶長度估算（直線雲梯具立管折減，雙節梯按樓層計）
const tacLadHoseLen = (B, e) =>
  e && e.isLad ? (e.kind === 'aerial' ? Math.ceil(Math.max(0, e.f - B.bf) * 0.5) : Math.max(0, e.f - B.bf)) : 0;
// 從某側進入建物到 (f,c) 最近的入口；hose=true 時以水帶條數計（含從車輛拉到入口）；所有非機器人小組（含拉水線與搜救組）皆可經已建立的雙節梯／雲梯固定出入口進出
function tacBestEnt(B, side, f, c, hose, q) {
  let best = null,
    bd = INF;
  const isBot = !!(q && q.ty === 'robot');
  const pOpt = isBot ? { ty: 'robot' } : hose ? { noLad: true } : null;
  const lim = q && !isBot && typeof tacHotLim === 'function' ? tacHotLim(q) : 0.55;
  const ob = (pf, pc) => B.out && pf >= 0 && !(pf === f && pc === c) && typeof tacObst === 'function' && tacObst(B, pc);
  const pathScore = (f0, c0, p) => {
    if (hose) {
      let sc = p.length;
      for (const [pf, pc] of p) {
        if (pf === f && pc === c) continue;
        const y = tacCel(B, pf, pc);
        if (y && y.h > 0.35) sc += 0.6;
        if (ob(pf, pc)) sc += 4;
      }
      return sc;
    }
    let sc = 0,
      pf = f0;
    const full = [[f0, c0]].concat(p);
    for (let i = 0; i < full.length; i++) {
      const [cf, cc] = full[i];
      if (i > 0) {
        sc += cf !== pf ? 2.4 : 1.8;
        pf = cf;
      }
      if (i > 0 && i < full.length - 1 && ob(cf, cc)) sc += 8; // 室外：途中要穿越車輛、建物等實體物件，寧可繞到別側
      const y = tacCel(B, cf, cc);
      if (!y) continue;
      if (q && !isBot && typeof tacHx === 'function' && tacHx(B, y) > lim) sc += 80;
      sc += y.s * 3.5 + y.h * 12 + (y.gh || 0) * 6;
    }
    return sc;
  };
  for (const e of B.ents) {
    const ef = tacEF(B, e),
      p = tacPath(B, ef, e.c, f, c, pOpt);
    if (p.length === 0 && (ef !== f || e.c !== c)) continue;
    // 室外開放邊界：入口格本身是車輛／建物等實體物件（又不是目標）時不從那裡切入
    const ob0 = B.out && e.c !== c && typeof tacObst === 'function' && tacObst(B, e.c) ? 12 : 0;
    const d =
      ob0 +
      (hose
        ? tacOutLen(side, e.side) + (e.lock ? 3 : 0) + (e.ramp ? 2 : 0)
        : tacWalk(side, e.side) + (e.free ? 0.9 : 1.5) + (e.lock ? 8 : 0) + (e.ramp ? 3 : 0)) +
      pathScore(ef, e.c, p);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  if (!isBot && B.ladders && B.ladders.length) {
    for (const l of B.ladders) {
      if (!l.ready) continue;
      const bar = typeof tacWinBar === 'function' ? tacWinBar(B, l.f, l.c, l.side) : null;
      if (bar && bar.type !== 'none' && !bar.cut) continue;
      const p = tacPath(B, l.f, l.c, f, c, pOpt);
      if (p.length === 0 && (l.f !== f || l.c !== c)) continue;
      const ladEnt = { side: l.side, f: l.f, c: l.c, isLad: 1, kind: l.kind, id: l.id, u: l.u, open: 1 };
      const d =
        (hose ? tacOutLen(side, l.side) + tacLadHoseLen(B, ladEnt) : tacWalk(side, l.side) + 2.5) +
        pathScore(l.f, l.c, p);
      if (d < bd) {
        bd = d;
        best = ladEnt;
      }
    }
  }
  return best;
}
// 人員離開建物時落在哪一側：若由架梯窗口脫困則落於該梯所在側；否則優先自己車輛那側
function tacExitSide(B, q, c, f) {
  const ef = f === undefined ? B.bf : f;
  const es = B.ents.filter((e) => e.c === c && tacEF(B, e) === ef);
  if (!es.length && typeof tacLadderOpenAt === 'function') {
    const ls = tacLadderOpenAt(B, ef, c);
    if (ls.length) return (ls.find((l) => l.side === q.tside) || ls.find((l) => l.side === q.side) || ls[0]).side;
  }
  return (es.find((e) => e.side === q.tside) || es.find((e) => e.side === q.side) || es[0] || { side: B.arr }).side;
}
// 水壓：水帶越長、樓層越高，出水越弱；連結送水管由地面加壓，只計樓層內的水帶
// 中繼送水（rl）時長度與樓層的壓損減半
function tacPf(len, f, sp, rl) {
  const k = rl ? 0.5 : 1;
  return sp
    ? Math.max(0.5, Math.min(0.95, 0.95 - 0.03 * k * Math.max(0, len - 3)))
    : Math.max(0.1, Math.min(1, 1 - 0.03 * k * Math.max(0, len - 5) - 0.065 * k * f));
}
// 一條水線的壓損原因：水帶長度、往上樓層（中繼車讓壓損減半）、連結送水管
function tacPfWhy(B, ln, f) {
  const fl = Math.max(0, f - B.bf),
    rl = ln.src !== 'sp' && tacRelayOK(B, ln.u),
    k = rl ? 0.5 : 1,
    r = [];
  if (ln.src === 'sp') {
    const l = 0.03 * k * Math.max(0, ln.len - 3);
    r.push(['連結送水管出水口', 0]);
    if (l > 0.005) r.push(['水帶 ' + ln.len + ' 條 −' + Math.round(l * 100) + '%', -l]);
    return r;
  }
  const hl = 0.03 * k * Math.max(0, ln.len - (ln.wy || 0) - 5),
    flL = 0.065 * k * fl;
  if (hl > 0.005)
    r.push([
      '水帶 ' +
        ln.len +
        ' 條（約 ' +
        ln.len * 20 +
        ' m' +
        (ln.wy ? '，屋外段大轉小幹線' : '') +
        '）−' +
        Math.round(hl * 100) +
        '%',
      -hl,
    ]);
  if (flL > 0.005) r.push(['往上 ' + fl + ' 層 −' + Math.round(flL * 100) + '%', -flL]);
  return r;
}
// 供義消／義消+ 拉水線的現場警消幫浦車：已停妥、未倒下，優先離目標側近且目前分攤線數少的車
function tacVolPump(B, side, coverSide) {
  const ps = B.sq.filter((x) => x.ty === 'pump' && !x.tmv && !x.down);
  if (!ps.length) return null;
  const load = (p) => B.sq.filter((y) => y.line && y.lu === p.u).length;
  const filt = coverSide ? ps.filter((p) => p.tside !== coverSide && !tacOpp(p.tside, coverSide)) : ps;
  const pool = filt.length ? filt : ps;
  return pool
    .slice()
    .sort((a, b) => (side ? tacOutLen(a.tside, side) - tacOutLen(b.tside, side) : 0) || load(a) - load(b))[0];
}
// 一條攻擊線到 (f,c) 的佈線方案：{src:'pump'|'sp', u:供水車, len, pf, ent}；拉不到回傳 null
function tacLineTo(B, q, f, c) {
  let best = null;
  const pumps = q.ty === 'pump' ? [q] : B.sq.filter((x) => x.ty === 'pump' && !x.tmv && !x.down);
  for (const p of pumps) {
    const e = tacBestEnt(B, p.tside, f, c, true, q);
    if (!e) continue;
    const len =
      tacOutLen(p.tside, e.side) +
      tacLadHoseLen(B, e) +
      tacPath(B, tacEF(B, e), e.c, f, c, { noLad: true }).length +
      1 +
      (p.xh || 0); // 車停在畫面外：多接幾條水帶
    const rl = tacRelayOK(B, p.u),
      // 大轉小：屋外段由 65 mm 幹線送到分水器，這段損失算一半
      wy = B.wye ? Math.round((tacOutLen(p.tside, e.side) + (p.xh || 0)) * 0.5) : 0;
    if (len > TAC_HOSE + (rl ? TAC_RELAY_HOSE : 0)) continue;
    const pf = tacPf(len - wy, Math.max(0, f - B.bf), 0, rl);
    if (!best || pf > best.pf) best = { src: 'pump', u: p.u, len, pf, ent: e, wy };
  }
  if (B.sp && B.sp.on && f > B.bf) {
    const sf = Math.min(f, B.F - 1),
      len = tacPath(B, sf, tacNearStair(B, sf, c), f, c, { noLad: true }).length + 2,
      pf = tacPf(len, f - B.bf, 1, tacRelayOK(B, 'sp'));
    if (!best || pf > best.pf) best = { src: 'sp', u: B.sp.u, len, pf, ent: null };
  }
  return best;
}
// 消防栓那側要有幫浦車佔水，否則只能用車上水箱
function tacHydOK(inc, B) {
  return !B.hyd || !wspHooks(inc) || B.sq.some((q) => q.ty === 'pump' && q.tside === B.hyd.side && !q.tmv);
}
// 屋外動作：移車與走到指定一側；回傳 true 表示這一幀已用掉
function tacOutStep(inc, B, q, dt) {
  if (q.tmv > 0) {
    q.tmv -= dt;
    if (q.tmv <= 0) {
      q.tmv = 0;
      q.tside = q.tgt;
      q.side = q.tgt;
      if (q.task === 'truck') q.task = 'idle';
      radio(inc, q.cs, '已移車至' + TAC_SDN[q.tside] + '側' + B.sd[q.tside].nm + '。');
    }
    return true;
  }
  const want = q.f < 0 && q.tf >= 0 && q.ent ? q.ent.side : q.ws;
  if (want && q.side !== want) {
    q.wkS = (q.wkS || 0) + dt;
    q.mt = 0;
    if (q.wkS >= tacWalk(q.side, want)) {
      q.wkS = 0;
      q.side = want;
    }
    return true;
  }
  q.wkS = 0;
  return false;
}
// 移車指令：人員在車邊（屋外）才能開走
function tacTruck(inc, B, q, s, quiet) {
  const why = tacIn(q) ? '人員在室內，無法移車' : tacCanSide(B, q, s);
  if (why) {
    if (!quiet) msg = q.cs + '：' + why;
    return false;
  }
  if (q.tside === s && !q.tmv) return true;
  if (q.tmv && q.tgt === s) return true;
  q.tgt = s;
  q.tmv = 12;
  q.side = q.tside;
  if (!quiet) radio(inc, q.cs, '收到，移車至' + TAC_SDN[s] + '側' + B.sd[s].nm + '，約 ' + tacRS(12) + '。');
  return true;
}
// 正壓排煙的作用範圍：從送風入口經門與樓梯通往各排煙開口（破窗、屋頂）的路徑；沒有開口就沒有效果
function tacPpvSet(B) {
  const set = new Set();
  if (!B.ppv || !B.ppvSide) return set;
  const e = B.ents.find((x) => x.side === B.ppvSide);
  if (!e) return set;
  const outs = B.cells.filter((x) => x.v).map((x) => [x.f, x.c]);
  if (B.roof) for (const n of B.L.N) if (n.ty === 'stair') outs.push([B.F - 1, n.c]);
  for (const o of outs) {
    set.add(o[0] * B.W + o[1]);
    for (const p of tacPath(B, tacEF(B, e), e.c, o[0], o[1])) set.add(p[0] * B.W + p[1]);
    set.add(tacEF(B, e) * B.W + e.c);
  }
  return set;
}
const TAC_NBH = 4; // 鄰棟高度（層）：只有這個高度以下的房間會烤到鄰棟
// 鄰棟受熱：貼著鄰棟那面牆的房間燒得越旺越快累積（開窗加倍）；有防護射水會降溫；滿了就延燒過去
function tacExpo(inc, B, dt) {
  for (const s of TAC_SIDES) {
    if (B.sd[s].road || B.sd[s].nm !== '鄰棟') continue;
    let add = 0;
    for (const x of B.cells) {
      if (x.ty !== 'room' || x.h < 0.5 || x.f < B.bf || x.f - B.bf >= TAC_NBH) continue;
      const n = B.L.N[x.c];
      if (n.edge.includes(s)) add += (x.h - 0.5) * (x.v ? 2 : 1);
    }
    const cov = B.sq
      .filter((q) => q.task === 'cover' && q.cside === s && q.line && !q.tmv)
      .reduce((a, q) => a + q.pf, 0);
    B.exp[s] = Math.max(0, Math.min(1, (B.exp[s] || 0) + dt * (0.004 * add - 0.03 * cov)));
    if (B.exp[s] > 0.5 && !B.expW[s]) {
      B.expW[s] = 1;
      radio(inc, '安全官', TAC_SDN[s] + '側鄰棟外牆受熱嚴重，請佈線周界防護！');
    }
    if (B.exp[s] < 0.3) B.expW[s] = 0;
    // 受熱已降、該面牆也沒有房間在燒：防護組收線待命
    if (B.exp[s] < 0.05 && !add)
      for (const q of B.sq)
        if (q.task === 'cover' && q.cside === s) {
          q.task = 'idle';
          radio(inc, q.cs, TAC_SDN[s] + '側鄰棟已降溫，停止周界防護。');
        }
    if (B.exp[s] >= 1 && !B.expL[s]) {
      B.expL[s] = 1;
      S.rep -= 6;
      inc.pay = Math.round(inc.pay * 0.85);
      radio(inc, '受理', '火勢延燒至' + TAC_SDN[s] + '側鄰棟（評鑑 -6），請加強防護並注意鄰棟住戶疏散。');
      tacEvt(inc, B, 'danger', '延燒至' + TAC_SDN[s] + '側鄰棟', 1);
      if (S.rep <= 0) {
        S.rep = 0;
        S.over = true;
      }
    }
  }
}
// 周界防護（鄰棟）：幫浦車停在鄰棟相鄰的道路側（不能是對面），向鄰棟外牆射水
function tacCoverSide(B, q, s) {
  const ok = TAC_SIDES.filter((x) => x !== s && !tacOpp(x, s) && !tacCanSide(B, q, x));
  return ok.includes(q.tside) ? q.tside : ok[0] || null;
}
// 最適合佈線到 (f,c) 的停車側：水帶最短；回傳 {side,len}
function tacBestSide(B, q, f, c) {
  let best = null;
  for (const s of TAC_SIDES) {
    if (tacCanSide(B, q, s)) continue;
    const e = tacBestEnt(B, s, f, c, true, q);
    if (!e) continue;
    const len =
      tacOutLen(s, e.side) + tacLadHoseLen(B, e) + tacPath(B, tacEF(B, e), e.c, f, c, { noLad: true }).length + 1;
    if (!best || len < best.len) best = { side: s, len };
  }
  return best;
}
// 同層最近的樓梯間（連結送水管的出水口在各樓梯間）
function tacNearStair(B, f, c) {
  let best = 0,
    bd = INF;
  for (const n of B.L.N)
    if (n.ty === 'stair') {
      const d = tacGd(B, c, n.c);
      if (d < bd) {
        bd = d;
        best = n.c;
      }
    }
  return best;
}
// 額外入口：1F 店面臨街的鐵捲門（多半拉下上鎖）、地下停車場的車道坡道
function tacEntPt(L, n, s) {
  return s === 'n'
    ? [n.gx + n.gw / 2, 0]
    : s === 's'
      ? [n.gx + n.gw / 2, L.GH]
      : s === 'w'
        ? [0, n.gy + n.gh / 2]
        : [L.GW, n.gy + n.gh / 2];
}
function tacExtraEnts(B) {
  const L = B.L;
  for (const n of L.N) {
    if (n.ty !== 'room') continue;
    const x = tacCel(B, B.bf, n.c);
    if (x.k === 'shop')
      for (const s of n.edge)
        if (B.sd[s].road && !B.ents.some((e) => e.c === n.c && e.side === s)) {
          B.ents.push({ side: s, c: n.c, shop: 1, pt: tacEntPt(L, n, s) });
          break;
        }
  }
  if (B.bf) {
    const sides = TAC_SIDES.filter((s) => B.sd[s].road && B.sd[s].big),
      f = B.bf - 1;
    const rs = L.N.filter((n) => n.ty === 'room' && !n.small && n.edge.some((s) => sides.includes(s)));
    if (rs.length) {
      const n = rs[Math.floor(rng() * rs.length)],
        s = n.edge.find((x) => sides.includes(x));
      B.ents.push({ side: s, c: n.c, f, ramp: 1, pt: tacEntPt(L, n, s) });
      B.ramp = { f, c: n.c, side: s };
    }
  }
}
// 室外場區邊界分類：有周遭圍籬／護欄之封閉場區保留固定閘門（可能上鎖需剪鎖／破開）；開放式露天場景沿馬路全線皆可直接步入、無門鎖
const TAC_FENCED_YARD = {
  waste: '場區鐵門',
  cargo: '場區閘門',
  plant: '廠區大門',
  csite: '工地圍籬門',
  rail: '鐵道護欄門',
  apron: '空側閘門',
};
function tacOutPerimInit(B, T) {
  const y = T && T.yard,
    L = B.L,
    roads = TAC_SIDES.filter((s) => B.sd[s] && B.sd[s].road);
  const gateNm = TAC_FENCED_YARD[y] || null;
  B.fenced = gateNm ? 1 : 0;
  B.openPerim = gateNm ? 0 : 1;
  const ents = [];
  if (B.fenced) {
    const lkP = y === 'apron' ? 0 : y === 'waste' || y === 'cargo' ? 0.35 : y === 'rail' ? 0.4 : 0.25;
    for (const s of roads) {
      const base = B.ents.find((e) => e.side === s);
      const c = base ? base.c : L.ent[s];
      if (c === undefined) continue;
      const n = L.N[c],
        canLock = y === 'waste' || y === 'cargo' || s !== B.arr;
      const lock = canLock && rng() < lkP ? 1 : 0;
      ents.push({ side: s, c, gate: 1, gateNm, lock, open: lock ? 0 : 1, pt: n ? tacEntPt(L, n, s) : null });
    }
  } else {
    for (const s of roads) {
      let cand = L.N.filter((n) => !n.court && !n.walled && n.edge && n.edge.includes(s));
      if (y === 'tunnel') cand = L.N.filter((n) => n.portal === s);
      else if (y === 'water' && !(B.water && B.water.flood)) {
        const shore = cand.filter((n) => !n.water && !n.bar && !n.rock);
        if (shore.length) cand = shore;
      }
      if (!cand.length && L.ent[s] !== undefined) cand = [L.N[L.ent[s]]];
      for (const n of cand) if (n) ents.push({ side: s, c: n.c, free: 1, lock: 0, open: 1, pt: tacEntPt(L, n, s) });
    }
  }
  if (ents.length) B.ents = ents;
}
// ===== 車輛停放模型（模擬端，以公尺計；畫面依此繪製） =====
// 每側可停長度＝建物面寬＋兩側各 8 公尺（鄰棟門前）；一般道路兩排、窄路一排；車距 2 公尺
// 停放順序依車種優先度由正面中央往兩側排；作業中的雲梯車固定在目標窗戶正對處；停不下的停在畫面外，步行與水帶都要多算
const TAC_VLEN = {
  11: 8.5,
  16: 6.5,
  21: 11,
  31: 10.5,
  41: 5.5,
  指: 10.5,
  51: 9,
  57: 8.5,
  61: 9.5,
  71: 8.5,
  75: 7.5,
  91: 6,
  95: 11.5,
  搜: 9,
  99: 6,
  警: 5.5,
  43: 5.3,
  機: 12.5,
  履: 4,
  艇: 7,
};
const TAC_VPRI = {
  21: 0,
  31: 0,
  11: 1,
  16: 1,
  57: 1,
  71: 2,
  搜: 2,
  51: 2,
  75: 3,
  履: 3,
  61: 4,
  41: 5,
  91: 6,
  95: 6,
  99: 6,
  警: 7,
  43: 6,
  機: 1,
  艇: 8,
};
const TAC_VGAP = 2;
// 車寬（公尺）：繪製用，消防車約 2.5 公尺
const TAC_VWID = { 91: 2.1, 95: 2.5, 99: 2.1, 41: 2, 警: 1.9, 43: 1.9, 履: 1.6, 16: 2.3, 機: 3, 艇: 2.2 };
function tacMPU(inc, B) {
  const d = KIND[inc.k];
  return d.fac || /warehouse|chemfire|wastefire/.test(inc.k) ? 10 : B.F >= 7 || /dept|hosp/.test(inc.k) ? 8 : 4.5;
}
function tacParkModel(inc, B) {
  const L = B.L,
    mpu = tacMPU(inc, B),
    out = { front: {}, slots: {}, mpu };
  for (const s of TAC_SIDES) out.front[s] = (s === 'n' || s === 's' ? L.GW : L.GH) * mpu + 16;
  const want = { n: [], s: [], w: [], e: [] },
    fixed = { n: [], s: [], w: [], e: [] };
  for (const u of onScene(inc)) {
    if (u.st !== 'work') continue;
    const q = B.sq.find((x) => x.u === u.id);
    let s = q ? (q.tmv > 0 ? q.tgt : q.tside) : B.arr;
    if (!s || !B.sd[s] || !B.sd[s].road) s = B.arr;
    const it = {
      u,
      len: (u.vstats && u.vstats.ladLen) || TAC_VLEN[u.code] || 8,
      pri: TAC_VPRI[u.code] ?? 5,
      s,
      ghost: !!(q && q.tmv > 0),
    };
    if (q && q.ty === 'ladder' && q.lside && q.task !== 'idle' && q.tside === q.lside && q.lf !== undefined && !q.tmv) {
      const hz = q.lside === 'n' || q.lside === 's';
      let o = 0;
      if (!(q.lf >= B.F || q.task === 'roof' || q.task === 'vvent')) {
        const n = L.N[q.lc];
        o = hz ? (n.gx + n.gw / 2 - L.GW / 2) * mpu : (n.gy + n.gh / 2 - L.GH / 2) * mpu;
      }
      it.s = q.lside;
      it.at = o;
      fixed[it.s].push(it);
      continue;
    }
    want[s].push(it);
  }
  for (const s of TAC_SIDES) {
    const F = out.front[s],
      A = -F / 2,
      Z = F / 2,
      rows = B.sd[s].road && B.sd[s].big ? 2 : 1,
      occ = [[], []];
    let over = 0;
    const free = (r, a, b) => a >= A && b <= Z && occ[r].every(([x, y]) => b + TAC_VGAP <= x || a >= y + TAC_VGAP);
    const put = (it, r, a) => {
      occ[r].push([a, a + it.len]);
      out.slots[it.u.id] = { s, row: r, o: a + it.len / 2, len: it.len, ghost: it.ghost, off: 0, d: 0 };
    };
    for (const it of fixed[s]) put(it, 0, Math.max(A, Math.min(Z - it.len, it.at - it.len / 2)));
    want[s].sort((a, b) => a.pri - b.pri || a.u.id - b.u.id);
    for (const it of want[s]) {
      let done = false;
      for (let r = 0; r < rows && !done; r++)
        for (let d = 0; d <= F && !done; d += 0.5)
          for (const sg of [1, -1]) {
            const a = -it.len / 2 + sg * d;
            if (free(r, a, a + it.len)) {
              put(it, r, a);
              done = true;
              break;
            }
          }
      if (!done) {
        over += it.len + TAC_VGAP;
        out.slots[it.u.id] = { s, off: 1, d: over, len: it.len, ghost: it.ghost };
      }
    }
  }
  return out;
}
// 停車整裝時間（模擬秒，×10＝現場時間）
// 火災、濃煙、化學品、侷限空間：要背空氣呼吸器、取器材、交 passkey——救助、化災組約 100 秒，幫浦、排煙組與特搜約 90 秒，雲梯組約 80 秒
// （幫浦組拉水線另有佈線準備約 16 秒，見 tacKitSteps）；救護組約 40 秒
// 沒有煙火的救助案件（車禍、倒塌、墜落、高空受困…）：戴頭盔手套、取出破壞與支撐器材即可——特搜約 40 秒、救助組約 50 秒、
// 特搜醫療組約 30 秒、其他約 1 分鐘；有待命集結區時已整裝報到，空氣呼吸器案件約 30 秒、其他約 20 秒
function tacDressScba(B) {
  return (
    !(B.T && B.T.nofire) ||
    (B.chem && !B.chem.fuel) ||
    B.peak > 0 ||
    !!(B.sc && /^(pit|lab|pool|gas|co|chem|ship|tunnel)$/.test(B.sc.k))
  );
}
function tacDressN(B, q) {
  // 救護組出勤時已穿救護背心、不背空氣呼吸器：到場取急救包、氧氣、AED／監視器與創傷裝備約 40 秒
  if (q.ty === 'ems') return B.st.stage ? 2 : 4;
  const scba = tacDressScba(B);
  if (B.st.stage) return scba ? 3 : 2;
  if (scba) return q.ty === 'ladder' ? 8 : q.usar || q.ty === 'pump' || q.ty === 'vent' ? 9 : 10;
  return q.ty === 'boat' ? 3 : q.usar ? 4 : q.ty === 'resc' ? 5 : q.ty === 'med' ? 3 : 6;
}
// 小組所屬車輛的裝載器材（車輛裝備表，含改裝後的型號）
const TAC_KIT_C = new WeakMap();
function tacKitList(q) {
  let a = TAC_KIT_C.get(q);
  if (!a) {
    const u = S.units.find((y) => y.id === q.u);
    a = u && typeof carries === 'function' ? carries(u) : [];
    TAC_KIT_C.set(q, a);
  }
  return a;
}
/** 依序找車上第一個符合的器材名稱；都沒有時回傳 fb @param {RegExp[]} res @param {string} fb */
function tacKit(q, res, fb) {
  const a = tacKitList(q);
  for (const re of res) {
    const it = a.find((x) => re.test(x));
    if (it) return it;
  }
  return fb;
}
/** SCBA 顯示名稱（車輛裝備表的型號，去掉括號規格） */
function tacKitScba(q) {
  const n = tacKit(q, [/SCBA/], '');
  return !n || /背架/.test(n) ? 'SCBA' : n.replace(/（[^）]*）/g, '').trim();
}
/** @typedef {[string, string, number, string]} TacStep 詳細說明、短標籤、相對時間、動畫鍵 */
/** @returns {TacStep} */
const tacStp = (l, sh, w, k) => [l, sh, w, k];
/** 同一步驟換時間 @param {TacStep} x @returns {TacStep} */
const tacStpW = (x, w) => [x[0], x[1], w, x[3]];
// 停車整裝的具體作為：依組別與案件類型而不同，總時間由 tacDressN 決定
// （下車清點、開側門、背氣瓶、交 passkey…；沒有煙火的救助案件只戴頭盔手套、取出破壞器材；救護組出勤時已穿救護背心，到場只取器材）
/** @returns {Array<TacStep | null>} */
function tacDressSteps(B, q) {
  const scba = tacDressScba(B),
    usar = !!q.usar,
    sc = tacKitScba(q),
    muster = tacStp('下車，小隊長清點人員', '下車清點', 1, 'muster'),
    open = tacStp('開側門、拉開器材箱捲門', '開側門', 1.5, 'open'),
    back = tacStp('背上氣瓶（' + sc + '）', '背氣瓶', 3.5, 'back'),
    mask = tacStp('戴上頭套、面罩與手套', '戴面罩手套', 2.5, 'mask'),
    pass = tacStp('向入口管制交 passkey', '交 passkey', 1.5, 'pass'),
    helm = tacStp('戴上頭盔與手套', '戴頭盔手套', 1, 'helm');
  /** @param {string} n @param {string} sh @param {number} w @param {string} [k] */
  const take = (n, sh, w, k) => tacStp('取出' + n, sh, w, k || 'tool');
  if (q.ty === 'ems') {
    const als = !!(q.als || q.volEms);
    return [
      tacStp('下車，打開側門與後艙門', '下車開艙門', 0.6, 'muster'),
      take(tacKit(q, [/外傷急救包/, /急救/], '急救包'), '取急救包', 1, 'bag'),
      take(tacKit(q, [/氧氣/], '氧氣包'), '取氧氣包', 1, 'o2'),
      take(
        als ? tacKit(q, [/電擊器|TCP/, /監視器/], 'AED 與生理監視器') : 'AED 與生理監視器',
        als ? '取監視器' : '取AED監視器',
        1,
        'aed',
      ),
      take(tacKit(q, [/長背板/], '長背板') + '、頸圈等創傷裝備', '取創傷裝備', 1.2, 'board'),
    ];
  }
  if (q.ty === 'robot')
    return [
      tacStp('卸下' + tacKit(q, [/機器人/], '遙控機器人'), '卸下機器人', 2, 'tool'),
      tacStp('連線遙控器、自我檢測', '連線遙控器', 1, 'check'),
    ];
  if (q.ty === 'boat')
    return [
      tacStp('卸下' + tacKit(q, [/救生艇/], '救生艇'), '卸下救生艇', 2, 'tool'),
      tacStp('穿上救生衣、取拋繩袋', '穿救生衣', 1, 'helm'),
    ];
  if (B.st.stage)
    return scba
      ? [
          tacStp('在集結區報到', '集結區報到', 1, 'muster'),
          tacStp('檢查氣瓶與面罩（' + sc + '）', '檢查氣瓶', 1, 'mask'),
          tacStpW(pass, 1),
        ]
      : [tacStp('在集結區報到', '集結區報到', 1, 'muster'), tacStp('檢查器材', '檢查器材', 1, 'check')];
  // 各組專屬器材
  const tool =
    q.ty === 'resc'
      ? usar
        ? take(tacKit(q, [/生命探測/, /熱顯像/], '搜救器材'), '取搜救器材', 2.5)
        : take(tacKit(q, [/破壞剪|油壓剪/, /破壞器材組/], '破壞器材'), '取破壞器材', scba ? 3 : 2.5)
      : q.ty === 'ladder'
        ? take(tacKit(q, [/雲梯瞄子/, /高空破壞/], '高空器材'), '取高空器材', 1.5)
        : q.ty === 'hazmat'
          ? take(tacKit(q, [/偵測器|PID/, /檢知管/], '偵檢器材'), '取偵檢器材', 3, 'detect')
          : q.ty === 'vent'
            ? tacStp('卸下' + tacKit(q, [/排煙機|排煙砲/], '排煙機'), '卸下排煙機', 3, 'tool')
            : q.ty === 'med'
              ? take(tacKit(q, [/外傷急救包/, /RIT/], '急救器材'), '取急救器材', 2.5, 'bag')
              : null;
  if (scba) {
    if (q.ty === 'ladder')
      return [muster, tacStp('放下外伸支撐腳、架穩車體', '架支撐腳', 2.5, 'outrig'), tacStpW(back, 2.5), tool, pass];
    if (q.ty === 'pump' || !tool) return [muster, open, back, mask, pass];
    return [muster, open, usar ? tacStpW(back, 3) : back, tool, pass];
  }
  // 沒有煙火的救助案件
  if (q.ty === 'med') return [muster, tool, take('長背板、頸圈等創傷裝備', '取創傷裝備', 1, 'board')];
  if (q.ty === 'pump')
    return [
      muster,
      open,
      tacStpW(helm, 1.5),
      take(tacKit(q, [/破壞器材組/, /油壓剪|破壞剪/, /三用敲棒/], '手提器材'), '取破壞器材', 3),
    ];
  return [muster, tacStpW(open, 1), helm, tool || take('器材', '取器材', 3)];
}
// 停車整裝目前的步驟：{ l 詳細, s 短標籤, k 動畫鍵, sp 本步進度, i 第幾步, n 共幾步 }（畫面外的車先步行到場）
function tacDressStep(B, q, el, dur) {
  const st = /** @type {TacStep[]} */ (tacDressSteps(B, q).filter(Boolean));
  const walk = q.off ? Math.min(8, (q.offD || 18) / (B.st.stage ? 18 : 12)) : 0;
  if (walk > 0.05) st.unshift(tacStp('從畫面外的停車位置步行到場', '步行到場', 0, 'walk'));
  return tacStepAt(st, el, dur, walk);
}
// 依經過時間找目前步驟（相對時間依比例換算成實際秒數；walk 步驟用實際步行秒數）
function tacStepAt(st, el, dur, walk) {
  const base = Math.max(0.01, dur - (walk || 0)),
    W = st.reduce((a, x) => a + x[2], 0) || 1;
  let acc = 0;
  for (let i = 0; i < st.length; i++) {
    const len = st[i][3] === 'walk' ? walk : (st[i][2] / W) * base;
    if (el < acc + len || i === st.length - 1)
      return {
        l: st[i][0],
        s: st[i][1],
        k: st[i][3],
        sp: Math.max(0, Math.min(1, len > 0 ? (el - acc) / len : 1)),
        i: i + 1,
        n: st.length,
      };
    acc += len;
  }
  return null;
}
// 指派水線任務後的佈線準備（幫浦組第一次拉線）：拿取水帶及瞄子 → 拿取 TIC → 接上水線，之後邊走邊延伸水線
const TAC_HAND = { attack: 1, confine: 1, guard: 1, dcool: 1, hold: 1, cover: 1, hydro: 1 };
// 在屋外要回車拿水帶（見 tacHoseGet）
const tacKitNeed = (q) => !!(q.hf && q.hf.k === 'veh' && !q.hl && !q.down && q.f < 0);
/** @returns {TacStep[]} */
function tacKitSteps(B, q) {
  const big = q.task === 'cover' || /^(hifire|fact|market|warehouse|chemfire)$/.test(B.k || '');
  const noz = big
    ? tacKit(q, [/2\.5 吋瞄子/, /1\.5 吋瞄子/, /瞄/], '瞄子')
    : tacKit(q, [/1\.5 吋瞄子/, /2\.5 吋瞄子/, /瞄/], '瞄子');
  const bag = !big && tacKitList(q).includes('攻擊包');
  const st = [tacStp((bag ? '拿取攻擊包（水帶）及 ' : '拿取水帶及 ') + noz, '拿取水帶瞄子', 0.8, 'hose')];
  const tic = q.task !== 'cover' && tacDressScba(B) ? tacKit(q, [/熱顯像/], '') : '';
  if (tic) st.push(tacStp('拿取' + tic, '拿取 TIC', 0.3, 'tic'));
  st.push(
    q.src === 'sp'
      ? tacStp('水帶包上肩，準備接連結送水管', '接上水線', 0.5, 'conn')
      : B.wye
        ? tacStp('水帶接上分水器', '接上水線', 0.5, 'conn')
        : tacStp('水帶接上車輛出水口', '接上水線', 0.5, 'conn'),
  );
  return st;
}
const tacKitDur = (B, q) => tacKitSteps(B, q).reduce((a, x) => a + x[2], 0);
// 佈線準備進度：{ p, l, s, k, sp, i, n }
function tacKitProg(B, q) {
  const st = tacKitSteps(B, q),
    T = st.reduce((a, x) => a + x[2], 0) || 1,
    r = tacStepAt(st, q.kitT || 0, T, 0);
  return r && Object.assign(r, { p: Math.max(0, Math.min(1, (q.kitT || 0) / T)) });
}
// 每秒更新停放模型；新到小組依停車位置設定整裝完成時間（畫面外每 12 公尺再加 1 秒＝現場約 10 秒步行，上限 8 秒）
function tacParkStep(inc, B, dt) {
  const needInit = B.sq.some((q) => q.rdy === undefined);
  B.parkT = (B.parkT || 0) - dt;
  if (B.parkT > 0 && B.park && !needInit) return;
  B.parkT = 1;
  B.park = tacParkModel(inc, B);
  for (const q of B.sq) {
    const sl = B.park.slots[q.u];
    q.off = sl && sl.off ? 1 : 0;
    q.offD = sl && sl.off && Number.isFinite(sl.d) ? sl.d : 0;
    q.xh = q.off ? Math.ceil(q.offD / 20) : 0;
    const walkPen = q.off ? Math.min(8, q.offD / (B.st.stage ? 18 : 12)) : 0;
    const curDur = q.epa ? 0 : Math.max(1, tacDressN(B, q) + walkPen);
    // 有集結區：在集結區整裝報到即可派用；沒有集結區：要自行整裝、找入口交 passkey，較慢
    if (q.rdy === undefined || !Number.isFinite(q.rdy)) {
      q.rdyDur = curDur;
      q.rdy = S.t + curDur;
    } else if (S.t < q.rdy) {
      // 若途中開設集結區或車輛進場使所需整裝時間變短，平滑縮短剩餘時間，避免進度條倒退或卡在 0%
      const rem = q.rdy - S.t;
      if (!Number.isFinite(q.rdyDur) || q.rdyDur < rem) q.rdyDur = Math.max(1, rem, curDur);
      if (rem > curDur + 0.5) {
        const el = Math.max(0, q.rdyDur - rem);
        q.rdy = S.t + curDur;
        q.rdyDur = Math.max(1, el + curDur);
      }
    }
  }
}
const tacReady = (q) => q.rdy === undefined || !Number.isFinite(q.rdy) || S.t >= q.rdy;
