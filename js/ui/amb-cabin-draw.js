// 車內畫面的上半部：救護車俯視剖面，車頭朝左；後車廂有推床、救護員、監視器與藥品櫃；處置與人員的位置見 amb-cabin-care.js
// 座標用公尺（原點在畫面左上角），人物沿用戰術模式的畫法
'use strict';

const AMBC_W = 340; // 畫面以這個寬度排版，實際寬度等比例縮放
const AMBC_CAR = 170; // 車廂俯視圖的高度
const AMBC_MON = 58; // 監視器的高度
const AMBC_ECG = 108; // 12 導程的高度
const AMBC_GAP = 3;
const AMBC_M = AMBC_W / 4.5; // 每公尺幾 px
/** 病人頭在這裡，身體往右 */
const AMBC_BED = { x: 1.62, y: 1.03, w: 2.02, h: 0.58 };
/** 十片電極貼在哪裡（公尺，相對於推床左上角）：胸前 V1～V6 由胸骨往病人左側（畫面上方）繞，再來是四肢四片 */
const AMBC_PADS = [[0.6, 0.33], [0.6, 0.25], [0.65, 0.21], [0.69, 0.16], [0.68, 0.11], [0.66, 0.06], [0.5, 0.47], [0.5, 0.11], [0.98, 0.4], [0.98, 0.19]]; // prettier-ignore

/** @param {CanvasRenderingContext2D} g */
function ambcPen(g) {
  const m = AMBC_M;
  return {
    g,
    /** 圓角方塊 */
    R(
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ w,
      /** @type {number} */ h,
      /** @type {string} */ c,
      r = 0,
    ) {
      g.fillStyle = c;
      if (!r) return g.fillRect(x * m, y * m, w * m, h * m);
      scRR(g, x * m, y * m, w * m, h * m, r * m);
      g.fill();
    },
    /** 字，size 為 px */
    T(
      /** @type {string} */ s,
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ size,
      /** @type {string} */ c,
    ) {
      g.fillStyle = c;
      g.font = '700 ' + size + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(s, x * m, y * m);
    },
    C(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {string} */ c) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x * m, y * m, r * m, 0, TAU);
      g.fill();
    },
    /** 曲線：起點、控制點、終點 */
    Q(/** @type {number[]} */ p, /** @type {string} */ c, /** @type {number} */ w) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(p[0] * m, p[1] * m);
      g.quadraticCurveTo(p[2] * m, p[3] * m, p[4] * m, p[5] * m);
      g.stroke();
    },
    /** 救護員或駕駛：面向 a */
    man(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {any} */ o) {
      g.save();
      g.translate(x * m, y * m);
      g.rotate(a);
      tacManBody(g, 0.235 * m, '#f3c43b', { role: 'ems', ...o });
      g.restore();
    },
  };
}

/** 車外的路面、車殼、駕駛座與車廂地板 @param {any} P @param {AmbcState} s @param {number} t */
function ambcShell(P, s, t) {
  P.R(0, 0, 4.5, 2.26, '#23272c');
  // 車道線：車頭朝左，路面往右退
  const off = s.drive ? (t * 2.6) % 1 : 0;
  for (let i = -1; i < 5; i++) for (const y of [0.05, 2.17]) P.R(i + off, y, 0.5, 0.035, 'rgba(236,236,228,.45)');
  P.R(0.1, 0.19, 4.3, 1.93, 'rgba(0,0,0,.35)', 0.22);
  P.R(0.07, 0.14, 4.32, 1.93, '#eef2f5', 0.22);
  P.R(0.9, 0.14, 3.3, 0.05, '#dc2626');
  P.R(0.9, 2.02, 3.3, 0.05, '#dc2626');
  // 駕駛座：擋風玻璃、儀表台、座椅；台灣靠右行駛，駕駛在車子左側（畫面下方）
  P.R(0.15, 0.3, 0.2, 1.61, '#7fb4cf', 0.08);
  P.R(0.34, 0.24, 0.62, 1.73, '#2f3740', 0.05);
  P.R(0.36, 0.26, 0.12, 1.69, '#1b2127');
  P.R(0.58, 0.4, 0.34, 0.46, '#475569', 0.06);
  P.R(0.58, 1.32, 0.34, 0.46, '#475569', 0.06);
  // 後車廂：地板與四面的櫃子
  P.R(1.03, 0.24, 3.24, 1.73, '#c9d3d9');
  for (let x = 1.2; x < 4.2; x += 0.24) P.R(x, 0.24, 0.012, 1.73, 'rgba(100,116,139,.2)');
  P.R(0.96, 0.24, 0.07, 1.73, '#94a3b8');
  // 側門踏板與右側的長椅
  P.R(1.12, 0.24, 0.5, 0.07, '#facc15');
  P.R(1.75, 0.26, 1.95, 0.33, '#33597d', 0.05);
  P.R(1.75, 0.26, 1.95, 0.09, '#27445f', 0.04);
  for (const x of [2.4, 3.05]) P.R(x, 0.28, 0.02, 0.3, '#27445f');
  // 頭端的座椅
  P.R(1.07, 1.08, 0.33, 0.48, '#33597d', 0.06);
  P.R(1.07, 1.08, 0.09, 0.48, '#27445f', 0.04);
}

