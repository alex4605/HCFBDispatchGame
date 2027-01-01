// 供水計畫（戰略與戰術共用）
// 出動時決定的水源條件收進同一份 inc.wsp，戰略層（進水量、供水角色、面板）與戰術層（消防栓位置、吸水、供水能力）都從這裡讀。
// 中繼台數與供水管線的流量上限依水力公式（摩擦損失、幫浦出水壓、進水端餘壓），同管網共用分流，
// 前線可帶線數（lineCap）由進水量、水箱緩衝與出水口數推導。
// 注意：建立與讀取都不可呼叫 rng()，否則會改變後續所有案件。
'use strict';

/** 顯示用換算：1 個遊戲流量單位（LPS 為一條線）約等於多少 L/min；一條 65 mm 攻擊線約 950 L/min */
const WS_LPM = 950 / LPS;
/** 戰略地圖一格約幾公尺（與戰術層消防栓距離換算一致） */
const WS_CELL_M = 35;
/** 管網推導用的粗網格邊長（格）：同一道路等級且落在同一粗網格內視為同一管網 */
const WS_MAIN_GRID = 8;
// ===== 水力常數（壓力單位 kgf/cm²） =====
/** 65 mm 水帶摩擦係數：每條（20 m）損失 = C × (Q/100)²，Q 為 L/min；約 950 L/min 時每條 0.72 */
const WS_C65 = 0.008;
/** 一條水帶長度（m） */
const WS_HOSE_M = 20;
/** 幫浦車最高出水壓；下一台車（中繼或攻擊車）進水端至少要留的餘壓 */
const WS_PUMP_P = 10,
  WS_RES_P = 1;
/** 供水採雙線 65 mm；每線設計流量約一條攻擊線（950 L/min），中繼台數依此計算 */
const WS_SUP_N = 2,
  WS_DES_LPM = 950;
/** 高低差：每 10 m 約 1 kgf/cm²（目前地圖沒有高程，保留給之後的山區水源） */
const WS_ELEV_P = 0.1;
/** 吸水的吸程損失 */
const WS_DRAFT_F = 0.92;
/** 大口徑供水帶（LDH）摩擦係數：約 65 mm 的九分之一；LDH 以單線供水 */
const WS_CLDH = 0.0009;
/** 自來水公司加壓後消防栓水量倍率 */
const WS_WAT_Q = 1.2;

/** 距離（格）換算公尺 @param {number} d */
const wspM = (d) => Math.max(10, Math.round(((d || 1) * WS_CELL_M) / 5) * 5);
/** 供水管線需要幾條水帶（每線） @param {number} m */
const wspHoses = (m) => Math.ceil(m / WS_HOSE_M);
/** 水帶摩擦係數與供水線數：65 mm 雙線、LDH 單線 @param {string} [h] */
const wspHC = (h) => (h === 'ldh' ? WS_CLDH : WS_C65);
const wspHN = (h) => (h === 'ldh' ? 1 : WS_SUP_N);
/** 每條水帶在流量 q（L/min）下的摩擦損失 @param {number} q @param {string} [h] 水帶種類（預設 65 mm） */
const wspLineLoss = (q, h) => wspHC(h) * (q / 100) ** 2;
/**
 * 中繼台數：供水鏈上每台幫浦車可用的壓力 = 出水壓 − 下一台的進水餘壓；
 * 需要的幫浦車數 = ceil((總摩擦損失 + 高低差) / 每台可用壓力)，扣掉佔水車就是中繼台數。
 * 消防栓本身的餘壓不加進預算：幫浦出水壓上限固定，栓壓只決定能供多少水（q）。
 * @param {number} m 供水距離（公尺） @param {number} [elev] 高低差（公尺，水源較低為正） @param {string} [h] 水帶種類
 */
function wspRelayNeed(m, elev, h) {
  // 設計流量：雙線 65 mm 各 950 L/min；LDH 單線送同樣的總量
  const need = wspHoses(m) * wspLineLoss((WS_DES_LPM * WS_SUP_N) / wspHN(h), h) + Math.max(0, elev || 0) * WS_ELEV_P;
  return Math.max(0, Math.ceil(need / (WS_PUMP_P - WS_RES_P)) - 1);
}
/**
 * 供水鏈能送到前線的流量上限（遊戲流量單位）：最長一段在進水端餘壓 ≥ 1.0 時能通過的流量 × 線數（65 mm 雙線、LDH 單線）
 * @param {number} m 供水距離（公尺） @param {number} P 鏈上幫浦車數（佔水＋中繼） @param {number} [elev] @param {string} [hose]
 */
