// 跨縣市支援（Mutual aid）：
// 一、我方請求：府城市、南屏縣消防局、內政部消防署特種搜救隊，或本日輪值的 USAR Strike Force，需花費評鑑；集結與長途行駛時間長，任務結束直接返回原單位。
// 二、外縣市請求我方：偶爾會收到其他縣市的支援請求，派出指定車種（USAR 只能由特搜分隊執行）完成後以評鑑為報酬。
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
    cost: 5,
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
    cost: 5,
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
    cost: 5,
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
    cost: 5,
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
    cost: 4,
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
    cost: 4,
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
    cost: 4,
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
    cost: 4,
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
    cost: 0,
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
  sf: { n: '輪值 USAR Strike Force', cs: '輪值特搜', cost: 0, rot: 1 },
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
// 行動指揮車（MCV）在場：才能協調跨縣市支援單位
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
// 依現實跨縣市聯防原則動態計算評鑑成本：
// 1. 署特搜／輪值 USAR：本市已派足先遣（≥3 車）則依中央聯防免費（0），否則酌扣 3
// 2. 鄰縣市（府城／南屏）：有互助信用自動免扣；交界區域（北區→府城、東區→南屏）減免 2；本市救災車待命 <35% 減免 3；待命 >60% 且現場投入 <5 車視為濫用加扣 6
function maEffectiveCost(inc, key) {
  const D = MA_DEF[key];
  if (!D) return { cost: 5, usesCredit: false, note: '' };
  const ownOn = onScene(inc).filter((u) => !u.ma && !u.trainee).length;
  if (key === 'nfa' || key === 'sf') {
    if (ownOn >= 3) return { cost: 0, usesCredit: false, note: '本市已投入救災能量，依中央／輪值聯防免扣評鑑' };
    return { cost: 3, usesCredit: false, note: '本市投入尚未滿 3 車，過早請求中央／輪值特搜酌扣 3' };
  }
  if ((S.maCredit || 0) > 0) {
    return { cost: 0, usesCredit: true, note: '抵用跨縣市互助信用（免扣評鑑，現有 ' + S.maCredit + ' 點）' };
  }
  let cost = D.cost;
  const notes = [];
  const isNorth = inc.y < OY + 20,
    isEast = inc.x > OX + CITY - 16;
  if ((D.cty === 'tn' && isNorth) || (D.cty === 'pt' && isEast)) {
    cost -= 2;
    notes.push('縣市交界聯防 -2');
  }
  const pool = S.units.filter(
    (u) =>
      !u.ma &&
      !u.trainee &&
      !u.gone &&
      (D.t === 'ems' ? ['91', '95'] : D.t === 'resc' ? ['71', '搜', '43'] : ['11', '16', '57', '61', '71']).includes(
        u.code,
      ),
  );
  const idleR = pool.length ? pool.filter((u) => u.st === 'idle').length / pool.length : 1;
  if (idleR < 0.35) {
    cost -= 3;
    notes.push('本市戰力吃緊減免 -3');
  } else if (idleR > 0.6 && ownOn < 5) {
    cost += 6;
    notes.push('本市待命充裕卻未全力投入 +6');
  }
  cost = Math.max(0, cost);
  return { cost, usesCredit: false, note: notes.length ? notes.join('、') : '跨縣市區域互助基本協調成本' };
}
function maCall(inc, key) {
  const D = MA_DEF[key];
  inc.ma = inc.ma || {};
  if (inc.ma[key]) {
    msg = maName(key) + '已在支援中';
    return false;
  }
  if (!maOK(inc, key)) {
    msg = key === 'nfa' || key === 'sf' ? '僅支援三級火警或重大救助案件' : MA_TYPE[D.t] + '支援不適用此案件';
    return false;
  }
  if (!maMCV(inc)) {
    msg = '需有行動指揮車（MCV）到場，才能協調跨縣市支援單位（可派「呼叫行動指揮車」）';
    return false;
  }
  const ec = maEffectiveCost(inc, key);
  if (ec.cost > 0 && S.rep - ec.cost < 5) {
    msg = '評鑑不足（需 ' + ec.cost + '，且請求後須保留 5 以上）';
    return false;
  }
  // 輪值 Strike Force：由本日輪值縣市的分隊組成（3 個以上分隊取 3 個；單一分隊時另加救助車）
  let us = D.us,
    from = D.from,
    prep = D.prep,
    fx = D.fx,
    nm = D.n;
  if (D.rot) {
    const R = maRot(),
      pick = R[1]
        .slice()
        .sort(() => rng() - 0.5)
        .slice(0, 3);
    us = pick.map((s) => ['搜', s]);
    if (pick.length === 1) us.push(['71', pick[0]]);
    from = R[2];
    prep = R[3];
    nm = '輪值 USAR Strike Force（' + R[0] + '）';
    fx = us
      .map((u) => (u[0] === '71' ? maRotCs(R[0], u[1]).replace(/搜$/, '') + '71' : maRotCs(R[0], u[1])))
      .join('、');
  }
  const e = maEntry(from);
  if (!e) {
    msg = '找不到進入轄區的道路';
    return false;
  }
  let si = 0,
    bd = INF;
  for (let i = 0; i < S.nst; i++) {
    const d = Math.hypot(SPOT[i].p[0] - e[0], SPOT[i].p[1] - e[1]);
    if (d < bd) {
      bd = d;
      si = i;
    }
  }
  if (ec.usesCredit) S.maCredit = Math.max(0, (S.maCredit || 0) - 1);
  else if (ec.cost > 0) repLose(ec.cost, '請求外縣市支援');
  const cnt = {};
  for (const [c, st] of us) {
    addU(si, c);
    const u = S.units[S.units.length - 1];
    u.ma = key;
    u.usar = 0;
    const tag = st + c;
    cnt[tag] = (cnt[tag] || 0) + 1;
    let cs;
    if (D.rot) {
      const R = maRot();
      cs = c === '搜' ? maRotCs(R[0], st) : maRotCs(R[0], st).replace(/搜$/, '') + c;
      u.stn = st + '（' + R[0] + '）';
    } else if (key === 'nfa') {
      cs = '署搜' + (c === '搜' ? cnt[tag] : c === '71' ? '救助' : c === '履' ? '履' : c);
      u.stn = '署特搜';
    } else {
      cs = st + (c === '搜' ? '特搜' : c) + (cnt[tag] > 1 ? '-' + cnt[tag] : '');
      u.stn = st + (c === '搜' ? '特搜' : '') + (c === '95' ? '' : '分隊') + '（' + D.cs + '）';
    }
    // 同時有另一批同單位車隊在轄區：加註梯次避免呼號重複
    const dup = S.units.filter((v) => v !== u && v.cs.replace(/-第\d梯$/, '') === cs).length;
    u.cs = dup ? cs + '-第' + (dup + 1) + '梯' : cs;
    u.x = e[0];
    u.y = e[1];
    reindex();
    if (send(inc, u)) u.turn = prep + rng() * 60;
    else u.gone = 1;
  }
  inc.ma[key] = { t: S.t, nm };
  const costTag = ec.usesCredit ? '抵用互助信用・免扣評鑑' : ec.cost > 0 ? '評鑑 -' + ec.cost : '區域聯防・免扣評鑑';
  radio(
    inc,
    '受理',
    '已請求' +
      nm +
      '支援（' +
      costTag +
      '）：' +
      fx +
      '，集結後由' +
      (from === 'n' ? '北邊國道' : '東邊港屏溪橋') +
      '進入轄區。',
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
// 詳情面板按鈕
function maHTML(inc) {
  let h = '';
  for (const k in MA_DEF) {
    if (!maOK(inc, k)) continue;
    const D = MA_DEF[k],
      st = inc.ma && inc.ma[k],
      ec = maEffectiveCost(inc, k);
    const baseTip =
      k === 'sf'
        ? '第 ' +
          maWeek() +
          ' 週輪值：' +
          maRot()[0] +
          '（' +
          maRot()[1].join('、') +
          '）；集結約 ' +
          Math.round(maRot()[3] / 60) +
          ' 分鐘'
        : D.fx + '；集結約 ' + Math.round(D.prep / 60) + ' 分鐘';
    const tip = baseTip + (ec.note ? '｜' + ec.note : '');
    const cLbl = ec.usesCredit ? '抵互助信用' : ec.cost > 0 ? '評鑑 -' + ec.cost : '免扣評鑑';
    h += st
      ? '<span class="tag" style="background:#3d5a80">' + maTag(k) + '支援：' + (maStat(inc, k) || '已返隊') + '</span>'
      : '<button data-ma="' +
        k +
        '" title="' +
        esc(tip) +
        '"' +
        (ec.cost > 0 && S.rep - ec.cost < 5 ? ' disabled' : '') +
        '>請求' +
        (D.t ? D.cs + MA_TYPE[D.t] : maName(k)) +
        '支援（' +
        cLbl +
        '）</button>';
  }
  return h;
}
// ===== 外縣市請求我方支援 =====
const MR_FROM = ['府城市', '南屏縣', '嘉義縣', '後山縣', '中都市', '洄瀾縣', '雲野縣'];
const MR_TYPE = [
  ['大樓火災', [['11', 2]], 6],
  [
    '工廠火警',
    [
      ['11', 1],
      ['61', 1],
    ],
    5,
  ],
  ['建物倒塌', [['usar', 2]], 8],
  [
    '山林火警',
    [
      ['11', 2],
      ['71', 1],
    ],
    7,
  ],
  ['大量傷病患', [['91', 2]], 5],
];
function mrStep(dt) {
  S.mr = S.mr || [];
  S.mrT = S.mrT === undefined ? 420 + rng() * 300 : S.mrT - dt;
  if (S.mrT <= 0) {
    S.mrT = 600 + rng() * 420;
    if (!S.mr.some((r) => !r.sent)) {
      const t = pick(MR_TYPE),
        f = pick(MR_FROM);
      S.mr.push({
        id: uid++,
        from: f,
        n: t[0],
        need: t[1].map((x) => ({ c: x[0], n: x[1] })),
        rep: t[2],
        left: 120,
        dur: 360 + rng() * 240,
        sent: 0,
        us: [],
      });
      msg = f + '消防局請求跨縣市支援：' + t[0] + '（點進線案件查看）';
    }
  }
  for (let i = S.mr.length - 1; i >= 0; i--) {
    const r = S.mr[i];
    if (!r.sent) {
      if (!TAC.open) r.left -= dt;
      if (r.left <= 0) {
        S.mr.splice(i, 1);
        if (sel === r.id) sel = null;
        msg = r.from + '的支援請求已由其他縣市承接';
      }
      continue;
    }
    if (S.units.filter((u) => r.us.includes(u.id)).every((u) => u.st !== 'away')) {
      const g = repGain(r.rep, '支援外縣市');
      S.score += r.rep * 25;
      S.maCredit = (S.maCredit || 0) + 1;
      msg = '支援' + r.from + '（' + r.n + '）完成返隊：評鑑 +' + g.toFixed(1) + '、獲跨縣市互助信用 +1';
      S.mr.splice(i, 1);
      if (sel === r.id) sel = null;
    }
  }
}
// 可派出的車：USAR 只能由特搜分隊（特一、特二）出勤；其他依車種，優先從待命車多的分隊抽
function mrPick(r) {
  const out = [],
    used = new Set();
  for (const g of r.need) {
    const c = S.units
      .filter(
        (u) =>
          u.st === 'idle' &&
          !u.ma &&
          !used.has(u.id) &&
          (g.c === 'usar' ? u.usar && u.code !== '99' : u.code === g.c && !u.usar),
      )
      .sort((a, b) => S.ix.idle[b.si] - S.ix.idle[a.si])
      .slice(0, g.n);
    if (c.length < g.n) return null;
    for (const u of c) {
      used.add(u.id);
      out.push(u);
    }
  }
  return out;
}
function mrSend(r) {
  const us = mrPick(r);
  if (!us) {
    msg = '待命車輛不足，無法派出支援';
    return false;
  }
  for (const u of us) {
    u.awayT = r.dur;
    u.awayTo = r.from;
    if (u.code === '91') crewUp(u, 'BLS');
    mrDepart(u, r.from);
  }
  r.sent = 1;
  r.us = us.map((u) => u.id);
  msg =
    '已派 ' +
    us.map((u) => u.cs).join('、') +
    ' 支援' +
    r.from +
    '：整裝後由' +
    (mrSide(r.from) === 'e' ? '東界' : '北界國道') +
    '出轄區，支援約 ' +
    Math.round(r.dur / 60) +
    ' 分鐘';
  return true;
}
function mrHTML(r, mm) {
  const L = (g) => (g.c === 'usar' ? 'USAR（特搜分隊）' : CODE[g.c].n);
  let h =
    mm +
    '<div class="hd">跨縣市支援請求</div><div style="font-size:15px">' +
    r.from +
    '消防局 · ' +
    r.n +
    '</div>' +
    '<div class="sub" style="margin:6px 0">請求 ' +
    r.need.map((g) => L(g) + ' × ' + g.n).join('、') +
    '；支援約 ' +
    Math.round(r.dur / 60) +
    ' 分鐘' +
    (r.sent ? '' : ' · 回覆時限 ' + fmt(r.left)) +
    '</div>' +
    '<div class="sub">報酬：評鑑 +' +
    r.rep +
    '（實際依目前評鑑遞減）＋ <b>跨縣市互助信用 +1</b>（下次請求鄰縣市支援免扣評鑑）。派出期間這些車無法在轄區出勤。</div>';
  if (r.sent)
    h +=
      '<div class="sub" style="margin-top:6px">支援中：' +
      S.units
        .filter((u) => r.us.includes(u.id))
        .map(
          (u) =>
            u.cs +
            (u.st !== 'away'
              ? '（已返隊）'
              : u.awPh === 'out'
                ? u.turn > 0
                  ? '（整裝中）'
                  : '（前往轄區邊界）'
                : u.awPh === 'in'
                  ? '（返隊途中）'
                  : '（剩 ' + fmt(u.awayT) + '）'),
        )
        .join('、') +
      '</div>';
  else {
    const us = mrPick(r);
    h +=
      '<div class="sub" style="margin-top:6px">將派出：' +
      (us ? us.map((u) => u.cs).join('、') : '<span style="color:var(--red)">待命車輛不足</span>') +
      '</div>' +
      '<div class="row" style="gap:6px;margin-top:6px"><button data-mrsend="' +
      r.id +
      '"' +
      (us ? '' : ' disabled') +
      '>派遣支援</button><button data-mrno="' +
      r.id +
      '">婉拒</button></div>';
  }
  return h;
}
