// 車禍救助：道路帶狀場面
// 救援、醫療、油料外洩照舊使用邏輯格（B.cells）；這裡另外維護一條沿行車方向的道路模型 B.traf.rd：
// 封閉車道（範本）、每台車停在道路上的哪裡（上游為正、下游為負，單位公尺），
// 由此推算屏障車、預警距離與二次事故風險，以及救護車裝載與離場的快慢。
// 指揮官（玩家）負責停車與封路；沒有拖曳的車由現場指揮依範本自動配置。
'use strict';

/** 邏輯格一個單位約幾公尺（遊覽車 1.9 單位 ≈ 12 m） */
const TAC_RD_M = 6;
/** 速限（km/h） */
const TAC_RD_VLIM = { city: 50, mtn: 60, fwy: 100, viaduct: 100 };
/** 所需預警長度（m，夜間 ×1.5）：只用來算風險，畫面不顯示 */
const TAC_RD_NEED = { city: 50, mtn: 80, fwy: 300, viaduct: 300 };
/** 沒有任何防護時，每名在車道上作業的人員每秒被後方來車撞到的機率 */
const TAC_RD_BASE = { city: 0.0009, mtn: 0.0012, fwy: 0.0018, viaduct: 0.002 };
/** 來車方向（上游）固定在東側：版面的路肩畫在北側，臺灣靠右行駛，車流往西路肩才會在右手邊 */
const TAC_RD_UP = 'e';
/** 拖吊車比第一批救災車輛先到的機率（%） */
const TAC_RD_EARLYP = 25;
/** 封路範本 */
const TAC_RD_TPL = { one: '單車道封閉', two: '雙車道加路肩', full: '全線封閉', contra: '借用對向車道' };
/** 屏障車與導引車的優先順序：先用救援用不到的大型車 */
const TAC_RD_BIG = ['61', '21', '31', '11', '57', '16', '75', '51', '機'];
/** 範本的導引車位置（作業區上游端起算，m）；高速道路不夠，要指揮官自己往上游拉 */
const TAC_RD_TPLW = 60;
/** 防護係數：屏障車（斜停較好）、預警（依涵蓋長度）、警方交管 */
const TAC_RD_PBLK = 0.9,
  TAC_RD_PBLKA = 0.95,
  TAC_RD_PWARN = 0.7,
  TAC_RD_PPOL = 0.5;

/**
 * 道路種類：以戰略層案類為準（國道案類一定是國道），其他依戰術版面（市區、山區、高架）
 * @param {Incident} inc @param {TacticalState} [B]
 * @returns {'city'|'mtn'|'fwy'|'viaduct'}
 */
function mvcRoadKind(inc, B) {
  const v = (B && B.L && B.L.var) || '';
  if (KIND[inc.k] && KIND[inc.k].z === 'hiway') return /v/.test(v) ? 'viaduct' : 'fwy';
  if (v === 'city') return 'city';
  if (v === 'mtn') return 'mtn';
  return /^[23]/.test(v) ? (/v/.test(v) ? 'viaduct' : 'fwy') : 'city';
}
/** 夜間（18:00～06:00） */
const tacRdNight = () => {
  const h = civHourNow();
  return h < 6 || h >= 18;
};
/** 依時段的車流量倍率 */
function tacRdFlow() {
  const h = civHourNow();
  return h < 6 ? 0.4 : (h >= 7 && h < 9) || (h >= 17 && h < 19) ? 1.3 : 1;
}

/** 道路版面：車禍與國道火燒車的分車道版面（2／3／2v／3v、city、mtn），以及市區、工業區道路與巷弄（單一路面） */
const TAC_RD_STREET = { street: 1, ind: 1, alley: 1 };
/** 會成為事故車（畫在道路上、要拖吊）的節點種類 */
const TAC_RD_VK = /^(car|cab|bus|cargo|scoot|tankr)$/;

/**
 * 道路幾何與事故車：分車道版面依車道列換算；單一路面（市區道路等）本向 1 車道、路邊停車格當路肩
 * @param {Incident} inc @param {TacticalState} B
 * @returns {{ln:number, opp:number, shd:number, wk:number[], wv:Array<{c:number,l:number}>}}
 */
