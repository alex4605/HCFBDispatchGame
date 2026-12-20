// 分隊平面圖（局長巡視第一階段：只看不改）：在地圖點分隊，右欄顯示分隊內部俯視圖與人力、車輛狀況
// 車庫依配屬車輛分格（在隊停放、維修中、出勤空格），下方值班台、備勤室、寢室、裝備室依當班人力擺人
// 只讀狀態、不寫入存檔、不消耗模擬亂數；背景小細節見 docs/lore.md（值班台多備的杯子、分隊的狗）
'use strict';

/** 目前查看的分隊（SPOT 索引）；選了案件、車輛或局本部就自動清掉 */
/** @type {number | null} */
let selStn = null;

/** 地圖格座標 (x, y) 點到哪個分隊；c 為每格像素 */
function stnHit(x, y, c) {
  let best = null,
    bd = Math.max(0.9, 14 / c);
  for (let si = 0; si < S.nst; si++) {
    const sp = SPOT[si];
    if (!sp || !sp.p || sp.n === '成德') continue;
    const d = Math.hypot(sp.p[0] + 0.5 - x, sp.p[1] + 0.5 - y);
    if (d < bd) {
      bd = d;
      best = si;
    }
  }
  return best;
}

/** 分隊全名 */
function stnName(si) {
  const n = SPOT[si] ? SPOT[si].n : '';
  return (typeof ST_FULL !== 'undefined' && ST_FULL[n]) || n + '分隊';
}

/** 配屬本分隊的車輛 */
function stnUnits(si) {
  return S.units.filter((u) => u.si === si && !u.gone);
}

/** 車輛在不在隊：home 停在車庫、fix 維修中（停在車庫）、out 出勤中 */
function stnUnitWhere(u) {
  if (u.st === 'idle') return 'home';
  if (u.st === 'oos') return 'fix';
  return 'out';
}

const STN_OUT_TXT = {
  go: '出勤中',
  dgo: '出勤中',
  work: '現場作業',
  tx: '送醫中',
  hosp: '醫院交接',
  give: '交接中',
  clean: '清消中',
  back: '返隊中',
  fill: '加水中',
  filling: '加水中',
  away: '外地支援',
  duty: '公務勤務',
};

function stnUnitState(u) {
  const w = stnUnitWhere(u);
  if (w === 'home') return '在隊待命';
  if (w === 'fix') return '維修中';
  return STN_OUT_TXT[u.st] || '出勤中';
}

/** 人力數字（只讀 hrShift / hrDeployed） */
function stnCrew(si) {
  const sh = typeof hrShift === 'function' ? hrShift(si) : { on: 0, awake: 0, away: 0, staff: 0, auth: 0 };
  const dep = typeof hrDeployed === 'function' ? hrDeployed(si) : 0;
  const inSt = Math.max(0, sh.on - dep);
  return { ...sh, dep, inSt, deskN: Math.min(inSt, 1), readyN: Math.max(0, Math.min(inSt, sh.awake - dep) - 1) };
}

/** 背景小細節：老局長時代還沒過去時，值班台多備一個杯子；某些分隊門口有狗 */
function stnLore(si) {
  const sh = typeof legacyShift === 'function' ? legacyShift() : 0;
  const n = SPOT[si] ? SPOT[si].n : '';
  let h = 0;
  for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
  return { cup: sh < 0.6, dog: h % 4 === 1 };
}

