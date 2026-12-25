// 車輛動態、進線案件、通聯紀錄、車輛資料、採購等面板 HTML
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
  if (!i.rev || i.tac) return [];
  const d = KIND[i.k],
    out = [];
  if (d.pol && i.pol === POL_ST.none) out.push({ k: 'pol', l: '未轉報 110' });
  if (d.pow && i.pow === 0) out.push({ k: 'pow', l: '未通報電力公司斷電' });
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
    const urg = i.left / i.max < 0.35,
      col = i.rev ? d.col : '#6b6960';
    const blk = incBlockers(i),
      pend = !!i.req || blk.length > 0;
    const meta = ['編組 ' + got + '/' + (i.rev ? tot : '?')];
    if (i.rev && i.ph >= 0) meta.push(i.phs[i.ph]);
    if (!i.rev && i.nurseTriage && i.nurseTriage.nonUrgent)
      meta.push('<span style="color:#5dcaa5;font-weight:600">🩺 TTAS ' + i.nurseTriage.ttas + ' 非緊急</span>');
    if (i.pm && i.pm.ohcaRosc) meta.push('<span style="color:#4ade80;font-weight:600">💚 ROSC</span>');
    if (i.rev && d.pol && i.pol === POL_ST.going) meta.push('警方出動中');
    if (i.rev && d.pow && i.pow === 1) meta.push('電力公司處理中');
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
          : (i.drill ? '演習 · ' : '') + d.cls + '類 · 待確認') +
        '</span>' +
        '<span class="mono ctime" style="color:' +
        (urg ? 'var(--red)' : 'var(--fg2)') +
        '">' +
        (tacFrozen(i) ? '⏸ ' : '') +
        (i.train ? '訓練' : '剩 ' + fmt(i.left)) +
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
function unitHTML(u, inRoster) {
  const inc = findInc(u.inc),
    dy = S.duties.find((x) => x.id === u.duty);
  let h =
    '<div class="hd">車輛資料</div><div class="mono" style="font-size:15px">' +
    u.cs +
    ' <span class="sub">' +
    CODE[u.code].n +
    ' · ' +
    (u.stn || stName(u) + '分隊') +
    '</span></div>';
  h +=
    '<div class="sub" style="margin:6px 0">狀態：<span style="color:' +
    ST[u.st][1] +
    '">● ' +
    unitStName(u) +
    '</span>' +
    (u.jam >= 2
      ? ' <span class="badge" style="color:#f05a54">🚧 嚴重塞車</span>'
      : u.jam === 1
        ? ' <span class="badge" style="color:#f2b138">🚗 車多緩行</span>'
        : '') +
    (u.turn > 0 ? '（整裝中 ' + Math.ceil(u.turn) + ' 秒）' : '') +
    (u.st === 'oos'
      ? '（' +
        (depotWaiting(u)
          ? depotTxt(u) + '・修理時間 ' + Math.ceil(u.oosT) + ' 秒）'
          : rbHeld(u)
            ? u.oosReason + '，換日後完成）'
            : (u.oosReason ? u.oosReason + '・' : '') + Math.ceil(u.oosT) + ' 秒後復歸）')
      : '') +
    (u.mode
      ? ' · ' +
        u.mode +
        ' 編組 ' +
        u.crew +
        ' 人' +
        (u.volEms ? '（🦅鳳凰義消第三人協勤·Scoop & Run）' : u.tp ? '、EMT-P 隨車' : '、無 EMT-P')
      : '') +
    (inc ? ' · 執行 ' + (inc.nm || KIND[inc.k].n) + ' ' + esc(inc.addr) : '') +
    (dy ? ' · ' + dy.n : '') +
    '</div>';
  if (fleetCounted(u)) h += '<div class="sub">' + fleetLineHTML(u) + '</div>';
  if (u.donor) h += '<div class="sub" style="color:var(--amb)">🎁 受贈銘牌：' + esc(u.donor) + ' 敬贈</div>';
  if (CODE[u.code].cap) h += '<div class="sub">水箱 ' + Math.round(u.tank) + ' / ' + CODE[u.code].cap + ' L</div>';
  if (vehSupports(u.code)) {
    const tags = vehSummaryTags(u);
    if (tags.length)
      h += '<div class="sub" style="margin-top:4px;color:var(--blu)">改裝配置：' + tags.map(esc).join(' · ') + '</div>';
  }
  h +=
    '<div class="hd mt">車上裝載</div><div class="chips">' +
    carries(u)
      .map((x) => '<span class="tag" style="background:#2a2a27;color:#c9c6bd">' + x + '</span>')
      .join('') +
    '</div>';
  h +=
    '<div class="sub">' +
    (isBig(u.code)
      ? '大型車：不可進入巷弄與山區產業道路'
      : isBoat(u.code)
        ? '救生艇：由同分隊警備車、越野警備車或小型消防車拖曳出勤；可於水域航行，現場有救助器材車時吊放下水較快'
        : u.code === '履'
          ? '消防機器人：由 45 車（消防三噸半）載運，到場從尾板卸下後才能作業'
          : '一般車：可進入巷弄與山區產業道路') +
    '</div>';
  h +=
    '<div class="row" style="justify-content:flex-start;gap:6px;margin-top:6px">' +
    (vehSupports(u.code) ? '<button data-garage="u:' + u.id + '">局本部改裝</button>' : '') +
    (u.st === 'idle' ? '<button data-oos="' + u.id + '">報停</button>' : '') +
    (oosCanReturn(u) ? '<button data-ret="' + u.id + '">復歸</button>' : '') +
    (u.st === 'idle' || u.st === 'oos' ? fleetBtnHTML(u) : '') +
    (inRoster
      ? '<button data-ucenter="' + u.id + '">在地圖定位</button><button data-ruc="1">收起詳情</button>'
      : '<button data-uc="1">關閉</button>') +
    '</div>';
  return h;
}
// 名冊選取車輛的移撥選單（拖曳車輛到其他分隊列也可移撥；手機無法拖曳時用這裡）
/** @param {Unit} u */
function rosterMoveHTML(u) {
  let opts = '';
  for (let si = 0; si < S.nst; si++)
    if (!unitRehomeWhy(u, si))
      opts += '<option value="' + si + '">' + esc(ST_FULL[SPOT[si].n] || SPOT[si].n + '分隊') + '</option>';
  if (!opts)
    return '<div class="rumv sub">' + esc(unitRehomeWhy(u, u.si === 0 ? 1 : 0) || '目前沒有可移撥的分隊') + '</div>';
  return (
    '<div class="rumv"><span class="sub">移撥至</span><select data-rmv="' +
    u.id +
    '"><option value="">選擇分隊…</option>' +
    opts +
    '</select><span class="sub">或直接把車輛拖到其他分隊列</span></div>'
  );
}
// 名冊與即時車輛燈號（承接原左側車輛動態：含狀態篩選、EMT-P、訓中與跨縣市支援）
function rosterHTML() {
  const own = (u) => !u.ma && !u.trainee && !u.gone;
  const activeAll = S.units.filter((u) => !u.gone);
  const rfObj = RF_OPTS.find((o) => o[0] === rosterFilter) || RF_OPTS[0];
  const passF = (u) => rfObj[3](u);
  const chip = (u) => {
    const st = ST[u.st];
    return (
      '<span class="' +
      (rosterSelU === u.id ? 'sel' : '') +
      '"' +
      (u.st === 'idle' && !u.hq && !u.brig && own(u) ? ' draggable="true"' : '') +
      ' data-ru="' +
      u.id +
      '" title="' +
      esc(LB[u.code] + ' · ' + st[0] + (u.mode ? ' (' + u.mode + (u.volEms ? '·鳳凰協勤' : '') + ')' : '')) +
      '"><i style="background:' +
      st[1] +
      '"></i><b class="mono">' +
      u.cs +
      (u.mode
        ? '<small style="color:var(--fg3);margin-left:1px">' +
          (u.mode === 'ALS' ? 'ᴀ' : 'ʙ') +
          (u.volEms ? '🦅' : '') +
          '</small>'
        : '') +
      '</b><em class="sub">' +
      LB[u.code] +
      '</em></span>'
    );
  };
  const row = (nm, us, si) => {
    const vis = us.filter(passF);
    if (rosterFilter !== 'all' && !vis.length) return '';
    const tp = si >= 0 ? '<span class="rp">P' + tpFree(si) + '/' + S.tp[si] + '</span>' : '';
    return (
      '<div class="rs"' +
      (si >= 0 ? ' data-rst="' + si + '"' : '') +
      '><b><span>' +
      nm +
      ' <span class="sub">' +
      us.filter((u) => u.st === 'idle').length +
      '/' +
      us.length +
      '</span></span>' +
      tp +
      '</b><div class="ru">' +
      (vis.length ? vis.map(chip).join('') : '<span class="sub" style="background:none;cursor:default">無</span>') +
      '</div></div>'
    );
  };
  const stUs = (i) => S.ix.bySt[i].filter((u) => own(u) && !u.hq);
  let tpF = 0,
    tpT = 0;
  for (let i = 0; i < S.nst; i++) {
    tpF += tpFree(i);
    tpT += S.tp[i];
  }
  const ownAll = S.units.filter(own),
    idleN = ownAll.filter((u) => u.st === 'idle').length;
  let h =
    '<div class="row" style="padding:0"><span class="hd" style="margin:0">港都市政府消防局 · 名冊與車輛燈號 <span class="sub">待命 <b class="mono" style="color:var(--grn)">' +
    idleN +
    '</b>/' +
    ownAll.length +
    ' 輛 · EMT-P <b class="mono">' +
    tpF +
    '/' +
    tpT +
    '</b></span></span><button data-rosterclose="1">關閉</button></div>';
  h +=
    '<div class="rfbar">' +
    RF_OPTS.map((o) => {
      const n = activeAll.filter(o[3]).length;
      return (
        '<button data-rf="' +
        o[0] +
        '" class="' +
        (rosterFilter === o[0] ? 'on' : '') +
        '"><i style="background:' +
        o[2] +
        '"></i>' +
        o[1] +
        ' <span class="mono" style="opacity:.75">' +
        n +
        '</span></button>'
      );
    }).join('') +
    '</div>';
  if (rosterSelU) {
    const su = S.units.find((x) => x.id === rosterSelU && !x.gone);
    if (su) h += '<div class="rudet">' + unitHTML(su, true) + rosterMoveHTML(su) + '</div>';
  }
  const hq = S.units.filter((u) => own(u) && u.hq);
  const hqRow = row('局本部', hq, -1);
  if (hqRow)
    h +=
      '<div class="rg" style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span>局本部 <span class="sub">與成德分隊同一廳舍辦公</span></span><button data-garage="tpl:11" style="padding:2px 8px;font-size:11px">消防車改裝中心</button></div>' +
      hqRow;
  {
    let sr = '';
    for (const n of ['特一', '特二']) {
      const i = SNAME.indexOf(n);
      if (i >= 0 && i < S.nst) sr += row(ST_FULL[n] + '分隊', stUs(i), i);
    }
    if (sr)
      h +=
        '<div class="rg">特種搜救大隊 <span class="sub">平時不出動一般救災救護，呼叫特一、特二時派遣</span></div>' + sr;
  }
  const reg = [];
  for (let i = 0; i < S.nst; i++) if (stnReg(SPOT[i])) reg.push(i);
  const mcv = S.units.filter((u) => u.brig).sort((a, b) => a.brig - b.brig);
  if (!S.brigMap || Object.keys(S.brigMap).length !== reg.length) assignBrigades(Math.max(1, mcv.length));
  const grp = mcv.map(() => []);
  for (const i of reg) {
    const bi = S.brigMap && S.brigMap[i] ? S.brigMap[i] - 1 : 0;
    const k = Math.max(0, Math.min(grp.length - 1, bi));
    if (grp[k]) grp[k].push(i);
  }
  mcv.forEach((m, k) => {
    let br = '';
    for (const i of grp[k]) br += row(ST_FULL[SPOT[i].n] || SPOT[i].n + '分隊', stUs(i), i);
    if (br)
      h +=
        '<div class="rg">第' +
        BRIG_N[m.brig - 1] +
        '救災救護大隊 <span class="sub">所屬 ' +
        grp[k].length +
        ' 個分隊 · 大隊行動指揮車 ' +
        m.cs +
        '（駐 ' +
        SPOT[m.si].n +
        '分隊）</span></div>' +
        br;
  });
  const ap = SNAME.indexOf('機場');
  if (ap >= 0 && ap < S.nst) {
    const ar = row('機場消防隊', stUs(ap), ap);
    if (ar)
      h +=
        '<div class="rg">機場消防隊 <span class="sub">民航局所屬，機場範圍內勤務優先出動，其餘於呼叫機場消防時協力</span></div>' +
        ar;
  }
  {
    let pr = '';
    for (const n of Object.keys(PORT_ABS)) {
      const i = SNAME.indexOf(n);
      if (i >= 0 && i < S.nst) pr += row(ST_FULL[n] || n, stUs(i), i);
    }
    if (pr)
      h +=
        '<div class="rg">港務消防隊 <span class="sub">港務公司獨立招考、不佔本局編制，只受理港區（碼頭、貨櫃場、化學品儲槽）勤務</span></div>' +
        pr;
  }
  {
    const trUs = S.units.filter((u) => u.trainee && !u.gone);
    const trR = trUs.length ? row('🎓 訓中（訓練隊）', trUs, -1) : '';
    if (trR)
      h += '<div class="rg" style="color:#bfaaf0">消防訓練中心 <span class="sub">教學與演練編組</span></div>' + trR;
  }
  {
    let maH = '';
    for (const k in MA_DEF) {
      const us = S.units.filter((u) => u.ma === k && !u.gone);
      if (!us.length) continue;
      maH += row(MA_DEF[k].t ? MA_DEF[k].n : maGrp(k), us, -1);
    }
    if (maH)
      h +=
        '<div class="rg" style="color:#9ab8e8">跨縣市支援車隊 <span class="sub">任務完成後自動返防</span></div>' + maH;
  }
  return h;
}

