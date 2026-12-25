// 跨縣市支援（Mutual aid）：
// 向府城市、南屏縣借車（逐台或整組，記人情帳 mutual-ledger.js），或請內政部消防署特種搜救隊、本日輪值的 USAR Strike Force。
// 集結與長途行駛時間長，任務結束直接返回原單位。外縣市請求我方在 mutual-req.js
'use strict';
// 鄰縣市（府城、南屏）依支援類型分四種：大型火警、山林火警、救助量能、救護量能；t 為類型、cty 為縣市
const MA_TYPE = { big: '大型火警', wild: '山林火警', resc: '救助量能', ems: '救護量能' };
const MA_DEF = {
  tn: {
    n: '府城市消防局・大型火警',
    grp: '府城市消防局',
    cs: '府城',
    t: 'big',
    cty: 'tn',
    prep: 240,
    from: 'n',
    fx: '幫浦車 3、水庫車 1、指揮車 1（歸德、關嶺、仁安、龍岫分隊）',
    us: [
      ['11', '歸德'],
      ['11', '關嶺'],
      ['11', '仁安'],
      ['61', '龍岫'],
      ['41', '歸德'],
    ],
  },
  tnw: {
    n: '府城市消防局・山林火警',
    grp: '府城市消防局',
    cs: '府城',
    t: 'wild',
    cty: 'tn',
    prep: 300,
    from: 'n',
    fx: '幫浦車 2、水庫車 1、越野警備車 2（關嶺、龍岫、南和分隊，攜帶背負式水袋與打火工具）',
    us: [
      ['11', '關嶺'],
      ['11', '龍岫'],
      ['61', '龍岫'],
      ['43', '南和'],
      ['43', '左鎮'],
    ],
  },
  tnr: {
    n: '府城市消防局・救助量能',
    grp: '府城市消防局',
    cs: '府城',
    t: 'resc',
    cty: 'tn',
    prep: 240,
    from: 'n',
    fx: '救助器材車 2、特搜 1、指揮車 1（仁安、永寧分隊與府城特搜）',
    us: [
      ['71', '仁安'],
      ['71', '永寧'],
      ['搜', '府城'],
      ['41', '永寧'],
    ],
  },
  tne: {
    n: '府城市消防局・救護量能',
    grp: '府城市消防局',
    cs: '府城',
    t: 'ems',
    cty: 'tn',
    prep: 180,
    from: 'n',
    fx: '救護車 3、大傷巴士 1（歸德、仁安、永寧分隊與府城大量傷病患後送車）',
    us: [
      ['91', '歸德'],
      ['91', '仁安'],
      ['91', '永寧'],
      ['95', '府城'],
    ],
  },
  pt: {
    n: '南屏縣消防局・大型火警',
    grp: '南屏縣消防局',
    cs: '南屏',
    t: 'big',
    cty: 'pt',
    prep: 240,
    from: 'e',
    fx: '幫浦車 2、救助車 1、特搜 1（新園、萬豐、里溪分隊與南屏特搜）',
    us: [
      ['11', '新園'],
      ['11', '萬豐'],
      ['71', '里溪'],
      ['搜', '南屏'],
    ],
  },
  ptw: {
    n: '南屏縣消防局・山林火警',
    grp: '南屏縣消防局',
    cs: '南屏',
    t: 'wild',
    cty: 'pt',
    prep: 300,
    from: 'e',
    fx: '幫浦車 2、水庫車 1、越野警備車 1（里溪、高椰、九安、三嶺門分隊）',
    us: [
      ['11', '里溪'],
      ['11', '高椰'],
      ['61', '九安'],
      ['43', '三嶺門'],
    ],
  },
  ptr: {
    n: '南屏縣消防局・救助量能',
    grp: '南屏縣消防局',
    cs: '南屏',
    t: 'resc',
    cty: 'pt',
    prep: 240,
    from: 'e',
    fx: '救助器材車 2、特搜 1（里溪、萬豐分隊與南屏特搜）',
    us: [
      ['71', '里溪'],
      ['71', '萬豐'],
      ['搜', '南屏'],
    ],
  },
  pte: {
    n: '南屏縣消防局・救護量能',
    grp: '南屏縣消防局',
    cs: '南屏',
    t: 'ems',
    cty: 'pt',
    prep: 180,
    from: 'e',
    fx: '救護車 3（新園、萬豐、南屏分隊）',
    us: [
      ['91', '新園'],
      ['91', '萬豐'],
      ['91', '南屏'],
    ],
  },
  nfa: {
    n: '內政部消防署特種搜救隊',
    cs: '署搜',
    grp: '署特搜',
    prep: 360,
    from: 'n',
    fx: '特搜 2、救助車 1、消防機器人 1（重型破壞、倒塌搜救、侷限空間）',
    us: [
      ['搜', '署搜'],
      ['搜', '署搜'],
      ['71', '署搜'],
      ['履', '署搜'],
    ],
  },
  sf: { n: '輪值 USAR Strike Force', cs: '輪值特搜', rot: 1 },
};
// 輪值支援單位：重大災害時由該縣市負責支援 USAR 能量；每週（7 個遊戲日）輪替
/** 特搜輪值：[縣市, 分隊清單, 方位, 集結秒數] @type {Array<[string,string[],string,number]>} */
const MA_ROT = [
  ['北都市', ['民權'], 'n', 900],
  ['環北市', ['南雅', '德音', '慈福', '秀峰', '大坡'], 'n', 900],
  ['桃川市', ['一搜', '二搜', '三搜', '四搜'], 'n', 840],
  ['中都市', ['大誠', '國光', '西園', '搜救犬隊'], 'n', 600],
  ['府城市', ['大橋', '歸德', '關嶺', '仁安', '龍岫'], 'n', 300],
  ['雨港市', ['七崁', '百福'], 'n', 960],
  ['風城縣市', ['金岫', '光復', '二橋', '竹原', '光明'], 'n', 780],
  ['苗山縣', ['特搜'], 'n', 720],
  ['彰原縣', ['林厝', '彰原東區'], 'n', 560],
  ['南嶺縣', ['竹岫', '埔峰', '南嶺'], 'n', 600],
  ['雲野縣', ['公園', '虎溪', '四海'], 'n', 480],
  ['諸羅縣市', ['東區', '蘭潭', '祥和', '雙福', '三和'], 'n', 420],
  ['南屏縣', ['特搜'], 'e', 240],
  ['蘭陽縣', ['馬賽', '冬嶺'], 'n', 1020],
  ['洄瀾縣', ['特搜', '自強', '仁里'], 'e', 960],
  ['後山縣', ['特搜'], 'e', 780],
];
const maWeek = () => Math.floor((S.day - 1) / 7) + 1;
const maRot = () => MA_ROT[(maWeek() - 1) % MA_ROT.length];
// 輪值單位的呼號：一搜等本身就是特搜分隊；「特搜」冠縣市名；其餘為分隊名加「搜」
const maRotCs = (cty, st) =>
  st === '特搜' ? cty.slice(0, 2) + '特搜' : /搜$/.test(st) ? st : /隊$/.test(st) ? cty.slice(0, 2) + st : st + '搜';
