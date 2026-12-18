// 戰術指揮：T-CERT 社區防災士（臺灣防災士輕搜救編組）
// 玩家到場前即在現場安全區進行初期輕搜救與疏導，玩家剛到時會看見他們正在救災；
// 僅受過輕搜救訓練，沒有空氣呼吸器與重型機具，能力低於消防菜鳥與義消（移動慢、效率低、易疲勞、耐熱極低）。
'use strict';

TAC_SKL.tcert = { n: '防災士', t: 1.5, w: 0.45, fat: 1.55 };
// 國軍救災支援班：未受過消防專業訓練（操作範圍比照 T-CERT 安全區輕搜救／搬運／疏導），但體能與作業速度比照消防菜鳥
TAC_SKL.mil = { n: '國軍救災', t: 1.25, w: 0.7, fat: 1.3 };

// T-CERT 與國軍救災班僅能進入完全無煙、無熱、無毒氣、無瓦礫的安全區執行輕搜救
// 水災（積水地下道）：不得涉入積水區
// 國軍救災班另配國軍制式 CBRN 裝備（防護面具＋濾毒罐、防護衣、手套、靴套）＝ C 級：
// 可進入含氧正常（≥19.5%）的 1 級化學污染區（低濃度毒氣／液體污染），但沒有空氣呼吸器，
// 不能進入濃煙、高熱、缺氧或 2 級以上（接近 IDLH）的危害區
function tacTcertSafe(B, x, q) {
  const n = x && B && B.L && B.L.N[x.c];
  if (n && n.water) return false;
  const cb = !!(q && q.mil);
  return (
    !!x &&
    !x.rub &&
    x.h < 0.02 &&
    x.s < 0.08 &&
    (x.gh || 0) < 0.1 &&
    (cb ? !((x.hz || 0) > TAC_PPE.C.p) : !(x.hz > 0)) &&
    x.o2 >= 19.5 &&
    !((x.cz || 0) > (cb ? 0.25 : 0.02))
  );
}
// 國軍救災班位於化學污染區（需戴防護面具）
const tacMilMask = (B, q) => {
  const x = q && q.mil && tacIn(q) ? tacCel(B, q.f, q.c) : null;
  return !!(x && ((x.cz || 0) > 0.02 || x.hz > 0));
};

// 輕搜救允許的指令：安全區初期輕搜救、人潮疏導、關門控煙、移動與撤出
const TAC_TCERTOK = { move: 1, exit: 1, search: 1, clear: 1, dctrl: 1 };

function tacTcertCan(B, q, k, f, c) {
  if (!q || !q.tcert) return '';
  const who = q.mil ? '國軍救災班' : 'T-CERT 防災士';
  if (!TAC_TCERTOK[k]) return who + '未受過專業消防訓練，限安全區輕搜救、搬運疏導與撤離（不執行滅火、破門或重型救助）';
  if (k === 'search' && f !== undefined && f >= 0) {
    const x = tacCel(B, f, c);
    if (x && x.vic > 0 && x.pin > 0 && typeof tacPinFree === 'function' && tacPinFree(x) <= 0)
      return '傷患受夾／重壓，超出' + who + '輕搜救能力，請改派消防救助組';
  }
  return '';
}

function tacTcertRefuse(B, q, k, f, c) {
  if (!q || !q.tcert || k === 'exit' || f === undefined || f < 0) return '';
  const who = q.mil ? '國軍救災班' : 'T-CERT 防災士';
  const rt = tacRoute(B, q, f, c).concat([[f, c]]);
  const bad = rt.find((p) => !tacTcertSafe(B, tacCel(B, p[0], p[1]), q));
  const bn = bad && B.L && B.L.N[bad[1]];
  if (bn && bn.water)
    return '拒絕：' + who + '不得涉入積水區（' + tacNm(B, bad[0], bad[1]) + '），請改由救生艇或水域救援組處理';
  if (!bad) return '';
  if (q.mil)
    return (
      '拒絕：國軍救災班僅配制式 C 級防護（防護面具＋防護衣，無空氣呼吸器），無法進入濃煙高熱／缺氧／高濃度化學危害或瓦礫的' +
      tacNm(B, bad[0], bad[1])
    );
  return '拒絕：' + who + '未配備呼吸器與重型防護，無法進入有煙熱／危害／瓦礫的' + tacNm(B, bad[0], bad[1]);
}

