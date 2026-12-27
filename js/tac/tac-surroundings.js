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
  tacShoreSite(inc, B, sd);
  for (const s of TAC_SIDES) if (!sd[s].road && sd[s].nm === '鄰棟') B.exp[s] = 0;
  const roads = TAC_SIDES.filter((s) => sd[s].road);
  // 出入口：北、南、西側開在樓梯間，東側開在走廊盡頭
  B.ents = roads.map((s) => ({ side: s, c: B.L.ent[s] }));
  tacExtraEnts(B);
  tacHydPlace(inc, B);
  // 送水口在最寬的道路一側
  // 連結送水管：七層以上，或五、六層的大型場所（百貨、醫院、機構、超高層）
  B.sp =
    B.F - B.bf >= 7 || (B.F - B.bf >= 5 && KIND_SET.standpipe.has(B.k || ''))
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
  const lim = q && !isBot ? tacHotLim(q) : 0.55;
  const ob = (pf, pc) => B.out && pf >= 0 && !(pf === f && pc === c) && tacObst(B, pc);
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
      if (q && !isBot && tacHx(B, y) > lim) sc += 80;
      sc += y.s * 3.5 + y.h * 12 + (y.gh || 0) * 6;
    }
    return sc;
  };
  for (const e of B.ents) {
    const ef = tacEF(B, e),
      p = tacPath(B, ef, e.c, f, c, pOpt);
    if (p.length === 0 && (ef !== f || e.c !== c)) continue;
    // 室外開放邊界：入口格本身是車輛／建物等實體物件（又不是目標）時不從那裡切入
    const ob0 = B.out && e.c !== c && tacObst(B, e.c) ? 12 : 0;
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
      const bar = tacWinBar(B, l.f, l.c, l.side);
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
  if (!es.length) {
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
  const hl = 0.03 * k * Math.max(0, ln.len - 5),
    flL = 0.065 * k * fl;
  if (hl > 0.005) r.push(['水帶 ' + ln.len + ' 條（約 ' + ln.len * 20 + ' m）−' + Math.round(hl * 100) + '%', -hl]);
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
    const rl = tacRelayOK(B, p.u);
    if (len > TAC_HOSE + (rl ? TAC_RELAY_HOSE : 0)) continue;
    const pf = tacPf(len, Math.max(0, f - B.bf), 0, rl);
    if (!best || pf > best.pf) best = { src: 'pump', u: p.u, len, pf, ent: e };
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
  const want = tacOutWant(B, q);
  if (want) {
    // 走到一半改了方向：重新起步；方向沒變就接著走
    q.wkS = q.wkTo === want ? (q.wkS || 0) + dt : dt;
    q.wkTo = want;
    q.mt = 0;
    if (q.wkS >= tacWalk(q.side, want)) {
      q.wkS = 0;
      q.side = want;
    }
    return q.task !== 'idle'; // 走回車旁的路上照樣可以換瓶、休息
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
      if (n.edge.includes(s)) add += (x.h - 0.5) * (tacSteelOpen(B, x.f) ? TAC_STEEL_EXP : x.v ? 2 : 1);
    }
    const cov = B.sq
      .filter((q) => q.task === 'cover' && q.cside === s && q.line && !q.tmv)
      .reduce((a, q) => a + q.pf * (tacNzOf(inc, B, q) === 'fog' ? 1 : 0.8), 0);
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
      repLose(6, '延燒鄰棟', inc);
      inc.pay = Math.round(inc.pay * 0.85);
      radio(inc, '受理', '火勢延燒至' + TAC_SDN[s] + '側鄰棟（評鑑 -6），請加強防護並注意鄰棟住戶疏散。');
      tacEvt(inc, B, 'danger', '延燒至' + TAC_SDN[s] + '側鄰棟', 1);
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
  ramp: '空側閘門',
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
    const lkP =
      y === 'apron' || y === 'ramp'
        ? 0
        : y === 'waste' || y === 'fill' || y === 'cargo'
          ? 0.35
          : y === 'rail'
            ? 0.4
            : 0.25;
    for (const s of roads) {
      const base = B.ents.find((e) => e.side === s);
      const c = base ? base.c : L.ent[s];
      if (c === undefined) continue;
      const n = L.N[c],
        canLock = y === 'waste' || y === 'fill' || y === 'cargo' || s !== B.arr;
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
/** 受理時不是火警、現場後來燒起來（車禍的事故車、迫降的油池…）：從這時起和火警一樣要接水源，也看得到「水源」面板 @param {any} inc @param {any} B */
function tacWetStep(inc, B) {
  if (incWet(inc) || inc.train || B.psych || !B.cells.some((/** @type {any} */ x) => x.h > 0.05)) return;
  // 受理時沒有挑水源，這時補挑；派遣編組不跟著改
  const nd = inc.need;
  inc.need = [];
  incWater(inc, inc.bigOK !== false);
  inc.need = nd;
  inc.wet = 1;
  if (!B.hyd) tacHydPlace(inc, B);
  radio(
    inc,
    '指揮官',
    incNoHyd(inc)
      ? '現場起火！幫浦車先用水箱的水壓制；國道上沒有消防栓，請加派水庫車。'
      : inc.shuttle
        ? '現場起火！附近沒有水源，路窄水庫車進不來，幫浦車輪流往返補水。'
        : inc.tender
          ? '現場起火！幫浦車先用水箱的水壓制；附近沒有消防栓，請加派水庫車。'
          : '現場起火！幫浦車先用水箱的水壓制，同時找水源接水。',
  );
}