// 派遣台下方：6 大關係溫度計（民意、議會、媒體、士氣、評鑑、義消），點選開啟對應局處
/** @type {[string, string, string, string][]} [鍵, 名稱, 開啟局處, 說明] */
const REL_GAUGES = [
  ['pub', '民意', 'sec', '市民對消防局的整體觀感，隨日常勤務表現變動；議會關係會慢慢回歸民意（秘書室可設發言人）'],
  ['pol', '議會', 'council', '利益團體＋延遲的民意，決定公務預算審議係數與員額核准（市議會）'],
  ['med', '媒體', 'sec', '記者對本局說法的信任：低時壞消息放大、好消息打折（秘書室：發言人、聯訪）'],
  [
    'mor',
    '士氣',
    'acct',
    '基層士氣：影響作業效率、請假、給藥失誤與出勤車禍；低於 60 時調出多於調入、高時其他縣市高分人員調入（會計人事）',
  ],
  ['rep', '評鑑', 'insp', '帳面消防專業指標，決定預算評鑑係數並影響議會交代；歸零失去指揮權（督察室）'],
  ['vol', '義消', 'civil', '義消幹部關係（民力關係），影響義消動員與預算民力係數（民力運用科）'],
];
/** 各關係目前值與溫度計刻度（0～100） @param {string} k */
function relGaugeVal(k) {
  const rel = S.hz && S.hz.rel ? S.hz.rel : null;
  if (k === 'pub') return pubGet();
  if (k === 'pol') return rel ? rel.pol : 50;
  if (k === 'med') return rel ? rel.med : 50;
  if (k === 'mor') return S.hr && typeof S.hr.morale === 'number' ? S.hr.morale : 70;
  if (k === 'rep') return S.rep;
  if (k === 'vol') return S.civ ? civGlobalMetrics().rel : 50;
  return 50;
}
function relGaugeHTML() {
  let h =
    '<div class="relg" aria-label="六大關係溫度計"><div class="relg-hd">關係溫度計<span>點選開啟對應局處</span></div><div class="relg-row">';
  for (const [k, n, tab, tip] of REL_GAUGES) {
    const v = Math.round(relGaugeVal(k));
    // 評鑑為累積制（100＝評鑑係數 ×1.0），刻度以 200 為滿；其餘 0～100
    const pct = Math.max(0, Math.min(100, k === 'rep' ? v / 2 : v));
    const hi = k === 'rep' ? 100 : 60,
      lo = k === 'rep' ? 70 : 35;
    const col = v >= hi ? 'var(--grn)' : v >= lo ? 'var(--amb)' : 'var(--red)';
    h +=
      '<button class="relg-g" data-hq="' +
      tab +
      '" title="' +
      n +
      ' ' +
      v +
      '：' +
      tip +
      '"><b style="color:' +
      col +
      '">' +
      v +
      '</b><span class="relg-t"><i style="--v:' +
      pct +
      '%;background:' +
      col +
      '"></i></span><span class="relg-b" style="background:' +
      col +
      '"></span><em>' +
      n +
      '</em></button>';
  }
  return h + '</div></div>';
}
