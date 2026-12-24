// 局本部各科室頁面（指揮中心、ARR 編輯器、秘書室、民力、救護、搶救、管理）與總覽
// 由 hq.js 拆出：載入順序緊接在 hq.js 之後（同一個全域範圍，函式與常數照原順序）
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
        ' 件捐贈車等你規劃交車</span><span class="hqgar-s">捐贈方出錢，選好車種、分隊與配備就能交車</span></button>';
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
    ' 個分隊；每增設 1 個分隊每日公務預算基本額度 +' +
    fmtMoney(ECON.stBonus) +
    '（市府每日總撥款上限 ' +
    fmtMoney(econBudgetCap()) +
    '），日常進線頻率同步依分隊數成比例提升，目前 <b>×' +
    spawnFreq().toFixed(2) +
    '</b>）。</div>';
  if (S.nst < SPOT.length) {
    const n2 = SPOT[S.nst].n,
      rur = SABS[n2] || SABSN[n2];
    const nc = econNewStationCost(S.nst);
    h += '<div class="shopg">成立新分隊</div>';
    h +=
      '<button data-newst="1" class="hqnewst"' +
      (S.money < nc.total ? ' disabled' : '') +
      '>' +
      '<b>成立 ' +
      n2 +
      '分隊</b> <span class="mono" style="color:var(--amb)">' +
      fmtMoney(nc.total) +
      '</span><br>' +
      (nc.extra
        ? '<span class="sub">廳舍 ' +
          fmtMoney(nc.base) +
          '＋依車輛模板加購選配 ' +
          fmtMoney(nc.extra) +
          '（可至「局本部車輛改裝中心」調整範本或關閉自動套用）</span><br>'
        : '') +
      '<span class="sub">廳舍與基本編制：標準幫浦車 1 輛、救護車 1 輛、警備車 1 輛' +
      (rur ? '、越野警備車 1 輛（鄉間分隊）' : '') +
      '；其餘車輛可自購或等待民間捐贈，成立後自動重編大隊轄區</span></button>';
    h += hqNewStPreviewHTML(kpiNewStationPreview());
  }
  if (S.nst >= SPOT.length) {
    h +=
      '<div class="note" style="color:var(--grn);border-color:rgba(93,202,165,.35);background:rgba(93,202,165,.08)">全市規劃之 ' +
      SPOT.length +
      ' 個分隊皆已成立完畢！</div>';
  }
  h += hqKpiHTML();
  h += '<div class="shopg">規劃成立分隊進度</div><div class="hqstlist">';
  /** @type {string[]} 還沒設立的分隊：列出接下來幾個，其餘收合 */
  const wait = [];
  for (let i = NST0; i < SPOT.length; i++) {
    const nm = SPOT[i].n,
      open = i < S.nst,
      next = i === S.nst;
    const tag =
      '<span class="hqst' +
      (open ? ' on' : next ? ' next' : '') +
      '">' +
      nm +
      '分隊 <i>' +
      (open ? '已成立' : next ? '下一順位' : '待設立') +
      '</i></span>';
    if (open) h += tag;
    else wait.push(tag);
  }
  h += moreList('hqstWait', wait, 6, '個分隊');
  h += '</div>';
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

/** 會計人事子分頁：acct 會計、hr 人事 */
let hqAhSub = 'acct';

