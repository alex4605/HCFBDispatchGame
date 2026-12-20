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
  if (u.st === 'go' && u.turn > 0) return '整裝出勤中';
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
    '<div class="stnwrap"><canvas id="stnView" width="340" height="' +
    STN_H +
    '"></canvas></div>' +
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
  const D = stnDecor(si, C);
  if (L.cup) notes.push('值班台上多備了一個杯子：老局長以前常半夜拎豆漿來。');
  if (L.dog) notes.push('門口那隻黑狗叫「水帶」，警鈴一響牠總是第一個衝到車庫。');
  if (D.hose) notes.push('新式車輛熄火停妥後，尾管接上天花板滑軌的廢氣排除管，車庫不再一股柴油味。');
  if (D.poster) notes.push('備勤室牆上貼了隊員小孩畫的消防車，旁邊多了一盆有人在澆的植物。');
  else if (D.mess) notes.push('備勤室有點亂：便當盒沒收、紙箱疊在牆角。大家最近太累了。');
  if (D.vac) notes.push('寢室有 ' + D.vac + ' 張床掛著「出缺」牌，床墊捲起來放在角落。');
  if (D.board) notes.push('值班台旁的白板寫著證照課程梯次，有人在名字旁邊畫了星星。');
  if (D.vol) notes.push('裝備室角落掛著義消的橘色防火衣：入室訓練結訓後，他們常來分隊一起備勤。');
  if (D.fresh) notes.push('新建的分隊，地板還很亮，牆上的編號貼紙是新的。');
  if (notes.length) h += '<div class="sub stn-note">' + notes.map(esc).join('<br>') + '</div>';
  h +=
    '<div class="sub stn-note">目前只能查看。人力與勤休在「會計人事」、車輛在「災害搶救科」、送訓在「訓練中心」調整。</div>';
  return h;
}

// ── 平面圖繪製 ──
// 上方是馬路與車庫鐵捲門，車頭朝門（向上）；車庫後牆有廢氣排除滑軌，後方是值班台、備勤室、寢室、裝備室
// 出勤時（u.st === 'go' 且整裝倒數未完）：牆上燈號依案件類別亮起、播派遣音與地址，人員下樓著裝上車，倒數最後 2 秒車輛駛出
// 時間全部取自模擬（u.turn 隨戰略時間倒數），畫面只讀不寫

const STN_H = 248;
/** 各車本次整裝倒數的起始秒數（只供畫面算進度） */
const STN_T0 = new Map();
/** 已播過派遣音的出勤（車號｜案件） */
const STN_TONED = new Set();

/** 會隨玩家作為改變的擺設 */
function stnDecor(si, C) {
  const A = typeof legacyActs === 'function' ? legacyActs() : null;
  const mor = S.hr && typeof S.hr.morale === 'number' ? S.hr.morale : 70;
  const us = stnUnits(si);
  const nst0 = typeof NST0 === 'number' ? NST0 : 16;
  return {
    poster: mor >= 75,
    mess: mor < 45,
    vac: Math.max(0, Math.min(6, (C.auth || 0) - (C.staff || 0))),
    board: !!(A && (A.cert || A.emtp)),
    vol: !!(A && A.volTier >= 1) && !/^港務|^機場|^特/.test(SPOT[si] ? SPOT[si].n : ''),
    hose: us.some((u) => stnNewVeh(u)),
    fresh: si >= nst0,
  };
}

/** 新式車輛（底盤 Lv.2 以上）：停妥後接上廢氣排除管 */
function stnNewVeh(u) {
  return typeof tacVehLv === 'function' && tacVehLv(u) >= 2 && u.code !== '警';
}

/** 出勤準備中（已派遣、整裝倒數未完） */
function stnPrep(u) {
  return u.st === 'go' && u.turn > 0;
}

/** 整裝進度 0～1（開啟平面圖時已經在倒數的，以至少 7 秒估算起點） */
function stnProg(u) {
  const t0 = Math.max(STN_T0.get(u.id) || 0, u.turn, 7);
  STN_T0.set(u.id, t0);
  return Math.max(0, Math.min(1, 1 - u.turn / t0));
}

function stnIncOf(u) {
  return u.inc == null ? null : S.inc.find((i) => i.id === u.inc) || null;
}

const STN_LIGHT = { red: '#ef4444', blue: '#3b82f6', yellow: '#f5b81f' };