function tacRdLayout(inc, B) {
  const L = B.L,
    N = L.N,
    sc = B.sc && B.sc.k;
  if (TAC_RD_STREET[L.var]) {
    // 單一路面：車道節點的上下界；事故車在路面上為 0，在路邊停車格為路肩（-1）
    const ln = N.filter((n) => n.lane && !n.walk && !n.shd);
    const ya = Math.min(...ln.map((n) => n.gy)),
      yb = Math.max(...ln.map((n) => n.gy + n.gh));
    const o = B.oc !== undefined ? N[B.oc] : null;
    const wv = [];
    if (o && TAC_RD_VK.test(o.kind))
      N.forEach((n, i) => {
        if (n === o || (o.vid !== undefined && n.vid === o.vid)) {
          const cy = n.gy + n.gh / 2;
          wv.push({ c: i, l: cy >= ya && cy <= yb ? 0 : -1 });
        }
      });
    return { ln: 1, opp: L.var === 'alley' ? 0 : 1, shd: 1, wk: [0], wv };
  }
  const y1 = L.var === 'city' ? 0.7 : 0.5;
  // 車禍：所有事故車；國道火燒車：只有起火的聯結車（內側車道的是受阻車輛）
  const o = B.oc !== undefined ? N[B.oc] : null,
    vid = sc === 'truck' && o ? o.vid : undefined;
  const wk = new Set(),
    wv = [];
  let ln = 0;
  N.forEach((n, i) => {
    if (!/^(car|cab|bus|cargo)$/.test(n.kind) || n.gy === undefined) return;
    if (sc !== 'mvc' && (vid === undefined || n.vid !== vid)) return;
    const r = Math.floor((n.gy - y1) / 0.8 + 0.01);
    if (r >= 0 && r < 3) {
      wk.add(r);
      ln = Math.max(ln, r + 1);
      wv.push({ c: i, l: r });
    }
  });
  const rows = L.var === '3' || L.var === '3v' ? 3 : 2;
  ln = Math.max(ln, rows);
  if (!wk.size) wk.add(0);
  const k = mvcRoadKind(inc, B);
  return {
    ln,
    opp: k === 'city' ? 2 : 0,
    shd: k === 'fwy' || k === 'viaduct' ? 1 : 0,
    wk: Array.from(wk).sort((a, b) => a - b),
    wv,
  };
}

/**
 * 建立道路模型（車禍場景初始化時呼叫，B.traf 已決定上游方向）
 * @param {Incident} inc @param {TacticalState} B
 */
function tacRoadInit(inc, B) {
  const k = mvcRoadKind(inc, B),
    L = B.L,
    G = tacRdLayout(inc, B);
  const rd = {
    k,
    ln: G.ln,
    opp: G.opp,
    shd: G.shd,
    Z: Math.round((L.GW * TAC_RD_M) / 2),
    wk: G.wk,
    wv: G.wv,
    shdN: TAC_RD_STREET[L.var] ? '路邊停車格' : '路肩',
    tpl: '',
    cl: /** @type {number[]} */ ([]),
    pos: /** @type {Record<string, TacRoadPos>} */ ({}),
    risk: null,
    hit: 0,
    // 種子混入地圖種子、案件位置與發生時間：同一局第 N 件案子不會每次都抽到一樣的結果（不動全域亂數）
    sd:
      (Math.imul(inc.id, 2654435761) ^
        Math.imul(S.seed | 0, 1664525) ^
        Math.imul(Math.round(((inc.x || 0) + (inc.y || 0) * 7) * 97 + (inc.t0 || 0) * 13), 2246822519)) |
      0,
  };
  // 業者自己聽到消息或剛好在附近：有時候拖吊車比消防車先到，在下游等
  if (B.sc && B.sc.k === 'mvc' && !inc.train && inc.k !== 'kidcar' && (rd.sd >>> 9) % 100 < TAC_RD_EARLYP) rd.early = 1;
  B.traf.rd = rd;
  tacRdFwbInit(inc, B);
  tacRoadTpl(B, k === 'city' ? (rd.wk.length < rd.ln ? 'one' : 'full') : k === 'mtn' ? 'full' : 'two', 1);
  return rd;
}

