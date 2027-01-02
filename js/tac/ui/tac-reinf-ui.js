// 戰術指揮：單位動態與請求增援（「現場車輛」面板的下半部，見 tac-fleet-ui.js）
// 1) 火警升級與車種增援  2) 外部支援（110、電力公司斷電、毒化災應變隊、CPR志願者、跨縣市支援；原本只能在戰略畫面按）
// 3) 單位動態：在路上（含預估到達）、循環送水、送醫／醫院交接／清消整備（可設定完成後返回現場）
'use strict';
const tacEta = (u) => {
  const C = CODE[u.code];
  return u.path
    ? u.path.length / Math.max(0.05, (C ? C.s : 1) * MULT[2] * (u.vstats ? u.vstats.speedMult || 1 : 1))
    : 0;
};
// 本案的非現場單位，依動態分組
function tacReinfUnits(inc) {
  /** @type {{go: Unit[], relay: Unit[], hosp: Unit[]}} */
  const G = { go: [], relay: [], hosp: [] };
  for (const u of S.units) {
    if (u.gone) continue;
    if ((u.st === 'fill' || u.st === 'filling') && u.back === inc.id) {
      G.relay.push(u);
      continue;
    }
    if (u.inc !== inc.id) continue;
    if (u.st === 'go') G.go.push(u);
    else if (u.st === 'tx' || u.st === 'hosp' || u.st === 'give' || u.st === 'clean') G.hosp.push(u);
  }
  G.go.sort((a, b) => tacEta(a) - tacEta(b));
  return G;
}
function tacReinfUnitRow(inc, u, k) {
  const C = CODE[u.code],
    nm = (C && C.n) || u.code;
  let st,
    col,
    btn = '';
  if (k === 'go') {
    if (u.turn > 0) {
      st = '出勤準備 ' + tacRS(u.turn);
      col = 'var(--fg3)';
    } else {
      st = '途中・約 ' + tacRS(tacEta(u));
      col = 'var(--blu)';
    }
    if (u.tank !== undefined && C && C.cap && u.rtn) st += '（補水回程）';
    if (!inc.train) btn = '<button data-tfoff="' + u.id + '" title="不用到場了，直接返隊">不用來了</button>';
  } else if (k === 'relay') {
    const cap = (C && C.cap) || 1;
    st =
      u.st === 'fill'
        ? '前往補水 約 ' + tacRS(tacEta(u))
        : '補水中 ' + Math.round(Math.min(1, (u.tank || 0) / cap) * 100) + '%';
    col = 'var(--blu)';
  } else {
    st =
      u.st === 'tx'
        ? '送醫中 約 ' + tacRS(tacEta(u))
        : u.st === 'hosp'
          ? '前往醫院'
          : u.st === 'give'
            ? '醫院交接'
            : '清消整備';
    col = 'var(--amb)';
    btn =
      '<button data-tret="' +
      u.id +
      '" class="' +
      (u.retInc === inc.id ? 'on' : '') +
      '" title="交接、清消完成後直接返回本案現場（不先回分隊）">' +
      (u.retInc === inc.id ? '✓ 完成後返回現場' : '完成後返回現場') +
      '</button>';
  }
  return (
    '<div class="row trf"><span><b class="mono">' +
    esc(u.cs) +
    '</b> <span class="sub">' +
    esc(nm) +
    '</span></span><span style="color:' +
    col +
    '">' +
    st +
    '</span>' +
    btn +
    '</div>'
  );
}
/** 在路上、循環送水、送醫的車 @param {any} inc */
function tacReinfUnitsHTML(inc) {
  let h = '<div class="hd mt">在路上與離開現場的</div>';
  const G = tacReinfUnits(inc);
  if (!G.go.length && !G.relay.length && !G.hosp.length) h += '<div class="sub">目前沒有在路上或離開現場的單位。</div>';
  else {
    h += '<div class="twater trfl">';
    if (G.go.length) h += '<div class="sub">🚒 在路上</div>' + G.go.map((u) => tacReinfUnitRow(inc, u, 'go')).join('');
    if (G.relay.length)
      h += '<div class="sub">💧 循環送水</div>' + G.relay.map((u) => tacReinfUnitRow(inc, u, 'relay')).join('');
    if (G.hosp.length)
      h += '<div class="sub">🏥 送醫／醫院</div>' + G.hosp.map((u) => tacReinfUnitRow(inc, u, 'hosp')).join('');
    h += '</div>';
  }
  return h;
}
/** 呼叫支援：火警升級、車種、外部單位、跨縣市 @param {any} inc @param {any} B @param {boolean} nf 沒有火 */
function tacReinfHTML(inc, B, nf) {
  const G = tacReinfUnits(inc),
    tag = (t, c) => '<span class="sub" style="padding:3px 6px;color:' + (c || 'var(--fg2)') + '">' + t + '</span>';
  let h = '';
  // ---- 請求增援：火警升級＋車種 ----
  h += '<div class="hd mt">請求增援</div>';
  if (!nf && !inc.train) {
    const al = inc.al | 0;
    let lvH = '<div class="tords" style="margin-bottom:4px">';
    if (al >= 3) lvH += tag('🔥 目前已達三級火警編組', 'var(--amb)');
    else {
      for (const to of [2, 3]) {
        if (to <= al) continue;
        const av = tacLvAvail(inc, to);
        lvH +=
          '<button data-tlv="' +
          to +
          '" style="border-color:var(--amb)"' +
          (av[0] > 0 ? '' : ' disabled') +
          ' title="於戰術畫面直接升級至' +
          LVN[to] +
          '火警並加派對應編組車輛">▲ 升級' +
          LVN[to] +
          '火警 <span class="sub">' +
          av[0] +
          '/' +
          av[1] +
          '</span></button>';
      }
      if (al >= 1) lvH += tag('目前：' + LVN[al]);
    }
    h += lvH + '</div>';
  }
  h +=
    '<div class="tfcall">' +
    TAC_REQ.map((r) => {
      const n = S.units.filter((u) => u.st === 'idle' && r[2].indexOf(u.code) >= 0).length,
        go = G.go.filter((u) => r[2].indexOf(u.code) >= 0).length;
      return (
        '<button data-treq="' +
        r[0] +
        '"' +
        (inc.train ? ' disabled' : '') +
        ' title="待命 ' +
        n +
        ' 輛' +
        (go ? '，途中 ' + go + ' 輛' : '') +
        '">' +
        r[1] +
        ' <span class="sub">' +
        (n ? '待命 ' + n : '要調車') +
        (go ? ' · 途中 ' + go : '') +
        '</span></button>'
      );
    }).join('') +
    (inc.train
      ? ''
      : '<button data-tborrow="1" title="列出所有車在哪裡、多久會到，逐台挑">逐台挑車… <span class="sub">看多久會到</span></button>') +
    '</div>';
  // ---- 外部支援（與戰略畫面相同的通報）----
  const Kx = KIND[inc.k];
  h += '<div class="hd mt">外部支援</div><div class="tords">';
  h +=
    inc.pol === POL_ST.none
      ? '<button data-text="pol"' +
        (Kx.pol ? ' class="on"' : '') +
        ' title="轉報 110：警方協助管制、隔離施暴方或戒護">🚓 轉報 110</button>'
      : tag(
          inc.pol === POL_ST.going ? '🚓 警方出動中 ' + tacRS(inc.polT) : '🚓 警方已到場',
          inc.pol === POL_ST.going ? 'var(--amb)' : 'var(--grn)',
        );
  h +=
    inc.pow === 0
      ? '<button data-text="pow"' +
        (Kx.pow || B.pwScn || tacGasPow(B) ? ' class="on"' : '') +
        ' title="通報電力公司（或廠方、軌道營運單位）斷電；未確認斷電前不得射水">⚡ 通報斷電</button>'
      : tag(
          inc.pow === 1 ? '⚡ 斷電處理中 ' + tacRS(inc.powT) : '⚡ 已確認斷電',
          inc.pow === 1 ? 'var(--amb)' : 'var(--grn)',
        );
  h += !inc.epa
    ? '<button data-tepa="1"' +
      (EPA_K(inc.k) ? ' class="on"' : '') +
      ' title="環境部／港都毒化災應變隊（現場時間約 20～35 分鐘後出發，自備 A/B/C 級防護與偵檢止漏裝備）">☣️ 毒化災應變隊</button>'
    : tag(
        '☣️ 毒化災應變隊：' +
          (inc.epa === EPA_ST.muster
            ? '集結中 ' + tacRF(inc.epaT)
            : inc.epa === EPA_ST.going
              ? '前往中 ' + tacRS(inc.epaT)
              : '已到場'),
        inc.epa === EPA_ST.here ? 'var(--grn)' : '#b9a0ee',
      );
  h += cgaExtHTML(inc, 'data-text="cga"', tacRS, tag);
  const dead = inc.pm.cc !== undefined && MED[inc.pm.cc] && MED[inc.pm.cc].dead;
  if (Kx.cls === '救護' && !dead)
    h +=
      inc.pio === 0
        ? '<button data-text="pio" title="向周邊志願 CPR／AED 人員發送推播，提前到場壓胸">❤️ 推播CPR志願者</button>'
        : tag(
            '❤️ CPR志願者' +
              (inc.pio === 1 ? '前往中 ' + tacRS(inc.pioT) : inc.pio === 2 ? '壓胸中' : '無響應／已解除'),
          );
  h += '</div>';
  if (Kx.pol && inc.pol < POL_ST.here)
    h += '<div class="sub" style="color:var(--amb)">此類案件需要警方到場協助。</div>';
  if ((Kx.pow || B.pwScn) && inc.pow < 2) h += '<div class="sub" style="color:var(--amb)">未確認斷電前不得射水。</div>';
  // ---- 跨縣市支援（整組；單台從調車清單挑）----
  if (maAny(inc)) h += '<div class="hd mt">跨縣市支援</div><div class="tords">' + maHTML(inc, 'tma') + '</div>';
  return h;
}
// 外部支援按鈕（與戰略畫面 data-ext 相同效果）
function tacExtCall(inc, B, k) {
  if (k === 'pol') callPol(inc);
  else if (k === 'cga') cgaCall(inc);
  else if (k === 'pow') powCall(inc, '現場請求斷電，');
  else if (k === 'pio') {
    achPioneer(inc);
    callPioneer(inc);
  }
}
// 送醫車輛：交接清消完成後返回本案
function tacRetTog(inc, id) {
  const u = findUnit(id);
  if (!u) return;
  u.retInc = u.retInc === inc.id ? 0 : inc.id;
  if (u.retInc) radio(inc, '受理', u.cs + ' 醫院交接、清消完成後直接返回現場支援。');
}
