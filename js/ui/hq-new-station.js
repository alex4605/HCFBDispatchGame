// 災害管理科：成立新分隊。從所有候選分隊挑一個（清單或地圖上的標記都能選）、選規模、大型可先選四樓設施，發包後看工期
'use strict';

/** 目前挑的隊名、規模與四樓設施 @type {{ n: string, z: 'S'|'M'|'L', fac: string }} */
const NEWST = { n: '', z: 'M', fac: '' };
/** 候選清單收合時列幾個 */
const NEWST_ROWS = 8;
/** 剛發包的那一隊：頁面上顯示開工確認，並捲到施工清單 */
let newStJust = '';

/** 目前選的候選分隊在 SPOT 的索引；還沒選回傳 -1（不先替玩家選好，發包後連按也不會多蓋一隊） */
function newStSel() {
  const i = stnCands().find((si) => SPOT[si].n === NEWST.n);
  return i === undefined ? -1 : i;
}

/** 災害管理科「成立新分隊」正開著：地圖顯示候選地點 */
const newStOpen = () => sel === HQ_ID && !selU && hqTab === 'mgmt' && hqMgmtTab === 'new';

/** 選一個候選分隊，地圖飛過去 @param {string} n @param {boolean} [stay] 不移動地圖（從地圖上點的） */
function newStPick(n, stay) {
  const s = SPOT.find((x) => x.n === n);
  if (!s) return;
  NEWST.n = n;
  newStJust = '';
  if (!stay) flyTo({ x: s.p[0], y: s.p[1] });
}

/** 離最近的已成立一般分隊多遠 @param {number} si */
function newStNear(si) {
  const h = kpiHome(SPOT[si].x[0], SPOT[si].x[1]);
  return h < 0
    ? ''
    : '離' + stnName(h) + ' ' + Math.round(Math.sqrt(kpiDist2(h, SPOT[si].x[0], SPOT[si].x[1]))) + ' 格';
}

/** 施工中的新分隊 */
function newStWipHTML() {
  return stnWips()
    .map(
      (o) =>
        '<div class="ns-wip' +
        (o.n === newStJust ? ' new" role="status' : '') +
        '"><div><b>🏗️ ' +
        o.n +
        '分隊' +
        (o.n === newStJust ? '　已發包開工' : '') +
        '</b><span class="sub">' +
        STN_SIZES[o.z].n +
        (o.fac ? '・四樓' + STN_FAC[o.fac].n : '') +
        '・第 ' +
        o.due +
        ' 天完工（剩 ' +
        Math.max(0, o.due - S.day) +
        ' 天）</span></div><button data-nsmap="' +
        o.n +
        '">看位置</button><div class="rb-bar"><i style="width:' +
        Math.round(newStProg(o) * 100) +
        '%"></i></div></div>',
    )
    .join('');
}
/** 施工進度 0～1（含當天經過的時間） @param {StationWork} o */
const newStProg = (o) => Math.max(0, Math.min(1, (S.t / DAY_LEN + 1 - o.d0) / Math.max(1, o.due - o.d0)));

