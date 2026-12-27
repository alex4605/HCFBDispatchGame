// 車輛動態、進線案件、通聯紀錄、車輛資料、採購等面板 HTML
// 接續檔：panels-roster.js（車輛資料、人員名冊與調動、關係量表的面板 HTML）
'use strict';
const fmt = (s) => {
  s = Math.max(0, Math.round(s));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};
// 可收合的說明（預設收合只顯示一行摘要；展開狀態跨重繪保留）：key 為唯一鍵，sum 為摘要，body 為完整說明 HTML
/** @type {Record<string, boolean>} */
const UI_FOLD = {};
function foldTip(key, sum, body) {
  const op = !!UI_FOLD[key];
  return (
    '<div class="fold-tip"><button class="fold-btn" data-fold="' +
    key +
    '">' +
    (op ? '▴ 收合' : 'ℹ 說明') +
    '</button><span>' +
    sum +
    '</span>' +
    (op ? '<div class="fold-body">' + body + '</div>' : '') +
    '</div>'
  );
}
/**
 * 長清單：先列前 n 筆，其餘收在「顯示其餘」按鈕後（展開狀態跨重繪保留）
 * @param {string} key 唯一鍵 @param {string[]} rows 每筆的 HTML（已依重要性排好） @param {number} n @param {string} [unit]
 */
function moreList(key, rows, n, unit) {
  // 只多一筆就直接列出，不必為了一筆多按一次
  if (rows.length <= n + 1) return rows.join('');
  const op = !!UI_FOLD[key];
  return (
    (op ? rows : rows.slice(0, n)).join('') +
    '<button class="more-btn" data-fold="' +
    key +
    '">' +
    (op ? '▴ 收合' : '▾ 顯示其餘 ' + (rows.length - n) + ' ' + (unit || '筆')) +
    '</button>'
  );
}
let rosterFilter = 'all';
/** @type {number | null} */
let rosterSelU = null;
/** 名冊篩選：[代碼, 名稱, 顏色, 判定] @type {Array<[string,string,string,(u:Unit)=>boolean]>} */
const RF_OPTS = [
  ['all', '全部', '#eceae3', () => true],
  ['idle', '待命', ST.idle[1], (u) => u.st === 'idle'],
  ['go', '出勤', ST.go[1], (u) => u.st === 'go' || u.st === 'dgo' || u.st === 'duty'],
  ['work', '到達', ST.work[1], (u) => u.st === 'work'],
  ['hosp', '送醫', ST.hosp[1], (u) => u.st === 'hosp' || u.st === 'give' || u.st === 'tx'],
  ['back', '補水返隊', ST.back[1], (u) => u.st === 'back' || u.st === 'fill' || u.st === 'filling' || u.st === 'clean'],
  ['oos', '報停', ST.oos[1], (u) => u.st === 'oos'],
];
let callOrd = [],
  callOrdT = 0,
  callsHover = false;