/** 各科辦公室畫面要不要顯示：預設顯示，收起後每一科都收起並記住（只存在這台裝置） */
const HQ_OFFICE_KEY = 'hcfb.hq.office';
let hqOfficeHide = false;
try {
  hqOfficeHide = localStorage.getItem(HQ_OFFICE_KEY) === 'off';
} catch {}
const hqOfficeOn = () => !hqOfficeHide;
function hqOfficeToggle() {
  hqOfficeHide = !hqOfficeHide;
  try {
    localStorage.setItem(HQ_OFFICE_KEY, hqOfficeHide ? 'off' : 'on');
  } catch {}
}
function hqHTML() {
  if (hqTab === 'hr') {
    hqTab = 'acct';
    hqAhSub = 'hr';
  }
  if (hqTab === 'train') hqTab = 'cc';
  const cur = HQ_TABS.find((t) => t[0] === hqTab) || HQ_TABS[0];
  const P = hqPending();
  let body;
  if (stageLocked(hqTab)) body = stageLockHTML(hqTab);
  else if (hqTab === 'cc') body = hqCCHTML();
  else if (hqTab === 'sec') body = hqSecHTML();
  else if (hqTab === 'acct')
    body =
      '<div class="hqtabs" style="grid-template-columns:1fr 1fr;margin-bottom:6px"><button data-hqtab="acct:acct"' +
      (hqAhSub !== 'hr' ? ' class="on"' : '') +
      '>會計</button><button data-hqtab="acct:hr"' +
      (hqAhSub === 'hr' ? ' class="on"' : '') +
      '>人事</button></div>' +
      (hqAhSub === 'hr' ? hqHrHTML() : hqAcctHTML());
  else if (hqTab === 'insp' || hqTab === 'stats') body = hqInspHTML();
  else if (hqTab === 'prev' || hqTab === 'haz' || hqTab === 'fi') body = hqPrevHTML();
  else if (hqTab === 'civil') body = hqCivilFullHTML();
  else if (hqTab === 'ems') body = hqEmsFullHTML();
  else if (hqTab === 'rescue') body = hqRescueHTML();
  else body = hqMgmtHTML();
  const quick = [];
  if (P.sec) quick.push('<button class="hqqa" ' + hqDonGo() + '>🎁 捐贈待審 ' + P.sec + '</button>');
  if (P.prev) quick.push('<button class="hqqa" data-hqtab="prev">⚗ 火災預防 ' + P.prev + '</button>');
  if (P.civil) quick.push('<button class="hqqa err" data-hqtab="civil">⚠ 民力危機 ' + P.civil + '</button>');
  if (P.lod) quick.push('<button class="hqqa err" data-hqtab="insp:lod">⚖️ 傷亡調查 ' + P.lod + '</button>');
  if (P.rb) quick.push('<button class="hqqa" data-hqtab="mgmt">🏗 重建額度 ' + P.rb + '</button>');
  if (P.sday)
    quick.push(
      '<button class="hqqa sday" data-hqtab="mgmt">🌀 ' +
        (S.sday && S.sday.cur ? '特殊日應變中' : '特殊日預警') +
        '</button>',
    );
  if (councilAsk()) quick.push('<button class="hqqa" data-goplace="council">🗳 議會質詢待回應</button>');
  const inspErr = P.insp - P.lod;
  if (inspErr > 0) quick.push('<button class="hqqa err" data-hqtab="insp:diag">🔎 督察異常 ' + inspErr + '</button>');
  return (
    '<div class="dtop"><div class="row" style="padding:0"><span style="font-size:15px;font-weight:600">🏛️ 港都市政府消防局 · 局本部</span>' +
    '<span class="mono" style="color:var(--amb)">經費 ' +
    fmtMoney(S.money) +
    '</span></div>' +
    (MGMT_TABS.includes(hqTab)
      ? '<div class="mgmtbar">' +
        mgmtRunBtn() +
        '<span class="sub">' +
        (mgmtRun ? '時間照常流逝' : '畫面開啟期間遊戲已暫停') +
        '</span></div>'
      : '') +
    '<div class="sub hq-cur" style="margin-top:2px">' +
    '<b>' +
    cur[1].replace(/（.*/, '') +
    '</b><span class="hq-lk"><button data-stnhq="1" class="trfold">🚒 成德分隊平面圖</button>' +
    (hqTab !== 'cc'
      ? '<button data-hqoffice="1" class="trfold">' + (hqOfficeOn() ? '▴ 收起辦公室' : '▾ 看辦公室') + '</button>'
      : '') +
    '</span></div>' +
    '<div class="hqtabs">' +
    HQ_TABS.map(([k, full, short]) => {
      const cnt =
        k === 'sec'
          ? P.sec
          : k === 'prev'
            ? P.prev
            : k === 'civil'
              ? P.civil
              : k === 'mgmt'
                ? P.mgmt
                : k === 'insp'
                  ? P.insp
                  : 0;
      const bCls = k === 'mgmt' ? 'hqbdg blu' : k === 'insp' || k === 'civil' ? 'hqbdg red' : 'hqbdg';
      const bTxt = k === 'mgmt' ? '!' : String(cnt);
      return (
        '<button class="hqtab' +
        (hqTab === k ? ' on' : '') +
        (cnt && (k !== 'insp' || P.lod) ? ' has-don' : '') +
        '" data-hqtab="' +
        k +
        '" title="' +
        full +
        '">' +
        (stageLocked(k) ? '<span style="opacity:.5">🔒' + short + '</span>' : short) +
        (cnt ? '<span class="' + bCls + '">' + bTxt + '</span>' : '') +
        '</button>'
      );
    }).join('') +
    '</div>' +
    (quick.length ? '<div class="hqqbar"><span class="sub">待辦：</span>' + quick.join('') + '</div>' : '') +
    '</div>' +
    (hqTab !== 'cc' && hqOfficeOn()
      ? '<div class="ccwrap deptwrap"><canvas id="hqDeptView" width="340" height="220"></canvas></div>'
      : '') +
    body
  );
}

