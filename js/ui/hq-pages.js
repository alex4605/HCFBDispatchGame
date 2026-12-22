// 局本部各科室頁面（指揮中心、ARR 編輯器、秘書室、民力、救護、搶救、管理）與總覽
// 由 hq.js 拆出：載入順序緊接在 hq.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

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
  const sh = typeof legacyShift === 'function' ? legacyShift() : 0;
  if (cc.disp <= 1 && sh < 0.4)
    t +=
      '<br><span class="ccsay">指揮科長：「這幾年出缺一直沒補，想轉內勤的都去了科室。夜班常常就我跟一個派遣員，您看到的那幾張空桌，都是有編制的。」</span>';
  else if (cc.disp <= 1)
    t += '<br><span class="ccsay">指揮科長：「還是兩個人顧整個港都。撐得住，只是撐得很緊。」</span>';
  else if (cc.disp >= 4 && sh >= 0.4)
    t += '<br><span class="ccsay">指揮科長：「出缺牌收了好幾張，我現在交班會準時了。」</span>';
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
  if (typeof ccMoodLine === 'function') h += '<div class="sub" style="margin:6px 0">' + ccMoodLine() + '</div>';
  h += hqArrHTML();
  return h;
}

/** ARR 編輯器目前展開的案類群組 */
let hqArrOpen = '';
// 案類 ARR 編輯器：依案類分組，逐案類調整初派車種與數量（救護車可切換 ALS）
function hqArrHTML() {
  if (typeof arrGet !== 'function') return '';
  const nCus = S.arr ? Object.keys(S.arr).length : 0;
  let h =
    '<div class="shopg">ARR 派遣編組 <span class="sub">（已自訂 ' +
    nCus +
    ' 類）</span></div><div class="sub" style="margin-bottom:6px">案件詳情「派遣」分頁最上方的「依 ARR 派遣」會照這裡的編組初派。自訂過的案類，增聘派遣員自動派遣時也改依 ARR 初派；之後仍依現場回報補足缺口。救護案件依主訴分流：心跳停止與明顯死亡使用下方兩組專屬 ARR，其他危急主訴會把 BLS 救護車升為 ALS。</div>';
  /** @type {Array<[string, string[]]>} */
  const groups = [['主訴', Object.keys(ARR_VIRT)]];
  for (const cls of ['救護', '火警', '救助', '其他', '公務'])
    groups.push([cls, Object.keys(KIND).filter((k) => KIND[k].cls === cls && !KIND[k].hoax)]);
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
  const dons = S.donations || [],
    done = S.donDone || [];
  const donCh = typeof econDonChance === 'function' ? Math.round(econDonChance() * 100) : 0;
  let h =
    (typeof secChiefHTML === 'function' ? secChiefHTML() : '') +
    (typeof secMailHTML === 'function' ? secMailHTML() : '') +
    '<div class="sub" style="margin-bottom:6px">公務預算、撥款與保險理賠帳務已移至<b>會計室</b>。民意越高，民間捐贈意願越高（目前日捐贈觸發率約 <b>' +
    donCh +
    '%</b>）。</div>';
  if (typeof stageSecHTML === 'function') h += stageSecHTML();
  if (typeof hqTermHTML === 'function') h += hqTermHTML();
  if (typeof dayRepHqHTML === 'function') h += dayRepHqHTML();
  if (typeof pubSetSpk === 'function') {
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

  h +=
    '<div class="shopg">民間／廟宇／企業捐贈意向排程 <span class="sub">（待處理 ' +
    dons.length +
    ' / 8 · 點擊卡片展開辦理）</span></div>';
  if (!dons.length) {
    h +=
      '<div class="sub" style="padding:8px 10px;background:var(--pnl2);border:1px solid var(--line);border-radius:7px;line-height:1.55">目前尚無排隊中之民間捐贈案。民意 45 以上起跳、越高越常有廟宇、企業與熱心市民主動來函表達捐贈意向；捐什麼車則看評鑑（115／145 以上有機會捐大型救災車）。</div>';
  } else {
    h += '<div class="sec-list">';
    for (const d of dons) {
      const open = hqSecOpenId === d.id;
      const codeTxt = d.fixedCode
        ? CODE[d.fixedCode].n + '（捐方指定）'
        : '自選車種（' +
          d.allowCodes
            .slice(0, 4)
            .map((c) => CODE[c].n)
            .join('／') +
          (d.allowCodes.length > 4 ? '…' : '') +
          '）';
      const stTxt =
        d.fixedSt != null
          ? (ST_FULL[SPOT[d.fixedSt].n] || SPOT[d.fixedSt].n + '分隊') + '（捐方指定）'
          : '局本部自選配屬分隊';
      const kCls = d.kind === 'temple' ? 'tm' : d.kind === 'corp' ? 'cp' : 'ct';
      h +=
        '<div class="sec-card' +
        (open ? ' open' : '') +
        '">' +
        '<button class="sec-ctop" data-donopen="' +
        d.id +
        '">' +
        '<div class="sec-ct1"><span class="sec-tag ' +
        kCls +
        '">' +
        d.kindLbl +
        '</span><b>' +
        esc(d.donor) +
        '</b><span class="mono" style="color:var(--amb)">' +
        fmtMoney(d.budget) +
        '</span></div>' +
        '<div class="sub sec-ct2">第 ' +
        d.day +
        ' 日來函 · ' +
        esc(codeTxt) +
        ' · ' +
        esc(stTxt) +
        '</div>' +
        '</button>';
      if (open) {
        h +=
          '<div class="sec-cbody">' +
          '<div class="sub" style="line-height:1.5;color:var(--fg)">「' +
          esc(d.note) +
          '」</div>' +
          '<div class="kv" style="margin:6px 0">' +
          '<div><b>捐贈預算額度</b><span class="mono" style="color:var(--grn)">' +
          fmtMoney(d.budget) +
          '</span></div>' +
          '<div><b>超額選配規則</b>超出部分可由局庫自籌補貼</div>' +
          '<div><b>車種條件</b>' +
          esc(codeTxt) +
          '</div>' +
          '<div><b>駐地分隊</b>' +
          esc(stTxt) +
          '</div>' +
          '</div>' +
          '<div class="row" style="justify-content:flex-start;gap:6px;padding:0">' +
          '<button data-doncfg="' +
          d.id +
          '" class="on">🔧 進入改裝中心規劃規格與交車</button>' +
          '<button data-donrej="' +
          d.id +
          '">函復婉謝</button>' +
          '</div></div>';
      }
      h += '</div>';
    }
    h += '</div>';
  }

  if (done.length) {
    h +=
      '<div class="shopg">近期受贈交車名錄 <span class="sub">（最近 ' +
      Math.min(6, done.length) +
      ' 筆）</span></div><div class="sec-log">';
    for (const r of done.slice(0, 6)) {
      h +=
        '<div class="sec-lr"><span>第 ' +
        r.day +
        ' 日 · <b>' +
        esc(r.cs) +
        '</b>（' +
        CODE[r.code].n +
        ' → ' +
        esc(r.st) +
        '）<span class="sub">｜' +
        esc(r.donor) +
        '</span></span>' +
        '<span class="mono">' +
        (r.copay > 0 ? '補貼 ' + fmtMoney(r.copay) : '全額受贈') +
        '</span></div>';
    }
    h += '</div>';
  }

  h += saveHTML();
  return h;
}

// ② 民力運用科（都市／鄉間雙板塊四維治理、專責分科訓練、活動排程、三～四難危機裁量與裝備同步）
function hqCivilHTML() {
  if (typeof hqCivilFullHTML === 'function') return hqCivilFullHTML();
  return '<div class="sub">民力運用科資料載入中…</div>';
}

// ③ 緊急救護科（EMOC 醫院急診看板、預立醫囑科技樹、五等救護評鑑、車隊與 EMT-P）
function hqEmsHTML() {
  if (typeof hqEmsFullHTML === 'function') return hqEmsFullHTML();
  return '<div class="sub">緊急救護科資料載入中…</div>';
}

// ④ 災害搶救科（車輛改裝中心、救災車輛增購與全市人員裝備整備統一入口）
function hqRescueHTML() {
  const gs = typeof hqGearSummary === 'function' ? hqGearSummary() : { upg: 0, tot: 0 };
  const tab = typeof hqRescTab !== 'undefined' ? hqRescTab : 'fleet';
  let h = '<div class="ems-seg" role="tablist" aria-label="災害搶救科業務分頁">';
  h += '<button class="' + (tab === 'fleet' ? 'on' : '') + '" data-resctab="fleet">車輛與改裝</button>';
  h +=
    '<button class="' +
    (tab === 'gear' ? 'on' : '') +
    '" data-resctab="gear">人員裝備（' +
    gs.upg +
    '/' +
    gs.tot +
    '）</button>';
  h += '</div>';
  if (tab === 'gear') {
    return h + (typeof hqGearUnifiedHTML === 'function' ? hqGearUnifiedHTML() : '');
  }
  h += '<div class="sub" style="margin-bottom:6px">管理滅火、救助與特種車輛採購及全車系改裝整備。</div>';
  h +=
    '<button data-garage="tpl:11" class="hqgarbtn"><span class="hqgar-t">🔧 局本部車輛改裝中心</span><span class="hqgar-s">全 20 車系出廠範本・車體升級・2D 器材櫃網格客製</span></button>';
  h += '<div class="shopg">選擇配屬分隊</div>' + hqStationSelectHTML(false);
  h += hqVehGridHTML('rescue');
  if (typeof fleetSummaryHTML === 'function') h += fleetSummaryHTML();
  return h;
}

// ⑤ 災害管理科（成立新分隊）
function hqMgmtHTML() {
  let h =
    '<div class="sub" style="margin-bottom:6px">規劃全市分隊布點與新設分隊成立作業（目前已成立 <b>' +
    S.nst +
    '</b> / ' +
    SPOT.length +
    ' 個分隊；每增設 1 個分隊每日公務預算基本額度 +' +
    fmtMoney(ECON.stBonus) +
    '（市府每日總撥款上限 ' +
    fmtMoney(econBudgetCap()) +
    '），日常進線頻率同步依分隊數成比例提升，目前 <b>×' +
    (typeof spawnFreq === 'function' ? spawnFreq().toFixed(2) : '1.00') +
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
    if (typeof kpiNewStationPreview === 'function') h += hqNewStPreviewHTML(kpiNewStationPreview());
  }
  if (S.nst >= SPOT.length) {
    h +=
      '<div class="note" style="color:var(--grn);border-color:rgba(93,202,165,.35);background:rgba(93,202,165,.08)">全市規劃之 ' +
      SPOT.length +
      ' 個分隊皆已成立完畢！</div>';
  }
  if (typeof kpiSummary === 'function') h += hqKpiHTML();
  h += '<div class="shopg">規劃成立分隊進度</div><div class="hqstlist">';
  for (let i = NST0; i < SPOT.length; i++) {
    const nm = SPOT[i].n,
      open = i < S.nst,
      next = i === S.nst;
    h +=
      '<span class="hqst' +
      (open ? ' on' : next ? ' next' : '') +
      '">' +
      nm +
      '分隊 <i>' +
      (open ? '已成立' : next ? '下一順位' : '待設立') +
      '</i></span>';
  }
  h += '</div>';
  if (typeof syncHTML === 'function') h += syncHTML();
  // 特殊日：預警、進行中或收尾時置頂，平時放在最下方
  if (typeof sdayHQHTML === 'function') {
    const sd = sdayHQHTML();
    h = S.sday && (S.sday.cur || S.sday.wrap || (S.sday.sched && !S.sday.sched.hide)) ? sd + h : h + sd;
  }
  return h;
}

