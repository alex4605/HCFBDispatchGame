// 供水鏈卡片：[水源] ─ [佔水車] ─ [中繼×n] ─ [攻擊車] → N 線
// 戰略層案件詳情「水情」、戰術畫面「水線」分頁與水源部署圖共用。摘要列：狀態燈＋一句話＋進水／用水量條；
// 展開後依序是警示、水箱倒數、鏈條（每節小字標角色）、操作按鈕，數字（L/min、kgf/cm²）收在「技術細節」。
// 整張卡放在水源部署圖右側；側欄只留摘要、警示和開圖按鈕（wspBriefHTML）。訓練案不能開圖，側欄照舊放整張卡。
'use strict';

/** 綠、黃、紅 @param {number} lv 0 正常、1 吃緊、2 不足或斷水 */
const wspCol = (lv) => (lv >= 2 ? 'var(--red)' : lv === 1 ? 'var(--amb)' : 'var(--grn)');

/** 主鏈以外的一條供水鏈 @param {Incident} inc @param {number} i @param {Unit[]} us @param {number} v 送多少水 */
function wspCardExtra(inc, i, us, v) {
  const w = wspOf(inc),
    c = w.chains[i],
    s = w.src[c.src],
    lv = wspNoUse(s) ? 2 : !c.on ? 1 : wspExtraPumps(inc, i) < 1 ? 2 : 0,
    chip = (t, k) => '<span class="wck"' + (k ? ' style="color:' + k + '"' : '') + '>' + t + '</span>',
    link = '<span class="wsg" style="background:' + wspCol(lv) + '"></span>',
    car = (role, u) => link + chip(role + ' ' + (u ? u.cs : '缺'), u ? '' : 'var(--red)');
  let h = chip('💧 ' + wspSrcName(s) + ' ' + s.m + ' m', wspCol(s.flt ? 2 : 0));
  if (!c.ids || c.ids.length) h += car('佔水', us[0]);
  for (let n = 0; n < c.relayN; n++) h += car('中繼', us[n + 1]);
  const t = wspNoUse(s)
    ? WS_FLT_NM[s.flt]
    : c.on
      ? '送水 ' + wspLpm(v) + ' L/min'
      : '佔水中 約 ' + Math.max(0, Math.round(c.hk || 0)) + ' 秒';
  return h + link + chip(t, wspCol(lv));
}

/** 還可以改接的候選水源；圖上與按鈕用同一組編號 @param {Incident} inc */
const wspCands = (inc) => wspAlts(inc).filter((a) => a !== wspSrc(inc) && !wspUsed(inc, a) && a.at);
/** @param {number} i */
const wspMark = (i) => '①②③④⑤⑥⑦⑧⑨⑩⑪⑫'[i] || '';
/** 側欄的供水狀態：一行摘要、警示與開圖按鈕；不能開圖的案件（訓練）放整張卡 @param {Incident} inc @param {number} use @param {number} cap @param {boolean} [tac] */
const wspBriefHTML = (inc, use, cap, tac) => wspCardHTML(inc, use, cap, wmBtnHTML(inc) ? 'brief' : tac);

/**
 * @param {Incident} inc
 * @param {number} use 目前用水（遊戲流量單位）
 * @param {number} cap 前線可帶線數
 * @param {boolean | 'map' | 'brief'} [tac] true 戰術畫面（按鈕用戰術的點擊處理）、'map' 水源部署圖右側、'brief' 側欄的精簡版
 */
