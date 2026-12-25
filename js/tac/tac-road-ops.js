// 車禍救助：工具策略、塞車與外部單位：
// 破壞器材策略（全油壓／全電池／電池先行）與停車、塞車與逐步開放車道、拖吊車、
// 國道的高公局防撞緩衝車（TMA）與資訊可變標誌。移走事故車與開放車道在 tac-road-rec.js。都掛在道路模型 B.traf.rd 上，亂數只用道路模型自己的 tacRdRng。
'use strict';

/** 破壞器材策略 */
const TAC_RD_TOOL = { mix: '電池先行、油壓支援', hyd: '全油壓', elec: '全電池' };
/** 電池連續作業多久要換（秒）、換一次停多久 */
const TAC_RD_BAT = 240,
  TAC_RD_BATW = 20;
/** 油壓動力管長度（m）：救助車停得比這遠，要另外接長管或手動泵，破壞變慢 */
const TAC_RD_HOSE = 15;
/** 防撞緩衝車的防護係數 */
const TAC_RD_PTMA = 0.97;

/** 國道案件（國道警察與高公局負責） @param {Incident} inc */
const incHwy = (inc) => !!(inc && KIND[inc.k] && KIND[inc.k].z === 'hiway');

/** 某組使用哪種破壞器材 @param {TacticalState} B @param {Squad} q @param {boolean} heavy */
function tacRdToolOf(B, q, heavy) {
  const rd = B.traf && B.traf.rd;
  const elec = !!(q.vcfg && q.vcfg.elecTool);
  if (!elec) return 'hyd';
  const t = (rd && rd.tool) || 'mix';
  return t === 'hyd' || (t === 'mix' && heavy) ? 'hyd' : 'elec';
}

/**
 * 破壞救援速度倍率（相對於 tacExtrRate 已乘上的 extrMult）：
 * 油壓要救助車停在作業區旁（動力管拉得到）；電池對重型車輛只有油壓的 0.8 倍，連續作業要換電池。
 * @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {*} cl @param {number} dt
 */
function tacRdExtrM(inc, B, q, cl, dt) {
  const rd = B.traf && B.traf.rd;
  if (!rd || !q.vcfg) return 1;
  const heavy = tacHeavy(B, cl),
    tool = tacRdToolOf(B, q, heavy),
    base = q.vcfg.extrMult || 1;
  if (tool === 'elec') {
    if (q.batW > 0) {
      q.batW -= dt;
      return 0;
    }
    q.batT = (q.batT || 0) + dt;
    if (q.batT >= TAC_RD_BAT) {
      q.batT = 0;
      q.batW = TAC_RD_BATW;
      radio(inc, q.cs, '電動破壞器材電池沒電，換電池中，約 ' + TAC_RD_BATW + ' 秒後繼續。');
    }
    return (heavy ? q.vcfg.extrHeavy || base : base) / base;
  }
  const hm = (q.vcfg.extrHyd || base) / base;
  // 只有救助組、特搜帶動力泵組；幫浦車用簡易器材，不受動力管限制
  if (q.ty !== 'resc' && !q.usar) return hm;
  const p = tacRdAt(rd, q.u);
  const near = !p || (!p.mv && Math.abs(p.x) <= rd.Z + TAC_RD_HOSE && (tacRdClosed(rd, p.ln) || rd.wk.includes(p.ln)));
  if (!near && !q.hoseW) {
    q.hoseW = 1;
    radio(inc, q.cs, '救助車停太遠，油壓動力管拉不到，改用手動泵，破壞比較慢。要快就把救助車移到作業區旁。');
  }
  return near ? hm : hm * 0.6;
}

/** 有沒有人會用油壓（決定要不要多封一個車道給動力管與救助車） @param {Incident} inc @param {TacticalState} B */
function tacRdHydNeed(inc, B) {
  const rd = B.traf.rd;
  if (rd.tool === 'hyd') return true;
  const rs = B.sq.filter((q) => (q.ty === 'resc' || q.usar) && !q.down);
  if (!rs.length) return false; // 還沒有救助組到場：先不多封
  if (!rs.some((q) => q.vcfg && q.vcfg.elecTool)) return true;
  if (rd.tool === 'elec') return false;
  return B.cells.some((c) => c && c.pin > 0 && tacHeavy(B, c));
}

