// 車內畫面的下半部：生理監視器（II 導程、血氧波形與數字）與 12 導程心電圖紙
// 波形由每個導程的 P、QRS、ST、T 高度算出來，只供顯示
'use strict';

/** 各導程的正常波形：[P, r, s, T]，單位 mV；s 為向下 @type {Record<string, [number, number, number, number]>} */
const AMBC_WAVE = {
  I: [0.1, 0.6, 0.1, 0.2],
  II: [0.14, 0.9, 0.12, 0.26],
  III: [0.07, 0.42, 0.14, 0.12],
  aVR: [-0.1, -0.72, 0, -0.2],
  aVL: [0.05, 0.34, 0.12, 0.1],
  aVF: [0.1, 0.62, 0.12, 0.18],
  V1: [0.06, 0.2, 0.75, 0.06],
  V2: [0.08, 0.34, 0.95, 0.3],
  V3: [0.08, 0.6, 0.65, 0.34],
  V4: [0.09, 0.95, 0.35, 0.34],
  V5: [0.09, 0.95, 0.15, 0.28],
  V6: [0.09, 0.78, 0.06, 0.22],
};

/** 一次心跳裡第 a 秒的電位（mV） @param {string} L @param {number} st 1 上升、-1 下降 @param {number} a @param {number} rr 心跳間隔（秒） */
function ambcVolt(L, st, a, rr) {
  const [p, r, s, tw] = AMBC_WAVE[L],
    // 心跳快時 T 波跟著往前收
    k = Math.min(1, rr / 0.75),
    b = (/** @type {number} */ c, /** @type {number} */ w) => Math.exp(-(((a - c) / w) ** 2)),
    up = (/** @type {number} */ x) => 1 / (1 + Math.exp(-x)),
    t0 = 0.18 + 0.24 * k,
    lift = st > 0 ? 0.32 : st < 0 ? -0.2 : 0;
  return (
    p * b(0.05, 0.022) +
    r * b(0.16, 0.013) -
    s * b(0.19, 0.013) +
    lift * up((a - 0.2) / 0.006) * up((t0 + 0.03 - a) / 0.02) +
    (tw + (st > 0 ? 0.16 : 0)) * (st < 0 ? 0.5 : 1) * b(t0, 0.05 * k + 0.012)
  );
}

/** OHCA 心律的名稱 @type {Record<string, string>} */
const AMBC_RHY = { vf: 'VF 心室顫動', pvt: 'pVT 無脈性心室頻脈', pea: 'PEA 無脈性電氣活動', asystole: '心搏停止' };
/** 壓胸現在有沒有在動：分析與放電時停下來 @param {AmbcState} s */
const ambcPressing = (s) =>
  s.ty === 'ohca' && !(s.k === 'check' && s.p > 0.25 && s.p < 0.8) && !(s.k === 'shock' && s.p < 0.55);
/** 放電的瞬間 0～1 @param {AmbcState} s */
const ambcZap = (s) => (s.k === 'shock' && s.p >= 0.42 && s.p < 0.52 ? 1 - (s.p - 0.42) / 0.1 : 0);

/** 監視器 II 導程的波形函數（時間 → mV）；沒有可畫的心律時是 null @param {AmbcState} s @returns {((a: number) => number) | null} */
function ambcTrace(s) {
  if (s.ty === 'ohca') {
    const cpr = ambcPressing(s) ? 0.55 : 0,
      zap = ambcZap(s);
    return (a) => {
      // 壓胸的干擾蓋在原本的心律上，每分鐘約 110 下
      const art = cpr * Math.sin(a * 11.5) + zap * 1.4 * Math.sin(a * 60);
      if (s.rhy === 'vf') return art + 0.32 * Math.sin(a * 31) * Math.sin(a * 2.3 + 1) + 0.24 * Math.sin(a * 23 + 2) + 0.12 * Math.sin(a * 47); // prettier-ignore
      if (s.rhy === 'pvt') return art + 0.62 * Math.sin(a * 19.9) + 0.14 * Math.sin(a * 39.8 + 1);
      if (s.rhy === 'pea') return art + ambcVolt('II', 0, ((a % 1.5) + 1.5) % 1.5, 1.5) * 0.7;
      return art + 0.03 * Math.sin(a * 1.7);
    };
  }
  if (!s.vs || !s.vs.hr) return null;
  const rr = 60 / s.vs.hr,
    st = s.st[0].includes('II') ? 1 : s.st[1].includes('II') ? -1 : 0;
  return (a) => ambcVolt('II', st, ((a % rr) + rr) % rr, rr);
}