// 局本部各科待處理彙整（供頂欄「局本部」徽章、分頁紅點與快速跳轉條共用）
function hqPending() {
  const sec = (S.donations || []).length;
  const prevBase = typeof prevPending === 'function' ? prevPending() : 0;
  const fiOpen = ((S.fi && S.fi.cases) || []).filter((c) => c.st === 'open').length;
  const prev = prevBase + fiOpen;
  const civil = typeof civPending === 'function' ? civPending() : 0;
  const mgmt = S.sday && (S.sday.cur || S.sday.wrap || (S.sday.sched && !S.sday.sched.hide)) ? 1 : 0;
  const lod = typeof lodPending === 'function' ? lodPending() : 0;
  const insp = (typeof INSP !== 'undefined' ? INSP.err.length + INSP.stuck.length : 0) + lod;
  const parts = [];
  if (sec) parts.push('捐贈待審 ' + sec);
  if (prev) parts.push('火災預防 ' + prev);
  if (civil) parts.push('民力危機 ' + civil);
  if (lod) parts.push('職安傷亡調查 ' + lod);
  if (mgmt) parts.push(S.sday && S.sday.cur ? '特殊日應變中' : '特殊日預警');
  return {
    sec,
    prev,
    civil,
    mgmt,
    lod,
    insp,
    total: sec + prev + civil + mgmt + lod,
    tip: parts.length ? '待處理：' + parts.join(' · ') : '',
  };
}