/** 左側牆的設備：藥品櫃、監視器、視訊螢幕、氧氣與 5G 主機 @param {any} P @param {AmbcState} s @param {number} t */
function ambcWall(P, s, t) {
  const y = 1.69;
  P.R(1.05, y, 3.2, 0.28, '#aab7c1');
  // 藥品櫃：處置時打開一格
  P.R(1.08, y + 0.03, 0.62, 0.22, '#e2e8f0', 0.02);
  for (let i = 0; i < 3; i++) P.R(1.1 + i * 0.2, y + 0.05 - ((s.k === 'rx' || s.prep2) && i === 1 ? 0.07 : 0), 0.18, 0.18, i === 1 ? '#fca5a5' : '#cbd5e1', 0.02); // prettier-ignore
  P.T('藥品', 1.39, y + 0.14, 8, '#7f1d1d');
  // 監視器：螢幕朝向推床
  P.R(1.8, y - 0.03, 0.5, 0.28, '#334155', 0.03);
  P.R(1.83, y, 0.44, 0.16, '#07130d');
  const wave = ambcTrace(s);
  if (wave && s.i > 0) {
    // 小小一段 II 導程，跟下方監視器同一個心律
    const { g } = P,
      m = AMBC_M;
    g.strokeStyle = '#4ade80';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i <= 28; i++) g.lineTo((1.85 + i * 0.0143) * m, (y + 0.11 - wave(t + i * 0.05) * 0.08) * m);
    g.stroke();
  }
  P.R(1.85, y + 0.18, 0.06, 0.045, '#ef4444');
  // 視訊螢幕：線上醫療指導時才亮起小小的白袍醫師
  const doc = ambcDocOn(s) && s.g5;
  P.R(2.42, y - 0.03, 0.56, 0.28, '#1e293b', 0.03);
  P.R(2.45, y, 0.5, 0.22, doc ? '#1f6f78' : '#0b1220');
  if (doc) {
    P.C(2.7, y + 0.2, 0.1, '#f8fafc');
    P.C(2.7, y + 0.09, 0.06, '#3a2a26');
    P.C(2.7, y + 0.1, 0.045, '#f1c8a9');
    P.C(2.91, y + 0.035, 0.018, Math.sin(t * 4) > 0 ? '#ef4444' : '#7f1d1d');
  }
  // 氧氣與抽吸
  P.R(3.08, y + 0.03, 0.42, 0.2, '#16a34a', 0.08);
  P.R(3.46, y + 0.08, 0.08, 0.1, '#e5e7eb');
  P.T('O₂', 3.27, y + 0.135, 8, '#f0fdf4');
  // 通訊主機：燈號在上傳時快閃
  P.R(3.66, y + 0.02, 0.52, 0.22, '#0f172a', 0.03);
  P.T(s.g5 ? '5G' : '通訊', 3.85, y + 0.135, s.g5 ? 9 : 7.5, '#67e8f9');
  for (let i = 0; i < 3; i++) P.R(4.0 + i * 0.05, y + 0.08, 0.03, 0.09, Math.sin(t * (s.k === 'send' ? 16 : 5) + i * 2) > 0 ? '#22d3ee' : '#164e63'); // prettier-ignore
}

/** 12 導程的電極片與導線 @param {any} P @param {AmbcState} s @param {number} x 推床左緣 */
function ambcLeads(P, s, x) {
  const B = AMBC_BED;
  // 電極片與導線：一片一片貼上，線收到監視器
  const n = s.k === 'lead' ? Math.floor(s.p * 11) : 10;
  AMBC_PADS.slice(0, n).forEach(([a, b], i) => {
    const px = x + a,
      py = B.y + b;
    P.Q([px, py, px + 0.05, B.y + B.h + 0.06, 2.0 + i * 0.012, 1.68], 'rgba(51,65,85,.6)', 0.8);
    P.C(px, py, 0.026, '#f8fafc');
    P.C(px, py, 0.015, i < 6 ? '#ef4444' : '#22c55e');
  });
}

