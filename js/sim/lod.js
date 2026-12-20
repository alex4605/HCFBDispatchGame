// 督察室 · 因公受傷／因公殉職賠償與職安事故調查報告系統
// 流程：戰術現場隊員因公受傷或殉職 → 督察室立案（open）→ 指派內部／外部聯合調查（inv，1 日）→ 產出調查報告（report）→ 局長於賠償金、媒體信任、議會關係與評鑑間裁示（closed）
'use strict';

/** 傷亡類別標籤：受傷／因公死亡（往返途中、猝發疾病）／因公殉職（搶救災害冒險犯難） */
const LOD_KIND_LBL = { injury: '因公受傷', death: '因公死亡', lodd: '因公殉職' };
const LOD_KIND_ICO = { injury: '🩹', death: '⚫', lodd: '🕯️' };
const lodKindLbl = (k) => LOD_KIND_LBL[k] || LOD_KIND_LBL.injury;
const lodIsDeath = (k) => k === 'lodd' || k === 'death';

function lodEnsure() {
  if (!S.lod) {
    S.lod = { cases: [], hist: [], tot: { inj: 0, lodd: 0, death: 0, paid: 0 }, nextId: 1 };
  }
  const L = S.lod;
  if (!Array.isArray(L.cases)) L.cases = [];
  if (!Array.isArray(L.hist)) L.hist = [];
  if (!L.tot) L.tot = { inj: 0, lodd: 0, death: 0, paid: 0 };
  if (!(L.tot.death >= 0)) L.tot.death = 0;
  if (!L.nextId) L.nextId = 1;
  return L;
}

/** 督察室待處理傷亡案件數（待指派調查＋待裁示報告） */
function lodPending() {
  if (!S || !S.lod || !Array.isArray(S.lod.cases)) return 0;
  return S.lod.cases.filter((c) => c.st === 'open' || c.st === 'report').length;
}

/** 從戰術板與裝備狀態擷取客觀職安事實 */
function lodCollectFacts(B) {
  const noRit = !!(B && ((B.viol && B.viol.noRit) || B.noRit > 0));
  const noAcc = !!(B && B.viol && B.viol.noAcc);
  const noIcp = !!(B && B.st && !B.st.icp);
  const earlyV = !!(B && B.viol && B.viol.earlyV);
  const basicGear = !!(S.gear && S.gear.fire && S.gear.fire.suit === 'std' && S.gear.fire.pass === 'std');
  const list = [];
  if (noRit) list.push('入室作業時尚未編成快速救援小組（RIT）');
  if (noAcc) list.push('現場未建立人員管制板，無法即時掌握氣量與入室位置');
  if (noIcp) list.push('現場未開設指揮站進行統籌調度');
  if (earlyV) list.push('火點尚未壓制即過早排煙導致火勢擴大');
  if (basicGear) list.push('個人防護衣與救命器仍為基礎配發等級，尚有升級空間');
  return {
    noRit,
    noAcc,
    noIcp,
    earlyV,
    basicGear,
    list,
    faults: (noRit ? 1 : 0) + (noAcc ? 1 : 0) + (noIcp ? 1 : 0) + (earlyV ? 1 : 0),
  };
}

