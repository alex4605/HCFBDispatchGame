// 港都市政府與港都市議會：從局本部各科室搬出來的對外業務
// 市政府：局長任期與施政目標、年度考核、特別預算提案；市議會：議會關係、週報質詢、員額審議
// 科室只留一列現況和前往按鈕（cityLinkHTML）；開放時間沿用原本的科室（stage.js）
'use strict';

/** 市長室幕僚的話：依施政目標進度 */
const CITY_SAY = {
  good: [
    '局長好，今年的目標看起來都沒問題。市長昨天開會還拿消防局當例子，叫其他局處學一下。',
    '進度很漂亮。市長說，年底考核那天請您來就好，不用準備簡報。',
  ],
  mid: [
    '局長，今年還有目標沒達到，市長有在看。您盤一下哪一項最快補得起來？',
    '市長的行程排滿了，他要我先問：沒達標的那幾項，年底前趕得上嗎？',
  ],
  bad: [
    '局長，今年三項目標都還沒到。市長昨天看完報表，沒說話，把報表折起來放口袋。',
    '我直說了，再這樣下去，市長年底那關不好交代。他很少親自問進度，這次問了兩次。',
  ],
};
/** 議會聯絡人的話：依議會關係 */
const COUNCIL_SAY = {
  good: [
    '局長來啦！幾位議員都說消防局最近很好溝通，員額案應該沒問題。',
    '總質詢那天放心，連平常最兇的那位都說要先誇你們再問問題。',
  ],
  mid: [
    '局長好。議員們目前還在觀望，週報的數字好看，講話就會大聲一點。',
    '員額案我先幫您放進議程了，不過有幾位想先看到場時間。',
  ],
  bad: [
    '局長，我先幫您擋了兩通電話。議員說再沒有改善，預算會期就要處理了。',
    '今天氣氛不太好，建議先把質詢回一回。拖著不回，他們會更有得講。',
  ],
};
const citySay = (T, k) => T[k][S.day % T[k].length];

/** 局本部科室留下的入口：一列現況＋前往按鈕 @param {'city' | 'council'} k */
function cityLinkHTML(k, title, txt) {
  return (
    '<div class="row" style="padding:4px 0;gap:6px"><span><b>' +
    title +
    '</b> <span class="sub">' +
    txt +
    '</span></span><button data-goplace="' +
    k +
    '" class="trfold" style="white-space:nowrap">前往' +
    (k === 'city' ? '市政府' : '市議會') +
    '</button></div>'
  );
}
/** 還沒回覆的議會質詢（沒有就 null） */
function councilAsk() {
  const R = S.council && S.council.cur;
  return R && !R.good && !R.ans && !stageLocked('mgmt') ? R : null;
}

function cityHallHTML() {
  const T = termEnsure(),
    M = TERM_MAYORS[T.mayor] || TERM_MAYORS[0],
    gs = termGoalState(T),
    ok = gs.filter((g) => g.ok).length;
  return (
    '<div class="dh"><b>🏛 港都市政府</b></div>' +
    portraitHqBannerHTML(
      'city_sec',
      esc(citySay(CITY_SAY, ok === gs.length ? 'good' : ok ? 'mid' : 'bad')),
      '現任市長：' + esc(M.n),
      { sz: 62 },
    ) +
    hqTermHTML() +
    (stageLocked('acct') ? stageLockHTML('acct') : hqSpbHTML()) +
    cityLinkHTML('council', '市議會', '議會關係、質詢與員額審議')
  );
}

function councilHTML() {
  const pol = Math.round(hrPol());
  let h =
    '<div class="dh"><b>🗳 港都市議會</b></div>' +
    portraitHqBannerHTML(
      'councilor',
      esc(citySay(COUNCIL_SAY, pol >= 60 ? 'good' : pol >= 35 ? 'mid' : 'bad')),
      '議會關係 ' + pol + '，影響公務預算與員額核准',
      { sz: 62 },
    );
  h += stageLocked('mgmt') ? stageLockHTML('mgmt') : hqCouncilHTML() + hqHrCouncilHTML();
  return h + cityLinkHTML('city', '市政府', '施政目標與特別預算');
}

/** 兩棟建築共用：把畫布換成園區座標（左上角為原點，一格＝1），每格只露出自己的範圍 */
function cityDraw(m, i, j, px, py, c, fn) {
  const g = ctx;
  g.save();
  g.beginPath();
  g.rect(px, py, c + 0.6, c + 0.6);
  g.clip();
  g.translate(px - i * c, py - j * c);
  g.scale(c, c);
  fn(
    g,
    (x, y, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    },
    m.w,
    m.h,
  );
  g.restore();
}