/** 會計人事子分頁：acct 會計、hr 人事 */
let hqAhSub = 'acct';

function hqHTML() {
  if (hqTab === 'hr') {
    hqTab = 'acct';
    hqAhSub = 'hr';
  }
  if (hqTab === 'train') hqTab = 'cc';
  const cur = HQ_TABS.find((t) => t[0] === hqTab) || HQ_TABS[0];
  const P = hqPending();
  let body;
  if (typeof stageLocked === 'function' && stageLocked(hqTab)) body = stageLockHTML(hqTab);
  else if (hqTab === 'cc') body = hqCCHTML();
  else if (hqTab === 'sec') body = hqSecHTML();
  else if (hqTab === 'acct')
    body =
      '<div class="hqtabs" style="grid-template-columns:1fr 1fr;margin-bottom:6px"><button data-hqtab="acct:acct"' +
      (hqAhSub !== 'hr' ? ' class="on"' : '') +
      '>會計（預算・帳務・理賠）</button><button data-hqtab="acct:hr"' +
      (hqAhSub === 'hr' ? ' class="on"' : '') +
      '>人事（員額・勤休・士氣）</button></div>' +
      (hqAhSub === 'hr' ? hqHrHTML() : hqAcctHTML());
  else if (hqTab === 'insp' || hqTab === 'stats') body = hqInspHTML();
  else if (hqTab === 'prev' || hqTab === 'haz' || hqTab === 'fi') body = hqPrevHTML();
  else if (hqTab === 'civil') body = hqCivilHTML();
  else if (hqTab === 'ems') body = hqEmsHTML();
  else if (hqTab === 'rescue') body = hqRescueHTML();
  else body = hqMgmtHTML();
  const quick = [];
  if (P.sec) quick.push('<button class="hqqa" data-hqtab="sec">🎁 捐贈待審 ' + P.sec + '</button>');
  if (P.prev) quick.push('<button class="hqqa" data-hqtab="prev">⚗ 火災預防 ' + P.prev + '</button>');
  if (P.civil) quick.push('<button class="hqqa err" data-hqtab="civil">⚠ 民力危機 ' + P.civil + '</button>');
  if (P.lod) quick.push('<button class="hqqa err" data-hqtab="insp:lod">⚖️ 傷亡調查 ' + P.lod + '</button>');
  if (P.mgmt)
    quick.push(
      '<button class="hqqa sday" data-hqtab="mgmt">🌀 ' +
        (S.sday && S.sday.cur ? '特殊日應變中' : '特殊日預警') +
        '</button>',
    );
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
    cur[1] +
    ' · 點選下方各局處切換業務 <button data-stnhq="1" class="trfold">🚒 成德分隊平面圖</button></div>' +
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
        (typeof stageLocked === 'function' && stageLocked(k)
          ? '<span style="opacity:.5">🔒' + short + '</span>'
          : short) +
        (cnt ? '<span class="' + bCls + '">' + bTxt + '</span>' : '') +
        '</button>'
      );
    }).join('') +
    '</div>' +
    (quick.length ? '<div class="hqqbar"><span class="sub">待辦：</span>' + quick.join('') + '</div>' : '') +
    '</div>' +
    (hqTab !== 'cc'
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
  return h + hqCouncilHTML();
}

// 議會質詢週報（災害管理科）
function hqCouncilHTML() {
  if (typeof councilEnsure !== 'function') return '';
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
