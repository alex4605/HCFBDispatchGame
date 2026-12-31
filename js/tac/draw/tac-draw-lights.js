// 戰術指揮繪製：警示燈號（時鐘、閃燈序列、燈條與車側燈）、雲梯伸展輔助
'use strict';
// 警示燈時鐘（秒，現實時間）：戰術畫面慢放（1:2～1:10）時燈號仍維持實車節奏
function tacLightClock() {
  return typeof performance !== 'undefined' ? performance.now() / 1000 : 0;
}
// 車頂燈條閃爍序列：回傳每側各段（由內往外）亮滅、顏色與救護車車前燈狀態；t 為秒
// 記法「左/右」：左側由外往內、右側由內往外讀（與從車後看燈條一致），閃＝亮、暗＝滅
// 救護車（左右對稱）
//   Lv.1：暗閃/閃暗 ↔ 閃暗/暗閃（內外段交替），車前 閃/閃 ↔ 暗/暗
//   Lv.2：閃閃/暗暗 ↔ 暗暗/閃閃（左右交替），車前 閃/閃 ↔ 暗/暗
//   Lv.3：閃閃/閃閃＋車前暗/暗 ↔ 暗暗/暗暗＋車前閃/閃
// 消防車（三段燈條）
//   Lv.1：閃閃閃/暗暗暗（閃三次）↔ 暗暗暗/閃閃閃（閃三次）
//   Lv.2：暗暗閃/閃暗暗 → 暗閃暗/暗閃暗 → 閃暗暗/暗暗閃（重複兩次）→ 閃閃閃/閃閃閃（閃四次），一輪約 2 秒
//   Lv.3：閃閃暗/暗閃閃（閃三次）↔ 暗暗閃/閃暗暗（閃三次）
// 升級爆閃燈：序列照舊，燈條加入白光（救護車外段、消防車中段改白色 LED），亮度與光暈提高
/** 「暗暗閃/閃暗暗」→ { L, R }（各側由內往外） @param {string} s */
function tacLightFrame(s) {
  const [a, b] = s.split('/');
  return { L: [...a].reverse().map((c) => c === '閃'), R: [...b].map((c) => c === '閃') };
}
/**
 * 序列表：[記法, 秒數, 次數]；次數 > 1 表示「亮 秒數、滅 秒數」閃 N 次
 * @type {Record<string, [string, number, number][]>}
 */
const TAC_LIGHT_SEQ = {
  fire1: [
    ['閃閃閃/暗暗暗', 0.07, 3],
    ['暗暗暗/閃閃閃', 0.07, 3],
  ],
  fire2: [
    ['暗暗閃/閃暗暗', 0.22, 1],
    ['暗閃暗/暗閃暗', 0.22, 1],
    ['閃暗暗/暗暗閃', 0.22, 1],
    ['暗暗閃/閃暗暗', 0.22, 1],
    ['暗閃暗/暗閃暗', 0.22, 1],
    ['閃暗暗/暗暗閃', 0.22, 1],
    ['閃閃閃/閃閃閃', 0.085, 4],
  ],
  fire3: [
    ['閃閃暗/暗閃閃', 0.07, 3],
    ['暗暗閃/閃暗暗', 0.07, 3],
  ],
  // 改裝廠「閃燈模式」：棋盤交替、單向追逐、對角交替、方向導引（記法為燈條由左至右的實際位置）
  checker: [
    ['閃暗閃/暗閃暗', 0.08, 2],
    ['暗閃暗/閃暗閃', 0.08, 2],
  ],
  chase: [
    ['閃暗暗/暗暗暗', 0.07, 1],
    ['暗閃暗/暗暗暗', 0.07, 1],
    ['暗暗閃/暗暗暗', 0.07, 1],
    ['暗暗暗/閃暗暗', 0.07, 1],
    ['暗暗暗/暗閃暗', 0.07, 1],
    ['暗暗暗/暗暗閃', 0.07, 1],
    ['閃閃閃/閃閃閃', 0.08, 2],
  ],
  diag: [
    ['閃暗暗/閃暗暗', 0.07, 3],
    ['暗暗閃/暗暗閃', 0.07, 3],
  ],
  // 方向導引：由右往左逐格點亮成箭頭（台灣靠右停車作業，引導車流由左側繞過），全亮後熄一拍
  guide: [
    ['暗暗暗/暗暗閃', 0.11, 1],
    ['暗暗暗/暗閃閃', 0.11, 1],
    ['暗暗暗/閃閃閃', 0.11, 1],
    ['暗暗閃/閃閃閃', 0.11, 1],
    ['暗閃閃/閃閃閃', 0.11, 1],
    ['閃閃閃/閃閃閃', 0.2, 1],
    ['暗暗暗/暗暗暗', 0.2, 1],
  ],
};
/**
 * 車輛目前的閃燈模式：改裝廠設定（checker／chase／diag／guide）；
 * 停車作業時，爆閃燈或設為方向導引的車輛自動切為方向導引；其餘回傳空字串（依警戒等級）
 * @param {any} u
 */
