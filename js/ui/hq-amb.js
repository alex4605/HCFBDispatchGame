// 局本部各科室與 119 指揮中心的環境動畫與閒聊泡泡（純畫面，不讀寫存檔、不用模擬亂數）
// 說話的人由 hqDrawStaff 畫人時順手登記，不必另外維護一份座位表；台詞在 talk-lines-hq.js
'use strict';

/** 這一張畫面上可以說話的人（畫局處畫面時才收集，座標為裝置像素） @type {any[] | null} */
let HQ_SPK = null;

/** 登記一個畫出來的人；走路、按壓中、趴著午休的不登記 */
function hqSpkAdd(g, x, y, o) {
  if (!HQ_SPK || o.walk || o.pose === 'cpr' || !g.getTransform) return;
  const m = g.getTransform();
  if (!m) return;
  HQ_SPK.push({
    x: m.a * x + m.c * y + m.e,
    y: m.b * x + m.d * y + m.f,
    guest: !!o.guest,
    pose: o.pose || 'type',
    boss: o.badge === 'gold',
  });
}

/** 辦公區依天氣的話題 @returns {string[][]} */
function hqTalkCtx() {
  const wx = sirenWx();
  if (!wx) return [];
  const o = [
    ['外面雨好大，誰有帶傘？', '茶水間有愛心傘。'],
    ['窗戶關一下，文件會濕。', '好。'],
  ];
  if (wx.wind) o.push(['家裡窗戶不知道有沒有關…', '打電話請鄰居看一下。']);
  return o;
}

/** 局處畫面的對話泡泡：上方場景與下方辦公區各一組 @param {number} d 每邏輯單位的裝置像素 */
function hqDrawTalk(g, W, H, tab, d, t) {
  if (!HQ_SPK || !HQ_SPK.length) return;
  const m = gameMinOfDay(),
    mode = hqOffMode(tab, m),
    ev = S.sday && S.sday.cur && S.sday.cur.k !== 'resilience' ? S.sday.cur : null;
  const up = [],
    lo = [];
  for (const p of HQ_SPK) {
    const q = { x: p.x / d, y: p.y / d, tag: 'u' };
    if (q.y < H) {
      q.tag = p.guest ? 'g' : 'u';
      up.push(q);
    } else if (mode !== 'nap' || p.pose === 'hold') lo.push(q);
  }
  const T = HQ_TALK[tab];
  const evL = ev
    ? [
        [sdayName(ev.k, ev.lv) + '的資料彙整好了嗎？', '馬上好。'],
        ['各大隊回報一輪了。', '再追一次。'],
      ]
    : null;
  if (T && mode !== 'night')
    talkDraw(
      g,
      talkNow('hq' + tab, t, up, (k) => (k === 'g' ? T[0] : evL || T[1]), 0.8),
      W,
      7.5,
      9,
    );
  talkDraw(
    g,
    talkNow(
      'off' + tab,
      t + TALK_PER / 2,
      lo,
      () =>
        evL && mode !== 'nap'
          ? evL
          : (HQ_OFF_TALK[mode] || []).concat(mode === 'work' || mode === 'ot' ? hqTalkCtx() : []),
      0.75,
      () => (!evL && (mode === 'work' || mode === 'ot') ? talkNews() : []),
    ),
    W,
    7,
    7,
  );
}

const HQ_OFF_SLOT = 45; // 辦公區每幾遊戲分鐘換一件事

/** 目前這段時間走到哪裡（0～1） */
function hqOffFrac() {
  const f = (((S.t % DAY_LEN) + DAY_LEN) % DAY_LEN) / DAY_LEN;
  return (((GAME_DAY_START_MIN + f * 1440) % 1440) % HQ_OFF_SLOT) / HQ_OFF_SLOT;
}

/** 從座位沿走道走到影印機、飲水機再走回來：前三成去、中間停留、後三成回 */
function hqOffWalk(s, ax, tx, ty, ang, t) {
  const p = hqOffFrac(),
    sy = s.top ? 23 : 53,
    cy = s.top ? 14.5 : 58;
  const pts = [
    [s.cx, sy],
    [s.cx, cy],
    [ax, cy],
  ];
  if (s.top) pts.push([ax, 58]);
  pts.push([tx, 58], [tx, ty]);
  if (p >= 0.32 && p <= 0.68) return { x: tx, y: ty, ang, walk: false };
  const go = p < 0.32;
  const [x, y, a] = go ? stnAlong(pts, p / 0.32) : stnAlong(pts.slice().reverse(), (p - 0.68) / 0.32);
  return { x, y, ang: a + Math.PI / 2, walk: true };
}