/** 右欄：分隊平面圖與狀況 */
function stnViewHTML(si) {
  const sp = SPOT[si];
  if (!sp) return '';
  const us = stnUnits(si),
    C = stnCrew(si),
    L = stnLore(si);
  const kind = /^港務/.test(sp.n)
    ? '港務消防隊（港務公司專責人員）'
    : sp.n === '機場'
      ? '機場消防隊'
      : /^特/.test(sp.n)
        ? '特種搜救分隊'
        : '';
  let h =
    '<div class="hd">🚒 ' +
    esc(stnName(si)) +
    (kind ? ' <span class="sub">' + kind + '</span>' : '') +
    '</div>' +
    '<div class="stnwrap"><canvas id="stnView" width="340" height="212"></canvas></div>' +
    '<div class="stn-grid">' +
    '<div><i>編制／現員</i><b class="mono">' +
    C.auth +
    ' / ' +
    C.staff +
    '</b>' +
    (C.staff < C.auth ? '<span class="stn-warn">缺 ' + (C.auth - C.staff) + '</span>' : '') +
    '</div>' +
    '<div><i>本班在勤</i><b class="mono">' +
    C.on +
    '</b><span class="sub">清醒 ' +
    C.awake +
    '</span></div>' +
    '<div><i>出勤佔用</i><b class="mono">' +
    C.dep +
    '</b><span class="sub">留隊 ' +
    C.inSt +
    '</span></div>' +
    '<div><i>送訓・勤務離隊</i><b class="mono">' +
    C.away +
    '</b></div>' +
    '</div>' +
    '<div class="hd mt">配屬車輛（' +
    us.length +
    '）</div><div class="stn-units">';
  for (const u of us) {
    const w = stnUnitWhere(u),
      cond = typeof fleetCond === 'function' ? fleetCond(u) : 100;
    h +=
      '<div class="stn-u ' +
      w +
      '"><b>' +
      esc(u.cs) +
      '</b><span>' +
      esc((CODE[u.code] && CODE[u.code].n) || u.code) +
      '</span><span class="stn-st">' +
      stnUnitState(u) +
      '</span><span class="mono stn-cond' +
      (cond < 40 ? ' bad' : cond < 60 ? ' mid' : '') +
      '">車況 ' +
      Math.round(cond) +
      '</span></div>';
  }
  h += '</div>';
  const notes = [];
  if (L.cup) notes.push('值班台上多備了一個杯子：老局長以前常半夜拎豆漿來。');
  if (L.dog) notes.push('門口那隻黑狗叫「水帶」，警鈴一響牠總是第一個衝到車庫。');
  if (notes.length) h += '<div class="sub stn-note">' + notes.map(esc).join('<br>') + '</div>';
  h +=
    '<div class="sub stn-note">目前只能查看。人力與勤休在「會計人事」、車輛在「災害搶救科」、送訓在「訓練中心」調整。</div>';
  return h;
}

// ── 平面圖繪製 ──

function stnDrawTruck(g, x, y, w, h, u, t) {
  const amb = typeof isAmb === 'function' && isAmb(u);
  g.fillStyle = amb ? '#e8edf2' : '#c0392b';
  scRR(g, x, y, w, h, 3);
  g.fill();
  // 駕駛艙
  g.fillStyle = amb ? '#c9d3dc' : '#962d22';
  scRR(g, x + 2, y + 2, w - 4, h * 0.26, 2);
  g.fill();
  g.fillStyle = 'rgba(160,210,255,.65)';
  g.fillRect(x + 4, y + 3, w - 8, h * 0.13);
  // 車頂燈
  const on = Math.sin(t * 4 + x) > 0;
  g.fillStyle = on ? '#ef4444' : '#3b82f6';
  g.fillRect(x + w / 2 - 4, y + h * 0.3, 8, 2.5);
  if (amb) {
    g.fillStyle = '#dc2626';
    g.fillRect(x + w / 2 - 1.2, y + h * 0.5, 2.4, 9);
    g.fillRect(x + w / 2 - 4.5, y + h * 0.5 + 3.3, 9, 2.4);
  } else {
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.fillRect(x + 3, y + h * 0.42, w - 6, 1.6);
    g.fillRect(x + 3, y + h * 0.72, w - 6, 1.6);
  }
  g.fillStyle = amb ? '#1f2937' : '#fff';
  g.font = '700 8px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(u.cs).slice(-4), x + w / 2, y + h - 7);
}

