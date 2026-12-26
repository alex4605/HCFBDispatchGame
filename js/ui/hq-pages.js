// 局本部各科室頁面（指揮中心、ARR 編輯器、秘書室、民力、救護、搶救、管理）與總覽
// 由 hq.js 拆出：載入順序緊接在 hq.js 之後（同一個全域範圍，函式與常數照原順序）
// 接續檔：hq-overview.js（科室按鈕、指標、議會與新分隊預覽）
'use strict';

/** 指揮科長的話：越前面越優先；人補上來、交接漣漪過了之後就不再談出缺 @type {TextLine[]} */
const CC_SAY_LINES = [
  ...TRAIT_CC_LINES,
  ...lineGroup({ mode: 'rescue' }, [
    // 富安商場大火之後三天內
    {
      on: (x) => lineSince(x, x.r.mallDay, 2) && x.r.mallLost,
      t: '指揮科長：「錄音我聽了三次。下次要再快一點。」',
    },
    {
      act: { disp: [2] },
      on: (x) => lineSince(x, x.r.mallDay, 2),
      t: '指揮科長：「那晚電話一直進來，每一通都有人接。」他說完，把耳機戴回去，過了一下又拿下來：「謝謝。」',
    },
    { on: (x) => lineSince(x, x.r.mallDay, 2), t: '指揮科長：「那晚我一個人接了十幾通。這次車都有到。」' },
    {
      act: { disp: [0, 2] },
      on: () => !!S.cc.old,
      t: '指揮科長坐在唯一那一席，跟您點了個頭，又把耳機戴回去。',
    },
    { act: { disp: [0, 2] }, t: '指揮科長：「新系統比較快。旁邊那張椅子，還空著。」' },
    { act: { disp: [0, 4] }, t: '指揮科長：「旁邊有人的時候，電話聽起來沒那麼大聲。」' },
    { t: '指揮科長：「昨天有兩通同時進來，兩通都有人接。我想跟您說這件事。」' },
  ]),
  {
    mode: 'cont',
    act: { disp: [0, 2] },
    shift: [0, 0.4],
    t: '指揮科長：「您走的時候，夜班旁邊還有人可以換手。後來出缺一直沒補，常常就我跟一個派遣員。您回來了，我比較敢開口。」',
  },
  {
    act: { disp: [0, 2] },
    shift: [0, 0.4],
    t: '指揮科長：「這幾年出缺一直沒補，想轉內勤的都去了科室。夜班常常就我跟一個派遣員，您看到的那幾張空桌，都是有編制的。」',
  },
  { act: { disp: [0, 2] }, t: '指揮科長：「還是兩個人顧整個港都。撐得住，只是撐得很緊。」' },
  { act: { disp: [4] }, shift: [0.4], t: '指揮科長：「出缺牌收了好幾張，我現在交班會準時了。」' },
];

/**
 * 指揮中心說明：介面只寫現況與規則；背景（出缺為什麼沒補）交給指揮科長口述，
 * 只在還缺人、而且局裡還在談老局長時說（交接漣漪見 src/ui/legacy.ts）
 */
function hqCCIntro(cc) {
  const vac = 6 - cc.disp;
  let t =
    '編制 <b>6 席派遣員</b>，目前在席 <b>' +
    cc.disp +
    ' 席</b>' +
    (vac > 0 ? '、出缺 ' + vac + ' 席（空桌掛「出缺」牌）' : '，編制全數補齊') +
    '；你坐鎮中央，在<b>指揮科長</b>身後拍板。第 1 席免維護費，可增聘到 <b>6 席</b>（每席派出一件後要忙一陣子才能接下一件，分隊越多越需要增席），每席旁設有三色柱狀燈號（紅火警／黃救助／藍救護）。';
  if (cc.old) t += '<br>派遣系統老舊，每派出一件佔席時間加倍；到災害管理科用 1 個重建額度換新，或增聘派遣員分擔。';
  const say = lineFirst(CC_SAY_LINES);
  if (say) t += '<br><span class="ccsay">' + say + '</span>';
  return t;
}