function tacTcertPickTarget(B, q) {
  // 優先尋找人潮需疏導或安全區尚未搜畢的空間（限地面層／安全層）
  const cands = [];
  for (const x of B.cells) {
    if (!tacTcertSafe(B, x, q)) continue;
    if (!B.out && x.f !== B.bf && Math.abs(x.f - B.bf) > 1) continue;
    if ((x.crowd || 0) > 0.35 && !B.sq.some((y) => y !== q && y.task === 'clear' && y.tf === x.f && y.tc === x.c)) {
      cands.push({ k: 'clear', x, pr: 20 + x.crowd * 10 });
      continue;
    }
    if (
      x.ty === 'room' &&
      !B.L.N[x.c].court &&
      x.srch < 1 &&
      !(x.pin > 0 && typeof tacPinFree === 'function' && tacPinFree(x) <= 0) &&
      !B.sq.some((y) => y !== q && y.task === 'search' && y.tf === x.f && y.tc === x.c)
    ) {
      cands.push({ k: 'search', x, pr: (x.f === B.bf ? 10 : 4) + (x.vic > 0 ? 5 : 0) });
    }
  }
  cands.sort((a, b) => b.pr - a.pr);
  for (const it of cands) {
    if (q) {
      if (tacTcertCan(B, q, it.k, it.x.f, it.x.c)) continue;
      if (tacTcertRefuse(B, q, it.k, it.x.f, it.x.c)) continue;
    } else {
      const ent = B.ents && B.ents[0];
      if (!ent) continue;
      const rt = tacPath(B, tacEF(B, ent), ent.c, it.x.f, it.x.c);
      if (rt.some((p) => !tacTcertSafe(B, tacCel(B, p[0], p[1])))) continue;
    }
    return it;
  }
  return null;
}

// 判斷本案是否屬於「城鎮韌性防空演習」或「重大災害」（lv >= 1），可供國軍救災支援班投入
function tacMilEligible(inc) {
  if (!inc) return false;
  if (inc.drill) return true;
  if (!inc.sd || !S.sday) return false;
  const c =
    S.sday.cur && S.sday.cur.id === inc.sd ? S.sday.cur : S.sday.wrap && S.sday.wrap.id === inc.sd ? S.sday.wrap : null;
  return !!(c && c.lv >= 1);
}

// 國軍救災支援班初始化（無假想敵之韌性演習或重大災害期間，中機率 45% 出現在現場並交由玩家指揮）
function tacMilInit(inc, B) {
  if (!tacMilEligible(inc) || B.rtf || inc.drillOpfor || B.psych || (B.water && B.water.mode !== 'flood')) return;
  if (rng() >= 0.45) return;
  const tier = rng() < 0.55 ? 'infantry' : 'reserve';
  const n = tacRint(4, 6);
  const veh = rng() < 0.55 ? (rng() < 0.55 ? 'open' : 'hardtop') : null;
  B.mil = {
    tier,
    nm: tier === 'infantry' ? '陸軍步兵救災班' : '後備動員救災班',
    n,
    veh,
    on: 0,
    gone: 0,
    arrT: S.t,
    aiT: 0,
  };
}