/** 事故車清單（舊存檔沒有 rd.wv：當時只有車禍場景，全部車輛節點都是事故車） @param {TacticalState} B */
function tacRdWv(B) {
  const rd = B.traf.rd;
  if (rd.wv) return rd.wv;
  const y1 = B.L.var === 'city' ? 0.7 : 0.5,
    wv = [];
  B.L.N.forEach((n, i) => {
    if (!/^(car|cab|bus|cargo)$/.test(n.kind) || n.gy === undefined) return;
    const l = Math.floor((n.gy - y1) / 0.8 + 0.01);
    if (l >= 0 && l < rd.ln) wv.push({ c: i, l });
  });
  return (rd.wv = wv);
}

/**
 * 其他有馬路的場景（汽機車火警、國道火燒車、槽車、變電箱、電線掉落、路樹倒塌、路上酒醉等）也掛道路模型。
 * 在場景初始化最後呼叫；不抽場景亂數（上游方向沿用 B.traf）。
 * @param {Incident} inc @param {TacticalState} B
 */
function tacRoadAttach(inc, B) {
  if (B.traf && B.traf.rd) return;
  const V = B.L && B.L.var;
  if (!V || !(TAC_RD_STREET[V] || /^[23]v?$/.test(V))) return;
  if (!B.traf) B.traf = { up: TAC_RD_UP };
  tacRoadInit(inc, B);
}
/** 所需預警長度（m） @param {TacRoad} rd */
const tacRdNeed = (rd) => TAC_RD_NEED[rd.k] * (tacRdNight() ? 1.5 : 1);

/**
 * 套用封路範本：決定封閉哪些車道（-1 為路肩）
 * @param {TacticalState} B @param {string} t @param {number} [quiet]
 * @returns {string} 不能套用的原因
 */
function tacRoadTpl(B, t, quiet) {
  const rd = B.traf && B.traf.rd;
  if (!rd || !TAC_RD_TPL[t]) return '沒有這個範本';
  if (t === 'contra' && !rd.opp) return '這條路沒有可借用的對向車道';
  const all = Array.from({ length: rd.ln }, (_, i) => i),
    wk = rd.wk.length ? rd.wk : [0];
  let cl;
  if (t === 'one') {
    cl = wk.slice();
    // 油壓破壞器材：救助車要停作業區旁拉動力管，多封一個車道
    if (rd.hyd) {
      const lo = Math.min(...cl),
        hi = Math.max(...cl);
      if (hi + 1 < rd.ln) cl.push(hi + 1);
      else if (lo > 0) cl.push(lo - 1);
    }
  } else if (t === 'two') {
    cl = wk.slice();
    const lo = Math.min(...cl);
    if (lo > 0) cl.push(lo - 1);
    else if (Math.max(...cl) + 1 < rd.ln) cl.push(Math.max(...cl) + 1);
  } else cl = all;
  if (rd.shd) cl.push(-1);
  rd.shT = 0;
  rd.op = null;
  rd.tpl = t;
  // 封閉車道要連續：事故車分在兩側車道時，中間那道也一起封
  const tr = cl.filter((l) => l >= 0);
  for (let l = Math.min(...tr); l <= Math.max(...tr); l++) cl.push(l);
  rd.cl = Array.from(new Set(cl)).sort((a, b) => a - b);
  if (!quiet)
    msg =
      '封路範本：' +
      TAC_RD_TPL[t] +
      (t !== 'full' && rd.cl.filter((x) => x >= 0).length >= rd.ln
        ? '（' + (rd.hyd && t === 'one' ? '油壓器材多封一道，' : '') + '本向全部封閉）'
        : '');
  return '';
}
/** 車道是否封閉 @param {TacRoad} rd @param {number} l */
const tacRdClosed = (rd, l) => rd.cl.includes(l);
/** 本向車道是否全部封閉（後到車輛要繞道或等候） @param {TacRoad} rd */
const tacRdAllClosed = (rd) => rd.cl.filter((x) => x >= 0).length >= rd.ln && rd.tpl !== 'contra';