/** 切換破壞器材策略 @param {Incident} inc @param {TacticalState} B @param {string} t */
function tacRoadTool(inc, B, t) {
  const rd = B.traf.rd;
  if (!TAC_RD_TOOL[t]) return;
  rd.tool = t;
  tacRdHydSync(inc, B);
  msg = '破壞器材：' + TAC_RD_TOOL[t] + (rd.hyd ? '（油壓救助車要停作業區旁，多封一個車道）' : '（救助車可停路肩）');
}
/** 依油壓需求重套範本（玩家手動開放過車道就不動） @param {Incident} inc @param {TacticalState} B */
function tacRdHydSync(inc, B) {
  const rd = B.traf.rd,
    h = tacRdHydNeed(inc, B) ? 1 : 0;
  if (h === rd.hyd || rd.rec) return;
  rd.hyd = h;
  if (!rd.clMan) tacRoadTpl(B, rd.tpl, 1);
}

// ===== 塞車 =====
/**
 * 第一批車到之前已經排了多少輛：從車禍發生那一刻起，事故車佔住的車道就過不了車
 * @param {Incident} inc @param {TacRoad} rd
 */
function tacRdQ0(inc, rd) {
  // 訓練場不模擬上游回堵：演練要練的是現場處置，不是外圍車流
  if (inc.train) return 0;
  const city = rd.k === 'city' ? 0.6 : 1,
    dem = rd.ln * 0.45 * tacRdFlow() * city,
    cap = Math.max(0, rd.ln - rd.wk.length) * 0.5 * city * 0.85;
  // 回堵只累積到上游自己改道為止（約 3 分鐘），再久也不會無限長
  const since = Math.min(180, Math.max(0, S.t - (inc.t0 === undefined ? S.t : inc.t0)));
  return Math.max(0, Math.min(600, (dem - cap) * since));
}
/**
 * 載著病患離開現場的救護車：路整個封住時，要從塞住的車陣裡擠出去；警方疏導後改善
 * @param {Unit} u
 */
function tacRdLeaveM(u) {
  if (u.st !== 'tx') return 1;
  for (const inc of S.inc) {
    const rd = inc.tac && inc.tac.traf && inc.tac.traf.rd;
    if (!rd || !rd.qL || !tacRdAllClosed(rd) || Math.abs(u.x - inc.ax) + Math.abs(u.y - inc.ay) > 4) continue;
    return inc.pol === POL_ST.here ? 0.85 : 0.6;
  }
  return 1;
}
/**
 * 每秒更新上游排隊（輛）與長度（m）：車流需求依時段與警方改道，容量看還開著幾個車道。
 * @param {Incident} inc @param {TacticalState} B
 */
function tacRdQueue(inc, B) {
  const rd = B.traf.rd;
  if (rd.qv === undefined) rd.qv = tacRdQ0(inc, rd);
  const city = rd.k === 'city' ? 0.6 : 1,
    pol = inc.pol === POL_ST.here,
    own = rd.cl.filter((l) => l >= 0 && l < rd.ln).length,
    // 封越多、放行越少：開放車道＋借用的對向車道＋國道路肩暫時通行
    open = Math.max(0, rd.ln - own) + (rd.tpl === 'contra' ? 0.7 : 0) + (rd.shT ? 0.6 : 0),
    // 警方在上游引導改道，來車變少；完全不通時再多分流一些到替代道路
    dem = rd.ln * 0.45 * tacRdFlow() * city * (pol ? (open ? 0.7 : 0.55) : 1),
    cap = open * 0.5 * city * (own ? 0.85 : 1);
  rd.qv = Math.max(0, Math.min(900, rd.qv + dem - cap));
  if (!own && rd.qv > 0) rd.qv = Math.max(0, rd.qv - rd.ln * 0.4); // 全開後慢慢消化
  rd.qL = Math.round((rd.qv * 7.5) / rd.ln);
  rd.qM = Math.max(rd.qM || 0, rd.qL);
  // 戰略地圖的事故回堵跟著變長（js 端寫在案件上，traffic.ts 讀取）
  inc.rdq = Math.min(1, rd.qL / 1500);
  const lim = rd.k === 'city' ? 300 : 800;
  if (rd.qL > lim && !rd.qW) {
    rd.qW = 1;
    radio(
      inc,
      CC_CALLSIGN,
      '安民通報，事故上游回堵約 ' +
        (rd.qL >= 1000 ? (rd.qL / 1000).toFixed(1) + ' 公里' : rd.qL + ' 公尺') +
        '，陸續有民眾來電抱怨塞車；可以的話先開放部分車道。',
    );
    if (!inc.train) pubAdd(-0.3, '車禍封路塞車');
  }
}