/** 成立新分隊整段 */
function newStHTML() {
  const wip = newStWipHTML();
  let h = wip ? '<div class="shopg">施工中的新分隊</div>' + wip : '';
  const list = stnCandList(),
    si = newStSel();
  if (!list.length) return h;
  // 順序固定，點了不會跳位置；選的那一隊收在後面時，補在前幾個的最後一格
  const at = list.findIndex((c) => c.si === si);
  if (at >= NEWST_ROWS && !UI_FOLD.nsCand) list.splice(NEWST_ROWS - 1, 0, ...list.splice(at, 1));
  const rows = list.map(
    (c) =>
      '<button data-nspick="' +
      SPOT[c.si].n +
      '" class="' +
      (c.si === si ? 'on' : '') +
      '"' +
      (c.si === si ? ' aria-pressed="true"' : '') +
      '><b>' +
      SPOT[c.si].n +
      '</b><span class="sub">' +
      (c.n ? '7 天 ' + c.n + ' 件' : civSectorOfStation(SPOT[c.si].n) === 'rural' ? '鄉間' : '市區') +
      '</span></button>',
  );
  h +=
    '<div class="shopg">成立新分隊</div><div class="sub">1. 選地點：點隊名，地圖會帶你去看預定地；也可以看全部地點，直接點地圖上的橘色標記。</div><button class="ns-all" data-nsall="1">🗺️ 在地圖上看全部 ' +
    list.length +
    ' 個地點</button><div class="ns-list">' +
    moreList('nsCand', rows, NEWST_ROWS, '個候選分隊') +
    '</div>';
  if (si < 0) return h + '<div class="sub ns-none">先選一個地點，再決定規模與看預算。</div>';
  const n = SPOT[si].n;
  h +=
    '<div class="ns-at"><div><b>' +
    n +
    '分隊預定地</b><span class="sub">' +
    (civSectorOfStation(n) === 'rural' ? '鄉間（多配 1 輛越野警備車）' : '市區') +
    '・' +
    newStNear(si) +
    '</span></div><button data-nsmap="' +
    n +
    '">📍 在地圖看位置</button></div>' +
    '<div class="sub">2. 選規模</div><div class="ns-size">';
  for (const [z, Z] of Object.entries(STN_SIZES))
    h +=
      '<button data-nssize="' +
      z +
      '" class="' +
      (z === NEWST.z ? 'on' : '') +
      '"' +
      (z === NEWST.z ? ' aria-pressed="true"' : '') +
      '><b>' +
      Z.n +
      '</b><span>車位 ' +
      Z.cap +
      '</span><span>工期 ' +
      Z.days +
      ' 天</span><span class="mono">' +
      fmtMoney(Z.cost) +
      '</span></button>';
  h += '</div>';
  const fac = NEWST.z === 'L' && !stnFacWhy(NEWST.fac) ? NEWST.fac : '';
  if (NEWST.z === 'L')
    h +=
      '<div class="sub">3. 四樓要做什麼？可以先空著，之後在分隊畫面再選。</div><div class="ns-facs"><button data-nsfac="none" class="' +
      (fac ? '' : 'on') +
      '"><b>🏀 先不設</b><span class="sub">室內球場、曬衣場、健身空間，也讓隊員堆雜物</span></button>' +
      Object.keys(STN_FAC)
        .map(
          (k) =>
            '<button data-nsfac="' +
            k +
            '" class="' +
            (k === fac ? 'on' : '') +
            '"' +
            (stnFacWhy(k) ? ' disabled' : '') +
            '>' +
            stnFacTxt(k) +
            '</button>',
        )
        .join('') +
      '</div><div class="sub">和新分隊一起蓋，不另外加工期。</div>';
  const nc = econNewStationCost(si, NEWST.z, fac),
    Z = STN_SIZES[NEWST.z];
  h +=
    hqNewStPreviewHTML(kpiNewStationPreview(si, NEWST.z, fac)) +
    '<button data-newst="1" class="hqnewst"' +
    (S.money < nc.total ? ' disabled' : '') +
    '><b>興建 ' +
    n +
    '分隊（' +
    Z.n +
    '）</b> <span class="mono" style="color:var(--amb)">' +
    fmtMoney(nc.total) +
    '</span><br><span class="sub">第 ' +
    (S.day + Z.days) +
    ' 天完工' +
    (S.money < nc.total ? '・還差 ' + fmtMoney(nc.total - S.money) : '') +
    (nc.top || nc.extra
      ? '・廳舍 ' +
        fmtMoney(nc.base) +
        (nc.top ? '＋四樓設施 ' + fmtMoney(nc.top) : '') +
        (nc.extra ? '＋車輛模板選配 ' + fmtMoney(nc.extra) : '')
      : '') +
    '</span><br><span class="sub">完工時配幫浦車、救護車、警備車各 1 輛' +
    (SABS[n] || SABSN[n] ? '，加越野警備車 1 輛' : '') +
    '；其餘自購或等捐贈，大隊轄區會自動重編</span></button>';
  return h;
}

/** 發包目前選的新分隊 */
function newStGo() {
  const si = newStSel();
  if (si < 0) return;
  const n = SPOT[si].n,
    Z = STN_SIZES[NEWST.z],
    m0 = S.money,
    bad = stnStart(n, NEWST.z, stnFacWhy(NEWST.fac) ? '' : NEWST.fac);
  msg =
    bad || '🏗️ ' + n + '分隊（' + Z.n + '）開工（-' + fmtMoney(m0 - S.money) + '），第 ' + (S.day + Z.days) + ' 天完工';
  if (bad) return;
  NEWST.n = NEWST.fac = '';
  newStJust = n;
  // 按鈕在很下面，帶回上面看施工清單
  requestAnimationFrame(() => {
    const w = document.querySelector('.ns-wip.new');
    if (w) w.scrollIntoView({ block: 'center' });
  });
}
