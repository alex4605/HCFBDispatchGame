// 船舶火警的側欄：傾斜與積水、抽水、海巡射水方式、船員名冊
'use strict';

/** 傾斜示意：船身橫剖面、水線與艙內積水 @param {any} sh */
function tacShipTiltSVG(sh) {
  const a = sh.sunk ? 24 : tacShipList(sh),
    c = a >= SHIP_NOGO ? 'var(--red)' : a >= 5 ? 'var(--amb)' : 'var(--grn)',
    w = Math.min(1, sh.wt),
    dy = sh.sunk ? 20 : w * 9;
  return (
    '<svg width="86" height="56" viewBox="0 0 86 56" role="img" aria-label="船身傾斜 ' + a + ' 度" style="flex:none">' +
    '<rect width="86" height="56" rx="4" fill="#0b1722"/><path d="M0 34 H86 V56 H0 Z" fill="#12344e"/>' +
    '<g transform="translate(43 ' + (31 + dy) + ') rotate(' + (sh.quay === 'w' || sh.quay === 'n' ? a : -a) + ')">' +
    '<path d="M-20 -9 H20 L16 12 Q0 17 -16 12 Z" fill="#8b9299" stroke="#c9ced2" stroke-width="1"/>' +
    '<path d="M-17 ' + (12 - w * 18) + ' H17 L15 11 Q0 15 -15 11 Z" fill="rgba(90,170,230,.75)"/>' +
    '<rect x="-10" y="-20" width="20" height="11" fill="#d9d4c6"/><rect x="-7" y="-17" width="14" height="3" fill="#2a3a46"/></g>' +
    '<path d="M0 34 H86" stroke="rgba(150,200,235,.55)" stroke-width="1"/>' +
    '<text x="82" y="12" text-anchor="end" font-size="12" font-weight="700" fill="' + c + '">' + (sh.sunk ? '沉沒' : a + '°') + '</text></svg>'
  ); // prettier-ignore
}
/** @param {any} inc @param {any} B */
function tacShipHTML(inc, B) {
  const sh = B.ship,
    c = sh.cg,
    col = (s, t) => '<b style="color:var(--' + s + ')">' + t + '</b>',
    pct = Math.min(100, Math.round(sh.wt * 100)),
    net = sh.ln - (sh.out || 0);
  let h =
    '<div class="hd mt">船體與海巡</div><div style="display:flex;gap:8px;align-items:center">' +
    tacShipTiltSVG(sh) +
    '<div style="flex:1;min-width:0"><div class="row" style="padding:0"><span>船上積水</span><b>' + pct + '%</b></div>' +
    '<span class="tbar"><i style="width:' + pct + '%;background:var(--' + (pct >= 60 ? 'red' : pct >= 35 ? 'amb' : 'blu') + ')"></i></span>' +
    '<div class="sub">'; // prettier-ignore
  if (sh.sunk) return h + '船已經沉了</div></div></div>' + tacShipPortHTML(inc, B, tacShipSkBtn);
  // 照現在的進水速度，多久會沉
  const left = net > 0.02 ? ((1 - sh.wt) * sh.cap) / net : 0;
  h +=
    (net > 0.05
      ? (tacShipFilling(sh) ? '灌水中，約 ' : '進水比抽水快，照這樣 ') +
        col(left < 60 ? 'red' : 'amb', tacRF(left)) +
        ' 後沉沒'
      : net < -0.05 && sh.wt > 0.01
        ? col('grn', '水位在下降')
        : '水位沒有變化') + '</div></div></div>';
  if (tacShipList(sh) >= SHIP_NOGO)
    h += '<div class="note" style="background:var(--red);color:#111">傾斜太大，不能再派人上船</div>';
  h += '<div class="tords" style="margin-top:4px">';
  for (const k of sh.sk ? [] : ['fd', 'cg']) {
    const p = sh.pump[k],
      P = SHIP_PUMP[k];
    if (p)
      h += '<span class="sub" style="padding:3px 6px;color:var(--grn)">' + P.n + (p.on ? ' 抽水中' : ' 架設中 ' + tacRS(p.t)) + '</span>'; // prettier-ignore
    else if (k === 'fd' || c.here)
      h += '<button data-tshpump="' + k + '" title="把船艙的水抽回海裡，約抵 ' + P.q + ' 條水線">' + (k === 'fd' ? '架設移動式幫浦' : '請海巡抽水') + '</button>'; // prettier-ignore
  }
  h +=
    '</div>' + (sh.sk ? '' : tacShipSealHTML(inc, B)) + tacShipCoolHTML(B) + tacShipRaftHTML(B) + tacShipSkHTML(inc, B);
  return h + tacSeaCgHTML(inc, B);
}
/** 海巡的射水方式、位置與誰在決定；船舶火警多一行船員名冊 @param {any} inc @param {any} B */
function tacSeaCgHTML(inc, B) {
  const sh = tacSea(B),
    c = sh.cg,
    M = tacCgM(B),
    v = syncVal('cga'),
    col = (/** @type {string} */ s, /** @type {string} */ t) => '<b style="color:var(--' + s + ')">' + t + '</b>';
  if (!inc.cga)
    return (
      '<div class="row"><span class="sub">' +
      (B.ship ? '外海側沒有人，海巡有抽水機與船員名冊' : '靠海這一側車子到不了，巡防艇可以從海上射水') +
      '</span><button class="on" data-text="cga">通報海巡署（118）</button></div>'
    );
  if (!c.here) return '<div class="sub">海巡巡防艇前往中，約 ' + tacRS(inc.cgaT) + '</div>';
  let h =
    '<div class="row" style="padding:4px 0 0"><span>海巡巡防艇 <span class="sub">默契 ' +
    Math.round(v) +
    ' ' +
    syncTier(v) +
    '</span></span><span class="sub">' +
    (c.ask > 0 && c.by !== 'ply'
      ? col('amb', '等你指示，' + tacRS(c.ask) + '後自行決定')
      : c.by === 'cg' || c.by === 'auto'
        ? col('amb', '艇長自行判斷')
        : c.by === 'ply'
          ? '照你的指示'
          : '') +
    '</span></div><div class="tords">';
  const btn = (/** @type {string} */ d, /** @type {string} */ k, /** @type {any} */ on, /** @type {string} */ t, /** @type {string} */ n) =>
    '<button data-' + d + '="' + k + '"' + (on ? ' class="on"' : '') + ' title="' + t + '">' + n + '</button>'; // prettier-ignore
  for (const m in M) h += btn('tshcg', m, c.m === m && c.by !== 'auto', M[m].d, M[m].n);
  h += btn(
    'tshcg',
    'auto',
    c.by === 'auto',
    v >= SEA_TRUST.hi
      ? '默契夠：看到有人在裡面會只冷卻，人都出來才打火，也會跟著火勢移動'
      : '默契還不夠：看到火多半就直接打，可能把煙熱往你的人推',
    '交給艇長',
  );
  h += '</div><div class="tords"><span class="sub" style="align-self:center">位置</span>';
  const N3 = tacSeaSecN(B);
  h += btn('tshsec', 'auto', c.sec === 'auto', v < SEA_TRUST.lo ? '默契太低，艇長不會自己跟著火移動，要指定位置' : '跟著火勢移動', '跟著火勢'); // prettier-ignore
  for (const k in N3) h += btn('tshsec', k, c.sec === k, '離艇越近的那一段壓得越快', N3[k]);
  const on = tacShipOn(B);
  h +=
    '</div><div class="sub">' +
    (c.by === 'auto' ? '目前' + M[c.m].n + '：' : '') +
    M[c.m].d +
    (c.m === 'fire' && on ? '。' + col('red', (B.ship ? '船上' : '屋內') + '還有 ' + on + ' 組消防員') : '') +
    '</div>';
  if (!B.ship) return h;
  return (
    h +
    '<div class="sub">船員名冊 ' +
    sh.crew.n +
    ' 名（' +
    sh.crew.nat +
    '籍 ' +
    sh.crew.fr +
    ' 名），' +
    (sh.miss ? '岸上點到 ' + sh.ashore + ' 名' : '岸上全部點到') +
    '</div>'
  );
}