// 到場時間 KPI 面板（災害管理科）
function hqKpiHTML() {
  const w = kpiSummary(0, 7);
  const L = S.kpi && S.kpi.last;
  let h =
    '<div class="shopg">到場時間 KPI（首車 ' +
    KPI_T +
    ' 秒內，目標 ' +
    Math.round(KPI_GOAL * 100) +
    '%）</div><div class="kpi-box"><div class="sub" style="margin-bottom:4px">每日達成率影響評鑑；首車超過 ' +
    EMS_ARR_STD[3] +
    ' 秒（危急個案 ' +
    EMS_ARR_CRIT[3] +
    ' 秒）的案件，民眾當下就會不滿，直接扣民意。</div>';
  h +=
    '<div class="kpi-row"><span>近 7 天達成率</span><b style="color:' +
    (w.rate >= KPI_GOAL ? 'var(--grn)' : 'var(--red)') +
    '">' +
    (w.n ? Math.round(w.rate * 100) + '%' : '—') +
    '</b><span class="sub">' +
    w.n +
    ' 件 · 平均首車 ' +
    (w.avg || '—') +
    ' 秒 · 跨區支援 ' +
    Math.round(w.crossRate * 100) +
    '%</span></div>';
  if (L && !L.skip)
    h +=
      '<div class="kpi-row"><span>第 ' +
      L.day +
      ' 天結算</span><b>' +
      L.rate +
      '%</b><span class="sub">評鑑 ' +
      (L.dRep >= 0 ? '+' : '') +
      L.dRep +
      '</span></div>';
  if (w.worst && SPOT[w.worst.si])
    h +=
      '<div class="kpi-row"><span>最需補強</span><b>' +
      SPOT[w.worst.si].n +
      '轄區</b><span class="sub">' +
      w.worst.late +
      ' / ' +
      w.worst.n +
      ' 件逾時，' +
      w.worst.cross +
      ' 件靠跨區支援</span></div>';
  h +=
    '<div class="sub">分隊同時能出的車受人力限制，轄區分隊忙線時只能由鄰近分隊跨區支援，首車明顯變慢。每日依前一天達成率調整評鑑；議會每 7 天依上週達成率出週報（達標表揚、未達標質詢）。</div></div>';
  const ask = councilAsk();
  return (
    h +
    cityLinkHTML(
      'council',
      '議會週報',
      ask ? '<span style="color:var(--red)">有質詢待回應，第 ' + ask.due + ' 天前</span>' : '目前沒有待回應的質詢',
    )
  );
}