function wspChainCap(m, P, elev, hose) {
  const n = Math.max(1, P),
    h = Math.ceil(wspHoses(m) / n),
    avail = WS_PUMP_P - WS_RES_P - (Math.max(0, elev || 0) * WS_ELEV_P) / n;
  if (avail <= 0) return 0;
  const q = 100 * Math.sqrt(avail / (wspHC(hose) * h));
  return (q * wspHN(hose)) / WS_LPM;
}

/** 供水鏈的流量上限：在水源部署圖上排過的照實際最長的一段，其餘照距離平均分段 @param {Incident} inc @param {WaterSource} s @param {number} P @param {string} [hose] */
function wspCap(inc, s, P, hose) {
  const c = wspOf(inc).chains.find((v) => v.src === s.id && v.seg);
  return c ? wspChainCap(c.seg || 0, 1, s.elev, hose) : wspChainCap(s.m, P, s.elev, hose);
}

/**
 * 水源種類
 * @param {Incident} inc
 * @returns {'hyd3'|'hyd2'|'hyd1'|'draft'|'fill'|'shuttle'}
 */
function wspKindOf(inc) {
  if (inc.shuttle) return 'shuttle';
  if (inc.tender) return 'fill';
  if (inc.draft) return 'draft';
  const q = inc.hin || 0;
  return q >= 600 ? 'hyd3' : q >= 480 ? 'hyd2' : 'hyd1';
}

// 由出動時的水源欄位建立供水計畫；欄位在 spawn 之後不再變動，但測試會直接組案件，所以用簽章判斷是否要重建
const wspSig = (inc) =>
  (inc.hy ? inc.hy[0] + ',' + inc.hy[1] : '-') +
  '|' +
  (inc.hd || 0) +
  '|' +
  (inc.hin || 0) +
  '|' +
  (inc.relay || 0) +
  '|' +
  (inc.tender ? 1 : 0) +
  (inc.shuttle ? 1 : 0) +
  (inc.draft ? 1 : 0) +
  '|' +
  (inc.drN || '');

/** @param {Incident} inc @returns {WaterPlan} */
function wspBuild(inc) {
  const kind = wspKindOf(inc),
    hyd = kind === 'hyd3' || kind === 'hyd2' || kind === 'hyd1',
    at = inc.hy ? /** @type {[number, number]} */ ([inc.hy[0], inc.hy[1]]) : null,
    relayN = hyd ? inc.relay || 0 : 0;
  return {
    sig: wspSig(inc),
    src: [
      {
        id: 0,
        kind,
        at,
        d: inc.hd || 0,
        m: wspM(inc.hd || 0),
        q: inc.hin || INFLOW,
        nm: kind === 'draft' ? inc.drN || '水域' : hyd ? '消防栓' : kind === 'fill' ? '移動式水槽' : '車上水箱',
        main: hyd && at ? kind + ':' + ((at[0] / WS_MAIN_GRID) | 0) + ',' + ((at[1] / WS_MAIN_GRID) | 0) : null,
        elev: 0,
      },
    ],
    chains: [
      {
        src: 0,
        // 鏈上需要的幫浦車數：佔水 1 輛＋中繼；水庫車循環與往返運水不經佔水鏈
        n: hyd || kind === 'draft' ? 1 + relayN : 0,
        relayN,
        hook: null,
        relay: [],
        atk: [],
        hose: '65',
      },
    ],
    lineCap: null,
    auto: true,
  };
}

/** 取得（必要時重建）案件的供水計畫 @param {Incident} inc @returns {WaterPlan} */
function wspOf(inc) {
  const w = inc.wsp;
  if (w && w.sig === wspSig(inc)) return w;
  return (inc.wsp = wspBuild(inc));
}

/** 有佔水／吸水的水源位置（消防栓或吸水點；水庫車循環、往返運水與非水源案件為 null），地圖與場景繪製用 @param {Incident} inc */
const wspHookAt = (inc) => (incWet(inc) && inc.hy && wspHooks(inc) ? wspSrc(inc).at : null);
/** 目前使用的水源（出動時為 src[0]；改接後為 sel 指向的候選水源） @param {Incident} inc */
const wspSrc = (inc) => {
  const w = wspOf(inc);
  return w.src[w.sel || 0] || w.src[0];
};
/** 主要供水鏈 @param {Incident} inc */
const wspChain = (inc) => wspOf(inc).chains[0];
/** 是否接消防栓（含遠距中繼） @param {Incident} inc */
const wspIsHyd = (inc) => /^hyd/.test(wspSrc(inc).kind);
/** 是否有佔水／吸水這一步（消防栓或吸水點；水庫車循環與往返運水沒有） @param {Incident} inc */
const wspHooks = (inc) => wspChain(inc).n > 0;

