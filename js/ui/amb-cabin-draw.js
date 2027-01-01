// 車內畫面的上半部：救護車俯視剖面，車頭朝左；後車廂的格局見 amb-cabin-room.js、處置與人員的位置見 amb-cabin-care.js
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

/** 12 導程的電極片與導線 @param {any} P @param {AmbcState} s @param {number} x 推床左緣 */
function ambcLeads(P, s, x) {
  const B = AMBC_BED,
    o = ambcMonAt(s);
  // 電極片與導線：一片一片貼上，線收到監視器
  const n = s.k === 'lead' ? Math.floor(s.p * 11) : 10;
  if (ambcCovered(s)) {
    // 女性與未成年：電極片貼在衣服底下，導線由領口與衣擺拉出來
    for (let i = 0; i < n; i++) {
      const neck = i % 2 === 0,
        k = (i >> 1) * 0.022,
        px = x + (neck ? 0.475 : 1.02),
        py = B.y + (neck ? 0.2 : 0.13) + k;
      P.Q([px, py, x + (neck ? 0.4 : 0.8), B.y - 0.1 + i * 0.012, o[0], o[1] + i * 0.012], 'rgba(51,65,85,.7)', 0.9);
      P.C(px, py, 0.012, i < 6 ? '#ef4444' : '#22c55e');
    }
    return;
  }
  AMBC_PADS.slice(0, n).forEach(([a, b], i) => {
    const px = x + a,
      py = B.y + b;
    P.Q([px, py, x + 0.42, B.y - 0.12 + i * 0.012, o[0], o[1] + i * 0.012], 'rgba(51,65,85,.6)', 0.8);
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
  ambcBedFrame(P, s, x);
  // 清醒的病人採半坐臥：床頭抬高，靠背下緣有折線；急救與重大創傷放平
  if (s.ty !== 'ohca' && s.ty !== 'rosc' && s.ty !== 'trauma') {
    P.R(x + 0.04, B.y + 0.04, 0.8, B.h - 0.08, '#e2e8f0', 0.06);
    P.R(x + 0.83, B.y + 0.04, 0.02, B.h - 0.08, 'rgba(71,85,105,.5)');
  }
  P.R(x + 0.08, B.y + 0.12, 0.34, B.h - 0.24, '#ffffff', 0.06);
  if (s.ty === 'go') return s.k === 'out' ? ambcOffGear(P, s) : ambcKit(P, s);
  const L = 0.83 * m;
  g.save();
  g.translate((x + 0.86) * m, (B.y + B.h / 2) * m);
  g.rotate(Math.PI);
  ambcPatient(g, s, t, L);
  g.restore();
  // 固定帶
  // 急救中與生產時不扣胸腹的帶子
  if (!s.pack && (s.i > 0 || s.p > 0.6))
    for (const q of s.ty === 'birth' ? [] : s.ty === 'ohca' ? [1.55] : [1.02, 1.55])
      P.R(x + q, B.y - 0.01, 0.07, B.h + 0.02, '#1f2937');
  if (s.ty === 'acs') {
    if (s.i > 0) ambcLeads(P, s, x);
  } else ambcCare(P, s, t, x);
  if (s.k === 'off') ambcOffGear(P, s);
  if (s.i < 1) return;
  // 血氧低於 90% 才給氧：鼻導管接到頭側的氧氣面板
  if (s.o2) {
    P.R(x + 0.29, B.y + 0.22, 0.03, B.h - 0.44, '#38bdf8', 0.01);
    const q = s.k === 'off' ? [x + 1.5, B.y + 0.46] : AMBC_O2;
    P.Q([x + 0.31, B.y + 0.36, x + 0.1, B.y + B.h + 0.04, q[0], q[1]], 'rgba(56,189,248,.85)', 1.4);
  }
  // 指尖血氧
  const o = ambcMonAt(s);
  P.Q([x + 1.0, B.y + 0.04, x + 0.5, B.y - 0.08, o[0], o[1]], 'rgba(56,189,248,.8)', 1);
}

/** 心電圖由監視器沿著器材櫃跑到 5G 主機，再往車外送 @param {any} P @param {AmbcState} s @param {number} t */
function ambcLink(P, s, t) {
  const { g } = P,
    m = AMBC_M,
    fast = s.k === 'send',
    n = fast ? 9 : 3;
  for (let i = 0; i < n; i++) {
    const q = (t * (fast ? 0.7 : 0.3) + i / n) % 1;
    // 先由頭側往櫃子走，再沿櫃子往車尾
    const d = q * 2.72,
      k = Math.min(1, d / 0.56);
    P.C(
      d < 0.56 ? 1.55 : 1.55 + d - 0.56,
      1.1 + k * 0.555,
      fast ? 0.022 : 0.014,
      fast ? '#22d3ee' : 'rgba(34,211,238,.6)',
    );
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
    off = ambcLeaving(s),
    dx = load ? 2.9 * (1 - gateEase(Math.min(1, s.p / 0.55))) : ambcSlide(s),
    open = s.k === 'wait' || load || (off && s.p > 0.2),
    sway = s.drive ? Math.sin(t * 2.3) * 0.9 : 0;
  g.save();
  g.beginPath();
  g.rect(0, 0, AMBC_W, AMBC_CAR);
  g.clip();
  g.save();
  g.translate(0, sway * 0.6);
  ambcShell(P, s, t);
  ambcRack(P, s, t);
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
  if (s.k !== 'wait' && !(off && s.p >= AMBC_SLIDE[1])) ambcBed(P, s, t, dx);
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
  ambcRiders(P, s, t);
  /** 主要照顧病人的救護員：貼電極、給藥時俯身，其餘坐在中間的座椅 */
  let a = [2.5, 0.55];
  if (off) ambcOffCrew(P, s, t);
  else if (load) {
    a = [Math.min(4.05, 3.95 + dx), 1.3];
    if (s.ty !== 'acs' && s.p > 0.55) a = ambcCrew(P, s, t);
    else {
      if (s.p > 0.55) a = [2.5 + (1 - Math.min(1, (s.p - 0.55) / 0.15)) * 0.8, 0.62];
      P.man(a[0], a[1], s.p > 0.55 ? down : Math.PI, {
        emsR,
        pose: 'hands',
        t,
        step: s.p < 0.55 ? Math.sin(t * 7) : 0,
      });
    }
  } else if (s.ty !== 'acs' && s.i >= 0 && s.k !== 'go') a = ambcCrew(P, s, t);
  else if (s.k !== 'wait' && s.k !== 'go') {
    a = s.k === 'rx' ? [2.3, 0.72 + reach] : busy ? [2.38, 0.74 + reach] : [2.5, 0.55];
    P.man(a[0], a[1], down, { emsR, pose: busy ? 'assess' : 'hands', t });
    // 第二位坐最前面的座椅：看監視器，也負責聯絡醫院
    if (s.men > 1) P.man(AMBC_SEAT[0][0] - 0.06, AMBC_SEAT[0][1], down, { pose: s.k === 'call' ? 'hands' : '', t });
    if (s.k === 'rx' && s.rx.length) {
      // 藥遞到嘴邊
      const q = (t * 0.5) % 1,
        mx = a[0] - 0.05 - q * 0.3,
        my = a[1] + 0.3 + q * 0.2;
      P.C(mx, my, 0.028, '#fef2f2');
      P.C(mx, my, 0.018, '#f43f5e');
    }
    if (!busy) {
      // 手上的平板：和醫院端看同一份資料
      P.R(a[0] - 0.12, a[1] + 0.2, 0.24, 0.17, '#0f172a', 0.02);
      P.R(a[0] - 0.1, a[1] + 0.22, 0.2, 0.13, s.i > 3 ? '#fecdd3' : '#0e7490');
    }
  }
  if (s.ty === 'acs' && s.i > 0 && !off) ambcLink(P, s, t);
  g.restore();
  const b = ambcTalk(s);
  if (b) {
    if (s.k === 'go') a = [2.1, 0.7];
    const at = b.who === 'pt' ? [AMBC_BED.x + 0.24, AMBC_BED.y + 0.12] : b.who === 'kin' ? ambcKinAt(s) : a;
    talkDraw(g, { x: at[0] * m, y: at[1] * m, s: b.s, a: Math.min(1, s.p * 12 + 0.2) }, AMBC_W, 10, 19, []);
  }
  if (off && s.p >= AMBC_SLIDE[1]) {
    P.R(1.75, 1.12, 2.0, 0.32, 'rgba(15,23,42,.78)', 0.06);
    P.T(s.k === 'off' ? '病人已推進急診' : '組員帶推床進現場', 2.75, 1.285, 9.5, '#e2e8f0');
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