function vehFlashMode(u) {
  const b = u && u.cfg && u.cfg.body;
  const m = (b && b.flash) || 'auto';
  const strobe = !!((u && u.vstats && u.vstats.strobe) || (b && b.light === 'strobe'));
  if (u && u.st === 'work' && (m === 'guide' || strobe)) return 'guide';
  return m === 'checker' || m === 'chase' || m === 'diag' ? m : '';
}
/** 依序列表取出 t 秒時的燈號 @param {[string, number, number][]} seq @param {number} t */
function tacLightSeqAt(seq, t) {
  let C = 0;
  for (const st of seq) C += st[2] > 1 ? st[1] * 2 * st[2] : st[1];
  let q = t - Math.floor(t / C) * C;
  for (const st of seq) {
    const d = st[2] > 1 ? st[1] * 2 * st[2] : st[1];
    if (q < d) {
      const f = tacLightFrame(st[0]);
      if (st[2] > 1 && Math.floor(q / st[1]) % 2 === 1) return { L: f.L.map(() => false), R: f.R.map(() => false) };
      return f;
    }
    q -= d;
  }
  return tacLightFrame(seq[0][0]);
}
/**
 * @param {boolean} ems @param {number} lv @param {boolean} strobe @param {number} t
 * @param {string} [mode] 閃燈模式（vehFlashMode）；空字串＝依警戒等級
 */