function tacMilSync(inc, B) {
  const M2 = B.mil;
  if (!M2 || M2.on || M2.gone) return;
  M2.on = 1;
  M2.arrT = S.t;
  const q = {
    u: 'mil',
    mil: 1,
    milTier: M2.tier,
    tcert: 1,
    sk: 'mil',
    ppe: 'C',
    cs: M2.tier === 'infantry' ? '陸軍救災班' : '後備救災班',
    code: '軍',
    ty: 'crew',
    n: M2.n,
    f: -1,
    c: 0,
    nf: -1,
    nc: 0,
    mt: 0,
    tf: -1,
    tc: 0,
    task: 'idle',
    air: 1,
    hp: 1,
    down: 0,
    carry: 0,
    line: 0,
    lt: 0,
    prev: null,
    resc: null,
    low: 0,
    ext: 0,
    wk: 0,
    tside: B.arr,
    side: B.arr,
    tmv: 0,
    pf: 0,
    len: 0,
    src: null,
    burst: 0,
    ent: null,
    ws: null,
    fat: 0.05,
    cyl: 0,
  };
  B.sq.push(q);
  radio(
    inc,
    M2.nm,
    M2.nm +
      '（' +
      M2.n +
      ' 人）' +
      (M2.veh ? '搭乘' + (M2.veh === 'open' ? '開頂式' : '硬頂式') + '悍馬車抵達現場' : '徒步抵達現場') +
      '，納入指揮官調度！未配呼吸器與重機具，可協助安全區輕搜救、搬運與疏導。',
  );
  tacEvt(inc, B, 'milestone', '🪖 ' + M2.nm + '到場支援救災（' + M2.n + ' 人，可指揮）');
}

function tacMilStep(inc, B, dt) {
  const M2 = B.mil;
  if (!M2 || !M2.on || M2.gone) return;
  const q = B.sq.find((x) => x.mil);
  if (!q) {
    M2.gone = 1;
    return;
  }
  if (tacIn(q) && !q.down && q.task !== 'exit' && !tacTcertSafe(B, tacCel(B, q.f, q.c), q)) {
    q.prev = null;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
    if (!M2.retW) {
      M2.retW = 1;
      radio(inc, q.cs, '危害超出 C 級防護！國軍救災班無空氣呼吸器，立即撤退至安全區待命！');
    }
    return;
  }
  if (tacMilMask(B, q) && !M2.maskW) {
    M2.maskW = 1;
    radio(inc, q.cs, '進入化學污染區，全班戴上制式防護面具、著防護衣（C 級），完成後至除污站除污！');
  }
  M2.aiT = (M2.aiT || 0) - (dt || 0.25);
  if (M2.aiT > 0) return;
  M2.aiT = 1.8;
  if (q.down || q.carry || q.tmv || q.task !== 'idle') return;
  if (q.fat >= 0.88) {
    if (tacIn(q)) {
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
      return;
    }
    M2.gone = 1;
    q.gone = 1;
    radio(inc, q.cs, '國軍救災班體力已達上限，撤離至外圍休整待命。');
    return;
  }
  if (!q.pc) {
    const tg = tacTcertPickTarget(B, q);
    if (tg) tacOrder(inc, q, tg.k, tg.x.f, tg.x.c, 1);
  }
}

function tacMilHTML(B) {
  const M2 = B.mil;
  if (!M2) return '';
  const q = B.sq.find((x) => x.mil);
  const st = M2.gone
    ? '已撤至外圍休整'
    : !M2.on
      ? '抵達中'
      : (q && q.task !== 'idle' ? '救災協勤中' : '安全區待命') +
        '（' +
        (q ? q.n : M2.n) +
        ' 人・' +
        (M2.veh ? (M2.veh === 'open' ? '開頂悍馬' : '硬頂悍馬') : '徒步') +
        '）';
  return (
    '<div class="row"><span>🪖 國軍救災支援</span><span><b style="color:#a3e635">' +
    esc(M2.nm) +
    '</b>　' +
    st +
    '</span></div>' +
    '<div class="row"><span>🛡️ 防護</span><span>國軍制式 C 級 CBRN（防護面具＋濾毒罐、防護衣）' +
    (q && tacMilMask(B, q) ? '・<b style="color:#facc15">面具已戴上</b>' : '') +
    '</span></div>' +
    (typeof portraitMilHTML === 'function'
      ? portraitMilHTML(null, B, { compact: 1, st, mask: !!(q && tacMilMask(B, q)) })
      : '')
  );
}

