// 右下案件詳情面板 detailHTML()
'use strict';
const FOLD = {};
let dTab = 'ov';
/** 各案件已看過的紀錄則數（純介面狀態，不寫入存檔） */
const LOG_SEEN = new Map();
const fh = (k, t, mt, x) =>
  '<div class="hd fold' +
  (mt ? ' mt' : '') +
  '" data-fold="' +
  k +
  '">' +
  (FOLD[k] ? '▸ ' : '▾ ') +
  t +
  (x || '') +
  '</div><div' +
  (FOLD[k] ? ' hidden' : '') +
  '>';
/** 結束畫面：還有存檔時列出可讀取的格子（評鑑歸零或任期屆滿前的進度） */
function overLoadHTML() {
  const pend = savePendHTML();
  let h = '';
  for (let i = 1; i <= SAVE_SLOTS; i++) {
    const v = saveRead(i);
    if (v)
      h +=
        '<button data-save="load:' +
        i +
        '" style="display:block;width:100%;margin:4px 0;white-space:normal;line-height:1.5">讀取第 ' +
        i +
        ' 格：' +
        saveDesc(v) +
        '</button>';
  }
  return pend + (h ? '<div style="margin:6px 0 12px">' + h + '</div>' : '');
}
function detailHTML() {
  if (S.over)
    return (
      '<div style="text-align:center;padding:32px 0"><div style="font-size:17px">' +
      (termOverTitle() ? esc(termOverTitle()) : '評鑑歸零，指揮權移交') +
      '</div>' +
      ('<div class="epilogue">' +
        secEpilogueLines()
          .map((l) => '<p>' + esc(l) + '</p>')
          .join('') +
        '</div>') +
      '<div class="sub" style="margin:10px 0">值勤 ' +
      S.day +
      ' 天 · 出勤 ' +
      S.solved +
      ' 件 · ' +
      S.score +
      ' 分</div>' +
      overLoadHTML() +
      '<button id="rs">重新開始</button></div>'
    );
  // 提示列固定輸出（無訊息時隱藏），避免它出現或消失時把後面的節點整排往後擠、打斷輸入中的欄位
  const mm = '<div class="note"' + (msg ? '' : ' hidden') + '>' + esc(msg) + '</div>';
  if (selU) {
    const u = findUnit(selU);
    if (u) return mm + unitHTML(u);
  }
  // 分隊平面圖：選了案件、車輛或其他地點就不再顯示
  if (selStn !== null) {
    if (sel === null && !selU) return mm + stnViewHTML(selStn);
    selStn = null;
  }
  if (selHosp !== null) {
    if (sel === null && !selU) return mm + hospViewHTML(selHosp);
    selHosp = null;
  }
  if (sel === SCHOOL_ID) return mm + schoolHTML();
  if (sel === POL_TC_ID) return mm + polTcHTML();
  if (sel === MTN_TC_ID) return mm + mtnTcHTML();
  if (placeSel()) return mm + placeHTML();
  if (sel === HQ_ID) return mm + hqHTML();
  const mr = (S.mr || []).find((x) => x.id === sel);
  if (mr) return mrHTML(mr, mm);
  const dy = S.duties.find((x) => x.id === sel);
  if (dy) return dutyDetailHTML(dy, mm);
  const inc = findInc(sel);
  if (!inc)
    return (
      mm +
      '<div class="hd">案件詳情</div><div class="sub">' +
      (isMob()
        ? '點下方「案件」選一件進線，點下方「局本部」開啟各科室，'
        : '在左側進線列表點選案件，點選地圖上的「局本部」開啟各局處選單，') +
      '或按右上角「☰」裡的「名冊」查看各分隊車輛燈號與 EMT-P 狀態。' +
      '地圖上灰色「？」代表尚未到場、災情不明。</div>'
    );
  const d = KIND[inc.k],
    fw = fill(inc, 1),
    fa = fill(inc, 0);
  const got = fa.reduce((a, b) => a + b, 0),
    tot = inc.need.reduce((a, g) => a + g.n, 0);
  const asg = onScene(inc),
    blk = incBlockers(inc),
    ovAlert = (inc.req ? 1 : 0) + blk.length;
  const el = S.t - inc.t0,
    visN = inc.log.filter((l) => l.t <= el).length;
  // 紀錄分頁徽章只顯示「未讀」則數（看過紀錄分頁就歸零），避免累計則數被誤認為案件數
  if (dTab === 'log' || !LOG_SEEN.has(inc.id)) LOG_SEEN.set(inc.id, dTab === 'log' ? visN : 0);
  const unread = Math.max(0, visN - (LOG_SEEN.get(inc.id) || 0));
  let h =
    '<div class="dtop">' +
    mm +
    '<div class="row" style="padding:0"><span style="font-size:16px;font-weight:600">' +
    (inc.rev
      ? (inc.nm || d.n) +
        ((inc.pm.lvl || 0) > 1 ? '（' + ['', '一級', '二級', '三級', '四級'][inc.pm.lvl || 0] + '火警）' : '')
      : ldgWait(inc)
        ? '客機' + ldgNm(inc) + ' · 等待落地'
        : '受理中 · ' + d.cls + '類') +
    '</span>' +
    '<span class="mono" style="color:' +
    (inc.left / inc.max < 0.35 ? 'var(--red)' : 'var(--fg2)') +
    '">' +
    esc(addrText(inc)) +
    ' · ' +
    (inc.train
      ? '訓練'
      : inc.handed
        ? '已交接'
        : ldgWait(inc)
          ? ldgTxt(inc)
          : d.noLim
            ? '不限時'
            : '剩 ' + fmt(inc.left)) +
    '</span></div>' +
    (ldgWait(inc)
      ? '<div class="note">✈️ 客機還沒落地：先派車到跑道外側待命，飛機停妥後才開始處置與計時。</div>'
      : '') +
    '<div class="sub" style="margin-top:2px">同時進線 <span style="color:' +
    ((inc.calls || 1) >= 4 ? 'var(--amb)' : (inc.calls || 1) === 1 ? 'var(--fg3)' : 'var(--fg2)') +
    '">' +
    (inc.calls || 1) +
    ' 通</span>' +
    ((inc.calls || 1) === 1 ? '（待查證）' : (inc.calls || 1) >= 6 ? '（多通湧入）' : '') +
    ' · ' +
    (inc.z === 'hiway'
      ? '國道（須由交流道）'
      : inc.z === 'forest'
        ? inc.bigOK
          ? '山區道路'
          : '山區產業道路'
        : inc.z === 'water'
          ? '水岸邊'
          : inc.z === 'rural'
            ? '鄉間道路'
            : '市區道路') +
    ' · ' +
    (inc.bigOK ? '大型車可進' : '僅小型車') +
    '</div>';
  if (tacHas(inc)) {
    const locked = !tacUnlocked() && !inc.train;
    const isHist = !!inc.hist;
    const stgN = isHist ? tacHistStageUnits(inc).length : 0;
    h +=
      '<div class="row" style="padding:5px 0 1px;flex-wrap:wrap;gap:6px">' +
      (locked
        ? '<button class="tacbtn" disabled title="通過消防學校三關訓練後，才能接管現場指揮權">🔒 進入戰術指揮（需完成訓練）</button>' +
          '<button data-gosch="1">🎓 消防學校</button>' +
          '<button data-trainskip="1" title="不經訓練直接取得現場指揮權">⏭ 跳過教學</button>'
        : '') +
      '<button data-tac="1" class="tacbtn' +
      (isHist ? ' histbtn' : '') +
      '"' +
      (tacOK(inc) && !locked ? '' : ' disabled') +
      (locked ? ' hidden' : '') +
      (isHist ? ' style="border-color:#fbbf24;background:rgba(180,83,9,.32);color:#fef3c7"' : '') +
      '>' +
      (inc.k === 'forest' ? '⚔ 建物防護戰術' : isHist ? '🏛 進入歷史性案件總指揮' : '⚔ 進入戰術指揮') +
      '</button>' +
      '<span class="sub">' +
      (isHist
        ? '🏛 歷史性案件總指揮' + (stgN ? ' · 集結待命 ' + stgN + ' 車' : '')
        : inc.tac
          ? TAC.open
            ? ''
            : '現場由 AI 指揮官處置'
          : tacOK(inc)
            ? tacIsHistoric(inc, inc.tac)
              ? '現場規模大，交給 AI 會拖很久，建議親自指揮'
              : '親自指揮各小組；期間戰略 AI 代理派遣'
            : ldgWait(inc)
              ? '客機停妥、首車到場後可進入'
              : '首車到場後可進入') +
      '</span></div>';
  }
  if (inc.drill) {
    const ac = sdayAbortCost(inc);
    const costBits = [];
    if (ac.rep) costBits.push('評鑑 ' + (ac.rep > 0 ? '+' : '') + ac.rep);
    if (ac.pol) costBits.push('議會 ' + (ac.pol > 0 ? '+' : '') + ac.pol);
    if (ac.med) costBits.push('媒體 ' + (ac.med > 0 ? '+' : '') + ac.med);
    h +=
      '<div class="row" style="padding:5px 7px;margin:4px 0 2px;border-radius:6px;background:rgba(180,83,9,.14);border:1px solid rgba(245,158,11,.42);gap:8px;flex-wrap:wrap">' +
      '<div style="min-width:0;flex:1;font-size:11px;line-height:1.45"><b style="color:#fcd34d">🪖 城鎮韌性演習課目</b>' +
      (ac.realBusy ? ' <span style="color:#4ade80">（轄區正有真實急迫災情，終止代價減免）</span>' : '') +
      '<div class="sub">若本課目佔用過多車輛影響真實救災，可立即喊卡釋放所有車輛（代價：' +
      costBits.join(' · ') +
      '）</div></div>' +
      '<button data-abdrill="1" style="border-color:rgba(248,113,113,.65);color:#fecaca">⏹ 終止演習</button></div>';
  }
  h +=
    '<div class="dtabs">' +
    '<button class="dtab' +
    (dTab === 'ov' ? ' on' : '') +
    '" data-dtab="ov">災情總覽' +
    (ovAlert ? '<span class="dwarn">!' + ovAlert + '</span>' : '') +
    '</button>' +
    '<button class="dtab' +
    (dTab === 'disp' ? ' on' : '') +
    '" data-dtab="disp">派遣編組<span class="dbdg" style="color:' +
    (inc.rev && got >= tot ? 'var(--grn)' : '') +
    '">' +
    got +
    '/' +
    (inc.rev ? tot : '?') +
    '</span></button>' +
    '<button class="dtab' +
    (dTab === 'log' ? ' on' : '') +
    '" data-dtab="log">現場與紀錄<span class="dbdg">' +
    asg.length +
    ' 車' +
    '</span>' +
    (unread && dTab !== 'log'
      ? '<span class="dnew" title="未讀紀錄 ' + unread + ' 則">' + (unread > 99 ? '99+' : unread) + '</span>'
      : '') +
    '</button>' +
    '</div></div>';
  if (dTab === 'ov') {
    if (inc.wf) h += wfPanel(inc);
    if (inc.rev) h += detailRevealed(inc, d, fw);
    else {
      const isDoaPre = inc.k === 'doa' || inc.k === 'doacrime' || inc.k === 'odor' || !!(inc.pm && inc.pm.dead);
      const ohcaPioPre = !isDoaPre && inc.pm && inc.pm.ohca && ohcaStageOf(inc) === 'pioneer';
      if (isDoaPre) h += portraitDoaHTML(inc);
      else if (inc.pm && inc.pm.ohca) h += portraitOhcaHTML(inc);
      else if (inc.k === 'birth') h += portraitBirthHTML(inc);
      else if (d.cls === '救護' || (inc.pm && inc.pm.cc !== undefined)) h += portraitEmsHTML(inc);
      h += ambcPanelHTML(inc);
      h += dNurseTriage(inc);
      h += dCallback(inc);
      h += dShore(inc);
      h += dLang(inc);
      if (inc.tcert) h += portraitTcertHTML(inc);
      if (inc.pio > 0 && !ohcaPioPre) h += portraitPioneerHTML(inc);
      if ((inc.epa || 0) > EPA_ST.none) h += portraitEpaHTML(inc, inc.tac);
      h += logHTML(inc);
    }
    h += dExternal(inc);
    h +=
      '<div class="hd mt">案件備註</div><div class="row" style="gap:6px">' +
      '<input id="note" value="' +
      esc(inc.note || '') +
      '" placeholder="指揮官註記">' +
      '<button data-note="1">儲存</button>' +
      (inc.rev && !inc.handed ? '<button data-auto="1">依回報補足</button>' : '') +
      '</div><div class="err" id="nerr"></div>';
  } else if (dTab === 'disp') {
    if (inc.req) h += dRequest(inc);
    h +=
      '<div class="row" style="padding:0 0 6px;gap:6px;flex-wrap:wrap">' +
      (inc.rev
        ? '<button data-auto="1" class="on">依回報補足缺口</button>'
        : '<span class="sub">尚未到場，可先依報案內容派遣初期編組</span>') +
      '<button data-stand="1">解除多餘車輛</button></div>';
    h += dPackages(inc, d);
    h += dIndividual(inc);
  } else {
    h += logHTML(inc);
    h += dOnScene(inc);
  }
  return h;
}
// 公務勤務的詳情
/** @param {Duty} dy @param {string} mm */
function dutyDetailHTML(dy, mm) {
  const L = dutyMates(dy),
    wait = L.filter((x) => !x.unit),
    many = L.length > 1;
  let h =
    mm +
    '<div class="hd">公務勤務</div><div style="font-size:15px">' +
    dy.n +
    ' <span class="sub">' +
    esc(dy.addr) +
    '</span></div>' +
    '<div class="sub" style="margin:6px 0">需求 ' +
    CODE[dy.code].n +
    '（' +
    dy.code +
    '）' +
    (many ? ' × ' + L.length + ' 輛' : '') +
    ' · 勤務 ' +
    dy.dur +
    ' 秒 · 報酬 評鑑 +' +
    (dy.rep || 2) +
    (many ? '／輛' : '') +
    (wait.length ? ' · 應派時限 ' + fmt(Math.min(...wait.map((x) => x.left))) : '') +
    '</div>';
  for (const x of L) {
    if (!x.unit) continue;
    const u = findUnit(x.unit);
    h +=
      '<div class="sub">執行中：' +
      (u ? u.cs : '') +
      (x.run > 0 ? '（剩 ' + Math.ceil(x.run) + ' 秒）' : u && u.st === 'dgo' ? '（前往中）' : '') +
      '</div>';
  }
  if (!wait.length) return h;
  const l = dutyCands(wait[0]);
  h +=
    '<div class="hd mt">可指派' +
    (many ? ' <span class="sub">還差 ' + wait.length + ' 輛</span>' : '') +
    '</div>' +
    (many && l.length
      ? '<button data-dutyall="1" class="cta" style="width:100%;margin-bottom:6px">一次派出 ' +
        Math.min(wait.length, l.length) +
        ' 輛（最近的待命車）</button>'
      : '');
  if (!l.length) h += '<div class="sub">無此車種或可代替車種待命。</div>';
  for (const u of l.slice(0, 8)) {
    const q = dutyTime(dy, u);
    h +=
      '<div class="row"><span class="mono">' +
      u.cs +
      ' <span class="sub">' +
      SPOT[u.si].n +
      (u.code === dy.code ? '' : ' · 代替') +
      (q.by ? ' · ' + q.by + '，只要 ' + q.t + ' 秒' : '') +
      '</span></span><button data-duty="' +
      u.id +
      '">指派</button></div>';
  }
  return h;
}
// 已到場案件：進度、請求、災情、水情、生命徵象、器材需求
/** @param {Incident} inc @param {any} d @param {number[]} fw */
function detailRevealed(inc, d, fw) {
  let h = '';
  // 立繪卡：明顯死亡（DOA）／OHCA 五態／急產／全 EMS 臨床立繪／CPR志願者／T-CERT／毒化隊／防爆 EOD／RTF 特勤／CIT 協同／破門會同
  const isDoa = inc.k === 'doa' || inc.k === 'doacrime' || inc.k === 'odor' || !!(inc.pm && inc.pm.dead);
  const scMeta = TACK[inc.k] || null;
  const isCit = inc.k === 'dv' || tacIsCitKind(inc.k);
  const ohcaPioShown = !isDoa && inc.pm && inc.pm.ohca && ohcaStageOf(inc) === 'pioneer';
  if (isDoa) h += portraitDoaHTML(inc);
  else if (inc.pm && inc.pm.ohca) h += portraitOhcaHTML(inc);
  else if (inc.k === 'birth') h += portraitBirthHTML(inc);
  else if (!isCit && (d.cls === '救護' || (inc.pm && inc.pm.cc !== undefined))) h += portraitEmsHTML(inc);
  if (inc.pio > 0 && !isDoa && !ohcaPioShown) h += portraitPioneerHTML(inc);
  if (inc.tcert) h += portraitTcertHTML(inc);
  // 國軍：救災支援班到場時加上立繪；韌性演習期間外圍警戒由國軍替代部分警力時，加上警戒哨立繪
  {
    const TB = inc.tac;
    if (TB && TB.mil && TB.mil.on && !TB.mil.gone)
      h += portraitMilHTML(inc, TB, {
        mask: tacMilMask(
          TB,
          TB.sq.find((x) => x.mil),
        ),
      });
    else if (drillGuardOn(inc)) h += portraitMilHTML(inc, TB, { mode: 'guard' });
  }
  if ((inc.epa || 0) > EPA_ST.none) h += portraitEpaHTML(inc, inc.tac);
  if (scMeta && scMeta.sc === 'eod') h += portraitEodHTML(inc, inc.tac);
  if (scMeta && scMeta.sc === 'rtf') h += portraitRtfHTML(inc, inc.tac);
  if (isCit) h += portraitCitHTML(inc, inc.tac);
  if (inc.k === 'forced') h += portraitForcedWitnessHTML(inc, inc.tac);
  h += sfHTML(inc) + ffHTML(inc) + chHTML(inc);
  // 階段進度條
  h += dSteps(inc);
  // 本階段所需器材
  if (!inc.handed) h += dPhaseReq(inc);
  // 現場卡關警示（缺警方／斷電／斷水）
  h += dBlockers(inc);
  // 現場請求
  h += dRequest(inc);
  // 災情參數
  const pt = pmText(inc);
  if (pt.length) {
    h += '<div class="kv">';
    pt.forEach((t) => {
      h += '<div><b>' + t[0] + '</b>' + t[1] + '</div>';
    });
    h += '</div>';
  }
  // 水情
  h += dWater(inc, d);
  // 生命徵象 / 救助作業
  if (!sfLong(inc)) h += dMedRescue(inc, d);
  // 現場器材需求
  if (!inc.handed) h += dEqNeeds(inc, fw);
  // 完成
  return h;
}