/**
 * 後到車輛接近現場時的速度倍率：要沿著回堵車陣前進；有路肩可走較快，全線封閉又沒有路肩最慢；警方疏導後改善
 * @param {Unit} u
 */
function tacRdApproachM(u) {
  if (u.st !== 'go' || !u.path || u.path.length > 4 || u.inc == null) return 1;
  const inc = findInc(u.inc),
    rd = inc && inc.tac && inc.tac.traf && inc.tac.traf.rd;
  if (!rd || !rd.qL) return 1;
  // 路肩停了事故車或開給民車通行，就不能沿路肩前進
  const shd = rd.shd && !rd.shT && !(rd.wx || []).some((w) => w.st === 2);
  let m = shd ? 1 / (1 + rd.qL / 1500) : 1 / (1 + rd.qL / 400);
  if (tacRdAllClosed(rd) && !shd) m *= 0.7;
  if (inc.pol === POL_ST.here) m = Math.min(1, m * 1.3);
  return Math.max(shd ? 0.6 : 0.35, m);
}

/**
 * 玩家把車停到還開著的本向車道：封閉範圍自動延伸到那條車道（與作業車道之間的車道一起封，保持連續）。
 * 借用對向車道的範本不自動改。回傳新封閉的車道（1 起算）說明，沒有變動回傳空字串
 * @param {TacticalState} B @param {number} l
 */
function tacRdCloseTo(B, l) {
  const rd = B.traf.rd;
  if (l < 0 || l >= rd.ln || tacRdClosed(rd, l) || rd.tpl === 'contra') return '';
  const own = rd.cl.filter((x) => x >= 0).concat(rd.wk, [l]),
    lo = Math.min(...own),
    hi = Math.max(...own),
    add = [];
  for (let x = lo; x <= hi; x++) if (!rd.cl.includes(x)) add.push(x);
  rd.cl = Array.from(new Set(rd.cl.concat(add, rd.shd && !rd.shT ? [-1] : []))).sort((a, b) => a - b);
  rd.clMan = 1;
  rd.tpl = rd.cl.filter((x) => x >= 0).length >= rd.ln ? 'full' : '';
  return '自動封閉' + add.map((x) => tacRdLaneN(rd, x)).join('、') + (rd.tpl === 'full' ? '（本向全線封閉）' : '');
}
/** 與作業車道相鄰、還開著的本向車道數（越多越危險） @param {TacRoad} rd */
function tacRdAdjOpen(rd) {
  const s = new Set();
  for (const w of rd.wk)
    for (const l of [w - 1, w + 1]) if (l >= 0 && l < rd.ln && !tacRdClosed(rd, l) && !rd.wk.includes(l)) s.add(l);
  return s.size + (rd.shT && rd.wk.includes(0) ? 1 : 0);
}