// 戰略層已到場案件的可行動卡關項目（僅在到場確認後顯示，避免提前劇透）
function incBlockers(i) {
  if (!i.rev || i.tac || i.handed) return [];
  const d = KIND[i.k],
    out = [];
  if (d.pol && i.pol === POL_ST.none) out.push({ k: 'pol', l: '未轉報 110' });
  if (d.pow && i.pow === 0) out.push({ k: 'pow', l: '未通報' + powName(i) + '斷電' });
  if (d.w && i.dry) out.push({ k: 'dry', l: '水箱見底' });
  const gm = i.ph >= 0 ? phaseMiss(i) : null;
  if (gm && gm.length) out.push({ k: 'eq', l: '缺' + gm[0] });
  return out;
}
/** 進線案件數：清單標題與手機「案件」徽章共用；公務另列一區，不計入 */
function callsN() {
  return S.inc.length + (S.mr || []).length;
}
/** 進線卡片左側燈柱的顏色：紅火警、藍救護、黃救助、綠公務 @type {Record<string, string>} */
const CALL_CLS = { 火警: '#ef4444', 救護: '#3b82f6', 救助: '#facc15', 公務: '#22c55e' };
function callsHTML() {
  const nAll = callsN();
  const out = ['<div class="hd chd"><span>進線案件</span><span class="ccnt">' + nAll + '</span></div>'];
  if (!nAll) out.push('<div class="sub cempty">目前無受理案件，待命監聽 119 進線中…</div>');
  // 依剩餘時間排序，但滑鼠停在列表上時凍結順序、平常每 2 秒才重排，避免點下去的瞬間換位
  const now = performance.now();
  if (!callsHover && now - callOrdT > 2000) {
    callOrdT = now;
    callOrd = S.inc
      .slice()
      .sort((a, b) => a.left - b.left)
      .map((i) => i.id);
  }
  const list = callOrd
    .map((id) => findInc(id))
    .filter(Boolean)
    .concat(S.inc.filter((i) => callOrd.indexOf(i.id) < 0));
  for (const i of list) {
    const d = KIND[i.k],
      f = fill(i, 0),
      got = f.reduce((a, b) => a + b, 0),
      tot = i.need.reduce((a, g) => a + g.n, 0);
    const urg = i.left / i.max < 0.35 && !i.handed,
      col = i.rev ? d.col : '#6b6960';
    const blk = incBlockers(i),
      pend = !!i.req || blk.length > 0;
    const ldg = ldgWait(i);
    const meta = [i.handed ? '消防已歸隊' : '編組 ' + got + '/' + (i.rev ? tot : '?')];
    if (sfLong(i)) meta.push(sfMeta(i));
    else if (i.rev && i.ph >= 0) meta.push(i.phs[i.ph]);
    if (!i.rev && i.nurseTriage && i.nurseTriage.nonUrgent)
      meta.push('<span style="color:#5dcaa5;font-weight:600">🩺 TTAS ' + i.nurseTriage.ttas + ' 非緊急</span>');
    if (i.pm && i.pm.ohcaRosc) meta.push('<span style="color:#4ade80;font-weight:600">💚 ROSC</span>');
    if (i.rev && d.pol && i.pol === POL_ST.going) meta.push('警方出動中');
    if (i.rev && d.pow && i.pow === 1) meta.push(powName(i) + '處理中');
    if (i.note) meta.push(esc(i.note));
    const alerts = [];
    if (i.req) alerts.push('<span class="pendb">⚑ 待回覆 ' + Math.ceil(i.reqT) + ' 秒</span>');
    if (blk.length) alerts.push('<span class="pendb">⚠ 卡關：' + blk.map((b) => b.l).join('、') + '</span>');
    out.push(
      '<div class="call' +
        (sel === i.id ? ' sel' : '') +
        (pend ? ' pend' : '') +
        '" data-sel="' +
        i.id +
        '" style="--cl:' +
        (CALL_CLS[d.cls] || '#8b8f98') +
        '">' +
        '<div class="row" style="padding:0"><span class="tag" style="background:' +
        col +
        ';color:' +
        (i.rev ? '#111110' : '#eceae3') +
        '">' +
        (i.drill ? '🪖 ' : '') +
        (i.rev
          ? (i.nm || d.n) +
            (i.pm.lvl > 1 ? ' ' + ['', '一級', '二級', '三級', '四級'][i.pm.lvl] + '火警' : '') +
            (i.pm.trap ? ' 困' + i.pm.trap : '')
          : ldg
            ? '客機' + ldgNm(i) + ' · 等待落地'
            : (i.drill ? '演習 · ' : '') + d.cls + '類 · 待確認') +
        '</span>' +
        '<span class="mono ctime" style="color:' +
        (urg ? 'var(--red)' : 'var(--fg2)') +
        '">' +
        (tacFrozen(i) ? '⏸ ' : '') +
        (i.train ? '訓練' : i.handed ? '已交接' : ldg ? ldgTxt(i) : '剩 ' + fmt(i.left)) +
        '</span></div>' +
        '<div class="sub caddr">' +
        esc(addrText(i)) +
        ' · ' +
        (i.calls || 1) +
        ' 通</div>' +
        '<div class="sub cmeta">' +
        meta.join(' · ') +
        '</div>' +
        (alerts.length ? '<div class="calert">' + alerts.join(' · ') + '</div>' : '') +
        '</div>',
    );
  }
  for (const r of S.mr || [])
    out.push(
      '<div class="call' +
        (sel === r.id ? ' sel' : '') +
        (r.sent ? '' : ' pend') +
        '" data-sel="' +
        r.id +
        '" style="--cl:#7f77dd">' +
        '<div class="row" style="padding:0"><span class="tag" style="background:#7f77dd;color:#fff">跨縣市支援 · ' +
        r.from +
        '</span>' +
        '<span class="mono ctime" style="color:var(--fg2)">' +
        (r.sent ? '支援中' : '<b class="pendb">⚑</b> 剩 ' + fmt(r.left)) +
        '</span></div>' +
        '<div class="sub caddr">' +
        r.n +
        ' · 評鑑 +' +
        r.rep +
        '</div>' +
        '<div class="sub cmeta">請求 ' +
        r.need.map((g) => (g.c === 'usar' ? 'USAR' : LB[g.c] || g.c) + '×' + g.n).join('、') +
        '</div></div>',
    );
  return out.join('') + (dutyDrw ? dutiesHTML() : ''); // 收著的抽屜固定在清單底部（main.js）
}
const DUTY_DRW_KEY = 'hcfb.dutydrw';
/** 公務案件抽屜：平時收著，只在清單底部留一列；開關記在這台裝置 */
let dutyDrw = false;
try {
  dutyDrw = localStorage.getItem(DUTY_DRW_KEY) === 'on';
} catch {}
function dutyDrwTog() {
  dutyDrw = !dutyDrw;
  try {
    localStorage.setItem(DUTY_DRW_KEY, dutyDrw ? 'on' : 'off');
  } catch {}
  dirty();
  ui();
}
document.addEventListener('click', (e) => {
  const t = /** @type {any} */ (e.target);
  if (t && t.closest && t.closest('[data-dutydrw]')) dutyDrwTog();
});
/** 公務案件：進線案件下方的抽屜，沒有公務時整區不顯示；分隊例行外出不列（地圖與分隊平面圖看得到），同一場義消活動的車合成一列 */
function dutiesHTML() {
  /** @type {Map<number, any[]>} */
  const by = new Map();
  for (const d of S.duties) {
    if (d.rt) continue;
    const k = d.civ || d.id,
      L = by.get(k);
    if (L) L.push(d);
    else by.set(k, [d]);
  }
  if (!by.size) return '';
  const wait = [...by.values()].filter((L) => L.some((x) => !x.unit)).length;
  const out = [
    '<button class="hd chd dhd' +
      (dutyDrw ? '' : ' shut') +
      '" data-dutydrw="1" aria-expanded="' +
      dutyDrw +
      '" title="展開或收合公務案件"><span>' +
      (dutyDrw ? '▾' : '▸') +
      ' 公務案件</span><span class="ccnt">' +
      (wait ? '<b class="dwait">待派 ' + wait + '</b> ' : '') +
      by.size +
      '</span></button>',
  ];
  if (!dutyDrw) return out[0];
  for (const L of by.values()) {
    // 還沒派車的排前面，點下去就能指派
    const d = L.find((x) => !x.unit) || L[0],
      go = L.filter((x) => x.unit).length;
    out.push(
      '<div class="call' +
        (L.some((x) => x.id === sel) ? ' sel' : '') +
        '" data-sel="' +
        d.id +
        '" style="--cl:' +
        CALL_CLS['公務'] +
        '">' +
        '<div class="row" style="padding:0"><span class="tag" style="background:#4ade80;color:#0c1a10">' +
        (d.pv ? '宣導' : d.civ ? '義消' : '公務') +
        ' · ' +
        d.n +
        '</span>' +
        '<span class="mono ctime" style="color:var(--fg2)">' +
        (d.unit ? '執行中' : '剩 ' + fmt(d.left)) +
        '</span></div>' +
        '<div class="sub caddr">' +
        esc(d.addr) +
        '</div>' +
        '<div class="sub cmeta">' +
        (d.civ ? '警備車 ' + go + '/' + L.length + ' 輛' : '需 ' + CODE[d.code].n) +
        '</div></div>',
    );
  }
  return out.join('');
}
function logHTML(inc) {
  const el = S.t - inc.t0,
    vis = inc.log
      .filter((l) => l.t <= el)
      .sort((a, b) => a.t - b.t)
      .slice(-120);
  const out = [
    fh('log', '通聯紀錄', 1, ' <span class="sub">共 ' + vis.length + ' 則</span>') + '<div class="talk" id="logbox">',
  ];
  for (const l of vis) {
    const isAnmin = l.w === '台' && l.r;
    const isUrg2 = l.w === '場' && l.u >= 2;
    const isUrg1 = l.w === '場' && l.u === 1;
    const col = isAnmin
      ? 'var(--grn)'
      : l.w === '台'
        ? 'var(--fg3)'
        : isUrg2
          ? '#ff8a80'
          : isUrg1
            ? '#fbbf24'
            : l.w === '場'
              ? 'var(--amb)'
              : l.w === '警'
                ? 'var(--blu)'
                : 'var(--fg)';
    out.push(
      '<div class="ln' +
        (isUrg2 ? ' ln-crit' : isUrg1 ? ' ln-urg' : '') +
        '"><span class="who" style="color:' +
        col +
        '">' +
        (isAnmin
          ? CC_CALLSIGN
          : l.w === '台'
            ? '受理'
            : l.w === '場'
              ? isUrg2
                ? '危急'
                : '現場'
              : l.w === '警'
                ? '警方'
                : '報案') +
        '</span><span style="color:' +
        col +
        (isUrg2 ? ';font-weight:600' : '') +
        '">' +
        esc(l.s) +
        '</span></div>',
    );
  }
  if (!inc.rev && inc.log.some((l) => l.t > el)) out.push('<div class="sub" style="padding-left:47px">通話中…</div>');
  return out.join('') + '</div></div>';
}
