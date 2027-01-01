// 現場四周沒有道路的那幾側長什麼樣子：水面、山坡、草坡、農田、魚塭、工地外的空地、軌道、碼頭；比現場暗一階，主角才清楚
// 不會動的存成圖（tacBandBg），水面每一格畫波紋。房子由 tac-neighbor-roof.js 畫
'use strict';

const BAND_SEA = /水域|海面|外海/;
/** @type {[RegExp, string][]} */
const BAND_KIND = [
  [BAND_SEA, 'sea'],
  [/高架/, 'air'],
  [/上游|下游/, 'flow'],
  [/溪谷/, 'valley'],
  [/山體/, 'rock'],
  [/邊坡|稜線|樹林|對岸/, 'wood'],
  [/護欄外|草坪/, 'grass'],
  [/農田/, 'paddy'],
  [/魚塭/, 'pond'],
  [/軌道/, 'rail'],
  [/貨櫃堆/, 'box'],
  [/車站|船席|護牆|跑道|滑行道/, 'slab'],
  [/圍籬|停車場|訓練場|廠區/, 'lot'],
];
/** @param {string} nm */
const tacBandKind = (nm) => (BAND_KIND.find((q) => q[0].test(nm)) || ['', ''])[1];

/** 一條地塊 @param {any} g @param {number[]} b @param {any} d @param {string} s 哪一側 @param {number} T @param {any} [G] @param {any} [B] */
function tacBandBg(g, b, d, s, T, G, B) {
  const k = tacBandKind(d.nm);
  if (k === 'sea') return tacBandSea(g, b, s, T);
  tacSprite(
    g,
    'bd' + [s, d.nm, Math.round(b[2]), Math.round(b[3]), Math.round(s === 'n' || s === 's' ? b[1] : b[0])].join(),
    [b, TAC.vs].join(),
    [b[0], b[1], b[0] + b[2], b[1] + b[3]],
    (q) => {
      q.beginPath();
      q.rect(b[0], b[1], b[2], b[3]);
      q.clip();
      // 再往外的重複地塊：圍籬只有一道、溪只有一條
      tacBandLand(q, b, d.far && k === 'valley' ? 'wood' : k, d.far ? '' : d.nm, s, G, B);
      q.fillStyle = 'rgba(8,10,13,.34)';
      q.fillRect(b[0], b[1], b[2], b[3]);
    },
    true,
  );
}
/** 水面：底色與緩緩起伏的波紋 @param {any} g @param {number[]} b @param {string} s @param {number} T */
function tacBandSea(g, b, s, T) {
  const hz = s === 'n' || s === 's',
    L = hz ? b[2] : b[3],
    D = hz ? b[3] : b[2];
  g.save();
  g.beginPath();
  g.rect(b[0], b[1], b[2], b[3]);
  g.clip();
  g.fillStyle = '#0e2b3d';
  g.fillRect(b[0], b[1], b[2], b[3]);
  g.strokeStyle = 'rgba(150,200,215,.17)';
  g.lineWidth = 1.2;
  g.beginPath();
  const n = Math.min(60, Math.round((L * D) / 1500));
  for (let i = 0; i < n; i++) {
    const w = 10 + hsh(i, 3) * 16,
      x = b[0] + ((hsh(i, 11) * b[2] + T * (2 + 3 * hsh(i, 5))) % (b[2] + w)) - w,
      y = b[1] + hsh(i, 23) * b[3] + Math.sin(T * 0.7 + i) * 1.5;
    g.moveTo(x, y);
    g.quadraticCurveTo(x + w / 2, y - 3, x + w, y);
  }
  g.stroke();
  g.restore();
}
/** 陸地 @param {any} g @param {number[]} b @param {string} k @param {string} nm @param {string} s @param {any} G @param {any} B */
function tacBandLand(g, b, k, nm, s, G, B) {
  const [x, y, w, h] = b,
    hz = s === 'n' || s === 's',
    M = TAC.vs || 8,
    rnd = ydRnd(Math.abs(Math.round(x * 3 + y * 7)) + nm.length * 131),
    area = (w * h) / (M * M),
    px = () => x + w * rnd(),
    py = () => y + h * rnd(),
    // 靠現場的那一邊
    e = tacBandIn(b, s),
    sg = s === 'n' || s === 'w' ? -1 : 1,
    fill = (/** @type {string} */ c) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    },
    blobs = (/** @type {number} */ n, /** @type {string[]} */ cs, /** @type {number} */ q0) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = cs[i % cs.length];
        const q = M * q0 * (0.5 + rnd());
        ydBlob(g, px(), py(), q * 1.3, q * 0.75, rnd, 9);
        g.fill();
      }
    },
    trees = (/** @type {number} */ n, /** @type {number} */ q0) => {
      for (let i = 0; i < n; i++) ydTree(g, px(), py(), M * q0 * (0.7 + 0.6 * rnd()), rnd, Math.floor(rnd() * 3));
    };
  if (k === 'wood' || k === 'valley') {
    fill('#26351f');
    blobs(Math.min(60, area / 8), ['rgba(70,90,45,.3)', 'rgba(8,14,6,.3)'], 1.6);
    ydTufts(g, b, Math.min(900, area * 1.4), 0.34 * M, ['#4a5f33', '#3b4d29'], rnd);
    if (k === 'valley') {
      // 谷底的溪，沿著路走
      const c = hz ? y + h * 0.62 : x + w * 0.62,
        L = hz ? w : h;
      for (const [q, col] of /** @type {[number, string][]} */ ([
        [2.6, '#5d5b50'],
        [1.7, '#2a4f5c'],
      ])) {
        g.strokeStyle = col;
        g.lineWidth = q * M;
        g.beginPath();
        for (let a = -M; a < L + M; a += M) {
          const o = c + Math.sin(a / (M * 6)) * M * 0.8;
          if (hz) g.lineTo(x + a, o);
          else g.lineTo(o, y + a);
        }
        g.stroke();
      }
      trees(Math.min(70, area / 14), 0.9);
    } else trees(Math.min(170, area / 3.6), 1.05);
  } else if (k === 'rock') {
    fill('#3a352c');
    blobs(Math.min(90, area / 4), ['#443e33', '#302b24', '#4d463a'], 1.5);
    for (let i = 0; i < Math.min(70, area / 5); i++) ydRock(g, px(), py(), M * (0.2 + 0.6 * rnd()), rnd, '#5d574a');
    trees(Math.min(50, area / 16), 0.8);
  } else if (k === 'grass') {
    fill('#37452a');
    blobs(Math.min(50, area / 9), ['rgba(110,120,65,.2)', 'rgba(10,18,6,.2)'], 1.7);
    ydTufts(g, b, Math.min(1500, area * 3), 0.34 * M, ['#55683a', '#66783f', '#45582f'], rnd);
    trees(Math.min(20, area / 50), 0.7);
  } else if (k === 'paddy') {
    // 一畦畦稻子，田埂隔開
    fill('#3d4a26');
    g.strokeStyle = '#64763a';
    g.lineWidth = Math.max(1.4, M * 0.2);
    g.setLineDash([M * 0.26, M * 0.2]);
    g.beginPath();
    for (let a = 0; a < (hz ? w : h); a += M * 0.55) {
      if (hz) {
        g.moveTo(x + a, y);
        g.lineTo(x + a, y + h);
      } else {
        g.moveTo(x, y + a);
        g.lineTo(x + w, y + a);
      }
    }
    g.stroke();
    g.setLineDash([]);
    blobs(Math.min(40, area / 20), ['rgba(190,180,80,.1)', 'rgba(10,20,5,.16)'], 1.8);
    for (let a = M * (4 + 8 * hsh(nm.length, 9)); a < (hz ? w : h); a += M * 13) {
      g.fillStyle = '#5a4d35';
      if (hz) g.fillRect(x + a, y, M * 0.7, h);
      else g.fillRect(x, y + a, w, M * 0.7);
      g.fillStyle = '#2b4b52';
      if (hz) g.fillRect(x + a + M * 0.7, y, M * 0.4, h);
      else g.fillRect(x, y + a + M * 0.7, w, M * 0.4);
    }
  } else if (k === 'pond') {
    // 魚塭：土堤、綠色的水與打氧的水車
    fill('#5a5038');
    const st = M * 11,
      L = hz ? w : h;
    for (let a = 0; a < L; a += st) {
      const r = hz
        ? [x + a + M * 0.5, y + M * 0.3, st - M, h - M * 0.6]
        : [x + M * 0.3, y + a + M * 0.5, w - M * 0.6, st - M];
      g.fillStyle = '#2b4a42';
      scRR(g, r[0], r[1], r[2], r[3], M * 0.6);
      g.fill();
      const cx = r[0] + r[2] / 2,
        cy = r[1] + r[3] / 2;
      g.fillStyle = 'rgba(220,235,230,.28)';
      ydBlob(g, cx + M * 0.5, cy, M * 1.3, M * 0.7, rnd, 9);
      g.fill();
      g.fillStyle = '#b9bdb6';
      for (const q of [-0.5, 0.5]) g.fillRect(cx - M * 0.7, cy + q * M - M * 0.12, M * 1.4, M * 0.24);
      g.fillStyle = '#3f6f9a';
      g.fillRect(cx - M * 0.2, cy - M * 0.5, M * 0.4, M);
    }
  } else if (k === 'rail') {
    fill('#3f3d39');
    for (const c of ['rgba(190,185,175,.22)', 'rgba(15,14,12,.35)']) {
      g.fillStyle = c;
      for (let i = 0; i < Math.min(1200, area * 2.6); i++) g.fillRect(px(), py(), M * 0.16, M * 0.13);
    }
  } else if (k === 'flow' && B && G) tacBandFlow(g, b, G, B, s, M);
  else if (k === 'box') {
    fill('#3c3c3a');
    const a = M * 6.4,
      c = M * 2.9;
    for (let j = 0; j * c < h; j++)
      for (let i = 0; i * a < w; i++) {
        if (rnd() < 0.14) continue;
        quayBox(g, x + i * a + 2, y + j * c + 2, a - 5, c - 5, QUAY_BOX[Math.floor(rnd() * QUAY_BOX.length)]);
      }
  } else if (k === 'air') {
    fill('#0c0f12');
    g.fillStyle = 'rgba(236,234,227,.4)';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('（高架橋下方，懸空）', x + w / 2, y + h * 0.7);
  } else if (k === 'slab') {
    fill('#3d3e3e');
    blobs(Math.min(40, area / 14), ['rgba(0,0,0,.12)', 'rgba(255,255,245,.03)'], 1.6);
    g.strokeStyle = 'rgba(0,0,0,.24)';
    g.lineWidth = 1;
    g.beginPath();
    for (let a = 0; a < w; a += M * 3) {
      g.moveTo(x + a, y);
      g.lineTo(x + a, y + h);
    }
    for (let a = 0; a < h; a += M * 3) {
      g.moveTo(x, y + a);
      g.lineTo(x + w, y + a);
    }
    g.stroke();
  } else {
    // 圍籬外的空地：泥土、碎石、雜草與幾棵樹
    fill('#3b352a');
    blobs(Math.min(70, area / 7), ['rgba(120,105,75,.16)', 'rgba(15,12,6,.2)', 'rgba(70,85,45,.28)'], 1.9);
    for (const c of ['rgba(190,180,155,.2)', 'rgba(10,8,5,.3)']) {
      g.fillStyle = c;
      for (let i = 0; i < Math.min(500, area * 0.9); i++) g.fillRect(px(), py(), M * 0.12, M * 0.1);
    }
    for (let i = 0; i < Math.min(40, area / 18); i++) {
      const r = [px(), py(), M * 2, M * 1.4];
      ydTufts(g, r, 9, 0.4 * M, ['#5b6a3c', '#48582f'], rnd);
    }
    trees(Math.min(16, area / 60), 0.9);
    if (nm === '工區圍籬') {
      // 靠現場那一側的施工圍籬：橘白相間
      const o = 6 * sg,
        st = M * 1.4;
      for (let a = 0, i = 0; a < (hz ? w : h); a += st, i++) {
        g.fillStyle = i % 2 ? '#d8d3c6' : '#c9702e';
        if (hz) g.fillRect(x + a, e[1] + o - M * 0.12, st, M * 0.26);
        else g.fillRect(e[0] + o - M * 0.12, y + a, M * 0.26, st);
      }
    }
  }
}
/** 河道的上下游：照著現場最靠邊那一行，把水與岸接著畫出去 @param {any} g @param {number[]} b @param {any} G @param {any} B @param {string} s @param {number} M */
function tacBandFlow(g, b, G, B, s, M) {
  g.fillStyle = '#2b3423';
  g.fillRect(b[0], b[1], b[2], b[3]);
  const at = s === 'w' ? G.bx : G.bx + G.bw;
  for (const n of B.L.N) {
    const r = G.r(n.c);
    if (Math.abs((s === 'w' ? r[0] : r[0] + r[2]) - at) > 2) continue;
    const q = [b[0], r[1], b[2], r[3] + 1],
      rnd = ydRnd(n.c * 7 + 5),
      wet = YD_WATER[n.kind];
    g.fillStyle = wet || (n.ty === 'hall' ? '#323336' : '#3f4a30');
    g.fillRect(q[0], q[1], q[2], q[3]);
    if (!wet && n.ty !== 'hall') ydTufts(g, q, Math.min(500, (q[2] * q[3] * 3) / (M * M)), 0.36 * M, ['#5d6c3e', '#4a5a30'], rnd); // prettier-ignore
    if (!wet) continue;
    g.strokeStyle = 'rgba(190,225,232,.22)';
    g.lineWidth = 1.2;
    g.beginPath();
    for (let i = 0; i < 12; i++) {
      const x = q[0] + q[2] * rnd(),
        y = q[1] + q[3] * rnd();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + M, y - M * 0.25, x + M * 2, y);
    }
    g.stroke();
  }
}