// ===== 拖吊車 =====
/** 請拖吊車 @param {Incident} inc @param {TacticalState} B @param {number} [auto] */
function tacRoadTow(inc, B, auto) {
  const rd = B.traf.rd;
  if (rd.tow) return '拖吊車已經請了';
  rd.tow = 1;
  const hw = incHwy(inc);
  rd.towT = Math.round((hw ? 70 + 40 * tacRdRng(rd) : 55 + 35 * tacRdRng(rd)) * syncMult(hw ? 'fwb' : 'pol'));
  // 大型車要另外派大型拖吊車，較晚到
  if (tacRdWx(B).some((w) => w.hv && w.st < 2)) rd.bigT = Math.round(rd.towT + 15 + 20 * tacRdRng(rd));
  radio(
    inc,
    CC_CALLSIGN,
    '安民通報，已請' +
      (hw ? '高公局通知簽約拖吊業者' : '警方通知拖吊業者') +
      '，預估 ' +
      rd.towT +
      ' 秒到場' +
      (rd.bigT > 0 ? '，大型拖吊車約 ' + rd.bigT + ' 秒' : '') +
      '。',
  );
  return '';
}
/** 拖吊車比救災車輛先到：小型拖吊已在現場，大型車照樣要通知大型拖吊車 @param {Incident} inc @param {TacticalState} B */
function tacRdTowEarly(inc, B) {
  const rd = B.traf.rd,
    hw = incHwy(inc);
  rd.early = 2;
  rd.tow = 2;
  if (tacRdWx(B).some((w) => w.hv && w.st < 2)) rd.bigT = Math.round((hw ? 95 : 80) * syncMult(hw ? 'fwb' : 'pol'));
  radio(
    inc,
    '拖吊',
    '我們在附近先到了，車停在下游待命，人救出來、警方標繪好就可以開始拖。' +
      (rd.bigT > 0 ? '大型車我們拖不動，已請大型拖吊車過來。' : ''),
  );
}
// ===== 高公局：防撞緩衝車（TMA）與資訊可變標誌 =====
/** 國道案件開戰術時通報高公局：交控中心先亮資訊可變標誌，再派防撞緩衝車 @param {Incident} inc @param {TacticalState} B */
function tacRdFwbInit(inc, B) {
  const rd = B.traf.rd;
  if (!incHwy(inc) || rd.tma) return;
  const m = syncMult('fwb');
  rd.tma = 1;
  rd.tmaT = Math.round((70 + 50 * tacRdRng(rd)) * m);
  rd.cmsT = Math.round(rd.tmaT * 0.4);
}
/** 每秒：高公局 @param {Incident} inc @param {TacticalState} B */
function tacRdFwbStep(inc, B) {
  const rd = B.traf.rd;
  if (rd.cmsT > 0 && --rd.cmsT <= 0) {
    rd.cms = 1;
    radio(inc, '高公局', '交控中心已在上游資訊可變標誌顯示「前方事故 車道封閉 請減速」。');
  }
  if (rd.tma === 1 && --rd.tmaT <= 0) {
    rd.tma = 2;
    const blk = rd.risk && rd.risk.blk != null ? findUnit(rd.risk.blk) : null;
    rd.tmaP = { x: rd.Z + 25, ln: rd.wk[0] ?? 0, a: 0 };
    radio(
      inc,
      '高公局',
      '防撞緩衝車到場，停在作業區上游擔任屏障' + (blk ? '；' + blk.cs + ' 可以撤離屏障位置回去作業。' : '。'),
    );
    if (blk && rd.pos[blk.id] && !rd.pos[blk.id].man) delete rd.pos[blk.id]; // 交回自動配置
    syncOp('fwb');
  }
  if (rd.tma !== 2 || !rd.tmaP || rd.tmaP.man) return;
  // 作業車道換了就跟著移；車道都清空就撤離
  if (!rd.wk.length) rd.tma = 3;
  else if (!rd.wk.includes(rd.tmaP.ln)) rd.tmaP.ln = rd.wk[0];
}

/** 每秒更新（在 tacRoadStep 開頭呼叫） @param {Incident} inc @param {TacticalState} B */
function tacRoadOpsStep(inc, B) {
  const rd = B.traf.rd;
  if (!rd.tool) rd.tool = 'mix';
  tacRdHydSync(inc, B);
  tacRdQueue(inc, B);
  tacRdTowStep(inc, B);
  tacRdFwbStep(inc, B);
  tacRoadHazStep(inc, B);
}