/** 大樓的說法換成船上的說法（長的先換）：喊話、無線電、事件與側欄共用 @type {[RegExp, string][]} */
const TAC_SHIP_WORDS = [
  [/經窗排煙或負壓排煙/g, '開艙口或負壓排煙'],
  [/雲梯就位，頂樓樓梯間/g, '雲梯就位，頂甲板'],
  [/頂樓屋頂出入口|屋頂出入口/g, '甲板艙口'],
  [/頂樓門(扇)?|屋頂門/g, '甲板艙口'],
  [/樓梯間|梯間/g, '艙梯'],
  [/樓梯門/g, '艙梯的門'],
  [/樓層樓梯/g, '艙層與艙梯'],
  [/樓梯/g, '艙梯'],
  [/頂樓/g, '最上層'],
  [/屋頂/g, '頂甲板'],
  [/屋外/g, '岸上'],
  [/屋內/g, '船上'],
  [/起火樓層/g, '起火艙層'],
  [/各樓層|上下樓層/g, '各艙層'],
  [/樓層/g, '艙層'],
  [/樓板/g, '甲板'],
  [/上樓|下樓/g, '走艙梯'],
  [/牆板/g, '艙壁板'],
  [/扶牆/g, '扶艙壁'],
  [/貼牆/g, '貼著艙壁'],
  [/房間、浴室、陽台/g, '艙房、廁所、機具後面'],
  [/浴室跟房間/g, '廁所跟艙房'],
  [/一間一間/g, '一艙一艙'],
  [/房間/g, '艙房'],
  [/(^|[^舷門])窗口/g, '$1舷窗'], // 不用 lookbehind：16.4 之前的 Safari 會整個載不進來
];
/** @param {any} B @param {string} s */
function tacShipWords(B, s) {
  if (!B || !B.ship || !s) return tacHoldWords(B, s);
  return TAC_SHIP_WORDS.reduce((x, [re, to]) => x.replace(re, to), s);
}