// ① 救災救護指揮中心（含室內俯視圖＋派遣員／護理師聘用）
function hqCCHTML() {
  const cc = S.cc || (S.cc = { disp: 1, nurse: 0, dispOn: 1, nurseOn: 1, t: 0 });
  const extraDisp = Math.max(0, cc.disp - 1);
  const upkeep = extraDisp * ECON.ccDispUpkeep + cc.nurse * ECON.ccNurseUpkeep;
  let h = '<div class="ccwrap"><canvas id="ccView" width="340" height="252"></canvas></div>';
  h += '<div class="sub" style="margin:6px 0 4px">' + hqCCIntro(cc) + '</div>';
  h +=
    '<div class="shopg">指揮中心人力配置 <span class="sub">（每日增聘維護費 ' +
    fmtMoney(upkeep) +
    '）</span></div><div class="buy hqbuy">';
  h +=
    '<button data-cc="disp"' +
    (cc.disp >= 6 || S.money < ECON.ccDispHire ? ' disabled' : '') +
    '><b>增聘派遣員</b> <span class="sub">在席 ' +
    cc.disp +
    '/6</span><br><span class="sub">自動依編組派遣與補派 · ' +
    fmtMoney(ECON.ccDispHire) +
    '（維護 ' +
    fmtMoney(ECON.ccDispUpkeep) +
    '/日）</span></button>';
  h +=
    '<button data-cc="nurse"' +
    (cc.nurse >= 2 || S.money < ECON.ccNurseHire ? ' disabled' : '') +
    '><b>增聘分流護理師</b> <span class="sub">在席 ' +
    cc.nurse +
    '/2' +
    (S.nurseSaved ? ' · 已免派 ' + S.nurseSaved + ' 車' : '') +
    '</span><br><span class="sub">自動 DA-CPR、推播急救先鋒、篩檢不緊急救護勸導免派車 · ' +
    fmtMoney(ECON.ccNurseHire) +
    '（維護 ' +
    fmtMoney(ECON.ccNurseUpkeep) +
    '/日）</span></button>';
  h +=
    '<button data-cctog="disp" class="' +
    (cc.dispOn ? 'on' : '') +
    '"><b>自動派遣</b><br><span class="sub">' +
    (cc.dispOn ? '開啟中（點擊暫停）' : '已暫停（點擊開啟）') +
    '</span></button>';
  if (cc.nurse > 0)
    h +=
      '<button data-cctog="nurse" class="' +
      (cc.nurseOn ? 'on' : '') +
      '"><b>護理師分流</b><br><span class="sub">' +
      (cc.nurseOn ? '開啟中（點擊暫停）' : '已暫停（點擊開啟）') +
      '</span></button>';
  h += '</div>';
  h += ccLoadHTML();
  h += '<div class="sub" style="margin:6px 0">' + ccMoodLine() + '</div>';
  h += hqArrHTML();
  return h;
}

/** ARR 編輯器目前展開的案類群組 */
let hqArrOpen = '';
// 案類 ARR 編輯器：依案類分組，逐案類調整初派車種與數量（救護車可切換 ALS）
function hqArrHTML() {
  const nCus = S.arr ? Object.keys(S.arr).length : 0;
  let h =
    '<div class="shopg">ARR 派遣編組 <span class="sub">（已自訂 ' +
    nCus +
    ' 類）</span></div><div class="sub" style="margin-bottom:6px">案件詳情「派遣」分頁最上方的「依 ARR 派遣」會照這裡的編組初派。自訂過的案類，增聘派遣員自動派遣時也改依 ARR 初派；之後仍依現場回報補足缺口。救護案件依主訴分流：心跳停止與明顯死亡使用下方兩組專屬 ARR，其他危急主訴會把 BLS 救護車升為 ALS。</div>';
  // 查明前不知道真相的案類（惡作劇、謊報）不列：派遣時照報案內容編組
  /** @type {Array<[string, string[]]>} */
  const groups = [['主訴', Object.keys(ARR_VIRT)]];
  for (const cls of ['救護', '火警', '救助', '其他', '公務'])
    groups.push([cls, Object.keys(KIND).filter((k) => KIND[k].cls === cls && !KIND[k].disguise)]);
  const opts =
    '<option value="">＋車種</option>' +
    ARR_CODES.map((c) => '<option value="' + c + '">' + esc(LB[c] || c) + '</option>').join('');
  for (const [g, ks] of groups) {
    if (!ks.length) continue;
    const open = hqArrOpen === g,
      cus = ks.filter((k) => arrCustom(k)).length;
    h +=
      '<button class="arr-grp' +
      (open ? ' on' : '') +
      '" data-arrgrp="' +
      g +
      '">' +
      (open ? '▾ ' : '▸ ') +
      (g === '主訴' ? '救護主訴分流' : g + '案類') +
      ' <span class="sub">' +
      ks.length +
      ' 類' +
      (cus ? ' · 已自訂 ' + cus : '') +
      '</span></button>';
    if (!open) continue;
    h += '<div class="arr-list">';
    for (const k of ks) {
      const l = arrGet(k),
        c = arrCustom(k);
      h +=
        '<div class="arr-row"><div class="arr-n"><b>' +
        esc(arrName(k)) +
        '</b>' +
        (c ? ' <span class="arr-tag">自訂</span>' : '') +
        '</div><div class="arr-chips">';
      l.forEach((x, i) => {
        const a = k + '|';
        h +=
          '<span class="arr-chip">' +
          esc(LB[x[0]] || x[0]) +
          (x[2] ? '<i>ALS</i>' : '') +
          '×' +
          x[1] +
          '<button data-arred="' +
          a +
          'dec|' +
          i +
          '" aria-label="減少">−</button><button data-arred="' +
          a +
          'inc|' +
          i +
          '" aria-label="增加">＋</button>' +
          (x[0] === '91'
            ? '<button data-arred="' + a + 'als|' + i + '">' + (x[2] ? '改 BLS' : '改 ALS') + '</button>'
            : '') +
          '</span>';
      });
      if (!l.length) h += '<span class="sub">（不派車）</span>';
      h += '<select data-arradd="' + k + '" aria-label="加入車種">' + opts + '</select>';
      if (c) h += '<button class="arr-rst" data-arred="' + k + '|reset|0">恢復預設</button>';
      h += '</div></div>';
    }
    h += '</div>';
  }
  return h;
}