// 議會質詢週報（顯示在市議會面板）
function hqCouncilHTML() {
  const C = councilEnsure();
  const R = C.cur;
  let h = '<div class="shopg">議會週報</div><div class="kpi-box">';
  if (!R) h += '<div class="sub">每 7 天依上週到場時效出一份週報。</div>';
  else {
    const wn = R.worst && SPOT[R.worst.si] ? SPOT[R.worst.si].n + '轄區' : '';
    h +=
      '<div class="kpi-row"><span>第 ' +
      (R.day - CWK_LEN) +
      '～' +
      (R.day - 1) +
      ' 天</span><b style="color:' +
      (R.good ? 'var(--grn)' : 'var(--red)') +
      '">' +
      R.rate +
      '%</b><span class="sub">' +
      R.n +
      ' 件 · ' +
      R.late +
      ' 件逾時' +
      (R.cross ? ' · ' + R.cross + ' 件跨區支援' : '') +
      (R.far ? ' · 遠送陳情 ' + R.far + ' 件' : '') +
      '</span></div>';
    if (R.good) h += '<div class="sub">議員肯定到場時效（議會關係 +2）；本週提案特別預算金額 ×1.25。</div>';
    else if (!R.ans) {
      h +=
        '<div class="sub" style="margin:3px 0">議員質詢' +
        (wn ? '「' + wn + '到場太慢」' : '到場時效') +
        '，請在第 ' +
        R.due +
        ' 天前回應：</div>';
      for (const o of CWK_OPTS) {
        const dis = o.k === 'st' && (S.nst >= SPOT.length || C.promise);
        h +=
          '<button class="hqnewst" data-cwk="' +
          o.k +
          '"' +
          (dis ? ' disabled' : '') +
          '><b>' +
          o.n +
          '</b><br><span class="sub">' +
          o.d +
          '</span></button>';
      }
    } else h += '<div class="sub">已回應：' + (CWK_OPTS.find((o) => o.k === R.ans) || { n: R.ans }).n + '</div>';
  }
  if (C.promise)
    h +=
      '<div class="kpi-row"><span>承諾增設分隊</span><b>第 ' +
      C.promise.due +
      ' 天前</b><span class="sub">下一個分隊' +
      (SPOT[C.promise.n - 1] ? '（' + SPOT[C.promise.n - 1].n + '）' : '') +
      '成立即兌現</span></div>';
  return h + '</div>';
}

// 成立新分隊前的效益預覽
function hqNewStPreviewHTML(P) {
  if (!P) return '';
  return (
    '<div class="kpi-box kpi-prev"><div class="kpi-row"><span>預估每日淨收支</span><b style="color:' +
    (P.net > 0 ? 'var(--grn)' : 'var(--red)') +
    '">' +
    (P.net >= 0 ? '+' : '') +
    fmtMoney(P.net) +
    '</b><span class="sub">預算 +' +
    fmtMoney(P.budget) +
    '，人事、加班與維護 -' +
    fmtMoney(P.cost) +
    (P.payback ? '，約 ' + P.payback + ' 天回本' : '，無法回本') +
    '</span></div><div class="kpi-row"><span>近 7 天新轄區案件</span><b>' +
    P.cases +
    ' 件</b><span class="sub">' +
    (P.cases
      ? '平均首車 ' + P.avg + ' 秒，' + P.late + ' 件超過 ' + KPI_T + ' 秒、' + P.cross + ' 件靠跨區支援'
      : '近期這一帶沒有案件紀錄') +
    '</span></div><div class="sub">另會使全市進線量增加約 ' +
    Math.round((1 / Math.max(1, S.nst - (typeof SPAWN_PORT_N === 'number' ? SPAWN_PORT_N : 0))) * 100) +
    '%；評鑑提高時預算倍率也會跟著上升。</div></div>'
  );
}