// 署特搜另可支援的重大救助案件
const MA_RESC = [
  'collapse',
  'majorind',
  'gasblast',
  'slide',
  'mrescue',
  'aircraft',
  'train',
  'derail',
  'transit',
  'buscrash',
  'confined',
  'terror',
];
// 三級火警才能請求（有火警分級的看分級，其他火警看案類等級）；署特搜、輪值 Strike Force 另可支援重大救助
function maThirdAlarm(inc) {
  const d = KIND[inc.k];
  if (d.cls !== '火警') return false;
  return (inc.pm.lvl !== undefined ? inc.pm.lvl : d.lv || 0) >= 3;
}
// 鄰縣市支援類型的適用案件：大型火警＝三級火警；山林火警＝山林／野火；救助量能＝重大救助；救護量能＝大量傷病患
const MA_EMS = [
  'mci',
  'foodpois',
  'crowd',
  'buscrash',
  'pileup',
  'lonewolf',
  'terror',
  'airlanding',
  'aircraft',
  'train',
  'derail',
  'transit',
  'gasblast',
  'dustexp',
  'nh3leak',
  'majorind',
];
function maTypeOK(inc, t) {
  const d = KIND[inc.k];
  if (t === 'big') return maThirdAlarm(inc) && !d.wild;
  if (t === 'wild') return !!d.wild || inc.k === 'forest';
  if (t === 'resc') return MA_RESC.includes(inc.k) || (d.cls === '救助' && (d.lv || 0) >= 2);
  if (t === 'ems') return !!d.mci || MA_EMS.includes(inc.k);
  return false;
}
const maOK = (inc, key) => {
  if (!inc.rev) return false;
  const D = MA_DEF[key];
  if (!D) return false;
  if (D.t) return maTypeOK(inc, D.t);
  return maThirdAlarm(inc) || MA_RESC.includes(inc.k);
};
// 行動指揮車（MCV）在場：跨縣市協調比較快
const maMCV = (inc) => onScene(inc).some((u) => u.code === '指' && u.st === 'work');
const maAny = (inc) => Object.keys(MA_DEF).some((k) => maOK(inc, k));
const maName = (k) => (k === 'sf' ? '輪值 USAR（' + maRot()[0] + '）' : MA_DEF[k].n);
const maGrp = (k) => (k === 'sf' ? '輪值特搜' : MA_DEF[k].grp || MA_DEF[k].n);
// 短標籤（戰術側欄與狀態）：府城山林火警、署特搜…
const maTag = (k) => (k === 'sf' ? '輪值特搜' : MA_DEF[k].t ? MA_DEF[k].cs + MA_TYPE[MA_DEF[k].t] : MA_DEF[k].cs);
// 進入轄區的道路：北邊國道或東邊（港屏溪、南脊）的地圖邊緣
function maEntry(side) {
  let best = null,
    bv = -INF;
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      const r = RD[K(x, y)];
      if (!r || r === 5) continue;
      const v = side === 'n' ? -y : side === 'e' ? x : side === 's' ? y : -x;
      if (v > bv) {
        bv = v;
        best = [x, y];
      }
    }
  return best;
}
/** 中央與輪值特搜：本市已派足先遣（3 車以上）免扣，否則酌扣評鑑。鄰縣不扣評鑑，改記人情 @param {Incident} inc @param {string} key */
function maCost(inc, key) {
  if (MA_DEF[key].cty) return 0;
  return onScene(inc).filter((u) => !u.ma && !u.trainee).length >= 3 ? 0 : 3;
}
/** 請求鈕上的代價 @param {Incident} inc @param {string} key */
function maCostLbl(inc, key) {
  const n = maCost(inc, key);
  return MA_DEF[key].cty ? maPack(key).length + ' 車・欠人情' : n ? '評鑑 -' + n : '免扣評鑑';
}
/** 沒有行動指揮車在場時，協調要多花的時間（秒） */
const MA_NO_MCV = 150;
/** 整組請求來的車：婉拒過對方就少來幾台 @param {string} key @returns {string[][]} */
function maPack(key) {
  const D = MA_DEF[key];
  return D.cty ? D.us.slice(0, Math.max(2, D.us.length - maLed(D.cty).no)) : D.us;
}
/** 離入境點最近的分隊（支援車掛在這個分隊底下） @param {number[]} e */
function maNearSt(e) {
  let si = 0,
    bd = INF;
  for (let i = 0; i < S.nst; i++) {
    const d = Math.hypot(SPOT[i].p[0] - e[0], SPOT[i].p[1] - e[1]);
    if (d < bd) {
      bd = d;
      si = i;
    }
  }
  return si;
}
/** 加入一台支援車並派往現場；同單位已有車在轄區時加註梯次 @param {Incident} inc @param {{key:string, code:string, cs:string, stn:string, e:number[], prep:number}} o */
function maJoin(inc, o) {
  const u = addU(maNearSt(o.e), o.code);
  u.ma = o.key;
  u.usar = 0;
  u.stn = o.stn;
  const dup = S.units.filter((v) => v !== u && v.cs.replace(/-第\d+梯$/, '') === o.cs).length;
  u.cs = dup ? o.cs + '-第' + (dup + 1) + '梯' : o.cs;
  u.x = o.e[0];
  u.y = o.e[1];
  reindex();
  if (!send(inc, u)) {
    u.gone = 1;
    return null;
  }
  u.turn = o.prep;
  return u;
}
/** 鄰縣車的呼號與所屬 @param {string} key @param {string} code @param {string} st */
function maCtyCs(key, code, st) {
  const sar = code === '搜' ? '特搜' : '';
  return {
    cs: st + (sar || code),
    stn: st + sar + (code === '95' ? '' : '分隊') + '（' + MA_DEF[key].cs + '）',
  };
}
/** 本次輪值的特搜組成：3 個以上分隊取 3 個；單一分隊時另加救助車 */
function maRotTeam() {
  const R = maRot(),
    pick = R[1]
      .slice()
      .sort(() => rng() - 0.5)
      .slice(0, 3),
    us = pick.map((s) => ['搜', s]);
  if (pick.length === 1) us.push(['71', pick[0]]);
  return us.map(([c, st]) => ({
    c,
    cs: c === '搜' ? maRotCs(R[0], st) : maRotCs(R[0], st).replace(/搜$/, '') + c,
    stn: st + '（' + R[0] + '）',
  }));
}
/** 請求的車：車種、呼號、所屬 @param {string} key */
function maTeam(key) {
  if (key === 'sf') return maRotTeam();
  if (key === 'nfa')
    return MA_DEF.nfa.us.map(([c], i) => ({
      c,
      cs: '署搜' + (c === '搜' ? i + 1 : c === '71' ? '救助' : c),
      stn: '署特搜',
    }));
  return maPack(key).map(([c, st]) => Object.assign({ c }, maCtyCs(key, c, st)));
}
/** 不能請求的原因；可以請求回傳空字串 @param {Incident} inc @param {string} key */
function maWhyNot(inc, key) {
  const D = MA_DEF[key];
  if (inc.ma && inc.ma[key]) return maName(key) + '已在支援中';
  if (!maOK(inc, key)) return D.t ? MA_TYPE[D.t] + '支援不適用此案件' : '僅支援三級火警或重大救助案件';
  const cost = maCost(inc, key);
  if (cost && S.rep - cost < 5) return '評鑑不足（需 ' + cost + '，且請求後須保留 5 以上）';
  return '';
}
/** 整組請求 @param {Incident} inc @param {string} key */
function maCall(inc, key) {
  const D = MA_DEF[key],
    why = maWhyNot(inc, key),
    R = D.rot ? maRot() : null,
    from = R ? R[2] : D.from,
    e = why ? null : maEntry(from);
  if (!e) {
    msg = why || '找不到進入轄區的道路';
    return false;
  }
  const cost = maCost(inc, key),
    tag = maCostLbl(inc, key),
    mcv = maMCV(inc),
    prep = (R ? R[3] : D.prep) * (D.cty ? maSlow(D.cty) : 1) + (mcv ? 0 : MA_NO_MCV);
  if (cost) repLose(cost, '請求外縣市支援');
  const got = [];
  for (const m of maTeam(key)) {
    const u = maJoin(inc, { key, code: m.c, cs: m.cs, stn: m.stn, e, prep: prep + rng() * 60 });
    if (!u) continue;
    got.push(u.cs);
    if (D.cty) maOwe(D.cty, m.c);
  }
  if (!got.length) {
    msg = maName(key) + '的車輛無法進場';
    return false;
  }
  inc.ma = inc.ma || {};
  inc.ma[key] = { t: S.t, nm: maName(key) };
  radio(
    inc,
    '受理',
    '已請求' +
      maName(key) +
      '支援（' +
      tag +
      '）：' +
      got.join('、') +
      '，集結後由' +
      (from === 'n' ? '北邊國道' : '東邊港屏溪橋') +
      '進入轄區。' +
      (mcv ? '' : '現場沒有行動指揮車，協調會多花一點時間。'),
  );
  return true;
}
// 支援車隊在現場的狀態
function maStat(inc, key) {
  const us = S.units.filter((u) => u.ma === key && u.inc === inc.id);
  if (!us.length) return '';
  const w = us.filter((u) => u.st === 'work').length;
  return w
    ? '到場 ' + w + ' / ' + us.length + ' 車'
    : us.some((u) => u.turn > 0)
      ? '集結中 ' + fmt(Math.max(...us.map((u) => u.turn)))
      : '前往中 ' + us.length + ' 車';
}
/** 請求鈕的說明 @param {string} k */
function maTip(k) {
  const D = MA_DEF[k],
    R = maRot();
  if (k === 'sf')
    return (
      '第 ' + maWeek() + ' 週輪值：' + R[0] + '（' + R[1].join('、') + '）；集結約 ' + Math.round(R[3] / 60) + ' 分鐘'
    );
  return D.fx + '；集結約 ' + Math.round(D.prep / 60) + ' 分鐘' + (D.cty ? '｜' + maLedTxt(D.cty) : '');
}
/** 整組請求的按鈕與狀態；attr 為點擊用的 data 屬性 @param {Incident} inc @param {string} attr */
function maHTML(inc, attr) {
  return Object.keys(MA_DEF)
    .filter((k) => maOK(inc, k))
    .map((k) =>
      inc.ma && inc.ma[k]
        ? '<span class="tag" style="background:#3d5a80">' + maTag(k) + '：' + (maStat(inc, k) || '已返隊') + '</span>'
        : '<button data-' +
          attr +
          '="' +
          k +
          '" title="' +
          esc(maTip(k)) +
          '"' +
          (maWhyNot(inc, k) ? ' disabled' : '') +
          '>' +
          maTag(k) +
          '（' +
          maCostLbl(inc, k) +
          '）</button>',
    )
    .join('');
}