// ①-B 秘書室（公務預算預估、民間／廟宇／企業捐贈待辦佇列、交車與車損理賠紀錄）
function hqSecHTML() {
  const dons = S.donations || [];
  const donCh = Math.round(econDonChance() * 100);
  let h =
    secChiefHTML() +
    (dons.length ? hqDonHTML() : '') + // 有捐贈待辦就放最上面
    secMailHTML() +
    '<div class="sub" style="margin-bottom:6px">公務預算、撥款與保險理賠帳務已移至<b>會計室</b>。民意越高，民間捐贈意願越高（目前日捐贈觸發率約 <b>' +
    donCh +
    '%</b>）。</div>';
  h += stageSecHTML();
  {
    const gs = termGoalState(termEnsure());
    h += cityLinkHTML(
      'city',
      '施政目標',
      '目前符合 ' + gs.filter((g) => g.ok && !g.na).length + ' / ' + gs.length + ' 項，年終才結算',
    );
  }
  h += traitHTML();
  h += dayRepHqHTML();
  {
    const P = pubEnsure();
    h += '<div class="shopg">新聞發言人</div><div class="buy hqbuy ems-train">';
    for (const k in PUB_SPK) {
      const o = PUB_SPK[k];
      h +=
        '<button data-pubspk="' +
        k +
        '"' +
        (String(P.spk) === k ? ' class="on"' : '') +
        '><b>' +
        o.n +
        '</b> <span class="sub">' +
        (o.cost ? '每日 ' + fmtMoney(o.cost) : '免費') +
        '</span><br><span class="sub">' +
        o.d +
        '</span></button>';
    }
    h +=
      '</div><div class="sub" style="margin-bottom:6px">重大案件現場開設聯訪處可避免謠言；累計謠言 ' +
      P.rum +
      ' 則。媒體關係越差，負面消息對民意的衝擊越大。</div>';
  }

  h += (dons.length ? '' : hqDonHTML()) + hqDonDoneHTML();
  return h;
}