/** 現場作業中、要停在道路上的車（不含已離場的救護車） @param {Incident} inc */
function tacRdUnits(inc) {
  return onScene(inc)
    .filter((u) => u.st === 'work' && CODE[u.code])
    .sort((a, b) => (a.at || 0) - (b.at || 0) || a.id - b.id);
}
/** 某台車在道路上的角色（依位置判斷） @param {TacRoad} rd @param {TacRoadPos} p */
function tacRdRole(rd, p) {
  if (!p) return '';
  if (p.x > rd.Z + 80) return 'warn';
  if (p.x > rd.Z + 4) return 'blk';
  if (p.x >= -rd.Z) return 'work';
  return 'down';
}

/**
 * 依範本自動配置沒有被玩家拖曳過的車：屏障車（作業區上游約 18 m、斜停）、導引車（範本距離）、
 * 救助車與指揮車在作業區旁、救護車在下游車頭朝外。屏障車在邏輯格也移到上游那一側。
 * @param {Incident} inc @param {TacticalState} B
 */
function tacRoadAuto(inc, B) {
  const rd = B.traf.rd,
    us = tacRdUnits(inc),
    man = (u) => rd.pos[u.id] && rd.pos[u.id].man,
    // 正在開放的車道不再停車
    clN = rd.cl.filter((l) => l >= 0 && !(rd.op && rd.op.l === l)),
    near = rd.wk.find((l) => clN.includes(l)) ?? clN[0] ?? rd.wk[0],
    out = rd.cl.includes(-1) ? -1 : clN.length ? clN[0] : near,
    // 剛清空的車道等著開放，不要再把車開進去
    side = rd.rec || (rd.wx && rd.wx.some((w) => w.st > 1)) ? undefined : clN.find((l) => !rd.wk.includes(l));
  // 車道都開放了：我方車輛撤到路外，只留指揮官自己停在路肩的車
  if (rd.wx && !clN.length && !rd.wk.length) {
    for (const k in rd.pos) if (!rd.pos[k].man || rd.pos[k].ln >= 0) delete rd.pos[k];
    return;
  }
  const hasRole = (r) => us.some((u) => man(u) && tacRdRole(rd, rd.pos[u.id]) === r && TAC_RD_BIG.includes(u.code));
  const pick = (skip) => {
    for (const c of TAC_RD_BIG) {
      const u = us.find((v) => v.code === c && !man(v) && !skip.includes(v));
      if (u) return u;
    }
    return null;
  };
  const taken = [];
  const blk = rd.noBlk || rd.tma === 2 || hasRole('blk') ? null : pick(taken);
  if (blk) {
    taken.push(blk);
    rd.pos[blk.id] = { x: rd.Z + 18, ln: near, a: 20 };
    const q = B.sq.find((s) => s.u === blk.id && (s.ty === 'pump' || s.ty === 'ladder'));
    if (q && q.tside !== B.traf.up && !q.tmv) tacTruck(inc, B, q, B.traf.up, 1);
  }
  // 導引車：還有空的大型車才派（至少要留一台幫浦車在作業區）
  const pumps = us.filter((u) => CODE[u.code].cap && u.code !== '61').length;
  const warn = rd.noBlk || hasRole('warn') || pumps < 3 ? null : pick(taken);
  if (warn) {
    taken.push(warn);
    rd.pos[warn.id] = { x: rd.Z + TAC_RD_TPLW, ln: out, a: 0 };
  }
  let iw = 0,
    id = 0;
  // 已經停在下游、位置還可以用的車不必因為別人離開就往前遞補
  const keep = (u) => {
    const p = rd.pos[u.id];
    if (!p || p.a || p.x >= -rd.Z - 8 || p.x < -rd.Z - 140) return false;
    return p.ln < 0 ? rd.cl.includes(-1) : clN.includes(p.ln);
  };
  for (const u of us) {
    if (man(u) || taken.includes(u)) continue;
    if (isAmb(u) && keep(u)) {
      id++;
      continue;
    }
    if (isAmb(u)) {
      // 救護車：下游、車頭朝外（免倒車）
      rd.pos[u.id] = { x: -rd.Z - 14 - 13 * id++, ln: near, a: 0 };
    } else if (u.code === '41') rd.pos[u.id] = { x: rd.Z + 6, ln: out, a: 0 };
    else if (!rd.hyd && rd.shd && !rd.shT && B.sq.some((q) => q.u === u.id && (q.ty === 'resc' || q.usar))) {
      // 電池式破壞器材：救助車不必拉動力管，停路肩就好，不多佔車道
      rd.pos[u.id] = { x: rd.Z - 4 - 11 * iw++, ln: -1, a: 0 };
    } else {
      // 其他車停在作業區旁的封閉車道或路肩；放不下就排到下游
      const x = rd.Z - 6 - 11 * iw++;
      rd.pos[u.id] =
        x > -rd.Z ? { x, ln: side !== undefined ? side : out, a: 0 } : { x: -rd.Z - 14 - 13 * id++, ln: out, a: 0 };
    }
  }
  tacRdSpread(B, us, man);
  for (const k in rd.pos) if (!us.some((u) => String(u.id) === k)) delete rd.pos[k];
}