/** 辦公區環境：時鐘、窗光、出紙、飲水機氣泡、熱咖啡、下班後的掃地機器人 */
function hqOffAmb(g, W, bx, x0, m, mode, standers, t) {
  // 牆上時鐘
  const cx = W - 8,
    cy = 6;
  g.fillStyle = '#e5e7eb';
  g.beginPath();
  g.arc(cx, cy, 3.8, 0, TAU);
  g.fill();
  g.strokeStyle = '#111827';
  g.lineWidth = 0.7;
  for (const [f, r] of [
    [(m / 720) % 1, 1.9],
    [(m % 60) / 60, 3],
  ]) {
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.sin(f * TAU) * r, cy - Math.cos(f * TAU) * r);
    g.stroke();
  }
  // 白天的窗光
  if (m >= 420 && m < 1050) {
    g.fillStyle = 'rgba(253,230,138,.045)';
    for (let x = x0 + 8; x < bx - 24; x += 44) {
      g.beginPath();
      g.moveTo(x, 11);
      g.lineTo(x + 16, 11);
      g.lineTo(x + 26, 36);
      g.lineTo(x + 10, 36);
      g.fill();
    }
  }
  // 有人在影印：紙一張一張出來、機器亮燈
  if (standers.some((p) => !p.walk && p.x > W - 24)) {
    const p = (t * 0.8) % 1;
    g.fillStyle = '#f8fafc';
    g.fillRect(W - 12, 46 - p * 4, 6, 4);
    g.fillStyle = Math.sin(t * 8) > 0 ? '#4ade80' : '#166534';
    g.fillRect(W - 6, 50, 1.4, 1.4);
  }
  // 飲水機冒泡
  g.fillStyle = 'rgba(37,99,235,.7)';
  const b = (t * 0.7) % 1.6;
  if (b < 1) {
    g.beginPath();
    g.arc(bx + 5 + Math.sin(t * 5) * 0.6, 55 - b * 4, 0.7, 0, TAU);
    g.fill();
  }
  if (mode === 'work' || mode === 'ot') talkSteam(g, bx + 38, 25, t, 0);
  // 熄燈後的掃地機器人
  if (mode === 'night') {
    const span = Math.max(20, bx - 24),
      k = (t * 9) % (span * 2),
      x = 12 + (k < span ? k : span * 2 - k);
    g.fillStyle = '#64748b';
    g.beginPath();
    g.arc(x, 61, 3, 0, TAU);
    g.fill();
    g.fillStyle = Math.sin(t * 4) > 0 ? '#4ade80' : '#14532d';
    g.beginPath();
    g.arc(x, 61, 0.9, 0, TAU);
    g.fill();
  }
}

/** 119 指揮中心：走道上的執勤官來回巡席（案件進來就站到科長旁）、科長台後方的茶水桌 */
function ccDrawAmb(g, W, midX, sortedInc, t) {
  const ax = (9 + Math.round(W * 0.44) + midX - 34) / 2;
  hqBox(g, midX - 17, 204, 34, 11, '#3b2f1d', 'rgba(233,161,59,.35)', 2.5);
  g.fillStyle = '#1f2937';
  g.fillRect(midX - 13, 206, 8, 7);
  g.fillStyle = '#f8fafc';
  for (const k of [0, 1, 2]) {
    g.beginPath();
    g.arc(midX + 1 + k * 5, 209.5, 1.6, 0, TAU);
    g.fill();
  }
  talkSteam(g, midX - 9, 205, t, 0);
  stnPlant(g, midX + 26, 209);
  let x = ax,
    y = 124,
    ang = Math.PI / 2,
    walk = false;
  if (!sortedInc.length) {
    const T = 46,
      p = (t % T) / T,
      // 走到底、停一下看螢幕、再走回來
      k = p < 0.4 ? p / 0.4 : p < 0.5 ? 1 : p < 0.9 ? 1 - (p - 0.5) / 0.4 : 0;
    walk = k > 0 && k < 1;
    y = 74 + k * 122;
    ang = walk ? (p < 0.4 ? Math.PI : 0) : -Math.PI / 2;
  }
  g.save();
  g.translate(x, y);
  g.scale(0.85, 0.85);
  hqDrawStaff(g, 0, 0, {
    ang,
    sleeve: '#1f3454',
    trim: '#e9a13b',
    t,
    idx: 17,
    busy: false,
    chair: false,
    pose: sortedInc.length ? 'phone' : 'stand',
    walk,
  });
  g.restore();
}

/** 指揮中心依天氣與時段的話題 @returns {string[][]} */
function ccTalkCtx() {
  const wx = sirenWx(),
    m = gameMinOfDay();
  const o = [...CC_LINES_WHEN[m < 360 || m >= 1320 ? 'night' : 'day']];
  if (wx) o.push(['一下雨電話就變多。', '車禍跟淹水。']);
  if (wx && wx.wind) o.push(['風災編組的人到齊了嗎？', '都在位子上。']);
  if (m >= 1020 && m < 1140) o.push(['尖峰時間，機車車禍要來了。', '先看一下各隊車輛。']);
  return o;
}

/** 指揮中心：沒案件時各席閒聊；有案件時，接案的席位講受理用語、空著的席位只報備 */
function ccDrawTalk(g, W, cc, sortedInc, dCols, dRows, midX, rightCx, nRows, t) {
  const n = sortedInc.length;
  const spk = [{ x: midX, y: 141, tag: n ? 'chiefB' : 'chief' }];
  for (let i = 0; i < Math.min(6, cc.disp); i++)
    spk.push({ x: dCols[i % 2], y: dRows[i >> 1] + 16, tag: !n ? 'idle' : i < n ? 'call' : 'spare' });
  for (let i = 0; i < Math.min(2, cc.nurse); i++) if (!n) spk.push({ x: rightCx, y: nRows[i] + 18, tag: 'nurse' });
  talkDraw(
    g,
    talkNow(
      'cc' + (n ? 1 : 0),
      t,
      spk,
      (k) => (CC_LINES[k] || []).concat(k === 'idle' ? ccTalkCtx() : []),
      n ? 0.6 : 0.8,
      (k) => (k === 'idle' ? ccHotLines().concat(talkNews()) : []),
    ),
    W,
    8.5,
    9,
  );
}