/**
 * 供水角色：鏈上的佔水車（含中繼）與攻擊車；面板與現場畫面共用。pumps 為在場作業中的幫浦車（不含水庫車）。
 * 依到場順序自動編鏈（佔水、中繼、攻擊），並把結果記在鏈上供面板與戰術層讀取。
 * @param {Incident} inc @param {Unit[]} pumps
 */
function wspRoles(inc, pumps) {
  // 攻擊線由離火點最近的幫浦車負責
  const near = (l) =>
    l.slice().sort((a, b) => Math.hypot(a.x - inc.x, a.y - inc.y) - Math.hypot(b.x - inc.x, b.y - inc.y));
  const w = wspOf(inc),
    ch = w.chains[0],
    fixed = new Set(w.chains.flatMap((c) => c.ids || []));
  let free = pumps.filter((u) => !fixed.has(u.id));
  // 每條鏈的車：指揮官在水源部署圖上排好的照排，其餘依到場順序編；主鏈編滿後，後面的鏈要留至少一台攻擊車
  const sups = w.chains.map((c, i) => {
    if (c.ids)
      return /** @type {Unit[]} */ (
        c.ids.map((id) => pumps.find((u) => u.id === id) || findUnit(id)).filter((u) => !!u)
      );
    const k = !i ? c.n : ch.n ? Math.max(0, Math.min(c.n, free.length - 1)) : 0,
      l = free.slice(0, k);
    free = free.slice(k);
    return l;
  });
  const sup = sups[0],
    sup2 = [...new Set(sups.slice(1).flat())].filter((u) => !sup.includes(u)),
    atk = near(free.length ? free : pumps);
  w.chains.forEach((c, i) => {
    c.hook = sups[i].length ? sups[i][0].id : null;
    c.relay = sups[i].slice(1).map((u) => u.id);
    c.atk = atk.map((u) => u.id);
  });
  return { sup, atk, sup2, sups };
}

/** 鏈上實際運作的幫浦車數：出動時編好的台數，但不超過現場作業中的幫浦車 @param {Incident} inc */
function wspPumpsInChain(inc) {
  const n = wspChain(inc).n;
  if (!n) return 0;
  if (wspChain(inc).ids) return n;
  return Math.max(1, Math.min(n, wspPumpN(inc)));
}
/** 現場作業中的幫浦車數（不含水庫車） @param {Incident} inc */
function wspPumpN(inc) {
  let p = 0;
  for (const u of onScene(inc)) if (u.st === 'work' && CODE[u.code].cap && u.code !== '61' && !u.foot) p++;
  return p;
}
/** 案件正在用的消防栓水源（主鏈已佔水、其他鏈已出水），分流計算用 @param {Incident} o */
function wspActSrc(o) {
  const r = [];
  if (!(o.hooked && o.hy)) return r;
  const w = wspOf(o);
  r.push(wspSrc(o));
  for (const c of w.chains.slice(1)) if (c.on && w.src[c.src]) r.push(w.src[c.src]);
  return r;
}
/**
 * 同一管網共用分流：同一支消防栓每案算 1，同管網其他消防栓每案算 0.5
 * @param {Incident} inc
 */
function wspShare(inc) {
  return wspShareOf(inc, wspSrc(inc));
}
/**
 * 某個水源的分流：其他案件（含它們的每一條鏈）接同一支栓算 1、同管網算 0.5；
 * 本案其他供水鏈接在同管網也各算 0.5。自來水公司加壓後同管網不再分流（同一支栓仍要分）。
 * @param {Incident} inc @param {WaterSource} s
 */
function wspShareOf(inc, s) {
  if (!s.at || !/^hyd/.test(s.kind)) return 1;
  const wat = inc.wsp && inc.wsp.wat === 2;
  let n = 1;
  for (const o of S.inc) {
    if (o === inc || !o.hooked) continue;
    for (const t of wspActSrc(o)) {
      if (!t.at || !/^hyd/.test(t.kind)) continue;
      if (t.at[0] === s.at[0] && t.at[1] === s.at[1]) n++;
      else if (!wat && t.main && t.main === s.main) n += t.hard ? WS_MAIN_HARD : WS_MAIN_SH;
    }
  }
  const w = inc.wsp;
  if (w && !wat) {
    // 本案的幾條鏈接在同一管網
    const own = [wspSrc(inc), ...w.chains.slice(1).map((c) => (c.on ? w.src[c.src] : null))];
    if (own.includes(s))
      for (const t of new Set(own))
        if (t && t !== s && t.main && t.main === s.main) n += t.hard ? WS_MAIN_HARD : WS_MAIN_SH;
  }
  return 1 / n;
}
/** 自來水公司加壓的水量倍率 @param {Incident} inc @param {WaterSource} s */
const wspWatQ = (inc, s) => (inc.wsp && inc.wsp.wat === 2 && /^hyd/.test(s.kind) ? WS_WAT_Q : 1);
/**
 * 單一水源經供水鏈能送的水量
 * @param {Incident} inc @param {WaterSource} s @param {number} P @param {string} hose @param {number} sh 分流
 */