function stnDrawPerson(g, x, y, col, t, i, sleep) {
  g.fillStyle = sleep ? 'rgba(148,163,184,.55)' : col;
  g.beginPath();
  g.arc(x, y + (sleep ? 0 : Math.sin(t * 1.6 + i) * 0.4), sleep ? 2.6 : 3.1, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = sleep ? 'rgba(30,41,59,.9)' : '#1e293b';
  g.beginPath();
  g.arc(x, y - (sleep ? 0 : 0.6), sleep ? 1.4 : 1.7, 0, Math.PI * 2);
  g.fill();
}

function stnRoom(g, x, y, w, h, title) {
  g.fillStyle = 'rgba(255,255,255,.035)';
  g.strokeStyle = 'rgba(255,255,255,.14)';
  g.lineWidth = 1;
  scRR(g, x, y, w, h, 4);
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(203,213,225,.75)';
  g.font = '600 8.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillText(title, x + 5, y + 4);
}

function drawStnView() {
  const cv = /** @type {HTMLCanvasElement | null} */ (document.getElementById('stnView'));
  if (!cv || selStn === null) return;
  const si = selStn;
  const W = cv.clientWidth || 340,
    H = 212;
  const d = window.devicePixelRatio || 1;
  const pw = Math.round(W * d),
    ph = Math.round(H * d);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(d, 0, 0, d, 0, 0);
  const t = performance.now() / 1000;
  const us = stnUnits(si),
    C = stnCrew(si),
    L = stnLore(si);
  g.fillStyle = '#12161c';
  g.fillRect(0, 0, W, H);

  // 1) 車庫：每輛配屬車一格，鐵捲門朝南（下方是值勤空間，上方是馬路）
  const gy = 8,
    gh = 104,
    n = Math.max(1, us.length),
    rows = n > 6 ? 2 : 1,
    perRow = Math.ceil(n / rows),
    bw = (W - 16) / perRow,
    bh = (gh - 18) / rows;
  stnRoom(g, 6, gy, W - 12, gh, '車庫');
  g.fillStyle = 'rgba(250,204,21,.4)';
  g.fillRect(8, gy + gh - 3, W - 16, 2);
  us.forEach((u, i) => {
    const r = Math.floor(i / perRow),
      c = i % perRow;
    const x = 8 + c * bw,
      y = gy + 15 + r * bh;
    g.strokeStyle = 'rgba(250,204,21,.35)';
    g.setLineDash([3, 3]);
    g.strokeRect(x + 2, y + 1, bw - 4, bh - 3);
    g.setLineDash([]);
    const w = stnUnitWhere(u),
      tw = Math.min(30, bw - 12),
      th = Math.min(bh - 10, 58);
    if (w !== 'out') stnDrawTruck(g, x + (bw - tw) / 2, y + (bh - th) / 2 - 1, tw, th, u, t);
    if (w === 'fix') {
      g.fillStyle = 'rgba(15,23,42,.6)';
      g.fillRect(x + 2, y + 1, bw - 4, bh - 3);
      g.fillStyle = '#fbbf24';
      g.font = '700 9px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('🔧 維修', x + bw / 2, y + bh / 2);
    } else if (w === 'out') {
      g.fillStyle = 'rgba(148,163,184,.75)';
      g.font = '600 8.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(u.cs).slice(-4), x + bw / 2, y + bh / 2 - 6);
      g.fillStyle = '#7db3e8';
      g.fillText(stnUnitState(u), x + bw / 2, y + bh / 2 + 6);
    }
  });
  if (L.dog) {
    // 門口的黑狗「水帶」
    const dx = W - 22 + Math.sin(t * 0.7) * 3,
      dy = gy + gh + 6;
    g.fillStyle = '#0b0b0b';
    scRR(g, dx - 6, dy - 2.5, 12, 5, 2.5);
    g.fill();
    g.beginPath();
    g.arc(dx + 6, dy - 1, 2.8, 0, Math.PI * 2);
    g.fill();
  }

  // 2) 下方：值班台、備勤室、寢室、裝備室
  const ry = gy + gh + 14,
    rh = H - ry - 6,
    rw = (W - 12 - 9) / 4;
  const rx = (k) => 6 + k * (rw + 3);
  stnRoom(g, rx(0), ry, rw, rh, '值班台');
  stnRoom(g, rx(1), ry, rw, rh, '備勤室');
  stnRoom(g, rx(2), ry, rw, rh, '寢室');
  stnRoom(g, rx(3), ry, rw, rh, '裝備室');
  // 值班台：桌子、電話、杯子，值班的人
  const dx0 = rx(0) + 6,
    dy0 = ry + 20;
  g.fillStyle = '#2a313b';
  scRR(g, dx0, dy0, rw - 12, 14, 2);
  g.fill();
  g.fillStyle = '#0d1117';
  g.fillRect(dx0 + 4, dy0 + 3, 12, 7);
  g.fillStyle = 'rgba(125,179,232,.8)';
  g.fillRect(dx0 + 5, dy0 + 4, 10, 5);
  const cups = L.cup ? 2 : 1;
  for (let k = 0; k < cups; k++) {
    g.fillStyle = k === 1 ? '#e9a13b' : '#cbd5e1';
    g.beginPath();
    g.arc(dx0 + rw - 20 + k * 6, dy0 + 7, 2.2, 0, Math.PI * 2);
    g.fill();
  }
  if (C.deskN) stnDrawPerson(g, rx(0) + rw / 2, dy0 + 26, '#e9a13b', t, 0, false);
  else {
    g.fillStyle = 'rgba(239,68,68,.85)';
    g.font = '600 8px ' + FONT;
    g.textAlign = 'center';
    g.fillText('無人留守', rx(0) + rw / 2, dy0 + 24);
  }
  // 備勤室：清醒待命的人
  const perRowP = Math.max(3, Math.floor((rw - 10) / 10));
  for (let k = 0; k < C.readyN; k++)
    stnDrawPerson(
      g,
      rx(1) + 9 + (k % perRowP) * 10,
      ry + 22 + Math.floor(k / perRowP) * 11,
      '#7db3e8',
      t,
      k + 1,
      false,
    );
  // 寢室：床位與休息中的人
  const restN = Math.max(0, C.inSt - C.deskN - C.readyN);
  const beds = Math.min(12, Math.max(restN, 4));
  const bedPer = Math.max(2, Math.floor((rw - 8) / 14));
  for (let k = 0; k < beds; k++) {
    const bx = rx(2) + 5 + (k % bedPer) * 14,
      by = ry + 18 + Math.floor(k / bedPer) * 16;
    if (by + 12 > ry + rh) break;
    g.fillStyle = '#1e2530';
    g.strokeStyle = 'rgba(255,255,255,.12)';
    scRR(g, bx, by, 11, 13, 2);
    g.fill();
    g.stroke();
    if (k < restN) stnDrawPerson(g, bx + 5.5, by + 4.5, '#7db3e8', t, k + 20, true);
  }
  // 裝備室：空氣呼吸器與防火衣架（出勤中的車越多，架上越空）
  const outN = us.filter((u) => stnUnitWhere(u) === 'out').length;
  const racks = Math.max(4, Math.min(10, us.length * 2));
  const empty = Math.min(racks, outN * 2);
  const rp = Math.max(3, Math.floor((rw - 8) / 9));
  for (let k = 0; k < racks; k++) {
    const kx = rx(3) + 6 + (k % rp) * 9,
      ky = ry + 20 + Math.floor(k / rp) * 18;
    if (ky + 14 > ry + rh) break;
    g.fillStyle = k < racks - empty ? '#d4a017' : 'rgba(255,255,255,.08)';
    scRR(g, kx, ky, 6, 12, 2);
    g.fill();
  }
}
