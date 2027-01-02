// 車禍救助：道路帶狀場面
// 救援、醫療、油料外洩照舊使用邏輯格（B.cells）；這裡另外維護一條沿行車方向的道路模型 B.traf.rd：
// 封閉車道（範本）、每台車停在道路上的哪裡（上游為正、下游為負，單位公尺），
// 由此推算屏障車、預警距離與二次事故風險，以及救護車裝載與離場的快慢。
// 指揮官（玩家）負責停車與封路；沒有拖曳的車由現場指揮依範本自動配置。
// 接續檔：tac-road-risk.js（路上的障礙、追撞風險、每步更新與移車）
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
  if (B && B.T && B.T.yard === 'tunnel') return 'mtn';
  if (KIND[inc.k] && KIND[inc.k].z === 'hiway') return /v/.test(v) ? 'viaduct' : 'fwy';
  if (v === 'city') return 'city';
  if (v === 'mtn' || v === 'slide') return 'mtn';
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
/** @type {Record<string, number>} */
const TAC_RD_STREET = { street: 1, ind: 1, alley: 1, slide: 1, sink: 1 };
/** 會成為事故車（畫在道路上、要拖吊）的節點種類 */
const TAC_RD_VK = /^(car|cab|bus|cargo|scoot|tankr|garb)$/;

/**
 * 道路幾何與事故車：分車道版面依車道列換算；單一路面（市區道路等）本向 1 車道、路邊停車格當路肩
 * @param {Incident} inc @param {TacticalState} B
 * @returns {{ln:number, opp:number, shd:number, wk:number[], wv:Array<{c:number,l:number}>}}
 */
function tacRdLayout(inc, B) {
  const L = B.L,
    N = L.N,
    sc = B.sc && B.sc.k;
  if (tacRsStN(B) > 5) return tacRsYdLayout(tacRsStN(B));
  if (TAC_RD_STREET[L.var || '']) {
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
  /** @type {TacRoad} */
  const rd = {
    k,
    ln: G.ln,
    opp: G.opp,
    shd: G.shd,
    Z: Math.round((L.GW * TAC_RD_M) / 2),
    wk: G.wk,
    wv: G.wv,
    shdN: TAC_RD_STREET[L.var || ''] && !(tacRsStN(B) > 3) ? '路邊停車格' : '路肩',
    tpl: '',
    cl: /** @type {number[]} */ ([]),
    pos: /** @type {Record<string, TacRoadPos>} */ ({}),
    risk: null,
    hit: 0,
    // 種子混入地圖種子、案件位置與發生時間：同一局第 N 件案子不會每次都抽到一樣的結果（不動全域亂數）
    sd:
      (Math.imul(inc.id, 2654435761) ^
        Math.imul((S.seed || 0) | 0, 1664525) ^
        Math.imul(Math.round(((inc.x || 0) + (inc.y || 0) * 7) * 97 + (inc.t0 || 0) * 13), 2246822519)) |
      0,
  };
  // 業者自己聽到消息或剛好在附近：有時候拖吊車比消防車先到，在下游等
  if (B.sc && B.sc.k === 'mvc' && !inc.train && inc.k !== 'kidcar' && (rd.sd >>> 9) % 100 < TAC_RD_EARLYP) rd.early = 1;
  if (B.traf) B.traf.rd = rd;
  if (!tacRdHas(B)) return rd;
  tacRdLook(rd);
  tacRsStInit(B, rd);
  tacRdFwbInit(inc, B);
  tacRoadTpl(B, k === 'city' ? (rd.wk.length < rd.ln ? 'one' : 'full') : k === 'mtn' ? 'full' : 'two', 1);
  return rd;
}

/** 這個現場有沒有道路模型 @param {TacticalState | undefined | null} B @returns {B is RoadBoard} */
const tacRdHas = (B) => !!(B && B.traf && B.traf.rd);
/** 事故車清單（舊存檔沒有 rd.wv：當時只有車禍場景，全部車輛節點都是事故車） @param {RoadBoard} B */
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
  if (!V || !(TAC_RD_STREET[V] || /^[23]v?$/.test(V) || tacRsStN(B) > 5)) return;
  // 巷弄只有巷口進得去大型車：巷口當作上游
  // 隧道從上游洞口進攻：現場決定的到達側就是上游
  const byArr = tacRsStN(B) === 8 || (V === 'alley' && B.sc && TAC_RS_SC[B.sc.k]);
  if (!B.traf) B.traf = { up: byArr && B.arr ? B.arr : TAC_RD_UP };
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
  if ((rd.st || 0) > 3 && t !== 'full') return '作業區橫跨整條路，只能全線封閉';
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
  // 街道的全線封閉：對向也停下來，水帶與人員才過得去
  rd.oc = rd.st && rd.opp && t === 'full' ? 1 : 0;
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
const tacRdClosed = (rd, l) => rd.cl.includes(l) || (!!rd.oc && l >= rd.ln);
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
 * @param {Incident} inc @param {RoadBoard} B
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
  if (rd.st) for (const q of B.sq) if (rd.pos[q.u]) tacRsStFree(B, q, rd.pos[q.u]);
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
  // 街道火燒車：佔消防栓的幫浦車不抽去當屏障
  const taken = rd.st ? us.filter((u) => tacRsHydS(B) !== B.traf.up && B.sq.some((q) => q.u === u.id && q.ty === 'pump' && (q.tmv > 0 ? q.tgt : q.tside) === tacRsHydS(B))) : []; // prettier-ignore
  const keepHyd = taken.slice();
  // 第一台幫浦車留在最靠近火場的位置；已經就位的屏障車不再換人
  const cap = rd.st ? us.find((u) => !man(u) && CODE[u.code].cap && !(rd.pos[u.id] && rd.pos[u.id].a)) : null;
  if (cap && !taken.includes(cap)) {
    taken.push(cap);
    keepHyd.push(cap);
  }
  const cur = rd.st && us.find((u) => !man(u) && rd.pos[u.id] && rd.pos[u.id].a);
  const blk = rd.noBlk || rd.tma === 2 || hasRole('blk') ? null : cur || pick(taken);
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
    rd.pos[warn.id] = { x: rd.Z + TAC_RD_TPLW, ln: rd.st ? near : out, a: 0 };
  }
  const rest = rd.st ? us.filter((u) => !man(u) && (keepHyd.includes(u) || !taken.includes(u))) : [];
  if (rd.st) tacRsStAuto(B, rest);
  let iw = 0,
    id = 0;
  // 已經停在下游、位置還可以用的車不必因為別人離開就往前遞補
  const keep = (u) => {
    const p = rd.pos[u.id];
    if (!p || p.a || p.x >= -rd.Z - 8 || p.x < -rd.Z - 140) return false;
    return p.ln < 0 ? rd.cl.includes(-1) : clN.includes(p.ln);
  };
  for (const u of us) {
    if (rd.st || man(u) || taken.includes(u)) continue;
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