/** 同一車道上前後車的最小間隔（m） */
const TAC_RD_GAP = 2;
/** 車長（m） @param {Unit} u */
const tacRdLen = (u) => tacVehDim(u.code, 1, 0, u, true)[0];
/** 事故車撞停的位置（m，上游為正）與半長 @param {TacticalState} B @param {{c:number,l:number}} w */
function tacRdWreckBase(B, w) {
  const n = B.L.N[w.c],
    gx = n.gx + n.gw / 2 - B.L.GW / 2;
  return { x: (B.traf.up === 'w' ? -gx : gx) * TAC_RD_M, h: (n.gw * TAC_RD_M) / 2, ln: w.l };
}
/** 事故車現在的位置：移到路肩後改算路肩的停放位置 @param {TacticalState} B @param {{c:number,l:number}} w */
function tacRdWreckM(B, w) {
  const m = tacRdWreckBase(B, w),
    o = tacRdWxOf(B, w.c);
  if (o && o.st === 2 && o.sx !== undefined) {
    m.x += o.sx - o.x;
    m.ln = -1;
  }
  return m;
}
/** 作業中的拖吊車位置：各停在正在移走的事故車前方（下游） @param {TacticalState} B */
function tacRdTowPos(B) {
  return tacRdWx(B)
    .filter((w) => w.st === 1)
    .map((w) => ({ x: w.a - TAC_RD_GAP - 5.5, ln: w.l, h: 5.5, w }));
}
/**
 * 警方（國道警察或轄區警車）停車位置：預警端再往上游 18 m 的路肩或封閉車道；
 * 同一車道那一段有我方車輛（導引車常停在預警端）就往上游讓開
 * @param {Incident} inc @param {TacticalState} B @param {number} warnX
 */
function tacRdPolPos(inc, B, warnX) {
  const rd = B.traf.rd,
    clT = rd.cl.filter((l) => l >= 0),
    ln = rd.shd && !rd.shT ? -1 : clT.length ? clT[0] : 0,
    h = 2.5;
  let x = warnX + 18;
  const us = tacRdUnits(inc);
  for (let n = 0; n < 8; n++) {
    const hit = us.find((u) => {
      const q = rd.pos[u.id];
      if (!q || q.ln !== ln) return false;
      const k = tacRdLen(u) / 2;
      return x - h < q.x + k + TAC_RD_GAP && x + h > q.x - k - TAC_RD_GAP;
    });
    if (!hit) break;
    x = rd.pos[hit.id].x + tacRdLen(hit) / 2 + TAC_RD_GAP + h;
  }
  return { x: Math.round(x * 10) / 10, ln, h };
}
/** 道路上不能停車的地方：事故車、防撞緩衝車、作業中的拖吊車 @param {TacticalState} B */
function tacRdObst(B) {
  const rd = B.traf.rd,
    o = /** @type {{x:number, h:number, ln:number}[]} */ ([]);
  for (const w of tacRdWv(B)) if (tacRdWxOf(B, w.c).st < 3) o.push(tacRdWreckM(B, w));
  // 正要移到路肩的事故車：先把位置留好
  for (const w of tacRdWx(B)) if (w.st === 1 && w.sx !== undefined) o.push({ x: w.sx, h: w.h, ln: -1 });
  if (rd.tma === 2 && rd.tmaP) o.push({ x: rd.tmaP.x, h: 4.5, ln: rd.tmaP.ln });
  for (const t of tacRdTowPos(B)) o.push({ x: t.x, h: t.h, ln: t.ln });
  return o;
}
/**
 * 自動配置的車不重疊：同一車道依車長排開，避開事故車、防撞車、拖吊車與玩家拖過的車；
 * 作業區上游的車往上游讓，其餘往下游讓
 * @param {TacticalState} B @param {Unit[]} us @param {(u:Unit)=>any} man
 */