/** 市政府：兩側翼樓夾中央塔樓，前面是市民廣場和旗桿 */
function cityHallDraw(m, i, j, px, py, c) {
  cityDraw(m, i, j, px, py, c, (g, R, W, H) => {
    R(0, 0, W + 0.1, H + 0.1, '#46443e');
    // 市民廣場：放射鋪面與噴水池
    R(0.1, H - 0.86, W - 0.2, 0.78, '#6b665a');
    for (let q = 0; q < 9; q++) R(0.1 + (q * (W - 0.2)) / 9, H - 0.86, 0.015, 0.78, 'rgba(255,255,255,.12)');
    for (const [r, col] of /** @type {Array<[number, string]>} */ ([
      [0.2, '#8d8878'],
      [0.16, '#2d6f8f'],
      [0.06, '#bfe3f2'],
    ])) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(W / 2, H - 0.42, r, 0, TAU);
      g.fill();
    }
    for (const x of [0.16, W - 0.5]) {
      R(x, H - 0.3, 0.34, 0.18, '#35522f');
      R(x + 0.05, H - 0.26, 0.24, 0.1, '#4a6e3f');
    }
    // 翼樓與塔樓
    R(0.16, 0.2, W - 0.24, 0.82, 'rgba(0,0,0,.35)');
    R(0.1, 0.14, W - 0.2, 0.8, '#a79a80');
    R(0.1, 0.14, W - 0.2, 0.05, '#cfc3a8');
    for (let q = 0; q < 6; q++) if (q < 2 || q > 3) R(0.2 + q * 0.29, 0.32, 0.17, 0.14, '#7d7360');
    R(W / 2 - 0.34, 0.06, 0.68, 0.92, '#c4b594');
    R(W / 2 - 0.26, 0.14, 0.52, 0.52, '#8f8368');
    // 屋頂市徽
    g.fillStyle = '#e8c65a';
    g.beginPath();
    g.arc(W / 2, 0.4, 0.19, 0, TAU);
    g.fill();
    g.fillStyle = '#7a2e22';
    g.beginPath();
    g.arc(W / 2, 0.4, 0.15, 0, TAU);
    g.fill();
    g.save();
    g.scale(1 / c, 1 / c);
    g.fillStyle = '#fdf6e3';
    g.font = '700 ' + c * 0.18 + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('市', (W / 2) * c, 0.41 * c);
    g.restore();
    // 門廊柱列與旗桿
    R(W / 2 - 0.3, 0.98, 0.6, 0.1, '#e4dac0');
    for (let q = 0; q < 6; q++) R(W / 2 - 0.28 + q * 0.105, 1.0, 0.03, 0.08, '#8a7d62');
    for (let q = -1; q < 2; q++) {
      R(W / 2 + q * 0.16 - 0.4, H - 0.76, 0.016, 0.13, '#e5e7eb');
      R(W / 2 + q * 0.16 - 0.384, H - 0.76, 0.08, 0.05, ['#1d4ed8', '#c8332c', '#5eead4'][q + 1]);
    }
  });
}

/** 市議會：圓形議事廳與後方辦公樓 */
function councilDraw(m, i, j, px, py, c) {
  cityDraw(m, i, j, px, py, c, (g, R, W, H) => {
    R(0, 0, W + 0.1, H + 0.1, '#403f45');
    R(0.1, H - 0.4, W - 0.2, 0.32, '#5a575c');
    R(0.14, 0.14, W - 0.22, 0.5, 'rgba(0,0,0,.35)');
    R(0.1, 0.1, W - 0.2, 0.48, '#6f6a80');
    R(0.1, 0.1, W - 0.2, 0.045, '#9d97b3');
    for (let q = 0; q < 5; q++) R(0.22 + q * 0.34, 0.26, 0.18, 0.13, '#544f66');
    // 議事廳穹頂
    const cx = W / 2,
      cy = 1.02;
    for (const [r, col] of /** @type {Array<[number, string]>} */ ([
      [0.6, 'rgba(0,0,0,.3)'],
      [0.56, '#8b84a3'],
      [0.46, '#6b3fa0'],
      [0.16, '#d8cdf0'],
    ])) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(cx, cy, r, 0, TAU);
      g.fill();
    }
    g.strokeStyle = 'rgba(230,220,250,.4)';
    g.lineWidth = 0.018;
    for (let q = 0; q < 12; q++) {
      const a = (q * TAU) / 12;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 0.16, cy + Math.sin(a) * 0.16);
      g.lineTo(cx + Math.cos(a) * 0.46, cy + Math.sin(a) * 0.46);
      g.stroke();
    }
    // 大門、台階與門口的陳情人群
    R(cx - 0.18, 1.52, 0.36, 0.1, '#d6d0e4');
    for (let q = 0; q < 3; q++) R(cx - 0.2, 1.65 + q * 0.04, 0.4, 0.016, 'rgba(230,226,240,.45)');
    for (let q = 0; q < 5; q++) {
      g.fillStyle = ['#e2564f', '#e9a13b', '#5dcaa5', '#7db3e8', '#d8b050'][q];
      g.beginPath();
      g.arc(0.32 + q * 0.09, H - 0.22 + (q % 2) * 0.05, 0.028, 0, TAU);
      g.fill();
    }
    R(0.28, H - 0.34, 0.44, 0.05, '#f1f5f9');
    for (let q = 0; q < 3; q++) R(W - 0.6 + q * 0.16, H - 0.34, 0.09, 0.2, ['#2b2e33', '#d6d3c7', '#3a4452'][q]);
  });
}