function wspCardHTML(inc, use, cap, tac) {
  if (!KIND[inc.k] || !KIND[inc.k].w) return '';
  const inMap = tac === 'map';
  const w = wspOf(inc),
    s = wspSrc(inc),
    ch = w.chains[0];
  if (s.kind === 'fill' || s.kind === 'shuttle') return s.kind === 'shuttle' && !inMap ? wmBtnHTML(inc) : '';
  const pumps = onScene(inc).filter((u) => u.st === 'work' && CODE[u.code].cap && u.code !== '61'),
    roles = wspRoles(inc, pumps),
    P = wspPumpsInChain(inc) || 1,
    inflow = inflowOf(inc),
    down = wspDown(inc),
    est = inc.hooked ? wspSupply(inc) : wspSrcEst(inc, s, Math.max(P, ch.n)),
    lv = down || (wspNoUse(s) && !inc.hooked) ? 2 : (inc.hooked ? inflow : est) < use ? 1 : s.flt ? 1 : 0;
  // 每段供水線：最長一段的摩擦損失與餘壓（65 mm 雙線或 LDH 單線、目前流量）
  const extra = w.chains.slice(1),
    est0 = Math.max(0, est - (inc.hooked && extra.length ? wspExtraSupply(inc) : 0)),
    hs = wspHoses(s.m),
    seg = Math.ceil(hs / Math.max(1, P)),
    qLine = (Math.max(est0, 1) * WS_LPM) / wspHN(ch.hose),
    fl = seg * wspLineLoss(qLine, ch.hose),
    res = WS_PUMP_P - fl,
    segLv = res < WS_RES_P ? 2 : res < WS_RES_P + 2 ? 1 : 0,
    link = (l) => '<span class="wsg" style="background:' + wspCol(l) + '"></span>';
  const flt = s.flt
    ? '消防栓' + WS_FLT_NM[s.flt] + (s.flt === 'low' ? '（自然進水約一半）' : s.flt === 'blk' ? '，等警察移車' : '')
    : '';
  const ev = [
    flt,
    w.burst > 0 ? '供水線爆管，更換中' : '',
    w.clog > 0 ? '濾水器堵塞，清除中' : '',
    w.open > 0 ? '拆開水帶讓車通過，馬上恢復' : '',
  ]
    .filter(Boolean)
    .join('、');
  // 鏈：水源 → 佔水 → 中繼 → 攻擊 → N 線
  const sup = roles.sup,
    relayIds = sup.slice(1);
  // 鏈的每一節：上方小字是角色、下方是車號；滑鼠移上去看全名
  const node = (role, txt, c, tt) =>
    '<span class="wck"' +
    (c ? ' style="border-color:' + c + '"' : '') +
    (tt ? ' title="' + tt + '"' : '') +
    '><small>' +
    role +
    '</small>' +
    txt +
    '</span>';
  let row =
    node(
      s.kind === 'draft' ? '💧 吸水' : '🚒 消防栓',
      s.m + ' m',
      s.flt ? wspCol(2) : '',
      wspSrcName(s) + ' ' + s.m + ' m',
    ) +
    link(lv >= 2 ? 2 : 0) +
    node('佔水', sup[0] ? sup[0].cs : '待編', sup[0] ? '' : 'var(--fg3)');
  for (let i = 0; i < ch.relayN; i++)
    row += link(segLv) + node('中繼', relayIds[i] ? relayIds[i].cs : '缺', relayIds[i] ? '' : 'var(--red)');
  const atkN = roles.atk.length;
  row +=
    link(segLv) +
    node(
      '攻擊',
      atkN ? ((inMap && wmAtk(inc)[0]) || roles.atk[0]).cs + (atkN > 1 ? ' 等 ' + atkN + ' 台' : '') : '—',
      '',
      roles.atk.map((u) => u.cs).join('、'),
    ) +
    '<span class="wsa">→</span>' +
    node('可帶', cap + ' 線' + (w.wye ? '・大轉小' : ''), wspCol(lv));
  // 主鏈以外的供水鏈，一條一列
  const flows = extra.length ? wspFlows(inc) : [],
    row2 = extra
      .map((_, i) => '<div class="wch">' + wspCardExtra(inc, i + 1, roles.sups[i + 1], flows[i + 1]) + '</div>')
      .join('');
  const mgr = wspMgr(inc),
    mgrTxt =
      mgr === 'off'
        ? '水源組長管理中'
        : mgr === 'ai'
          ? 'SOP 自動（較慢）；指派水源組長可提早預警與加中繼'
          : mgr === 'auto'
            ? '現場指揮自動調整'
            : '未指派水源組長：狀況只發警告，需自行調整';
  const sh = wspShare(inc),
    inQ = inc.hooked ? inflow : 0;
  // 第一層：警示、水箱倒數、鏈條、操作；數字細節收在「技術細節」
  let det = '';
  if (ev) det += '<div class="wal">⚠ ' + ev + '</div>';
  if (use > inflow) {
    const tp = tankPool(inc),
      left = tp[0] + (inc.dk && inc.dk.on ? inc.dk.v : 0);
    det += '<div class="wal amb">⏱ 進水不夠，水箱約剩 ' + wspMMSS(left / (use - inflow)) + '</div>';
  }
  const warn = det;
  det += '<div class="wch">' + row + '</div>' + row2;
  const notes = [
    mgrTxt + (w.auto ? '' : '（已手動調整）'),
    ch.hose !== 'ldh' && ch.n && wspLdhOn(inc) ? '大口徑供水帶鋪設中' : '',
    w.wat === 1
      ? '自來水公司處理中（約 ' + Math.max(1, Math.round((w.watT || 0) / 60)) + ' 分）'
      : w.wat === 2
        ? '自來水公司已加壓'
        : '',
    (w.out || 0) >= 1 ? '斷水累計 ' + Math.round(w.out) + ' 秒' : '',
  ].filter(Boolean);
  det += '<div class="sub">' + notes.join(' · ') + '</div>';
  const tech =
    '<details class="wdt"' +
    (inMap && WMU.tech ? ' open' : '') +
    '><summary data-wmfold="tech">技術細節</summary>' +
    '<div class="sub">水源可供 ' +
    wspLpm(s.q * wspInQ(s)) +
    ' L/min' +
    (sh < 1 ? ' × 分流 ' + Math.round(sh * 100) + '%' : '') +
    '・管線上限 ' +
    wspLpm(wspCap(inc, s, P, ch.hose)) +
    ' L/min</div>' +
    '<div class="sub">' +
    (ch.hose === 'ldh' ? '大口徑供水帶單線 ' : '65 mm 雙線各 ') +
    hs +
    ' 條水帶・' +
    P +
    ' 台幫浦分段</div>' +
    '<div class="sub">每段摩擦損失 ' +
    Math.round(fl * 10) / 10 +
    ' kgf/cm²・下一台進水餘壓 ' +
    Math.round(res * 10) / 10 +
    ' kgf/cm²</div>' +
    (w.ivN ? '<div class="sub">水源組長介入 ' + w.ivN + ' 次</div>' : '') +
    '</details>';
  // 操作：改接候選水源、加中繼、交回自動
  // 圖上只把現在幫得上忙的放外面（水不夠時才需要），其他收進「更多做法」
  const da = inMap ? 'data-wmop' : tac ? 'data-twsp' : 'data-wsp',
    btn = [],
    more = [],
    short = lv > 0,
    best = short ? wspBestAlt(inc) : null,
    add = (h, now) => (inMap && !now ? more : btn).push(h);
  wspCands(inc).forEach((a, i) => {
    const n = 1 + wspNeedRelay(a, ch.hose);
    if (inMap && wspNoUse(a)) return;
    add(
      '<button ' +
        da +
        '="s' +
        a.id +
        '"' +
        (wspNoUse(a) ? ' disabled title="' + WS_FLT_NM[a.flt] + '"' : '') +
        '>' +
        (inMap ? wspMark(i) + ' ' : '') +
        '改接' +
        wspSrcName(a) +
        ' ' +
        a.m +
        ' m · 約 ' +
        wspLpm(wspSrcEst(inc, a, n)) +
        ' L/min' +
        (n > 1 ? ' · 需 ' + (n - 1) + ' 中繼' : '') +
        (n > pumps.length ? '（幫浦車不足）' : '') +
        '</button>',
      a === best,
    );
  });
  const boost = wspChainCap(s.m, ch.n + 1, s.elev, ch.hose) > wspChainCap(s.m, ch.n, s.elev, ch.hose) + 1;
  if (!(inMap && ch.ids) && /^hyd/.test(s.kind) && ch.relayN < WS_RELAY_MAX && pumps.length > ch.n && hs > 3 && boost)
    add('<button ' + da + '="r">加一台中繼</button>', short && wspCap(inc, s, P, ch.hose) < s.q * wspInQ(s));
  // 進階：再加開一條鏈、大轉小、自來水公司
  const last = w.chains.length - 1;
  if (last && !w.chains[last].ids) add('<button ' + da + '="x">收回' + wspNo(last) + '</button>', true);
  if (ch.n && inc.hooked) {
    const s2 = wspTwinPick(inc);
    if (s2 || (!last && !inMap))
      add(
        '<button ' +
          da +
          '="d"' +
          (s2 ? '' : ' disabled title="沒有其他可用的水源，或幫浦車不夠"') +
          '>加開' +
          wspNo(last + 1) +
          (s2
            ? '（' + (inMap ? wspMark(wspCands(inc).indexOf(s2)) + ' ' : '') + wspSrcName(s2) + ' ' + s2.m + ' m）'
            : '') +
          '</button>',
        short,
      );
  }
  add('<button ' + da + '="w">' + (w.wye ? '改回 65 mm 直攻' : '大轉小（用水 ×1.2）') + '</button>', w.wye);
  if (!w.wat && w.src.some((x) => /^hyd/.test(x.kind)))
    add('<button ' + da + '="u">請求自來水公司加壓</button>', short && !best);
  if (!w.auto && !inMap) btn.push('<button ' + da + '="a">交回自動</button>');
  // 需要中繼時，拉水帶是這一案的重點：入口放在卡片外面，不必先展開
  const map = inMap ? '' : wmBtnHTML(inc),
    out = map && ch.relayN > 0;
  if (map && !out) btn.unshift(map);
  if (btn.length) det += '<div class="wbt">' + btn.join('') + '</div>';
  else if (inMap && inc.hooked) det += '<div class="sub">水夠用，不必調整。</div>';
  if (more.length)
    det +=
      '<details class="wdt"' +
      (WMU.more ? ' open' : '') +
      '><summary data-wmfold="more">更多做法</summary><div class="wbt">' +
      more.join('') +
      '</div></details>';
  det += tech;
  // 摘要列：狀態燈＋一句話＋進水／用水量條（一眼看出夠不夠）
  const open = lv > 0 || !!s.flt || !!ev;
  // 還沒接好水：預估夠用也不能亮綠燈
  const wait = !inc.hooked && lv < 2,
    slv = wait ? 1 : lv;
  const stTxt = wait ? '還沒到' : down ? '斷水' : ev ? '異常' : lv >= 2 ? '不足' : lv ? '吃緊' : '正常',
    ratio = use > 0 ? Math.min(1, inQ / use) : inQ > 0 ? 1 : 0,
    head =
      '<span class="wdot" style="background:' +
      wspCol(slv) +
      '"></span><b style="color:' +
      wspCol(slv) +
      '">供水' +
      stTxt +
      '</b><span class="sub">' +
      wspSrcName(s) +
      ' ' +
      s.m +
      ' m・可帶 ' +
      cap +
      ' 線</span>' +
      '<span class="wflow" title="進水 / 用水"><i style="width:' +
      Math.round(ratio * 100) +
      '%;background:' +
      wspCol(lv) +
      '"></i></span><span class="sub mono">' +
      wspLpm(inQ) +
      ' / ' +
      wspLpm(use) +
      ' L/min</span>';
  if (inMap) return '<div class="wsc"><div class="wshd">' + head + '</div>' + det + '</div>';
  if (tac === 'brief')
    return (
      '<div class="wsc"><div class="wshd">' + head + '</div>' + warn + '<div class="wsmap">' + map + '</div></div>'
    );
  return (
    (out ? '<div class="wsmap">' + map + '</div>' : '') +
    '<details class="wsc"' +
    (open ? ' open' : '') +
    '><summary>' +
    head +
    '</summary>' +
    det +
    '</details>'
  );
}