/** 記錄一件因公受傷（'injury'）、因公死亡（'death'）或因公殉職（'lodd'）案件交由督察室立案 */
function lodRegister(inc, B, q, kind, reasonOverride) {
  if (!S || (inc && (inc.train || inc.drill))) return null;
  if (q && (q.ty === 'robot' || q.ma)) return null;
  const L = lodEnsure();
  if (!LOD_KIND_LBL[kind]) kind = 'injury';
  if (typeof emsStress === 'function') emsStress(kind === 'lodd' ? 14 : kind === 'death' ? 10 : 3);
  if (typeof hrMoraleEv === 'function')
    hrMoraleEv(
      kind === 'lodd' ? -8 : kind === 'death' ? -6 : -2,
      kind === 'lodd' ? '同袍殉職' : kind === 'death' ? '同袍因公死亡' : '同袍受傷',
    );
  const incId = inc ? inc.id : 0;
  const unitId = q ? q.u : 0;
  // 分隊士氣：出事的分隊另外記一筆（js/sim/hr-stn.js）
  if (typeof stnMorEv === 'function')
    stnMorEv(
      stnMorSiOf(
        S.units.find((x) => x.id === unitId),
        inc,
      ),
      kind,
      kind === 'lodd' ? '同袍殉職' : kind === 'death' ? '同袍因公死亡' : '同袍受傷',
    );
  const cs = (q && q.cs) || '執勤人員';
  const incN = (inc && (inc.nm || (KIND[inc.k] && KIND[inc.k].n))) || '外勤勤務';
  const addr = (inc && inc.addr) || '轄區現場';
  const cause =
    reasonOverride ||
    (q && q.downWhy) ||
    (kind === 'lodd' ? '火場搶救無效殉職' : kind === 'death' ? '執勤中猝發疾病' : '現場救災作業受傷');
  const facts = lodCollectFacts(B);
  // 撫卹：殉職（冒險犯難）最高，因公死亡次之
  const baseComp =
    kind === 'lodd'
      ? 220 + facts.faults * 30
      : kind === 'death'
        ? 150 + facts.faults * 20
        : 50 + facts.faults * 12 + (q && q.down ? 18 : 0);

  // 若同一案件同一車組原本已立受傷案，後續惡化殉職則直接升級該案避免重複立案
  const existing = L.cases.find((c) => c.incId === incId && c.unitId === unitId && c.st !== 'closed');
  if (existing) {
    if (kind === 'lodd' && existing.kind !== 'lodd') {
      existing.kind = 'lodd';
      existing.cause = cause;
      existing.facts = facts;
      existing.baseComp = baseComp;
      existing.due = Math.min(existing.due, S.day + 2);
      if (L.tot.inj > 0) L.tot.inj--;
      L.tot.lodd++;
      if (existing.st === 'report') lodBuildReport(existing);
    }
    return existing;
  }

  const c = {
    id: L.nextId++,
    kind,
    st: 'open', // open | inv | report | closed
    day: S.day,
    due: S.day + (lodIsDeath(kind) ? 2 : 3),
    incId,
    unitId,
    cs,
    incN,
    addr,
    cause,
    n: (q && q.n) || 1,
    facts,
    baseComp,
    invMode: '', // int | ext
    invDoneDay: 0,
    decDue: 0,
    report: null,
    decision: null,
  };
  L.cases.unshift(c);
  if (c.kind === 'lodd') L.tot.lodd++;
  else if (c.kind === 'death') L.tot.death++;
  else L.tot.inj++;
  return c;
}

/** 啟動督察室調查（mode: 'int' 內部專案免費 | 'ext' 外部專家＋基層代表聯合調查 20 萬） */
function lodStartInv(id, mode) {
  const L = lodEnsure();
  const c = L.cases.find((x) => x.id === id && x.st === 'open');
  if (!c) return false;
  if (mode !== 'int' && mode !== 'ext') return false;
  if (mode === 'ext') {
    const fee = 20;
    if (S.money < fee) {
      msg = '經費不足（外部聯合調查需 ' + fmtMoney(fee) + '）';
      return false;
    }
    S.money -= fee;
    if (typeof acctLog === 'function') acctLog('comp', -fee);
    L.tot.paid += fee;
    if (typeof hazRel === 'function') {
      hazRel('med', 4);
      hazRel('pol', 1);
    }
  }
  c.st = 'inv';
  c.invMode = mode;
  c.invDoneDay = S.day + 1;
  msg =
    '督察室已啟動「' +
    c.cs +
    ' ' +
    lodKindLbl(c.kind) +
    '」' +
    (mode === 'ext' ? '外部聯合調查（媒體 +4、議會 +1）' : '內部專案調查') +
    '，預計第 ' +
    c.invDoneDay +
    ' 日完成調查報告。';
  return true;
}