function tacRdSpread(B, us, man) {
  const rd = B.traf.rd,
    occ = /** @type {Record<string, number[][]>} */ ({});
  const add = (l, a, b) => (occ[l] || (occ[l] = [])).push([a, b]);
  const hit = (l, a, b) => (occ[l] || []).find(([c, d]) => a < d + TAC_RD_GAP && b > c - TAC_RD_GAP);
  for (const o of tacRdObst(B)) add(o.ln, o.x - o.h, o.x + o.h);
  for (const u of us)
    if (man(u) && rd.pos[u.id]) {
      const p = rd.pos[u.id],
        h = tacRdLen(u) / 2;
      add(p.ln, p.x - h, p.x + h);
    }
  for (const u of us) {
    const p = rd.pos[u.id];
    if (!p || man(u)) continue;
    const h = tacRdLen(u) / 2,
      dir = p.x > rd.Z ? 1 : -1;
    let o,
      n = 0;
    while ((o = hit(p.ln, p.x - h, p.x + h)) && n++ < 60) p.x = dir > 0 ? o[1] + TAC_RD_GAP + h : o[0] - TAC_RD_GAP - h;
    p.x = Math.round(p.x * 10) / 10;
    add(p.ln, p.x - h, p.x + h);
  }
}

/**
 * 二次事故風險：防護係數 P＝1 −（1 − 屏障）（1 − 預警）（1 − 警方交管）
 * @param {Incident} inc @param {TacticalState} B
 */
function tacRoadRisk(inc, B) {
  const rd = B.traf.rd,
    us = tacRdUnits(inc),
    need = tacRdNeed(rd);
  let blkU = null,
    blkF = 0,
    warnX = rd.Z,
    openN = 0;
  for (const u of us) {
    const p = tacRdAt(rd, u.id);
    if (!p || p.mv) continue; // 還在移車：不能當屏障或預警
    const q = B.sq.find((s) => s.u === u.id && (s.ty === 'pump' || s.ty === 'ladder'));
    const inLane = tacRdClosed(rd, p.ln) || rd.wk.includes(p.ln);
    if (!inLane && p.ln >= 0 && Math.abs(p.x) < rd.Z + 40) openN++; // 停在沒封閉的車道上，下車人員暴露
    if (q && q.tmv) continue;
    // 屏障車要停在車道上（路肩上的車擋不到作業車道）
    if (TAC_RD_BIG.includes(u.code) && p.x > rd.Z + 4 && p.x <= rd.Z + 80 && inLane && p.ln >= 0) {
      const f = Math.abs(p.a || 0) >= 10 ? TAC_RD_PBLKA : TAC_RD_PBLK;
      if (f > blkF) {
        blkF = f;
        blkU = u;
      }
    }
    if (p.x > rd.Z && (tacRdClosed(rd, p.ln) || p.ln < 0) && !isAmb(u)) warnX = Math.max(warnX, p.x);
  }
  // 高公局防撞緩衝車：在作業區上游的封閉車道就是最好的屏障
  const tp = rd.tma === 2 ? tacRdAt(rd, 'tma') : null,
    tma = !!tp && !tp.mv && tp.x > rd.Z && (tacRdClosed(rd, tp.ln) || rd.wk.includes(tp.ln));
  if (tp && tma) {
    blkF = Math.max(blkF, TAC_RD_PTMA);
    warnX = Math.max(warnX, tp.x);
  }
  // 交通錐：屏障車後方約 20 m；有導引車就一路佈到導引車
  if (blkU) warnX = Math.max(warnX, tacRdAt(rd, blkU.id).x + 20);
  if (tp && tma) warnX = Math.max(warnX, tp.x + 20);
  // 回堵時車尾也要預警：沒有警方在車尾疏導，所需長度隨排隊長度往上游延伸
  const needQ = need + (inc.pol === POL_ST.here ? 0 : 0.5 * Math.min(rd.qL || 0, 800));
  const cov = Math.max(0, Math.min(1, (warnX - rd.Z) / needQ + (rd.cms ? 0.35 : 0))),
    warnF = TAC_RD_PWARN * cov,
    polF = inc.pol === POL_ST.here ? TAC_RD_PPOL : 0,
    P = 1 - (1 - blkF) * (1 - warnF) * (1 - polF),
    // 在車道上、或在車道內的事故車旁作業的小組都算；拖吊人員也要防護
    ex = B.sq.filter((q) => tacIn(q) && !q.down && B.L.N[q.c] && tacRdNodeLn(B, B.L.N[q.c]) >= 0),
    towN = rd.towX > 0 ? 0 : tacRdWx(B).filter((w) => w.st === 1 && w.l >= 0).length,
    n = ex.length + towN + openN,
    adj = tacRdAdjOpen(rd),
    p1 = TAC_RD_BASE[rd.k] * tacRdFlow() * (tacRdNight() ? 1.4 : 1) * (1 + 0.6 * adj) * (1 - P),
    pTot = n ? 1 - Math.pow(1 - p1, n) : 0;
  return {
    P,
    p1,
    pTot,
    n,
    ex,
    blkU,
    cov,
    warnX,
    pol: polF > 0,
    openN,
    towN,
    tma,
    adj,
    lv: n && (P < 0.5 || pTot > 0.002) ? 2 : pTot > 0.0008 ? 1 : 0,
  };
}

