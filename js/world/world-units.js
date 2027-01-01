// 世界：車輛與分隊（呼號、改隸、新增車輛、大隊編組、分隊人力）、重置與路名查詢
// 接續檔：world-reset.js（世界重置、路名查詢與分隊位置分布）
'use strict';
/** 依編號找進行中的案件（已結案或沒有編號回傳 undefined） @param {number | null | undefined} id @returns {Incident | undefined} */
function findInc(id) {
  return S.inc.find((x) => x.id === id);
}
/** 依編號找車輛（義消、毒化隊等現場小組的編號是字串，找不到車） @param {number | string | null | undefined} id @returns {Unit | undefined} */
function findUnit(id) {
  return S.units.find((x) => x.id === id);
}
// 下一輛的呼號：同車種依序編號（11、12、13…），與其他車種撞號時再往後跳
function unitCsNext(si, code) {
  const st = SPOT[si],
    b = parseInt(code, 10);
  let same = S.units.filter((u) => u.si === si && u.code === code).length;
  if (st.kind === 'air' && code === '機') return '機消' + (same + 1);
  const mk = (k) =>
    st.n + (isNaN(b) ? code + (k ? String(k + 1) : '') : b + k > 99 ? code + '-' + (k + 1) : String(b + k));
  while (S.units.some((u) => u.cs === mk(same))) same++;
  return mk(same);
}
/** 獨立編制的車輛限定類別：特搜、機場、港務；一般分隊為 null @param {number} si */
function stnLim(si) {
  return { usar: 'usar', air: 'arff', port: 'port' }[stnKind(si)] || null;
}
// 名冊移撥：把待命中的車輛改隸其他分隊（呼號依新分隊重編）；回傳不能移撥的原因，可以移撥回傳 ''
// 特搜、機場、港務消防隊各自獨立編制，不與一般分隊互相移撥；車種須是目標分隊可配置的車種
/** @param {Unit} u @param {number} si */
function unitRehomeWhy(u, si) {
  if (!u || u.gone || u.ma || u.trainee || u.vol || u.temp) return '非本局常備車輛';
  if (u.hq) return '局本部車輛不移撥';
  if (u.brig) return '大隊行動指揮車隨大隊編組，不個別移撥';
  if (!(si >= 0 && si < S.nst) || !SPOT[si]) return '目標分隊尚未成立';
  if (si === u.si) return '已是該分隊車輛';
  if (u.st !== 'idle') return '車輛須在隊待命才能移撥';
  const full = stnFullWhy(si);
  if (full) return full;
  const to = SPOT[si].n,
    toLim = stnLim(si);
  if ((u.lim || null) !== toLim) return '特搜、機場、港務消防隊為獨立編制，不與一般分隊互相移撥';
  if (!econDonationStations(u.code).includes(si) && !toLim)
    return (ST_FULL[to] || to + '分隊') + '不配置' + (LB[u.code] || u.code);
  return '';
}
/** @param {Unit} u @param {number} si */
function unitRehome(u, si) {
  const why = unitRehomeWhy(u, si);
  if (why) return why;
  const from = stName(u),
    cs0 = u.cs;
  u.cs = unitCsNext(si, u.code);
  u.si = si;
  [u.x, u.y] = stnGate(si);
  u.path = [];
  reindex();
  hrDirty();
  msg = cs0 + '（' + LB[u.code] + '）由 ' + from + ' 移撥至 ' + stName(u) + '，新呼號 ' + u.cs;
  return '';
}
function addU(si, code, useTpl) {
  const st = SPOT[si],
    gate = stnGate(si);
  // 機場消防隊的機場消防車呼號為「機消1、機消2…」
  const u = /** @type {Unit} */ (
    /** @type {any} */ ({
      id: uid++,
      si,
      code,
      cs: unitCsNext(si, code),
      usar: st.kind === 'usar' ? 1 : 0,
      lim: stnLim(si),
      x: gate[0],
      y: gate[1],
      path: [],
      st: 'idle',
      inc: null,
      duty: null,
      off: 0,
      wait: 0,
      turn: 0,
      oosT: 0,
      mode: null,
      tp: false,
      crew: 0,
      res: false,
      slot: null,
      arm: null,
      parked: 0,
      ox: 0,
      oy: 0,
      hd: 0,
      tank: CODE[code].cap || 0,
      back: null,
    })
  );
  if (code === '警') u.pv = PV_KEYS[(si + S.units.filter((x) => x.si === si && x.code === '警').length) % 3]; // 警備車外型（民車加警示燈），各分隊輪流配置
  if (vehSupports(code)) vehInitUnit(u, !!useTpl, false);
  // 開局車隊由 fleetEnsure 依車號推算車齡；之後新增的車輛（採購、新分隊、受贈）為新車
  if (S.t > 0) fleetInit(u);
  S.units.push(u);
  return u;
}
// 救災救護大隊平均分配與動態新編：依一般分隊數每約 5 隊編成一個大隊，以地理分群＋人數平衡分配（各大隊所屬分隊數差不超過 1），隨新設分隊自動重算並在達門檻時成立新大隊與配置行動指揮車
const BRIG_N = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
function assignBrigades(K) {
  const reg = [];
  for (let i = 0; i < S.nst; i++) if (stnReg(SPOT[i])) reg.push(i);
  const map = {};
  if (!reg.length) {
    S.brigMap = map;
    return [];
  }
  const k = Math.max(1, Math.min(K || 1, reg.length));
  const base = Math.floor(reg.length / k),
    rem = reg.length % k;
  const caps = [];
  for (let b = 0; b < k; b++) caps.push(base + (b < rem ? 1 : 0));
  // 依地理位置（南北主軸、東西次軸）切分初始群心，使各大隊轄區連貫
  const ord = reg.slice().sort((a, b) => SPOT[a].p[1] - SPOT[b].p[1] || SPOT[a].p[0] - SPOT[b].p[0]);
  let grp = [],
    idx = 0;
  for (let b = 0; b < k; b++) {
    grp.push(ord.slice(idx, idx + caps[b]));
    idx += caps[b];
  }
  // 6 輪容量限制地理分群（最大遺憾優先），同時兼顧地理鄰近與各大隊分隊數平均
  for (let it = 0; it < 6; it++) {
    const ctr = grp.map((g) => {
      if (!g.length) return [0, 0];
      let sx = 0,
        sy = 0;
      for (const i of g) {
        sx += SPOT[i].p[0];
        sy += SPOT[i].p[1];
      }
      return [sx / g.length, sy / g.length];
    });
    /** @type {number[][]} */
    const ng = Array.from({ length: k }, () => []);
    const cand = reg.map((i) => {
      const ds = ctr
        .map((c, b) => ({ b, d: Math.hypot(SPOT[i].p[0] - c[0], SPOT[i].p[1] - c[1]) }))
        .sort((a, b) => a.d - b.d);
      return { i, ds, regret: ds.length > 1 ? ds[1].d - ds[0].d : 0 };
    });
    cand.sort((a, b) => b.regret - a.regret);
    for (const item of cand) {
      const pick = item.ds.find((o) => ng[o.b].length < caps[o.b]) || item.ds[0];
      ng[pick.b].push(item.i);
    }
    grp = ng;
  }
  // 依重心由南往北（或既有大隊編號）排序，並對每個大隊內分隊依編號排整齊
  grp.forEach((g) => g.sort((a, b) => a - b));
  grp.sort((a, b) => {
    const ay = a.reduce((s, i) => s + SPOT[i].p[1], 0) / Math.max(1, a.length);
    const by = b.reduce((s, i) => s + SPOT[i].p[1], 0) / Math.max(1, b.length);
    return by - ay;
  });
  grp.forEach((g, b) => {
    for (const i of g) map[i] = b + 1;
  });
  S.brigMap = map;
  return grp;
}
function mcvBrigades() {
  const reg = [];
  for (let i = 0; i < S.nst; i++) if (stnReg(SPOT[i])) reg.push(i);
  const want = Math.min(BRIG_N.length, Math.max(1, Math.floor((reg.length + 1) / 5)));
  const grp = assignBrigades(want);
  const mcvs = S.units.filter((u) => u.brig).sort((a, b) => (a.brig || 0) - (b.brig || 0));
  const created = [];
  const hostOf = (g, usedSi) => {
    const fb = g.find((i) => stnFac(i) === 'brig' && !usedSi.has(i)); // 有大隊部的分隊優先
    if (fb !== undefined) return fb;
    let sx = 0,
      sy = 0;
    for (const i of g) {
      sx += SPOT[i].p[0];
      sy += SPOT[i].p[1];
    }
    sx /= Math.max(1, g.length);
    sy /= Math.max(1, g.length);
    const pool = g.filter((i) => SPOT[i].kind !== 'hq' && !usedSi.has(i));
    const list = pool.length ? pool : g.filter((i) => !usedSi.has(i));
    const src = list.length ? list : g;
    return src
      .slice()
      .sort(
        (a, b) => Math.hypot(SPOT[a].p[0] - sx, SPOT[a].p[1] - sy) - Math.hypot(SPOT[b].p[0] - sx, SPOT[b].p[1] - sy),
      )[0];
  };
  const usedSi = new Set();
  // 既有大隊行動指揮車若分隊已重編，且目前在隊待命，則平滑駐點到該大隊內最靠近重心之分隊
  for (let b = 0; b < mcvs.length && b < grp.length; b++) {
    const m = mcvs[b],
      g = grp[b];
    if (!g.includes(m.si) || (stnFac(m.si) !== 'brig' && g.some((i) => stnFac(i) === 'brig'))) {
      const h = hostOf(g, usedSi);
      if (h !== undefined) {
        m.si = h;
        if (m.st === 'idle') {
          [m.x, m.y] = stnGate(h);
        }
      }
    }
    usedSi.add(m.si);
  }
  // 達門檻時自動新成立救災救護大隊並配置行動指揮車
  for (let b = mcvs.length; b < want && b < grp.length; b++) {
    const si = hostOf(grp[b], usedSi);
    if (si === undefined) break;
    usedSi.add(si);
    addU(si, '指');
    const u = S.units[S.units.length - 1];
    u.brig = b + 1;
    u.cs = BRIG_N[b] + '大指';
    created.push('第' + BRIG_N[b] + '救災救護大隊（' + u.cs + ' 駐 ' + SPOT[si].n + '分隊）');
  }
  return created;
}
// 車輛所屬分隊名稱（跨縣市支援車隊用原單位分隊）
const ST_FULL = {
  特一: '第一特搜',
  特二: '第二特搜',
  機場: '機場消防隊',
  成德: '成德分隊（局本部）',
  港務一: '港務消防隊第一分隊',
  港務二: '港務消防隊第二分隊',
};
const stName = (u) => u.stn || ST_FULL[SPOT[u.si].n] || SPOT[u.si].n;
function tpFree(si) {
  let n = 0;
  for (const u of S.units) if (u.si === si && u.res) n++;
  return S.tp[si] - n;
}
function reindex() {
  S.tick = (S.tick || 0) + 1;
  const m = new Map(),
    /** @type {Unit[][]} */
    bySt = [],
    /** @type {number[]} */
    idle = [];
  for (let i = 0; i < SPOT.length; i++) {
    bySt.push([]);
    idle.push(0);
  }
  for (const u of S.units) {
    bySt[u.si].push(u);
    if (u.st === 'idle') idle[u.si]++;
    if (u.inc != null) {
      let a = m.get(u.inc);
      if (!a) m.set(u.inc, (a = []));
      a.push(u);
    }
  }
  S.ix = { m, bySt, idle };
}
// 分區指揮（tac-sec.js）與歷史性案件集結區（tac-hist.js）：模擬或畫面正在處理某一分區時，只回傳該分區的車（尚未編入分區、仍在途中的車各分區都看得到）
const onScene = (inc) => {
  const a = (S.ix && S.ix.m.get(inc.id)) || [];
  if (inc.tacS) {
    const s = tacSecOf(inc);
    if (s >= 0)
      return a.filter((u) => (u.tsec === undefined ? u.st !== 'work' : u.tsec === s && !((u.tsecT || 0) > S.t)));
  }
  // 歷史性案件：停在待命集結區（u.tsec === -1）的車尚未投入任何分區，戰略與戰術判斷一律不算在現場（集結區操作改用 tacSecRaw）
  if (inc.hist) return a.filter((u) => u.tsec !== -1);
  return a;
};
/** 本案是否有符合條件的單位（現場作業中或已指派前往） @param {Incident} inc @param {(u:Unit)=>boolean} pred */
const incHasUnit = (inc, pred) => onScene(inc).some(pred) || S.units.some((u) => u.inc === inc.id && pred(u));
// 艇下水、機器人卸載完成前（lnT）還不算投入作業
const onDuty = (u) => (u.st === 'work' && !(u.lnT > S.t)) || u.st === 'tx' || u.st === 'give' || u.st === 'clean';

/** 分隊全名 */
function stnName(si) {
  const n = SPOT[si] ? SPOT[si].n : '';
  return ST_FULL[n] || n + '分隊';
}

function crewOf(u) {
  if (u.code === '91') return u.crew || 2;
  if (u.code === '搜') return 5;
  if (u.code === '41') return 2;
  if (u.code === '指') return 4;
  if (u.code === '艇') return 3;
  return 3;
}