/** 監視器：左邊兩條往右掃的波形，右邊數字 @param {CanvasRenderingContext2D} g @param {AmbcState} s @param {number} t @param {number} y @param {number} w @param {number} h */
function ambcMonitor(g, s, t, y, w, h) {
  const v = s.vs,
    tw = w - 116;
  g.fillStyle = '#0a0f14';
  g.fillRect(0, y, w, h);
  const T = (/** @type {string} */ x, /** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ z, /** @type {string} */ c, wt = 700) => { g.fillStyle = c; g.font = wt + ' ' + z + 'px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(x, px, py); }; // prettier-ignore
  T('II', 5, y + 8, 8, '#4ade80');
  T('SpO₂', 5, y + h * 0.58, 8, '#38bdf8');
  const wave = s.i > 0 ? ambcTrace(s) : null;
  if (wave) {
    const rr = v && v.hr ? 60 / v.hr : 1,
      sec = 4,
      pen = ((t / sec) % 1) * tw,
      cpr = s.ty === 'ohca';
    /** @type {[string, number, number, (a: number) => number][]} */
    const tr = [
      ['#4ade80', y + h * (cpr ? 0.32 : 0.42), h * 0.27, wave],
      // 急救中沒有脈搏，血氧只剩壓胸的小波
      ['#38bdf8', y + h * 0.93, h * 0.2, (a) => { if (cpr) return ambcPressing(s) ? 0.25 + 0.22 * Math.sin(a * 11.5) : 0.03; const q = (((a % rr) + rr) % rr) / rr; return Math.exp(-(((q - 0.3) / 0.13) ** 2)) + 0.36 * Math.exp(-(((q - 0.6) / 0.13) ** 2)); }], // prettier-ignore
    ];
    for (const [c, y0, k, fn] of tr) {
      g.strokeStyle = c;
      g.lineWidth = 1.3;
      g.lineJoin = 'round';
      g.beginPath();
      let on = false;
      for (let x = 16; x <= tw; x += 0.75) {
        const ago = ((((pen - x) % tw) + tw) % tw) / tw;
        // 掃描線前方留一小段空白
        if (ago > 0.95) {
          on = false;
          continue;
        }
        const at = t - ago * sec,
          py = y0 - fn(at) * k;
        if (on) g.lineTo(x, py);
        else g.moveTo(x, py);
        on = true;
      }
      g.stroke();
    }
  }
  // 還沒接上，或沒有回報數字：不畫波形，也不透露
  if (!wave) T(s.i > 0 ? (s.g5 ? '等待第一組量測' : '數字由車上救護員掌握，沒有回傳') : s.k === 'go' ? '監視器待機' : '病人上車後接上監視器', 28, y + h * 0.33, 10, '#94a3b8', 600); // prettier-ignore
  const x = w - 110;
  g.fillStyle = 'rgba(148,163,184,.25)';
  g.fillRect(x - 5, y + 4, 1, h - 8);
  const cell = (/** @type {string} */ n, /** @type {any} */ z, /** @type {number} */ i, /** @type {string} */ c) => {
    const cx = x + (i % 2) * 48,
      cy = y + 4 + (i >> 1) * (h / 2);
    T(n, cx, cy + 4, 7.5, c, 600);
    T(z || '—', cx, cy + 16.5, i === 1 ? 14 : 16, c);
  };
  if (s.ty === 'ohca') {
    const on = s.i >= 0 && ambcPressing(s);
    cell('HR', '—', 0, '#4ade80');
    cell('NIBP', '測不到', 1, '#f8fafc');
    cell('壓胸／分', on ? '110' : '停', 2, on ? '#facc15' : '#f87171');
    cell('電擊', s.shocks + ' 次', 3, '#fb923c');
    return;
  }
  const n = s.i > 0 ? v : null;
  cell('HR', n && String(n.hr || ''), 0, '#4ade80');
  cell('NIBP', n && n.bp, 1, '#f8fafc');
  cell('SpO₂', n && n.sp ? n.sp + '%' : '', 2, '#38bdf8');
  if (n && n.etco2) cell('ETCO₂', String(n.etco2), 3, '#facc15');
  else cell('體溫', n && String(n.bt || ''), 3, '#facc15');
}

/** 12 導程現在的狀態文字 @param {AmbcState} s */
const ambcPaperTxt = (s) =>
  s.i < 1
    ? '等待病人上車'
    : s.k === 'lead'
      ? '貼電極中 ' + Math.min(10, Math.floor(s.p * 11)) + ' / 10'
      : s.k === 'acq'
        ? '擷取中 ' + Math.round(s.p * 100) + '%'
        : s.k === 'send'
          ? '上傳中 ' + Math.round(s.p * 100) + '%'
          : s.k === 'read' && s.p < 0.4
            ? (s.tele ? '醫師群組' : '現場') + '判讀中'
            : '判讀完成';

/** 12 導程心電圖紙：擷取時由左往右印出來，判讀後標出 ST 段有變化的導程 @param {CanvasRenderingContext2D} g @param {AmbcState} s @param {number} t @param {number} y @param {number} w @param {number} h */
function ambcPaper(g, s, t, y, w, h) {
  const top = 15,
    cw = w / 4,
    ch = (h - top) / 3,
    // 印到哪裡：擷取這一步走完整張
    done = s.i > 2 ? 1 : s.k === 'acq' ? s.p : 0,
    seen = s.i > 4 || (s.k === 'read' && s.p >= 0.4),
    rr = s.vs && s.vs.hr ? 60 / s.vs.hr : 0.8;
  g.fillStyle = '#fff5f5';
  g.fillRect(0, y, w, h);
  // 方格紙：每 5 小格一條較深的線
  for (const [d, c] of /** @type {[number, string][]} */ ([
    [4, 'rgba(244,114,128,.16)'],
    [20, 'rgba(244,114,128,.36)'],
  ])) {
    // prettier-ignore
    g.fillStyle = c;
    for (let x = 0; x < w; x += d) g.fillRect(x, y + top, 0.6, h - top);
    for (let q = y + top; q < y + h; q += d) g.fillRect(0, q, w, 0.6);
  }
  g.fillStyle = '#7f1d2d';
  g.fillRect(0, y, w, top);
  g.font = '700 9px ' + FONT;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = '#ffe4e6';
  g.fillText('12 導程心電圖', 6, y + top / 2 + 0.5);
  g.textAlign = 'right';
  g.fillText(ambcPaperTxt(s), w - 6, y + top / 2 + 0.5);
  g.save();
  g.beginPath();
  g.rect(0, y + top, w, h - top);
  g.clip();
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) {
      const L = EMS_LEADS[r][c],
        x0 = c * cw,
        y0 = y + top + r * ch,
        st = s.st[0].includes(L) ? 1 : s.st[1].includes(L) ? -1 : 0,
        mark = seen && st;
      if (mark) {
        g.fillStyle = st > 0 ? 'rgba(239,68,68,.2)' : 'rgba(59,130,246,.18)';
        g.fillRect(x0 + 1, y0 + 1, cw - 2, ch - 2);
      }
      g.strokeStyle = mark ? (st > 0 ? '#b91c1c' : '#1d4ed8') : '#1f2937';
      g.lineWidth = mark ? 1.4 : 1.1;
      g.lineJoin = 'round';
      g.beginPath();
      const n = Math.min(cw, done * w - x0),
        // 第一拍前面留一點基線；四欄接續同一段時間
        sec = 1.7;
      for (let x = 0; x <= n; x += 0.6) {
        const a = ((x0 + x) / cw) * sec,
          py = y0 + ch * 0.66 - ambcVolt(L, st, a % rr, rr) * ch * 0.4;
        if (x) g.lineTo(x0 + x, py);
        else g.moveTo(x0, py);
      }
      if (n > 0) g.stroke();
      g.fillStyle = mark ? (st > 0 ? '#b91c1c' : '#1d4ed8') : '#475569';
      g.font = '700 8px ' + FONT;
      g.textAlign = 'left';
      // 右心室梗塞加做右側導程，V4 的位置換成 V4R
      const nm = (s.st === EMS_DX_LEADS.stemiRv && L === 'V4' ? 'V4R' : L) + (mark ? (st > 0 ? ' ↑' : ' ↓') : '');
      g.lineWidth = 2.5;
      g.strokeStyle = '#fff5f5';
      g.strokeText(nm, x0 + 3, y0 + 6);
      g.fillText(nm, x0 + 3, y0 + 6);
    }
  if (s.k === 'acq') {
    g.fillStyle = 'rgba(190,18,60,.75)';
    g.fillRect(done * w, y + top, 1.4, h - top);
  }
  if (s.k === 'read' && !seen) {
    // 逐格看：框線依序移動
    const i = Math.min(11, Math.floor((s.p / 0.4) * 12));
    g.strokeStyle = '#0f766e';
    g.lineWidth = 2;
    g.strokeRect((i % 4) * cw + 1.5, y + top + (i >> 2) * ch + 1.5, cw - 3, ch - 3);
  }
  g.restore();
}