function tacLightPat(ems, lv, strobe, t, mode) {
  const R = '#ff2d26',
    Wc = '#ffffff',
    all = (n, v) => Array(n).fill(!!v);
  const L = Math.max(1, lv);
  if (mode && TAC_LIGHT_SEQ[mode]) {
    const f = tacLightSeqAt(TAC_LIGHT_SEQ[mode], t);
    // 救護車兩段燈條：取內、外兩段
    if (ems)
      return {
        n: 2,
        L: [f.L[0], f.L[2]],
        R: [f.R[0], f.R[2]],
        col: strobe ? [R, Wc] : [R, R],
        front: f.L[0] || f.R[0],
        core: true,
      };
    return { n: 3, L: f.L, R: f.R, col: strobe ? [R, Wc, R] : [R, R, R], core: true };
  }
  if (ems) {
    // 救護車：爆閃時外段改白色 LED，序列不變
    const col = strobe ? [R, Wc] : [R, R];
    const on = (t * 2.6) % 1 < 0.5;
    if (L <= 1) return { n: 2, L: [on, !on], R: [on, !on], col, front: on, core: strobe };
    if (L === 2) return { n: 2, L: all(2, on), R: all(2, !on), col, front: on, core: true };
    return { n: 2, L: all(2, on), R: all(2, on), col, front: !on, core: true };
  }
  const f = tacLightSeqAt(TAC_LIGHT_SEQ['fire' + Math.min(3, L)], t);
  return { n: 3, L: f.L, R: f.R, col: strobe ? [R, Wc, R] : [R, R, R], core: L >= 2 || strobe };
}
// 依 tacLightPat 繪製車頂燈條（傳統：深色燈座；爆閃：薄型透明燈罩）＋路面光暈
function tacLightBar(g, bx, bw, hw, W, lp, off, strobe, lv) {
  const bc = bx + bw / 2;
  if (strobe) {
    g.fillStyle = 'rgba(226,232,240,.9)';
    scRR(g, bx - 0.45, -hw * 0.88, bw + 0.9, hw * 1.76, bw * 0.4);
    g.fill();
    g.fillStyle = '#0f172a';
    g.fillRect(bx, -hw * 0.84, bw, hw * 1.68);
  } else {
    g.fillStyle = '#1f2937';
    scRR(g, bx - 0.5, -hw * 0.8, bw + 1, hw * 1.6, Math.min(1.2, bw * 0.3));
    g.fill();
    g.strokeStyle = 'rgba(226,232,240,.55)';
    g.lineWidth = 0.5;
    g.stroke();
  }
  const sh = (hw * 0.7) / lp.n;
  let nL = 0,
    nR = 0,
    wh = false;
  for (const sy of [-1, 1])
    for (let k = 0; k < lp.n; k++) {
      const lit = !off && (sy < 0 ? lp.L[k] : lp.R[k]),
        col = lp.col[k],
        y0 = sy < 0 ? -hw * 0.06 - (k + 1) * sh : hw * 0.06 + k * sh;
      if (lit) {
        if (sy < 0) nL++;
        else nR++;
        if (col === '#ffffff') wh = true;
      }
      g.fillStyle = lit ? col : col === '#ffffff' ? '#64748b' : '#7a1919';
      g.fillRect(bx + 0.2, y0 + 0.25, bw - 0.4, sh - 0.5);
      if (lit && (lp.core || lv >= 2)) {
        g.fillStyle = 'rgba(255,235,230,.85)';
        g.fillRect(bx + bw * 0.28, y0 + sh * 0.28, bw * 0.44, sh * 0.44);
      }
    }
  if (off || nL + nR === 0) return;
  const gy = nL && nR ? 0 : nL ? -hw * 0.45 : hw * 0.45,
    rad = W * (strobe ? 1.3 : 0.9) * (nL && nR ? 1.2 : 1),
    a = strobe ? 0.4 : 0.26;
  const gl = g.createRadialGradient(bc, gy, 0, bc, gy, rad);
  gl.addColorStop(0, 'rgba(255,40,36,' + a + ')');
  gl.addColorStop(1, 'rgba(255,40,36,0)');
  g.fillStyle = gl;
  g.beginPath();
  g.arc(bc, gy, rad, 0, TAU);
  g.fill();
  if (wh) {
    const gw = g.createRadialGradient(bc, 0, 0, bc, 0, W * 0.8);
    gw.addColorStop(0, 'rgba(255,255,255,.3)');
    gw.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gw;
    g.beginPath();
    g.arc(bc, 0, W * 0.8, 0, TAU);
    g.fill();
  }
}
// 車側警示燈：xs 為沿車身的位置，並在路面投出光暈
// col2=null：消防／救護傳統燈具，僅紅色明暗交替；hi=true：高亮度 LED 爆閃（紅／col2 雙連閃交替＋白色光芯）；
// 其他（警車）：紅色與 col2 交替
/** 第 i 組、某一側的車側燈在一輪中的位置（0–1） @param {boolean} sync 左右同步 */
const tacSidePh = (ph, i, sy, sync) => (ph + i * 0.5 + (sy > 0 && !sync ? 0.25 : 0)) % 1;
/** 車側燈此刻的顏色，熄滅時為空字串 @param {number} p @param {string | null} col2 @param {boolean} hi @param {boolean} wIns 插入白光 */
function tacSideCol(p, col2, hi, wIns) {
  if (hi) {
    if (p < 0.16 || (p > 0.22 && p < 0.38)) return '#ff2424';
    if (wIns && ((p > 0.4 && p < 0.46) || (p > 0.9 && p < 0.96))) return '#ffffff';
    return p >= 0.5 && (p < 0.66 || (p > 0.72 && p < 0.88)) ? col2 || '#2f6bff' : '';
  }
  if (col2) return p < 0.5 ? '#ff3b30' : col2;
  return p < 0.5 ? '#ff3b30' : '';
}
function tacSideLights(g, xs, hw, W, ph, col2, hi, opt) {
  const sync = !!(opt && opt.sync),
    wIns = !!(opt && opt.white);
  const lw = Math.max(2, W * (hi ? 0.2 : 0.18)),
    lh = Math.max(1.2, W * 0.07);
  for (let i = 0; i < xs.length; i++)
    for (const sy of [-1, 1]) {
      const x = xs[i],
        y = sy * (hw - lh / 2),
        now = PARKED ? '' : tacSideCol(tacSidePh(ph, i, sy, sync), col2, hi, wIns),
        lit = !!now,
        col = now || '';
      if (lit) {
        const rad = W * (hi ? 0.62 : 0.45),
          rgb = col === '#ff3b30' || col === '#ff2424' ? '255,48,40' : col === '#ffffff' ? '255,255,255' : '47,107,255';
        const gr = g.createRadialGradient(x, sy * hw, 0, x, sy * hw, rad);
        gr.addColorStop(0, 'rgba(' + rgb + ',' + (hi ? 0.36 : 0.22) + ')');
        gr.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, sy * hw, rad, 0, TAU);
        g.fill();
      }
      g.fillStyle = lit ? col : hi ? 'rgba(70,24,30,.9)' : 'rgba(110,22,22,.9)';
      g.fillRect(x - lw / 2, y - lh / 2, lw, lh);
      if (lit && hi) {
        g.fillStyle = '#fff';
        g.fillRect(x - lw * 0.25, y - lh * 0.35, lw * 0.5, lh * 0.7);
      }
    }
}
// 戰術現場雲梯組架設進度（ext 0→1；未架設回傳 -1）：0～.15 伸腳架、.15～.35 轉台旋轉起梯、.35～1 梯節伸出
function tacLadExt(u) {
  const B = TAC.B;
  if (!B || !B.sq) return -1;
  const q = B.sq.find((y) => y.u === u.id && y.ty === 'ladder' && y.task !== 'idle' && y.lside && !y.tmv);
  return q ? q.ext || 0 : -1;
}