function stnDrawPerson(g, x, y, col, t, i, sleep, gear) {
  g.fillStyle = sleep ? 'rgba(148,163,184,.55)' : col;
  g.beginPath();
  g.arc(x, y + (sleep ? 0 : Math.sin(t * 1.6 + i) * 0.4), sleep ? 2.6 : 3.1, 0, Math.PI * 2);
  g.fill();
  if (gear > 0) {
    // 防火衣反光條與頭盔
    g.strokeStyle = 'rgba(220,255,120,' + (0.9 * gear).toFixed(2) + ')';
    g.lineWidth = 0.9;
    g.beginPath();
    g.arc(x, y, 3.1, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = gear > 0.6 ? '#f1c40f' : sleep ? 'rgba(30,41,59,.9)' : '#1e293b';
  g.beginPath();
  g.arc(x, y - (sleep ? 0 : 0.6), sleep ? 1.4 : gear > 0.6 ? 2 : 1.7, 0, Math.PI * 2);
  g.fill();
}

function stnRoom(g, x, y, w, h, title, floor) {
  g.fillStyle = floor || 'rgba(255,255,255,.035)';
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

/** 牆上燈號：平時暗綠，出勤時依案件類別閃爍 */
function stnLamp(g, x, y, col, t) {
  const on = col && Math.sin(t * 9) > -0.2;
  g.fillStyle = col ? (on ? col : 'rgba(80,80,80,.6)') : 'rgba(34,197,94,.35)';
  g.beginPath();
  g.arc(x, y, 3, 0, Math.PI * 2);
  g.fill();
  if (on) {
    g.fillStyle = col + '40';
    g.beginPath();
    g.arc(x, y, 5, 0, Math.PI * 2);
    g.fill();
  }
}

/** 停在車位的車：戰術模式同款車輛圖（車頭朝上、在隊時警示燈不亮）；新式車接廢氣排除管 */
function stnDrawVeh(g, u, cx, cy, maxL, maxW, t, out, rail) {
  let L = maxL * 0.8,
    Wd = maxW * 0.6;
  if (typeof tacVehDim === 'function') {
    const [l1, w1] = tacVehDim(u.code, 1, 0, u, true);
    const k = Math.min(maxL / l1, maxW / w1);
    L = l1 * k;
    Wd = w1 * k;
  }
  const y = cy - out;
  if (stnNewVeh(u) && rail !== undefined && out < 2) {
    // 廢氣排除管：天花板滑軌垂下，接在車尾右後方的排氣管
    const tx = cx + Wd * 0.3,
      ty = y + L / 2;
    g.strokeStyle = '#d97706';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(cx + Wd * 0.3, rail);
    g.quadraticCurveTo(cx + Wd * 0.75, (rail + ty) / 2, tx, ty + 1);
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 0.8;
    g.setLineDash([1.5, 1.5]);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#111';
    g.fillRect(tx - 2, ty - 1, 4, 3);
  }
  g.save();
  g.translate(cx, y);
  g.rotate(-Math.PI / 2);
  if (typeof tacVeh === 'function') tacVeh(g, u, S.t || t, L, Wd, out > 0 ? 1 : 0);
  else {
    g.fillStyle = '#c0392b';
    g.fillRect(-L / 2, -Wd / 2, L, Wd);
  }
  g.restore();
  return { L, W: Wd };
}

/** 新一筆出勤：播派遣音（只在平面圖開著時） */
function stnTone(u, inc, p) {
  const key = u.id + '|' + u.inc;
  if (STN_TONED.has(key)) return;
  STN_TONED.add(key);
  if (STN_TONED.size > 200) STN_TONED.clear();
  if (p < 0.6 && typeof sfxStation === 'function') sfxStation(inc ? ccCallLight(inc) : 'yellow');
}

function drawStnView() {
  const cv = /** @type {HTMLCanvasElement | null} */ (document.getElementById('stnView'));
  if (!cv || selStn === null) return;
  const si = selStn;
  const W = cv.clientWidth || 340,
    H = STN_H;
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
    L = stnLore(si),
    D = stnDecor(si, C);
  const preps = us.filter(stnPrep);
  // 整裝倒數結束的車不再追蹤
  for (const id of STN_T0.keys()) if (!us.some((u) => u.id === id && stnPrep(u))) STN_T0.delete(id);
  // 最新一筆出勤決定燈號顏色與廣播內容
  let lead = null,
    leadP = 2;
  for (const u of preps) {
    const p = stnProg(u);
    stnTone(u, stnIncOf(u), p);
    if (p < leadP) {
      leadP = p;
      lead = u;
    }
  }
  const leadInc = lead ? stnIncOf(lead) : null;
  const lampCol = lead ? STN_LIGHT[leadInc ? ccCallLight(leadInc) : 'yellow'] : null;

  g.fillStyle = '#12161c';
  g.fillRect(0, 0, W, H);
  // 0) 馬路
  g.fillStyle = '#23272e';
  g.fillRect(0, 0, W, 18);
  g.strokeStyle = 'rgba(250,204,21,.45)';
  g.setLineDash([8, 6]);
  g.beginPath();
  g.moveTo(0, 9);
  g.lineTo(W, 9);
  g.stroke();
  g.setLineDash([]);

  // 1) 車庫：每輛配屬車一格，車頭朝鐵捲門
  const gy = 20,
    gh = 116,
    n = Math.max(1, us.length),
    rows = n > 10 ? 2 : 1,
    perRow = Math.ceil(n / rows),
    bw = (W - 16) / perRow,
    bh = (gh - 16) / rows,
    rail = gy + gh - 6;
  stnRoom(g, 6, gy, W - 12, gh, '', D.fresh ? 'rgba(148,197,255,.06)' : 'rgba(255,255,255,.035)');
  if (D.hose) {
    // 天花板廢氣排除滑軌
    g.strokeStyle = 'rgba(148,163,184,.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(10, rail);
    g.lineTo(W - 10, rail);
    g.stroke();
  }
  const bays = us.map((u, i) => {
    const r = Math.floor(i / perRow),
      c = i % perRow;
    return { u, x: 8 + c * bw, y: gy + 6 + r * bh };
  });
  for (const b of bays) {
    const { u, x, y } = b;
    const w = stnUnitWhere(u),
      prep = stnPrep(u);
    // 鐵捲門（第一排才有門）：出勤準備時捲起
    if (y < gy + 10) {
      const up = prep ? Math.min(1, stnProg(u) * 3.3) : w === 'out' ? 1 : 0;
      g.fillStyle = '#8a8a84';
      g.fillRect(x + 3, gy - 2, bw - 6, 4 * (1 - up) + 1);
    }
    g.strokeStyle = 'rgba(250,204,21,.32)';
    g.setLineDash([3, 3]);
    g.strokeRect(x + 2, y + 2, bw - 4, bh - 4);
    g.setLineDash([]);
    const cx = x + bw / 2,
      cy = y + bh / 2 + 2;
    if (w !== 'out' || prep) {
      const out = prep && u.turn < 2 ? (1 - u.turn / 2) * (cy + bh) : 0;
      g.save();
      g.beginPath();
      g.rect(0, 0, W, gy + gh);
      g.clip();
      stnDrawVeh(g, u, cx, cy, bh - 14, Math.min(bw - 10, 26), t, out, D.hose ? rail : undefined);
      g.restore();
    }
    g.fillStyle = 'rgba(226,232,240,.85)';
    g.font = '700 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    if (w === 'fix') {
      g.fillStyle = 'rgba(15,23,42,.6)';
      g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      g.fillStyle = '#fbbf24';
      g.font = '700 9px ' + FONT;
      g.textBaseline = 'middle';
      g.fillText('🔧 維修', cx, cy);
    } else if (w === 'out' && !prep) {
      g.fillStyle = 'rgba(148,163,184,.75)';
      g.font = '600 8.5px ' + FONT;
      g.textBaseline = 'middle';
      g.fillText(String(u.cs).slice(-4), cx, cy - 6);
      g.fillStyle = '#7db3e8';
      g.fillText(stnUnitState(u), cx, cy + 6);
      if (stnNewVeh(u) && D.hose) {
        // 車不在：排除管收回掛在滑軌
        g.strokeStyle = '#d97706';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(cx + 6, rail);
        g.lineTo(cx + 6, rail - 8);
        g.stroke();
      }
    } else g.fillText(String(u.cs).slice(-4), cx, y + bh - 3);
  }
  // 車庫後牆燈號
  stnLamp(g, W - 16, gy + gh - 10, lampCol, t);
  if (L.dog) {
    // 門口的黑狗「水帶」：警鈴一響就衝到車庫門口
    const dx = lead ? W - 30 + Math.sin(t * 6) * 2 : W - 22 + Math.sin(t * 0.7) * 3,
      dy = lead ? gy + 8 : gy + gh + 4;
    g.fillStyle = '#0b0b0b';
    scRR(g, dx - 6, dy - 2.5, 12, 5, 2.5);
    g.fill();
    g.beginPath();
    g.arc(dx + 6, dy - 1, 2.8, 0, Math.PI * 2);
    g.fill();
  }

  // 2) 下方：值班台、備勤室、寢室、裝備室
  const ry = gy + gh + 8,
    rh = H - ry - 4,
    rw = (W - 12 - 9) / 4;
  const rx = (k) => 6 + k * (rw + 3);
  const floor = D.fresh ? 'rgba(148,197,255,.06)' : undefined;
  stnRoom(g, rx(0), ry, rw, rh, '值班台', floor);
  stnRoom(g, rx(1), ry, rw, rh, '備勤室', floor);
  stnRoom(g, rx(2), ry, rw, rh, '寢室', floor);
  stnRoom(g, rx(3), ry, rw, rh, '裝備室', floor);
  for (let k = 0; k < 4; k++) stnLamp(g, rx(k) + rw - 7, ry + 7, lampCol, t + k * 0.05);
  // 值班台：桌子、電話、杯子，值班的人；證照白板
  const dx0 = rx(0) + 6,
    dy0 = ry + 20;
  g.fillStyle = '#2a313b';
  scRR(g, dx0, dy0, rw - 12, 14, 2);
  g.fill();
  g.fillStyle = '#0d1117';
  g.fillRect(dx0 + 4, dy0 + 3, 12, 7);
  g.fillStyle = lead ? lampCol : 'rgba(125,179,232,.8)';
  g.fillRect(dx0 + 5, dy0 + 4, 10, 5);
  const cups = L.cup ? 2 : 1;
  for (let k = 0; k < cups; k++) {
    g.fillStyle = k === 1 ? '#e9a13b' : '#cbd5e1';
    g.beginPath();
    g.arc(dx0 + rw - 20 + k * 6, dy0 + 7, 2.2, 0, Math.PI * 2);
    g.fill();
  }
  if (C.deskN) stnDrawPerson(g, rx(0) + rw / 2, dy0 + 26, '#e9a13b', t, 0, false, 0);
  else {
    g.fillStyle = 'rgba(239,68,68,.85)';
    g.font = '600 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText('無人留守', rx(0) + rw / 2, dy0 + 28);
  }
  if (D.board) {
    const bx = rx(0) + 6,
      by = ry + rh - 22;
    g.fillStyle = '#e5e7eb';
    g.fillRect(bx, by, rw - 12, 14);
    g.fillStyle = '#1d4ed8';
    for (let k = 0; k < 3; k++) g.fillRect(bx + 3, by + 3 + k * 3.5, rw - 26 - k * 6, 1.4);
    g.fillStyle = '#f59e0b';
    g.font = '8px ' + FONT;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText('★', bx + rw - 13, by + 7);
  }
  // 備勤室：清醒待命的人；士氣高時牆上有小孩的畫和植物，低落時一團亂
  if (D.poster) {
    const px = rx(1) + rw - 26,
      py = ry + rh - 20;
    g.fillStyle = '#fef3c7';
    g.fillRect(px, py, 16, 12);
    g.fillStyle = '#dc2626';
    g.fillRect(px + 3, py + 5, 9, 4);
    g.fillStyle = '#111';
    g.fillRect(px + 4, py + 9, 2, 1.5);
    g.fillRect(px + 9, py + 9, 2, 1.5);
    g.fillStyle = '#16a34a';
    g.beginPath();
    g.arc(rx(1) + 8, ry + rh - 9, 4, 0, Math.PI * 2);
    g.fill();
  } else if (D.mess) {
    g.fillStyle = '#8b6b3d';
    g.fillRect(rx(1) + rw - 18, ry + rh - 14, 10, 8);
    g.fillRect(rx(1) + rw - 14, ry + rh - 20, 8, 6);
    g.fillStyle = '#cbd5e1';
    g.fillRect(rx(1) + 6, ry + rh - 10, 6, 4);
    g.fillRect(rx(1) + 14, ry + rh - 8, 6, 4);
  }
  // 出勤中的人員：從備勤室或寢室下樓、走到車邊著裝、上車；召回的人從馬路騎車回來
  const walkers = [];
  const crewY = ry - 4;
  for (const b of bays) {
    const u = b.u;
    if (!stnPrep(u)) continue;
    const p = stnProg(u),
      tier = u.turnTier || 0;
    const nC = Math.max(1, Math.min(4, u.crew || 2));
    const srcX = tier >= 2 ? 2 : tier >= 1 ? rx(2) + rw / 2 : rx(1) + rw / 2,
      srcY = tier >= 2 ? 7 : ry + 30;
    const cx = b.x + bw / 2,
      cy = b.y + bh / 2 + 2;
    for (let i = 0; i < nC; i++) {
      const q = p - i * 0.04;
      if (q > 0.82) continue; // 已上車
      const side = i % 2 ? -1 : 1,
        tx = cx + side * Math.min(bw / 2 - 3, 15),
        ty = cy - 10 + Math.floor(i / 2) * 14;
      let x, y, gear;
      if (q < 0.05) {
        x = srcX + i * 4;
        y = srcY;
        gear = 0;
      } else if (q < 0.4) {
        const k = (q - 0.05) / 0.35;
        if (tier >= 2) {
          x = srcX + (tx - srcX) * k;
          y = srcY + (ty - srcY) * k;
        } else if (k < 0.5) {
          // 下樓：走到車庫後門
          const kk = k / 0.5;
          x = srcX + (tx - srcX) * kk * 0.4;
          y = srcY + (crewY - srcY) * kk;
        } else {
          const kk = (k - 0.5) / 0.5;
          x = srcX + (tx - srcX) * (0.4 + 0.6 * kk);
          y = crewY + (ty - crewY) * kk;
        }
        gear = 0;
      } else {
        x = tx;
        y = ty;
        gear = Math.min(1, (q - 0.4) / 0.3);
      }
      walkers.push([x, y, gear, i + u.id]);
    }
  }
  // 寢室：床位與休息中的人；缺額的床掛「出缺」
  const restN = Math.max(0, C.inSt - C.deskN - C.readyN);
  const beds = Math.min(12, Math.max(restN + D.vac, 4));
  const bedPer = Math.max(2, Math.floor((rw - 8) / 14));
  for (let k = 0; k < beds; k++) {
    const bx = rx(2) + 5 + (k % bedPer) * 14,
      by = ry + 18 + Math.floor(k / bedPer) * 16;
    if (by + 12 > ry + rh) break;
    const vac = k >= beds - D.vac;
    g.fillStyle = vac ? '#2a1d1d' : '#1e2530';
    g.strokeStyle = vac ? 'rgba(245,158,11,.55)' : 'rgba(255,255,255,.12)';
    scRR(g, bx, by, 11, 13, 2);
    g.fill();
    g.stroke();
    if (vac) {
      g.fillStyle = '#f59e0b';
      g.font = '700 6.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('缺', bx + 5.5, by + 6.5);
    } else if (k < restN) stnDrawPerson(g, bx + 5.5, by + 4.5, '#7db3e8', t, k + 20, true, 0);
  }
  // 備勤室待命的人（出勤時起身的人已經在 walkers 裡）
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
      0,
    );
  // 裝備室：空氣呼吸器與防火衣架（出勤中的車越多，架上越空）；義消的橘色防火衣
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
  if (D.vol) {
    g.fillStyle = '#f97316';
    scRR(g, rx(3) + rw - 14, ry + rh - 18, 8, 13, 2);
    g.fill();
    g.fillStyle = 'rgba(220,255,120,.9)';
    g.fillRect(rx(3) + rw - 14, ry + rh - 11, 8, 1.4);
  }
  for (const [x, y, gear, i] of walkers) stnDrawPerson(g, x, y, '#7db3e8', t, i, false, gear);

  // 3) 派遣廣播：牆上喇叭報案件類別與地址
  if (lead) {
    const kn = leadInc && KIND[leadInc.k] ? KIND[leadInc.k].n : '出勤';
    const addr = leadInc
      ? typeof addrKnown === 'function' && !addrKnown(leadInc)
        ? '位置確認中'
        : leadInc.addr || ''
      : '';
    const who = preps.map((u) => String(u.cs).slice(-4)).join('、');
    const txt = '📢 ' + kn + (addr ? '・' + addr : '') + '　' + who + ' 出勤';
    g.font = '700 9.5px ' + FONT;
    const tw = Math.min(W - 12, g.measureText(txt).width + 14);
    const bx = (W - tw) / 2,
      by = 1;
    g.fillStyle = 'rgba(8,10,14,.88)';
    scRR(g, bx, by, tw, 16, 4);
    g.fill();
    g.strokeStyle = lampCol || '#f5b81f';
    g.lineWidth = 1.2;
    g.stroke();
    g.save();
    g.beginPath();
    g.rect(bx + 4, by, tw - 8, 16);
    g.clip();
    g.fillStyle = '#f8fafc';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const over = g.measureText(txt).width - (tw - 10);
    const sx = over > 0 ? -((t * 22) % (over + 30)) : 0; // 太長時捲動
    g.fillText(txt, bx + 6 + sx, by + 8.5);
    g.restore();
  }
}
