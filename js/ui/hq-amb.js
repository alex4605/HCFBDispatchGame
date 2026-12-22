// 局本部各科室與 119 指揮中心的環境動畫與閒聊泡泡（純畫面，不讀寫存檔、不用模擬亂數）
// 說話的人由 hqDrawStaff 畫人時順手登記，不必另外維護一份座位表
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

/** 局處場景：[民眾或來賓說的, 同仁說的] @type {Record<string, [string[][], string[][]]>} */
const HQ_TALK = {
  sec: [
    [['請問公文送這裡嗎？', '對，放左邊那疊。']],
    [
      ['局長下午的行程改了。', '我去通知司機。'],
      ['這份要會辦三個科。', '又要跑一圈…'],
      ['記者問的那題，新聞稿寫好了嗎？', '再十分鐘。'],
    ],
  ],
  acct: [
    [['這張發票可以報嗎？', '要有統編。']],
    [['差一塊錢，找一下午了。', '我陪你找。'], ['這筆要走哪個科目？', '設備維護費。'], ['月底了，單子快交。']],
  ],
  stats: [
    [['數據可以給我一份嗎？', '等我匯出。']],
    [['這週救護又變多了。', '天氣變化大。'], ['反應時間有進步。', '難得有好消息。'], ['圖表顏色再清楚一點。']],
  ],
  civil: [
    [
      ['我想報名義消，要準備什麼？', '身分證跟體檢表。'],
      ['裝備什麼時候發？', '下週領。'],
    ],
    [
      ['這個月複訓名單出來了。', '還差兩個沒回。'],
      ['義消大哥送了一箱水果。', '分給大家！'],
    ],
  ],
  ems: [
    [['手要放這裡嗎？', '對，兩手交疊往下壓。']],
    [['AED 貼片快到期了。', '列一張清單。'], ['壓深一點，五公分！'], ['這個月幾個 OHCA 救回來？', '數字在牆上。']],
  ],
  rescue: [
    [['這套可以借看嗎？', '不要按那顆。']],
    [['訓練場地下禮拜借到了。', '太好了。'], ['這條繩子該汰換了。', '先貼停用。'], ['上次那場的影片，大家看一下。']],
  ],
  prev: [
    [
      ['我的圖審過了嗎？', '還差一張平面圖。'],
      ['限期改善到什麼時候？', '公文上有寫。'],
    ],
    [
      ['這間又把逃生門鎖起來了。', '開單，再複查。'],
      ['住警器庫存還夠嗎？', '再叫一批。'],
      ['下午去看那棟旅館。', '我開車。'],
    ],
  ],
  insp: [
    [['這樣要寫報告嗎？', '要，照實寫就好。']],
    [['先聽他把話說完。', '好。'], ['這份訪談紀錄要補簽名。'], ['安全事件不要等人受傷才查。', '同意。']],
  ],
  mgmt: [
    [['避難收容所在哪裡？', '最近的是國小。']],
    [
      ['雨量站的數字看一下。', '目前正常。'],
      ['下次演習要不要無預警？', '你想被罵嗎。'],
      ['沙包還剩幾個？', '夠。'],
    ],
  ],
};
/** 辦公區的閒聊：依作息 @type {Record<string, string[][]>} */
const HQ_OFF_TALK = {
  brief: [['今天有誰外勤？', '我下午出去。'], ['重點講三件事就好。']],
  work: [
    ['印表機又卡紙了…', '踢一下就好。'],
    ['中午訂便當，要的舉手！', '我要排骨！'],
    ['這份公文今天要出去。', '放著，我蓋章。'],
    ['系統是不是又當了？', '我這邊也是。'],
    ['有人看到我的馬克杯嗎？', '在水槽。'],
    ['下午喝飲料，跟不跟？', '半糖少冰！'],
    ['檔名叫「最終版2」是怎樣…', '還有「最終版3」。'],
    ['會議改到幾點？', '還沒說。'],
  ],
  nap: [['便當小聲一點吃。']],
  ot: [['還有人沒走啊？', '這份明天要交。'], ['再半小時就好…'], ['晚餐吃什麼？', '樓下麵攤。']],
};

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

/** 指揮中心：沒案件時各席閒聊；有案件時，接案的席位講受理用語、空著的席位只報備 */
function ccDrawTalk(g, W, cc, sortedInc, dCols, dRows, midX, rightCx, nRows, t) {
  const n = sortedInc.length,
    m = gameMinOfDay(),
    late = m < 360 || m >= 1320;
  const spk = [{ x: midX, y: 141, tag: n ? 'chiefB' : 'chief' }];
  for (let i = 0; i < Math.min(6, cc.disp); i++)
    spk.push({ x: dCols[i % 2], y: dRows[i >> 1] + 16, tag: !n ? 'idle' : i < n ? 'call' : 'spare' });
  for (let i = 0; i < Math.min(2, cc.nurse); i++) if (!n) spk.push({ x: rightCx, y: nRows[i] + 18, tag: 'nurse' });
  const T = {
    chief: [['趁空檔把紀錄補一補。', '好。'], ['交接簿寫清楚一點。'], ['大家輪流去吃飯。', '我先去！']],
    chiefB: [['地址先確認，車先出去。'], ['有需要就往上報，不要硬撐。'], ['現場回報了沒？']],
    idle: [
      ['現在好安靜…', '你不要講！'],
      ['剛剛那通是打錯的。', '又一個叫計程車的。'],
      ['幫我看一下線路，我去倒水。', '去吧。'],
      ['耳機借我，我這副有雜音。', '抽屜有新的。'],
      ...(late
        ? [
            ['三點最難熬。', '喝咖啡啦。'],
            ['還有幾小時下班？', '不要問。'],
          ]
        : [['今天換你訂飲料。', '上次也是我！']]),
    ],
    call: [
      ['地址再跟我說一次，慢慢講。'],
      ['您先到安全的地方，不要掛電話。'],
      ['車已經出發了，請保持電話暢通。'],
      ['附近有什麼明顯的店家嗎？'],
      ['各車注意，現場狀況持續回報。'],
    ],
    spare: [['我這席可以接。'], ['下一通轉給我。']],
    nurse: [
      ['CPR 口訣再順一次。', '壓胸，不要停。'],
      ['今天指導了幾通？', '還沒算。'],
      ['喉嚨快沒聲音了。', '多喝水。'],
    ],
  };
  talkDraw(
    g,
    talkNow(
      'cc' + (n ? 1 : 0),
      t,
      spk,
      (k) => (T[k] || []).concat(CC_TALK_ADD[k] || [], k === 'idle' ? ccTalkCtx() : []),
      n ? 0.6 : 0.8,
    ),
    W,
    8.5,
    9,
  );
}
