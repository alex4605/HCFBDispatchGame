// 車內畫面最下面那一格：OHCA 的壓胸紀錄，以及其他個案的救護紀錄表
'use strict';

/** 標題列 @param {CanvasRenderingContext2D} g @param {number} y @param {number} w @param {string} a @param {string} b @param {string} c */
function ambcSheetHead(g, y, w, a, b, c) {
  g.fillStyle = c;
  g.fillRect(0, y, w, 15);
  g.font = '700 9px ' + FONT;
  g.textBaseline = 'middle';
  g.fillStyle = '#f8fafc';
  g.textAlign = 'left';
  g.fillText(a, 6, y + 8);
  g.textAlign = 'right';
  g.fillText(b, w - 6, y + 8);
  g.textAlign = 'left';
}

/** 壓胸紀錄：每一下的深度、停下來的空檔、電擊與給藥 @param {CanvasRenderingContext2D} g @param {AmbcState} s @param {number} t @param {number} y @param {number} w @param {number} h */
function ambcCprSheet(g, s, t, y, w, h) {
  g.fillStyle = '#0f172a';
  g.fillRect(0, y, w, h);
  ambcSheetHead(g, y, w, 'CPR 紀錄', AMBC_RHY[s.rhy] + (s.shk ? '（可電擊）' : '（不電擊）'), '#7f1d1d');
  const top = y + 21,
    H = 48,
    on = ambcPressing(s);
  // 目標深度 5 到 6 公分的範圍
  g.fillStyle = 'rgba(74,222,128,.16)';
  g.fillRect(0, top + H * 0.72, w, H * 0.2);
  g.fillStyle = '#86efac';
  g.font = '600 8px ' + FONT;
  g.fillText('5～6 公分', 6, top + H * 0.82);
  const f = 110 / 60;
  for (let x = w - 6, n = Math.floor(t * f); x > 50; n--) {
    x = w - 6 - (t * f - n) * 9;
    if (x <= 50) break;
    // 最近幾下跟著現在有沒有在壓；其餘照每一下的固定深度
    const gap = !on && x > w - 60,
      d = gap ? 0 : 0.76 + 0.12 * hsh(Math.abs(n) % 997, 71);
    g.fillStyle = gap ? '#475569' : '#4ade80';
    g.fillRect(x, top, 4, Math.max(2, H * d));
  }
  const zap = ambcZap(s);
  if (zap) {
    g.fillStyle = 'rgba(250,204,21,' + (zap * 0.7).toFixed(2) + ')';
    g.fillRect(0, y + 15, w, h - 15);
  }
  g.font = '700 10px ' + FONT;
  g.fillStyle = on ? '#facc15' : '#f87171';
  g.fillText(on ? (s.lucas ? '機器壓胸 110 下／分' : '壓胸 110 下／分') : '壓胸暫停', 6, y + h - 28);
  g.fillStyle = '#e2e8f0';
  g.textAlign = 'right';
  g.fillText('電擊 ' + s.shocks + ' 次', w - 6, y + h - 28);
  g.textAlign = 'left';
  const rx = ambcDone(s, 'rx') > 0 ? s.rx.join('、') : '尚未給藥';
  g.font = '600 9.5px ' + FONT;
  g.fillStyle = '#cbd5e1';
  g.fillText('處置　' + rx, 6, y + h - 11, w - 12);
}

/** 救護紀錄表：做到那一步，那一列才寫上去 @param {CanvasRenderingContext2D} g @param {AmbcState} s @param {number} t @param {number} y @param {number} w @param {number} h */
function ambcForm(g, s, t, y, w, h) {
  const go = s.ty === 'go',
    rows = ambcRows(s),
    rh = 13;
  g.fillStyle = '#fdfbf3';
  g.fillRect(0, y, w, h);
  const n = rows.filter((r, i) => (go ? s.p * (rows.length + 1) >= i + 1 : ambcDone(s, r[2]) >= 1)).length;
  ambcSheetHead(g, y, w, go ? (s.prep2 ? '到場前準備' : '派遣資料') : '救護紀錄表', rows.length > 1 ? n + ' / ' + rows.length : '', '#334155'); // prettier-ignore
  rows.forEach(([a, b, k], i) => {
    const y0 = y + 17 + i * rh,
      q = !go ? ambcDone(s, k) : s.prep2 ? Math.max(0, Math.min(1, s.p * (rows.length + 1) - i)) : 1;
    g.fillStyle = 'rgba(51,65,85,.18)';
    g.fillRect(6, y0 + rh - 0.5, w - 12, 0.7);
    g.strokeStyle = '#64748b';
    g.lineWidth = 0.9;
    g.strokeRect(7, y0 + 2.5, 7.5, 7.5);
    g.font = '700 9.5px ' + FONT;
    g.fillStyle = '#475569';
    g.fillText(a, 20, y0 + 7);
    if (q >= 1) {
      g.strokeStyle = '#15803d';
      g.lineWidth = 1.7;
      g.beginPath();
      g.moveTo(8.5, y0 + 6.5);
      g.lineTo(10.6, y0 + 8.8);
      g.lineTo(14.5, y0 + 3.2);
      g.stroke();
    }
    if (q <= 0) return;
    // 一個字一個字寫上去，後面跟著筆尖
    const txt = b.slice(0, Math.ceil(b.length * Math.min(1, q * 1.6)));
    g.font = '600 9.5px ' + FONT;
    g.fillStyle = '#1e3a8a';
    g.fillText(txt, 76, y0 + 7, w - 84);
    if (q < 0.62 && Math.sin(t * 9) > -0.3) g.fillRect(78 + Math.min(w - 90, g.measureText(txt).width), y0 + 2, 1.2, 9);
  });
}