/** 產出職安事故調查報告與局長裁示選項（賠償金、媒體信任、議會關係、評鑑取捨） */
function lodBuildReport(c) {
  const isLodd = lodIsDeath(c.kind);
  const faults = c.facts ? c.facts.faults : 0;
  const ext = c.invMode === 'ext';
  const base = c.baseComp || (isLodd ? 220 : 50);
  const adjMed = (v) => (ext ? (v < 0 ? Math.ceil(v / 2) : v + 2) : v);

  const summary =
    '第 ' +
    c.day +
    ' 日 ' +
    c.cs +
    ' 執行「' +
    c.incN +
    '」（' +
    c.addr +
    '）勤務期間，因「' +
    c.cause +
    '」致隊員' +
    (isLodd ? lodKindLbl(c.kind) : '因公受傷送醫') +
    '。經' +
    (ext ? '外部職安專家與基層代表聯合調查委員會' : '局本部督察室專案小組') +
    '勘驗與訪談，' +
    (faults === 0
      ? '現場程序尚屬完備，主因為高風險災害突發變化。'
      : faults === 1
        ? '查有 1 項現場安全管制疏失，建議列為全市勤務檢討案例。'
        : '查有 ' + faults + ' 項重大安全機制缺失，議會與媒體高度關注局方究責與賠償態度。');

  const opts = isLodd
    ? [
        {
          k: 'full',
          n: '從優特卹＋全本公開調查報告',
          cost: Math.round(base * 1.4),
          pol: faults >= 2 ? -4 : 4,
          med: adjMed(10),
          rep: 4,
          hide: false,
          tone: 'law',
          mor: 6,
          desc: '比照最高標準特卹並全面公開缺失與改善時程；耗費最高，但大幅凝聚基層士氣與社會信任。',
        },
        {
          k: 'std',
          n: '依法定撫卹＋公開摘要說明會',
          cost: base,
          pol: faults >= 2 ? -2 : 1,
          med: adjMed(faults >= 2 ? -3 : 2),
          rep: 0,
          hide: false,
          tone: 'mid',
          desc: '依法核發撫卹金並發布重點摘要；兼顧財政與程序，但若缺失重大仍會面臨部分檢視。',
        },
        {
          k: 'settle',
          n: '高額私下和解＋保密不公開細節',
          cost: Math.round(base * 1.25),
          pol: 5,
          med: adjMed(-5),
          rep: -1,
          hide: true,
          tone: 'mid',
          desc: '透過協調迅速平息議會質詢壓力，但封存報告若日後遭吹哨曝光，將引發嚴重公關危機。',
        },
        {
          k: 'cover',
          n: '從嚴認定＋歸責個人失誤封存報告',
          cost: Math.round(base * 0.65),
          pol: -3,
          med: adjMed(-12),
          rep: -6,
          hide: true,
          tone: 'risk',
          mor: -8,
          desc: '大幅壓低預算支出，但重創基層士氣與評鑑、激化媒體批評，且必留下高風險舊案。',
        },
      ]
    : [
        {
          k: 'full',
          n: '從優慰問補助＋全文公開檢討報告',
          cost: Math.round(base * 1.45),
          pol: faults >= 2 ? -2 : 3,
          med: adjMed(6),
          rep: 2,
          hide: false,
          tone: 'law',
          desc: '全額負擔醫療復健與公傷慰問並公開檢討缺失，提升媒體信任與隊員向心力。',
        },
        {
          k: 'std',
          n: '依法定標準給付＋摘要公布',
          cost: base,
          pol: 1,
          med: adjMed(faults >= 2 ? -2 : 0),
          rep: 0,
          hide: false,
          tone: 'mid',
          desc: '按法定公傷給付標準核銷並發布摘要，財政負擔適中、風險可控。',
        },
        {
          k: 'min',
          n: '從嚴認定縮減給付＋內部結案',
          cost: Math.round(base * 0.55),
          pol: faults >= 2 ? 2 : 0,
          med: adjMed(-6),
          rep: -3,
          hide: faults >= 1,
          tone: 'risk',
          mor: -4,
          desc: '節省經費且低調處理，但影響同仁士氣與媒體觀感；若有指揮缺失恐遭吹哨爆料。',
        },
      ];

  c.st = 'report';
  c.decDue = S.day + 3;
  c.report = { summary, findings: c.facts ? c.facts.list : [], baseComp: base, opts };
}