/** 推床與病人；dx 為還沒推進來的距離 @param {any} P @param {AmbcState} s @param {number} t @param {number} dx */
function ambcBed(P, s, t, dx) {
  const { g } = P,
    B = AMBC_BED,
    m = AMBC_M,
    x = B.x + dx;
  P.R(x + 0.03, B.y + 0.05, B.w, B.h, 'rgba(0,0,0,.25)', 0.08);
  P.R(x, B.y, B.w, B.h, '#f59e0b', 0.08);
  P.R(x + 0.04, B.y + 0.04, B.w - 0.08, B.h - 0.08, '#f8fafc', 0.06);
  // 清醒的病人採半坐臥：床頭抬高，靠背下緣有折線；急救與重大創傷放平
  if (s.ty !== 'ohca' && s.ty !== 'rosc' && s.ty !== 'trauma') {
    P.R(x + 0.04, B.y + 0.04, 0.8, B.h - 0.08, '#e2e8f0', 0.06);
    P.R(x + 0.83, B.y + 0.04, 0.02, B.h - 0.08, 'rgba(71,85,105,.5)');
  }
  P.R(x + 0.08, B.y + 0.12, 0.34, B.h - 0.24, '#ffffff', 0.06);
  if (s.ty === 'go') return ambcKit(P, s);
  const L = 0.83 * m;
  g.save();
  g.translate((x + 0.86) * m, (B.y + B.h / 2) * m);
  g.rotate(Math.PI);
  ambcPatient(g, s, t, L);
  g.restore();
  // 固定帶
  // 急救中與生產時不扣胸腹的帶子
  if (s.i > 0 || s.p > 0.6)
    for (const q of s.ty === 'birth' ? [] : s.ty === 'ohca' ? [1.55] : [1.02, 1.55])
      P.R(x + q, B.y - 0.01, 0.07, B.h + 0.02, '#1f2937');
  if (s.ty === 'acs') {
    if (s.i > 0) ambcLeads(P, s, x);
  } else ambcCare(P, s, t, x);
  if (s.i < 1) return;
  // 血氧低於 90% 才給氧：鼻導管接到牆上的氧氣
  if (s.o2) {
    P.R(x + 0.29, B.y + 0.22, 0.03, B.h - 0.44, '#38bdf8', 0.01);
    P.Q([x + 0.31, B.y + 0.36, 2.9, B.y + B.h - 0.1, 3.2, 1.72], 'rgba(56,189,248,.85)', 1.4);
  }
  // 指尖血氧
  P.Q([x + 1.0, B.y + 0.51, 2.5, 1.7, 2.2, 1.68], 'rgba(56,189,248,.8)', 1);
}

/** 心電圖由監視器跑到通訊主機，再往車外送 @param {any} P @param {AmbcState} s @param {number} t */
function ambcLink(P, s, t) {
  const { g } = P,
    m = AMBC_M,
    fast = s.k === 'send',
    n = fast ? 9 : 3;
  for (let i = 0; i < n; i++) {
    const q = (t * (fast ? 0.7 : 0.3) + i / n) % 1;
    P.C(2.3 + q * 1.36, 1.655, fast ? 0.022 : 0.014, fast ? '#22d3ee' : 'rgba(34,211,238,.6)');
  }
  g.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const q = (t * (fast ? 1.4 : 0.5) + i / 3) % 1;
    g.strokeStyle = 'rgba(103,232,249,' + ((1 - q) * (fast ? 0.95 : 0.45)).toFixed(2) + ')';
    g.beginPath();
    g.arc(4.2 * m, 1.8 * m, (0.05 + q * 0.3) * m, -0.8, 0.8);
    g.stroke();
  }
}

