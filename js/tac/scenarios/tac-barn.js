// 畜舍火警：飼料間起火，豬還關在欄裡。請飼主打開畜欄把豬趕出去；不開就會嗆死、燒死，開了要讓出通道
'use strict';

Object.assign(TACK, {
  barnfire: { f: [1, 1], lay: 'open', k: [3, 3], st: 1, b: 0, vic: [0, 1] },
});
Object.assign(TAC_RK, {
  pen: { n: '畜欄', fk: 1.1, sr: 1.1 },
  feedrm: { n: '飼料間', fk: 1.5, sr: 1.3 },
});
TAC_KINDS.barnfire = ['pen', 'pen', 'feedrm'];

/** 打開畜欄要幾秒、每隔幾秒跑出一頭、欄裡太熱太嗆時每隔幾秒倒一頭 */
const TAC_BARN_T = { open: 6, go: 0.7, die: 3.5 };

/** 要在火勢初始化之後呼叫 @param {any} inc @param {any} B */
function tacBarnInit(inc, B) {
  if (inc.k !== 'barnfire') return;
  B.L.nm = '豬舍';
  /** @type {Record<string, number>} */
  const at = {};
  let n = 0;
  for (const x of B.cells)
    if (x.ty === 'room' && !B.L.N[x.c].court && tacK(B, x.f, x.c) === 'pen') {
      at[x.c] = 6 + Math.floor(rng() * 7);
      n += at[x.c];
    }
  B.barn = { st: 'shut', t: 0, w: 0, at, n0: n, out: 0, dead: 0 };
  B.intro = '豬舍火警：飼料和墊料燒得很快，欄裡還關著 ' + n + ' 頭豬。先請飼主把畜欄打開趕出去，再壓制飼料間的火。';
}

/** 還關在欄裡的豬 @param {any} B */
const tacBarnLeft = (B) =>
  B.barn ? Object.values(B.barn.at).reduce((/** @type {number} */ a, /** @type {any} */ v) => a + v, 0) : 0;

/** 請飼主打開畜欄 @param {any} inc @param {any} B */
function tacBarnOpen(inc, B) {
  const G = B.barn;
  if (!G || G.st !== 'shut') return;
  G.st = 'wait';
  G.t = TAC_BARN_T.open;
  radio(inc, '指揮官', '請飼主把畜欄打開，豬從側門趕到旁邊的空地，小組先不要堵在門口。');
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacBarnStep(inc, B, dt) {
  const G = B.barn;
  if (!G || G.st === 'done') return;
  G.w += dt;
  if (G.st === 'shut' && G.w > 7 && (B.sop || !B.played)) tacBarnOpen(inc, B);
  if (G.st === 'wait' && (G.t -= dt) <= 0) {
    G.st = 'open';
    radio(inc, '飼主', '欄門都打開了，豬一直往外跑！你們小心不要被撞到！');
    tacEvt(inc, B, 'info', '畜欄打開');
  }
  // 太熱或太嗆的欄：一頭一頭倒下
  G.k = (G.k || 0) + dt;
  if (G.k >= TAC_BARN_T.die) {
    G.k = 0;
    for (const c of Object.keys(G.at)) {
      const x = tacCel(B, B.bf, +c);
      if (!G.at[c] || (x.h < 0.12 && x.s < 0.8)) continue;
      G.at[c]--;
      G.dead++;
      if (G.dead === 1) radio(inc, '飼主', '裡面的豬在叫，有的已經倒下去了！快一點！');
    }
  }
  if (G.st === 'open') {
    G.t += dt;
    while (G.t >= TAC_BARN_T.go) {
      G.t -= TAC_BARN_T.go;
      const c = Object.keys(G.at)
        .filter((k) => G.at[k] > 0)
        .sort((a, b) => tacCel(B, B.bf, +b).h - tacCel(B, B.bf, +a).h)[0];
      if (c === undefined) break;
      G.at[c]--;
      G.out++;
    }
  }
  const left = tacBarnLeft(B),
    cold = !B.cells.some((/** @type {any} */ x) => x.h >= 0.04);
  if (left && !(cold && G.st === 'shut')) return;
  // 都出來了，或火已經滅了、留在欄裡的平安
  G.st = 'done';
  const ok = G.out + left;
  radio(
    inc,
    '飼主',
    '數過了，保住 ' + ok + ' 頭' + (G.dead ? '，死了 ' + G.dead + ' 頭。' : '，一頭都沒有少，謝謝你們！'),
  );
  tacEvt(inc, B, G.dead > ok ? 'warn' : 'milestone', '保住 ' + ok + ' 頭豬');
  if (ok >= G.n0 * 0.8) repGain(1, '保住農家的豬', inc);
}

/** 「下一步」 @param {any} B @returns {TacHow | null} */
function tacBarnHow(B) {
  const G = B.barn;
  if (!G || G.st !== 'shut') return null;
  return { how: '欄裡還關著 ' + tacBarnLeft(B) + ' 頭豬：到「結構與設施」按「打開畜欄」' };
}

/** @param {any} B */
function tacBarnHTML(B) {
  const G = B.barn;
  if (!G) return '';
  const left = tacBarnLeft(B),
    tx =
      G.st === 'done'
        ? '保住 ' + (G.out + left) + ' 頭'
        : G.st === 'wait'
          ? '正在打開（' + Math.ceil(G.t) + ' 秒）'
          : '還有 ' + left + ' 頭在裡面' + (G.out ? '，跑出來 ' + G.out + ' 頭' : '');
  return (
    '<div class="row"><span>畜欄</span><span>' +
    tx +
    (G.dead ? '，死亡 ' + G.dead + ' 頭' : '') +
    (G.st === 'shut' ? ' <button data-tbarn="1" title="約 6 秒；煙熱太大的欄會一頭一頭倒下">打開畜欄</button>' : '') +
    '</span></div>'
  );
}

/** 欄裡的豬（俯視）；位置用雜湊，站著會輕微晃動 @param {CanvasRenderingContext2D} g @param {any} B @param {number[]} r @param {number} c */
function tacBarnDraw(g, B, r, c) {
  const n = B.barn.at[c];
  if (n === undefined) return;
  const nx = Math.max(1, Math.round(Math.sqrt((12 * r[2]) / r[3]))),
    ny = Math.max(1, Math.ceil(12 / nx));
  // 欄很小時豬也畫小一點，才不會疊成一團
  const sc = Math.min(1, (r[2] - 32) / nx / 24, (r[3] - 32) / ny / 15);
  // 欄杆
  g.strokeStyle = 'rgba(190,196,200,.5)';
  g.lineWidth = 2;
  g.strokeRect(r[0] + 7, r[1] + 7, r[2] - 14, r[3] - 14);
  for (let i = 0; i < n; i++) {
    const u = hsh(c * 31 + i, 5),
      v = hsh(c * 31 + i, 6),
      x = r[0] + 16 + (r[2] - 32) * (((i % nx) + 0.2 + u * 0.6) / nx),
      y = r[1] + 16 + (r[3] - 32) * (((Math.floor(i / nx) % ny) + 0.2 + v * 0.6) / ny),
      a = u * TAU + Math.sin(S.t * 1.5 + i) * 0.12;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(sc, sc);
    g.fillStyle = '#d79a94';
    g.beginPath();
    g.ellipse(0, 0, 7.5, 4.4, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(7.4, 0, 3.2, 2.7, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#b5716c';
    g.beginPath();
    g.ellipse(10, 0, 1.1, 1.5, 0, 0, TAU);
    g.fill();
    g.restore();
  }
}