// ④ 災害搶救科（車輛改裝中心、救災車輛增購與全市人員裝備整備統一入口）
function hqRescueHTML() {
  const gs = hqGearSummary();
  const tab = hqRescTab;
  const dn = (S.donations || []).length;
  let h = '<div class="ems-seg" role="tablist" aria-label="災害搶救科業務分頁">';
  h += '<button class="' + (tab === 'fleet' ? 'on' : '') + '" data-resctab="fleet">車輛與改裝</button>';
  h +=
    '<button class="' +
    (tab === 'buy' ? 'on' : '') +
    '" data-resctab="buy">車輛採購' +
    (dn ? '（捐贈 ' + dn + '）' : '') +
    '</button>';
  h +=
    '<button class="' +
    (tab === 'gear' ? 'on' : '') +
    '" data-resctab="gear">人員裝備（' +
    gs.upg +
    '/' +
    gs.tot +
    '）</button>';
  h += '</div>';
  if (tab === 'gear') return h + hqGearUnifiedHTML();
  // 採購獨立一頁：按下去就扣款，不和改裝、車況放在一起
  if (tab === 'buy') {
    h +=
      '<div class="sub" style="margin-bottom:6px">增購滅火、救助與特種車輛，按下車種就會付款並配屬到選定的分隊。</div>';
    if (dn)
      h +=
        '<button class="hqgarbtn" ' +
        hqDonGo() +
        '><span class="hqgar-t">🎁 有 ' +
        dn +
        ' 件捐贈等你處理</span><span class="hqgar-s">捐贈方出錢，捐車選好車種、分隊與配備就能交車；捐裝備選好裝到哪輛車</span></button>';
    return h + '<div class="shopg">選擇配屬分隊</div>' + hqStationSelectHTML(false) + hqVehGridHTML('rescue');
  }
  h += '<div class="sub" style="margin-bottom:6px">全車系改裝整備，以及車隊的車況、大修與汰換。</div>';
  h +=
    '<button data-garage="tpl:11" class="hqgarbtn"><span class="hqgar-t">🔧 局本部車輛改裝中心</span><span class="hqgar-s">全 20 車系出廠範本・車體升級・2D 器材櫃網格客製</span></button>';
  return h + fleetSummaryHTML();
}

// ⑤ 災害管理科（成立新分隊）
function hqMgmtHTML() {
  let h =
    rbMgmtHTML() +
    '<div class="sub" style="margin-bottom:6px">規劃全市分隊布點與新設分隊成立作業（目前已成立 <b>' +
    S.nst +
    '</b> / ' +
    SPOT.length +
    ' 個分隊；每增設 1 個分隊每日撥款約 +' +
    fmtMoney(ECON.stBonus + ECON.recurSt) +
    '（政策預算上限 ' +
    fmtMoney(econBudgetCap()) +
    '），日常進線頻率同步依分隊數成比例提升，目前 <b>×' +
    spawnFreq().toFixed(2) +
    '</b>）。</div>';
  h += newStHTML();
  if (S.nst >= SPOT.length) {
    h +=
      '<div class="note" style="color:var(--grn);border-color:rgba(93,202,165,.35);background:rgba(93,202,165,.08)">全市規劃之 ' +
      SPOT.length +
      ' 個分隊皆已成立完畢！</div>';
  }
  h += hqKpiHTML();
  h += '<div class="shopg">已成立的新分隊</div><div class="hqstlist">';
  for (let i = NST0; i < S.nst; i++)
    h += '<span class="hqst on">' + SPOT[i].n + '分隊 <i>' + STN_SIZES[stnSize(i)].n + '</i></span>';
  if (S.nst === NST0) h += '<span class="sub">還沒有新成立的分隊。</span>';
  h += '</div>';
  h += lgHTML();
  h += syncHTML();
  // 特殊日：預警、進行中或收尾時置頂，平時放在最下方
  {
    const sd = sdayHQHTML();
    h = S.sday && (S.sday.cur || S.sday.wrap || (S.sday.sched && !S.sday.sched.hide)) ? sd + h : h + sd;
  }
  return h;
}

// 局本部各科待處理彙整（供頂欄「局本部」徽章、分頁紅點與快速跳轉條共用）
function hqPending() {
  const sec = (S.donations || []).length;
  const prevBase = prevPending();
  const fiOpen = ((S.fi && S.fi.cases) || []).filter((c) => c.st === 'open').length;
  const prev = prevBase + fiOpen;
  const civil = civPending();
  const sday = S.sday && (S.sday.cur || S.sday.wrap || (S.sday.sched && !S.sday.sched.hide)) ? 1 : 0;
  const rb = legacyRescue() ? rbLeft() : 0;
  const mgmt = sday + (rb ? 1 : 0);
  const lod = lodPending();
  const insp = INSP.err.length + INSP.stuck.length + lod;
  const parts = [];
  if (sec) parts.push('捐贈待審 ' + sec);
  if (prev) parts.push('火災預防 ' + prev);
  if (civil) parts.push('民力危機 ' + civil);
  if (lod) parts.push('職安傷亡調查 ' + lod);
  if (rb) parts.push('重建額度 ' + rb);
  if (sday) parts.push(S.sday && S.sday.cur ? '特殊日應變中' : '特殊日預警');
  return {
    sec,
    prev,
    civil,
    mgmt,
    rb,
    sday,
    lod,
    insp,
    total: sec + prev + civil + mgmt + lod,
    tip: parts.length ? '待處理：' + parts.join(' · ') : '',
  };
}