/** 車廂俯視圖 @param {CanvasRenderingContext2D} g @param {AmbcState} s @param {number} t */
function ambcCabin(g, s, t) {
  const P = ambcPen(g),
    m = AMBC_M,
    load = s.k === 'load',
    // 前半段把推床推進車廂，後半段扣固定帶
    dx = load ? 2.9 * (1 - gateEase(Math.min(1, s.p / 0.55))) : 0,
    open = s.k === 'wait' || load,
    sway = s.drive ? Math.sin(t * 2.3) * 0.9 : 0;
  g.save();
  g.beginPath();
  g.rect(0, 0, AMBC_W, AMBC_CAR);
  g.clip();
  g.save();
  g.translate(0, sway * 0.6);
  ambcShell(P, s, t);
  ambcWall(P, s, t);
  if (open) {
    // 後門打開
    P.R(4.26, 0.3, 0.14, 1.6, '#23272c');
    P.R(4.3, 0.1, 0.2, 0.07, '#cbd5e1');
    P.R(4.3, 2.04, 0.2, 0.07, '#cbd5e1');
  } else {
    P.R(4.27, 0.24, 0.07, 1.73, '#cbd5e1');
    P.R(4.27, 1.09, 0.07, 0.03, '#475569');
  }
  // 救護車沒有病人時推床在現場，車廂是空的
  if (s.k !== 'wait') ambcBed(P, s, t, dx);
  const emsR = s.als ? 'als' : '',
    down = Math.PI / 2,
    busy = s.k === 'lead' || s.k === 'rx',
    reach = Math.sin(t * 2.4) * 0.03;
  // 駕駛：行駛時才在座位上，手扶方向盤
  if (s.drive || s.k === 'go') {
    P.man(0.74, 1.55, Math.PI, { pose: 'hands', t });
    g.strokeStyle = '#0b0f13';
    g.lineWidth = 2.4;
    g.beginPath();
    g.ellipse(0.51 * m, 1.55 * m, 0.04 * m, 0.17 * m, 0, 0, TAU);
    g.stroke();
  }
  // 去程：副駕駛座也有人，後座的人在準備器材
  if (s.k === 'go') ambcGoCrew(P, s, t);
  /** 主要照顧病人的救護員：貼電極、給藥時俯身，其餘坐在長椅上 */
  let a = [2.5, 0.62];
  if (load) {
    a = [Math.min(4.05, 3.95 + dx), 1.3];
    if (s.ty !== 'acs' && s.p > 0.55) a = ambcCrew(P, s, t);
    else {
      if (s.p > 0.55) a = [2.72 + (1 - Math.min(1, (s.p - 0.55) / 0.15)) * 0.8, 0.68];
      P.man(a[0], a[1], s.p > 0.55 ? down : Math.PI, {
        emsR,
        pose: 'hands',
        t,
        step: s.p < 0.55 ? Math.sin(t * 7) : 0,
      });
    }
  } else if (s.ty !== 'acs' && s.i >= 0 && s.k !== 'go') a = ambcCrew(P, s, t);
  else if (s.k !== 'wait' && s.k !== 'go') {
    a = s.k === 'rx' ? [1.98, 0.76 + reach] : busy ? [2.27, 0.76 + reach] : [2.5, 0.58];
    P.man(a[0], a[1], down, { emsR, pose: busy ? 'assess' : 'hands', t });
    // 第二位在頭端：顧呼吸道，也負責聯絡醫院
    if (s.men > 1) P.man(1.34, 1.32, 0, { pose: s.k === 'call' ? 'hands' : '', t });
    if (s.k === 'rx' && s.rx.length) {
      // 藥遞到嘴邊
      const q = (t * 0.5) % 1;
      P.C(a[0] - 0.03, a[1] + 0.3 + q * 0.12, 0.028, '#fef2f2');
      P.C(a[0] - 0.03, a[1] + 0.3 + q * 0.12, 0.018, '#f43f5e');
    }
    if (!busy) {
      // 手上的平板：和醫院端看同一份資料
      P.R(a[0] - 0.12, a[1] + 0.2, 0.24, 0.17, '#0f172a', 0.02);
      P.R(a[0] - 0.1, a[1] + 0.22, 0.2, 0.13, s.i > 3 ? '#fecdd3' : '#0e7490');
    }
  }
  if (s.ty === 'acs' && s.i > 0) ambcLink(P, s, t);
  g.restore();
  const b = ambcTalk(s);
  if (b) {
    if (s.k === 'go') a = [1.38, 1.3];
    const at = b.who === 'pt' ? [AMBC_BED.x + 0.24, AMBC_BED.y + 0.12] : a;
    talkDraw(g, { x: at[0] * m, y: at[1] * m, s: b.s, a: Math.min(1, s.p * 12 + 0.2) }, AMBC_W, 10, 19, []);
  }
  if (s.k === 'wait') {
    P.R(1.75, 1.12, 2.0, 0.32, 'rgba(15,23,42,.78)', 0.06);
    P.T('推床在現場，組員還在病人身邊', 2.75, 1.285, 9.5, '#e2e8f0');
  }
  g.restore();
}

/** 整張畫面：車廂、監視器，最下面是 12 導程、CPR 紀錄或救護紀錄表 @param {HTMLCanvasElement} cv @param {AmbcState} s @param {number} t */
function ambcPaint(cv, s, t) {
  const g = cv.getContext('2d'),
    w = cv.clientWidth;
  if (!g || !w) return; // 分類收起來時不畫
  const h = AMBC_CAR + AMBC_MON + AMBC_ECG + AMBC_GAP * 2,
    k = (w / AMBC_W) * (window.devicePixelRatio || 1),
    pw = Math.round(AMBC_W * k),
    ph = Math.round(h * k);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  g.setTransform(k, 0, 0, k, 0, 0);
  g.fillStyle = '#12161c';
  g.fillRect(0, 0, AMBC_W, h);
  ambcCabin(g, s, t);
  ambcMonitor(g, s, t, AMBC_CAR + AMBC_GAP, AMBC_W, AMBC_MON);
  const low = s.ty === 'acs' ? ambcPaper : s.ty === 'ohca' ? ambcCprSheet : ambcForm;
  low(g, s, t, AMBC_CAR + AMBC_MON + AMBC_GAP * 2, AMBC_W, AMBC_ECG);
}