// 戰術板初始化：在消防隊到場前，模擬防災士已展開初期輕搜救，使玩家打開戰術畫面時即見其正在救災
function tacTcertInit(inc, B) {
  tacMilInit(inc, B);
  // 水域案件中僅「積水地下道」適合防災士協勤（勸阻車輛涉水、疏導圍觀）；溺水／溪流等仍交由專業水域救援
  if (!inc || !inc.tcert || B.rtf || (B.water && B.water.mode !== 'flood') || B.psych) return;
  const vil = inc.tcertN || '社區';
  const n = tacRint(2, 4);
  const T2 = (B.tcert = {
    vil,
    n,
    on: 0,
    gone: 0,
    act: [],
    start: null,
    handT: 0,
    aiT: 0,
  });
  const first = tacTcertPickTarget(B, null);
  if (first) {
    T2.start = { k: first.k, f: first.x.f, c: first.x.c };
    if (first.k === 'search') {
      first.x.srch = Math.max(first.x.srch || 0, 0.35 + rng() * 0.3);
      T2.act.push('正在' + tacNm(B, first.x.f, first.x.c) + '進行輕搜救');
    } else if (first.k === 'clear') {
      first.x.crowd = Math.max(0.35, (first.x.crowd || 0) - 0.12);
      T2.act.push('正在' + tacNm(B, first.x.f, first.x.c) + '協助民眾疏導');
    }
  } else {
    T2.act.push('在外圍安全區引導民眾疏散與清點');
  }
}

// 同步至戰術小組：玩家一進場即看到防災士／國軍救災班正在作業
function tacTcertSync(inc, B) {
  tacMilSync(inc, B);
  const T2 = B.tcert;
  if (!T2 || T2.on || T2.gone) return;
  T2.on = 1;
  T2.t0 = S.t;
  if (B.water) {
    if (T2.act.indexOf('在地下道入口勸阻車輛涉水') < 0) T2.act.push('在地下道入口勸阻車輛涉水');
    // 地下道兩端高處道路聚集圍觀民眾與準備涉水的機車騎士
    // 只選從入口不必涉水即可抵達的道路格
    const ent = B.ents && (B.ents.find((e) => e.side === B.arr) || B.ents[0]);
    const lanes = B.cells.filter((x) => {
      if (!(B.L.N[x.c] && B.L.N[x.c].lane && !B.L.N[x.c].water) || !ent) return false;
      const rt = tacPath(B, tacEF(B, ent), ent.c, x.f, x.c);
      return !rt.some((p) => B.L.N[p[1]] && B.L.N[p[1]].water);
    });
    for (let i = 0; i < Math.min(2, lanes.length); i++) {
      const x = lanes[Math.floor((i * (lanes.length - 1)) / Math.max(1, Math.min(2, lanes.length) - 1))];
      x.crowd = Math.max(x.crowd || 0, 0.5 + rng() * 0.15);
    }
  }
  T2.handT = S.t + 75;
  const st = T2.start && tacTcertSafe(B, tacCel(B, T2.start.f, T2.start.c)) ? T2.start : null;
  const q = {
    u: 'tcert',
    tcert: 1,
    sk: 'tcert',
    ppe: 'C',
    cs: T2.vil + '防災士',
    code: '防',
    ty: 'crew',
    n: T2.n,
    f: st ? st.f : -1,
    c: st ? st.c : 0,
    nf: st ? st.f : -1,
    nc: st ? st.c : 0,
    mt: 0,
    tf: st ? st.f : -1,
    tc: st ? st.c : 0,
    task: st ? st.k : 'idle',
    air: 1,
    hp: 1,
    down: 0,
    carry: 0,
    line: 0,
    lt: 0,
    prev: null,
    resc: null,
    low: 0,
    ext: 0,
    wk: st ? 1.2 : 0,
    tside: B.arr,
    side: B.arr,
    tmv: 0,
    pf: 0,
    len: 0,
    src: null,
    burst: 0,
    ent: null,
    ws: null,
    fat: 0.12,
    cyl: 0,
  };
  B.sq.push(q);
  radio(
    inc,
    T2.vil + ' T-CERT',
    '我們是' +
      T2.vil +
      ' T-CERT 防災士（' +
      T2.n +
      ' 人），' +
      T2.act.join('、') +
      '；我們僅受過輕搜救訓練，火場主攻與重型救助請消防隊接手！',
  );
  tacEvt(inc, B, 'milestone', T2.vil + ' T-CERT 防災士現場輕搜救協勤（' + T2.n + ' 人）');
}

