// 分隊平面圖（局長巡視）：在地圖點分隊，右欄顯示分隊內部俯視圖與人力、車輛狀況
// 車庫依配屬車輛分格（在隊停放、維修中、出勤空格），後方著裝區、值班台、起居室、樓梯與二樓寢室依當班人力擺人；繪製在 stn-draw.js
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
  if (u.st === 'oos') return stnDrillHeld(u) ? 'home' : 'fix';
  return 'out';
}

const STN_OUT_TXT = {
  go: '出勤中',
  dgo: '公務外出',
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
  if (stnDrillHeld(u)) return '報停：' + u.oosReason;
  if (w === 'home') return '在隊待命';
  if (w === 'fix') return (typeof depotTxt === 'function' && depotTxt(u)) || '維修中';
  if (u.st === 'go' && u.turn > 0) return '整裝出勤中';
  if (u.duty != null && (u.st === 'dgo' || u.st === 'duty')) {
    const d = S.duties.find((x) => x.id === u.duty);
    if (d) return (u.st === 'dgo' && u.turn > 0 ? '準備外出：' : d.rt ? '例行外出：' : '公務：') + d.n;
  }
  return STN_OUT_TXT[u.st] || '出勤中';
}

/** 人力數字（只讀 hrShift / hrDeployed） */
function stnCrew(si) {
  let sh = typeof hrShift === 'function' ? hrShift(si) : { on: 0, awake: 0, away: 0, staff: 0, auth: 0 };
  let dep = typeof hrDeployed === 'function' ? hrDeployed(si) : 0;
  if (stnKind(si) === 'port' && !sh.staff) {
    sh = stnPortCrew(si, sh);
    dep = sh.dep;
  }
  const inSt = Math.max(0, sh.on - dep);
  // 消防役男：在隊的人數（扣掉跟救護車出勤的）
  const subN = typeof stnSubN === 'function' ? stnSubN(si) : 0,
    subIn = Math.max(0, subN - (typeof stnSubOut === 'function' ? stnSubOut(si) : 0));
  return {
    ...sh,
    dep,
    inSt,
    subN,
    subIn,
    deskN: Math.min(inSt, 1),
    readyN: Math.max(0, Math.min(inSt, sh.awake - dep) - 1),
  };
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
        : sp.n === '成德'
          ? '與局本部同址'
          : '';
  let h =
    '<div class="hd">🚒 ' +
    esc(stnName(si)) +
    (kind ? ' <span class="sub">' + kind + '</span>' : '') +
    '</div>' +
    (sp.n === '成德' ? '<button data-stnhq="back" class="trfold" style="margin:0 0 6px">🏛 回局本部</button>' : '') +
    '<div class="stnwrap"><canvas id="stnView" width="340" height="' +
    STN_H +
    '"></canvas></div>' +
    stnNowHTML(si, us) +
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
    (typeof stnActHTML === 'function' ? stnActHTML(si) : '') +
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
      '</span>' +
      (typeof stnUnitBtns === 'function' ? stnUnitBtns(u) : '') +
      '</div>';
  }
  h += '</div>';
  const notes = [];
  const D = stnDecor(si, C);
  if (L.cup) notes.push('值班台上多備了一個杯子：老局長以前常半夜拎豆漿來。');
  if (L.dog) notes.push('門口那隻黑狗叫「水帶」，警鈴一響牠總是第一個衝到車庫。');
  if (typeof stnPetNotes === 'function') notes.push(...stnPetNotes(si));
  if (D.hose) notes.push('新式車輛熄火停妥後，尾管接上天花板滑軌的廢氣排除管，車庫不再一股柴油味。');
  if (D.poster) notes.push('起居室牆上貼了隊員小孩畫的消防車，電視旁多了一盆有人在澆的植物。');
  else if (D.mess) notes.push('起居室有點亂：便當盒沒收、紙箱疊在牆角。大家最近太累了。');
  if (D.vac) notes.push('二樓寢室有 ' + D.vac + ' 張床掛著「出缺」牌，床墊捲起來放在床頭。');
  if (D.board) notes.push('值班台旁的白板寫著證照課程梯次，有人在名字旁邊畫了星星。');
  if (D.vol) notes.push('著裝區最後一格掛著義消的橘色防火衣：入室訓練結訓後，他們常來分隊一起備勤。');
  if (D.fresh) notes.push('新建的分隊，地板還很亮，牆上的編號貼紙是新的。');
  if (notes.length) h += '<div class="sub stn-note">' + notes.map(esc).join('<br>') + '</div>';
  h += '<div class="sub stn-note">勤休制度與招募是全局政策，在「會計人事」調整；證照送訓在「訓練中心」。</div>';
  return h;
}

// ── 共用：擺設條件與出勤判斷（繪製在 stn-draw.js） ──

/** 平面圖畫布高度（px） */
const STN_H = 500;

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

/** 正要開出車庫：案件出勤整裝，或公務／例行外出（不響警鈴、不著消防衣） */
function stnLeave(u) {
  return ((u.st === 'go' || u.st === 'dgo') && u.turn > 0) || (typeof mrPrep === 'function' && mrPrep(u));
}

/** 每台車的乘員數（出勤時由派遣決定；在隊時依車種估計） */
function stnCrewN(u) {
  if (u.crew) return Math.max(1, Math.min(4, u.crew));
  if (typeof isAmb === 'function' && isAmb(u)) return 2;
  return u.code === '警' ? 2 : 3;
}