/** 局長裁示賠償與報告方案 */
function lodDecide(id, optKey, autoReason) {
  const L = lodEnsure();
  const idx = L.cases.findIndex((x) => x.id === id && x.st === 'report');
  if (idx < 0) return false;
  const c = L.cases[idx];
  const opt = c.report && c.report.opts.find((o) => o.k === optKey);
  if (!opt) return false;

  // 賠償與撫卹屬法定義務支出：允許經費暫時透支，避免卡死案件流程
  S.money -= opt.cost;
  if (typeof acctLog === 'function') acctLog('comp', -opt.cost);
  L.tot.paid += opt.cost;

  const relMsgs = [];
  if (typeof hazRel === 'function') {
    if (opt.pol) relMsgs.push(hazRel('pol', opt.pol));
    if (opt.med) relMsgs.push(hazRel('med', opt.med));
  }
  if (opt.rep) {
    S.rep = Math.max(0, S.rep + opt.rep);
    if (S.rep <= 0) S.over = true;
  }
  if (opt.mor && typeof hrMorale === 'function') hrMorale(opt.mor);
  if (opt.hide && typeof hazEnsure === 'function') {
    const H = hazEnsure();
    if (H && Array.isArray(H.old)) {
      H.old.push({
        site: 0,
        n: c.cs + ' ' + c.incN,
        t: 'lodhide',
        day: S.day,
        who: '督察室專案報告',
      });
    }
  }

  c.st = 'closed';
  c.decision = {
    k: opt.k,
    n: opt.n,
    cost: opt.cost,
    pol: opt.pol,
    med: opt.med,
    rep: opt.rep,
    hide: !!opt.hide,
    day: S.day,
    auto: autoReason || '',
  };
  L.cases.splice(idx, 1);
  L.hist.unshift(c);
  if (L.hist.length > 20) L.hist.length = 20;

  msg =
    (autoReason ? autoReason + '：' : '督察室裁示完成：') +
    c.cs +
    '「' +
    opt.n +
    '」（支出 ' +
    fmtMoney(opt.cost) +
    (opt.rep ? '・評鑑 ' + (opt.rep > 0 ? '+' : '') + opt.rep : '') +
    (opt.mor ? '・士氣 ' + (opt.mor > 0 ? '+' : '') + opt.mor : '') +
    (relMsgs.length ? '・' + relMsgs.join('、') : '') +
    '）';
  return true;
}

/** 每日結算推進：調查完成出報告、處理逾期立案與逾期未裁示 */
function lodDaily() {
  if (!S || !S.lod || !S.lod.cases.length) return;
  const L = S.lod;
  for (const c of L.cases.slice()) {
    if (c.st === 'inv' && S.day >= c.invDoneDay) {
      lodBuildReport(c);
      msg = '📋 督察室「' + c.cs + ' ' + lodKindLbl(c.kind) + '」調查報告已完成，請前往裁示賠償方案。';
    } else if (c.st === 'open' && S.day > c.due) {
      c.st = 'inv';
      c.invMode = 'int';
      c.invDoneDay = S.day + 1;
      repLose(3);
      if (typeof hazRel === 'function') {
        hazRel('pol', -4);
        hazRel('med', -5);
      }
      msg = '⚠ ' + c.cs + ' 傷亡案逾期未啟動調查，議會與媒體介入關切（評鑑 -3、議會 -4、媒體 -5），督察室已強制立案。';
    } else if (c.st === 'report' && S.day > c.decDue) {
      repLose(2);
      if (typeof hazRel === 'function') hazRel('med', -4);
      lodDecide(c.id, 'std', '調查報告逾期未裁示（評鑑 -2、媒體 -4），系統依法定標準核定');
    }
  }
}