function wspSrcSup(inc, s, P, hose, sh) {
  if (wspNoUse(s)) return 0;
  const q = s.q * wspInQ(s) * wspWatQ(inc, s);
  return Math.min(q * (s.kind === 'draft' ? WS_DRAFT_F : sh), wspCap(inc, s, P, hose));
}
/** 主鏈送的水：消防栓無水、供水線爆管、濾水器堵塞時斷水；壓力不足只剩一半 @param {Incident} inc @param {number} [P] */
function wspMainSup(inc, P) {
  const w = wspOf(inc);
  return (w.burst || 0) > 0 || (w.clog || 0) > 0 || (w.open || 0) > 0
    ? 0
    : wspSrcSup(inc, wspSrc(inc), P === undefined ? wspPumpsInChain(inc) : P, w.chains[0].hose, wspShare(inc));
}
/**
 * 所有供水鏈能送到前線的水量（遊戲流量單位），每一條：取「水源可供量 × 分流」與「供水鏈流量上限」的較小值
 * （水庫車循環另由 tenderRate 計算；現場水庫車補水在 inflowOf 另外加，不被 min 吃掉）
 * @param {Incident} inc @param {number} [P] 鏈上幫浦車數（省略時用現場實際台數）
 */
function wspSupply(inc, P) {
  const s = wspSrc(inc),
    w = wspOf(inc);
  if (s.kind === 'fill' || s.kind === 'shuttle') return s.q;
  return w.chains.length > 1 ? wspFlows(inc, P).reduce((a, v) => a + v, 0) : wspMainSup(inc, P);
}
/**
 * 前線可帶線數（lineCap）：min(floor((進水量 + 水箱緩衝) / 單線流量), 出水口數)；戰略自動佈線與戰術分配共用
 * 沒有持續供水時，水箱還有三成以上的幫浦車各可自車上水箱出一線（最多 2 線）
 * @param {Incident} inc @param {boolean} on 有沒有接分水器（大轉小，見 water-wye.js）
 */
function wspLineMax(inc, on) {
  const inflow = inflowOf(inc),
    tp = tankPool(inc);
  /** 水箱還有這個比例以上的車，各可自車上出一線，最多兩線 @param {number} r */
  const own = (r) =>
    Math.min(
      2,
      onScene(inc).filter(
        (u) => u.st === 'work' && u.code !== '61' && CODE[u.code].cap && u.tank > CODE[u.code].cap * r,
      ).length,
    );
  const kind = wspSrc(inc).kind,
    half = inflow > 0 && (kind === 'fill' || kind === 'shuttle') ? own(0.5) : 0;
  // 靠水庫車或往返補水時，水箱滿的車先各出一線，不必等補水量夠才多一條
  const tkL = inflow > 0 ? Math.max(half, tp[0] > tp[1] * 0.3 ? 1 : 0) : own(0.3);
  return Math.max(
    0,
    Math.min(wyeOuts(inc, on), Math.max(1, inflow > 0 ? wyeByFlow(inflow / LPS + tkL, on) : Math.floor(tkL))),
  );
}
/** 前線可帶線數（見 wspLineMax），順便記在供水計畫裡 @param {Incident} inc */
function wspLineCap(inc) {
  const L = wspLineMax(inc, wyeOn(inc));
  if (inc.wsp) inc.wsp.lineCap = L;
  return L;
}

/** 面板顯示：遊戲流量換算 L/min（取整到 10） @param {number} v */
const wspLpm = (v) => Math.round((v * WS_LPM) / 10) * 10;

/** 水源名稱（面板） @param {Incident} inc */
function wspSrcLabel(inc) {
  const s = wspSrc(inc);
  return s.kind === 'shuttle'
    ? '無栓，幫浦車往返運水'
    : s.kind === 'fill'
      ? '無栓，水庫車循環送水'
      : s.kind === 'draft'
        ? s.nm + '吸水'
        : s.kind === 'hyd3'
          ? '幹道消防栓'
          : s.kind === 'hyd2'
            ? '一般道路消防栓'
            : '巷弄消防栓';
}