/**
 * 道路模型自己的亂數（存在 rd.sd，可存檔）：不動全域 rng，戰術場面開不開道路模型都不會改變其他案件與戰略層的結果
 * @param {TacRoad} rd
 */
function tacRdRng(rd) {
  let t = (rd.sd = ((rd.sd || 1) + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * 每秒：自動配置、風險、後方來車撞入（每秒固定抽一次道路模型自己的亂數，讓戰術測試穩定）
 * @param {Incident} inc @param {TacticalState} B
 */
function tacRoadStep(inc, B) {
  const T = B.traf,
    rd = T.rd;
  tacRoadOpsStep(inc, B);
  tacRoadAuto(inc, B);
  tacRdMoveStep(inc, B, 1);
  const R = tacRoadRisk(inc, B);
  // 存檔只留數值（不放車輛與小組物件）
  rd.risk = {
    P: R.P,
    pTot: R.pTot,
    n: R.n,
    blk: R.blkU ? R.blkU.id : null,
    cov: R.cov,
    warnX: R.warnX,
    pol: R.pol,
    openN: R.openN,
    tma: R.tma ? 1 : 0,
    lv: R.lv,
  };
  T.blk = R.blkU || R.tma ? 1 : 0;
  T.ok = R.pol ? 1 : 0;
  const r = tacRdRng(rd);
  if (R.n && R.P < 0.5 && !T.w) {
    T.w = 1;
    radio(
      inc,
      '安全官',
      !R.blkU
        ? '車道上有人員作業，上游（' + TAC_SDN[T.up] + '側）沒有屏障車，請在作業區上游斜停大型車阻擋！'
        : '屏障車已就位，但預警距離不夠，後方來車可能來不及減速，請把導引車往上游拉或請警方交管。',
    );
  }
  if (R.openN && !T.wo) {
    T.wo = 1;
    radio(inc, '安全官', '有車輛停在沒有封閉的車道上，人員上下車很危險，請移到封閉車道或路肩。');
  }
  // 徵兆後補好屏障，或人都退到路肩，就不會撞上
  if (T.nm) tacRoadHit(inc, B, tacNearMissStep(inc, B, 1, R.P >= 0.5 ? [] : R.ex));
  if (!(R.ex.length || R.towN) || r >= R.pTot) return;
  const i = Math.floor((r / R.pTot) * R.n);
  if (i >= R.ex.length && i < R.ex.length + R.towN) {
    // 擦撞拖吊作業區：沒有足夠防護才會撞到，停工重新佈設
    if (R.P >= 0.5) return;
    rd.towX = TAC_RR_HITW;
    rd.towH = (rd.towH || 0) + 1;
    (B.viol || (B.viol = {})).traf = 1;
    radio(inc, '安全官', '後方來車擦撞拖吊作業區，沒有人受傷；拖吊先停工，重新佈設警戒。');
    tacEvt(inc, B, 'warn', '後方來車擦撞拖吊作業區');
    return;
  }
  const q = R.ex[Math.min(R.ex.length - 1, i)];
  if (!q) return; // 撞到的是停在開放車道旁的人員：以示警為主，下一秒再判定
  tacNearMiss(inc, B, q.u);
}

/** 後方來車撞入作業區 @param {Incident} inc @param {TacticalState} B @param {Squad|null} q */
function tacRoadHit(inc, B, q) {
  if (!q) return;
  const hm = tacHelmetDmgMult(q),
    rd = B.traf.rd;
  q.hp -= 0.45 * hm;
  if (rd) rd.hit = (rd.hit || 0) + 1;
  radio(inc, '安全官', '後方來車衝入作業區，撞及 ' + q.cs + (hm < 1 ? '（頭盔緩衝頭部衝擊）' : '') + '！');
  tacEvt(inc, B, 'danger', '後方來車撞入（' + q.cs + '）', 1);
  B.viol.traf = 1;
  if (q.hp < 0.3) tacDown(inc, B, q, '遭後方來車撞擊');
}

/**
 * 救護車裝載與離場倍率：停在下游車頭朝外最快；停在作業區內要繞過救援動線；停在上游要倒車穿過作業區
 * @param {TacticalState} B @param {Unit} u
 */
function tacRoadLoadM(B, u) {
  const rd = B && B.traf && B.traf.rd,
    p = rd && tacRdAt(rd, u.id);
  if (!p) return 1;
  return p.x < -rd.Z ? 1 : p.x <= rd.Z ? 1.25 : 1.6;
}

/** 玩家拖曳後放下車輛 @param {Incident} inc @param {TacticalState} B @param {Unit} u @param {number} x @param {number} ln */
function tacRoadPlace(inc, B, u, x, ln) {
  const rd = B.traf.rd,
    lo = rd.shd ? -1 : 0,
    p0 = rd.pos[u.id];
  const p = {
    x: Math.round(Math.max(-rd.Z - 200, Math.min(600, x))),
    ln: Math.max(lo, Math.min(rd.ln + rd.opp - 1, ln)),
    a: p0 ? p0.a : 0,
    man: 1,
  };
  // 不能疊在事故車、拖吊車上：推到比較近的那一側
  const h = tacRdLen(u) / 2 + TAC_RD_GAP;
  for (let n = 0; n < 12; n++) {
    const o = tacRdObst(B).find((o) => o.ln === p.ln && p.x - h < o.x + o.h - 0.1 && p.x + h > o.x - o.h + 0.1);
    if (!o) break;
    p.x = Math.round((n > 5 || p.x < o.x ? o.x - o.h - h : o.x + o.h + h) * 10) / 10;
  }
  rd.pos[u.id] = p;
  // 拉到上游當屏障的大型車，邏輯格上也移到上游那一側
  const q = B.sq.find((s) => s.u === u.id && (s.ty === 'pump' || s.ty === 'ladder'));
  if (q && tacRdRole(rd, p) === 'blk' && q.tside !== B.traf.up) tacTruck(inc, B, q, B.traf.up, 1);
  B.traf.w = 0;
  B.traf.wo = 0;
}
/** 切換斜停 @param {TacticalState} B @param {Unit} u */
function tacRoadAngle(B, u) {
  const rd = B.traf.rd,
    p = rd.pos[u.id];
  if (!p) return;
  p.a = p.a ? 0 : 20;
  p.man = 1;
}
/** 全部交回自動配置 @param {TacticalState} B */
function tacRoadReset(B) {
  const rd = B.traf.rd;
  for (const k in rd.pos) delete rd.pos[k].man;
  rd.noBlk = 0;
}