// 每幀：防災士與國軍救災班自主執行安全區輕搜救，遇煙熱立即撤出、體力透支或交接後退居外圍
function tacTcertStep(inc, B, dt) {
  tacMilStep(inc, B, dt);
  const T2 = B.tcert;
  if (!T2 || !T2.on || T2.gone) return;
  const q = B.sq.find((x) => x.tcert && !x.mil);
  if (!q) {
    T2.gone = 1;
    return;
  }
  // 若所在位置突然出現煙熱／危險，立即安全撤出
  if (tacIn(q) && !q.down && q.task !== 'exit' && !tacTcertSafe(B, tacCel(B, q.f, q.c))) {
    q.prev = null;
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
    if (!T2.retW) {
      T2.retW = 1;
      radio(inc, q.cs, '煙熱逼近！防災士沒有呼吸器，立即撤退至外圍安全區！');
    }
    return;
  }
  T2.aiT = (T2.aiT || 0) - (dt || 0.25);
  if (T2.aiT > 0) return;
  T2.aiT = 1.8;
  if (q.down || q.carry || q.tmv || q.task !== 'idle') return;
  // 體力不支或已完成交接時退居外圍
  const hasPro = B.sq.some((x) => !x.tcert && !x.sdb && !x.vol && !x.epa);
  if (q.fat >= 0.72 || (S.t >= T2.handT && hasPro && !tacTcertPickTarget(B, q))) {
    if (tacIn(q)) {
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
      return;
    }
    T2.gone = 1;
    q.gone = 1;
    radio(
      inc,
      q.cs,
      q.fat >= 0.72
        ? '防災士體力消耗過大，現場輕搜救已交接給消防隊，退居外圍協助民眾安置。'
        : '安全區輕搜救與疏導已交接給消防隊，T-CERT 防災士退居外圍協助安置。',
    );
    tacEvt(inc, B, 'milestone', T2.vil + ' T-CERT 完成交接退居外圍');
    return;
  }
  // 玩家未手動接管時，主動持續安全區輕搜救與疏導
  if (!q.pc) {
    const tg = tacTcertPickTarget(B, q);
    if (tg && tacOrder(inc, q, tg.k, tg.x.f, tg.x.c, 1)) {
      if (tg.k === 'search') T2.lastAct = '輕搜救 ' + tacNm(B, tg.x.f, tg.x.c);
      else T2.lastAct = '疏導 ' + tacNm(B, tg.x.f, tg.x.c);
    }
  }
}

function tacTcertHTML(B) {
  let h = tacMilHTML(B);
  const T2 = B.tcert;
  if (!T2) return h;
  const q = B.sq.find((x) => x.tcert && !x.mil);
  const st = T2.gone
    ? '已交接退居外圍'
    : !T2.on
      ? '現場準備中'
      : q && q.task !== 'idle'
        ? '輕搜救中（' + (q.n || T2.n) + ' 人）'
        : '安全區待命（' + (q ? q.n : T2.n) + ' 人）';
  h +=
    '<div class="row"><span>T-CERT 防災士</span><span>' +
    '<b style="color:#fb923c">' +
    esc(T2.vil) +
    '</b>　' +
    st +
    '</span></div>';
  if (typeof portraitTcertHTML === 'function') h += portraitTcertHTML({ tcert: 1, tcertN: T2.vil }, { compact: 1, st });
  return h;
}
