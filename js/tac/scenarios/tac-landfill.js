// 戰術指揮：垃圾掩埋場火警——大面積垃圾堆表面燒、底下悶燒。場內的挖土機跟著水線翻堆，或用土覆蓋做防火間隔
'use strict';

Object.assign(TACK, {
  landfill: { f: [1, 1], lay: 'yard', yard: 'fill', k: [3, 4], b: 0, out: 1, vic: [0, 0], sc: 'fill' },
});
Object.assign(TAC_SCY, { fill: 1 });
Object.assign(TAC_FENCED_YARD, { fill: '場區大門' });
Object.assign(TAC_RK, {
  gmix: { n: '垃圾堆', fk: 1.3, sr: 1.1 },
  gcov: { n: '已覆土區', fk: 0.2, sr: 0.8 },
  soil: { n: '覆土堆', fk: 0.1, sr: 0.5 },
  leach: { n: '滲出水池', fk: 0.1, sr: 0.6 },
});
Object.assign(TAC_YFU, { gmix: 2.3 });
TAC_VAR.landfill = [[/悶燒/, { smol: 1 }]];

/** 挖土機：開過去、翻一堆、覆一堆土各要幾秒；場內的土夠蓋幾堆 */
const TAC_FILL_T = { go: 6, dig: 24, cover: 16 };
const TAC_FILL_SOIL = 3;
/** 火比這個大，挖土機不靠近 */
const TAC_FILL_HOT = 0.42;
const tacFillOn = (B) => !!(B.sc && B.sc.k === 'fill');

function tacFillLay(T, K, L, _add, room, cuts, R) {
  if (T.yard !== 'fill') return false;
  const { lanes } = tacLayKit(L, _add, room, cuts);
  // 上排垃圾堆、場內道路、下排：地磅站、覆土堆、垃圾堆、滲出水池
  L.GW = 4.4 + K * 0.4;
  L.GH = 3.4;
  L.var = 'fill';
  L.varN = '垃圾掩埋場';
  const y0 = 1.25 + R() * 0.2,
    y1 = y0 + 0.5;
  const top = cuts(0, L.GW, 1.05, 1.5);
  const cov = Math.floor(R() * 2) * (top.length - 2);
  for (let i = 0; i < top.length - 1; i++) room(top[i], 0, top[i + 1] - top[i], y0, i === cov ? 'gcov' : 'gmix');
  lanes(0, L.GW, y0, y1);
  const lo = [0, 0.95, 1.75].concat(cuts(1.75, L.GW - 0.85, 0.95, 1.4).slice(1), [L.GW]);
  for (let i = 0; i < lo.length - 1; i++) {
    const k = i === 0 ? 'yoff' : i === 1 ? 'soil' : i === lo.length - 2 ? 'leach' : 'gmix';
    const n = room(lo[i], y1, lo[i + 1] - lo[i], L.GH - y1, k);
    if (k === 'yoff') n.walled = 1;
  }
  return true;
}

function tacFillInit(inc, B, T) {
  if (T.sc !== 'fill') return false;
  const N = B.L.N,
    ms = N.filter((n) => n.kind === 'gmix');
  // 從上排的垃圾堆起火，悶燒久了旁邊那堆底下也有火
  const tops = ms.filter((n) => n.gy < 0.1),
    o = tops[Math.floor(rng() * tops.length)];
  for (const n of ms) {
    const x = tacCel(B, 0, n.c);
    x.deep = 1;
    x.big = 1;
  }
  // 土與水不會燒
  for (const n of N) if (/^(gcov|soil|leach)$/.test(n.kind)) tacCel(B, 0, n.c).fu = 0;
  const x = tacCel(B, 0, o.c);
  x.h = 0.65 + rng() * 0.2;
  x.s = 0.7;
  if (rng() < 0.35) x.li = 1;
  // 火在底下走：隔壁一兩堆也已經燒起來
  for (const n of ms
    .filter((m) => m !== o)
    .sort((p, q) => tacGd(B, p.c, o.c) - tacGd(B, q.c, o.c))
    .slice(0, T.smol ? 2 : 1)) {
    const y = tacCel(B, 0, n.c);
    y.h = 0.35 + rng() * 0.2;
    y.s = 0.6;
  }
  B.of = 0;
  B.oc = o.c;
  B.fill = {
    mode: '',
    c: N.find((n) => n.kind === 'soil').c,
    to: -1,
    act: '',
    t: 0,
    soil: TAC_FILL_SOIL,
  };
  B.sc.brief =
    '垃圾掩埋場火警：' +
    tacNm(B, 0, o.c) +
    '起火，垃圾堆表面燒、底下悶燒。先用大口徑水線與砲塔壓制、擋住下風的垃圾堆，人從上風處進去；' +
    '場內有一台挖土機，可以跟著水線翻堆，或載土覆蓋。只在表面射水，過一陣子會再燒起來。';
  return true;
}

const TAC_FILL_MODE = {
  dig: ['跟著翻堆', '把壓下來的垃圾堆翻開，殘火處理快很多'],
  cover: ['覆土隔開', '先蓋住火旁邊的垃圾堆，再蓋已經壓下來的；土只夠 ' + TAC_FILL_SOIL + ' 堆'],
  off: ['原地待命', '挖土機停在旁邊，不動作'],
};
function tacFillSet(inc, B, m) {
  const E = B.fill;
  if (!TAC_FILL_MODE[m] || E.mode === m) return;
  E.mode = m;
  E.act = '';
  E.to = -1;
  radio(
    inc,
    '挖土機',
    m === 'dig'
      ? '好，你們水先打，我跟在後面把垃圾翻開。'
      : m === 'cover'
        ? '好，我載土過去，先把還沒燒到的蓋起來。'
        : '了解，我先停旁邊。',
  );
}

/** 挖土機下一個要處理的垃圾堆 */
function tacFillPick(B) {
  const E = B.fill,
    ms = B.cells.filter((x) => B.L.N[x.c].kind === 'gmix' && !x.cov),
    near = (/** @type {any} */ a, /** @type {any} */ b) => tacGd(B, E.c, a.c) - tacGd(B, E.c, b.c);
  if (E.mode === 'dig')
    return ms.filter((x) => x.deep && x.bd && (x.emb || x.h > 0.02) && x.h < TAC_FILL_HOT).sort(near)[0];
  if (E.mode !== 'cover' || E.soil <= 0) return undefined;
  const hot = (/** @type {any} */ x) =>
    B.L.N[x.c].wl.concat(B.L.N[x.c].nb).some((/** @type {number} */ c) => tacCel(B, 0, c).h > 0.3);
  return (
    ms.filter((x) => !x.bd && x.h < 0.02 && hot(x)).sort(near)[0] ||
    ms.filter((x) => x.bd && (x.emb || x.h > 0.02) && x.h < 0.2).sort(near)[0]
  );
}

function tacFillStep(inc, B, dt) {
  if (!tacFillOn(B)) return;
  const E = B.fill;
  if (!E.mode) {
    if (!E.ask && S.t - B.t0 > 12) {
      E.ask = 1;
      if (
        !tacDecide(
          inc,
          B,
          'fill',
          '場內的挖土機要怎麼用？',
          '司機在旁邊等你決定。之後可以在「結構與設施」改。',
          ['dig', 'cover', 'off'].map((m) => [
            TAC_FILL_MODE[m][0],
            TAC_FILL_MODE[m][1],
            (/** @type {any} */ i, /** @type {any} */ b) => tacFillSet(i, b, m),
          ]),
        )
      )
        tacFillSet(inc, B, 'dig');
    } else if (E.ask && !B.dec) tacFillSet(inc, B, 'dig');
    return;
  }
  const x = E.to >= 0 ? tacCel(B, 0, E.to) : null;
  // 火又變大：先退開
  if (x && x.h > TAC_FILL_HOT + 0.1) {
    radio(inc, '挖土機', tacNm(B, 0, x.c) + '火太大，我先退，等你們水打下來。');
    E.to = -1;
    E.act = '';
    return;
  }
  if (!x) {
    E.scan = (E.scan || 0) - dt;
    if (E.scan > 0) return;
    E.scan = 1;
    const n = tacFillPick(B);
    if (!n) return;
    E.to = n.c;
    E.act = 'go';
    E.t = TAC_FILL_T.go;
    return;
  }
  E.t -= dt;
  if (E.t > 0) return;
  if (E.act === 'go') {
    E.c = x.c;
    E.act = E.mode;
    E.t = TAC_FILL_T[E.mode];
    return;
  }
  const nm = tacNm(B, 0, x.c);
  if (E.act === 'dig') {
    x.deep = 0;
    x.big = 0;
    x.dug = 1;
    if (x.h > 0.02) x.h = Math.min(0.6, x.h + 0.12);
    radio(inc, '挖土機', nm + '翻開了，底下還有火星，水跟上來。');
    tacEvt(inc, B, 'info', '挖土機翻開' + nm);
  } else {
    E.soil--;
    x.cov = 1;
    x.h = 0;
    x.fu = Math.min(x.fu, 0.08);
    x.fk = 0.2;
    x.emb = 0;
    if (x.bd) x.ovh = 1;
    radio(
      inc,
      '挖土機',
      nm + '蓋好土了' + (E.soil ? '，土還夠蓋 ' + E.soil + ' 堆。' : '，場內的土用完了，我改去翻堆。'),
    );
    tacEvt(inc, B, 'info', nm + '覆土完成');
    if (!E.soil) E.mode = 'dig';
  }
  E.to = -1;
  E.act = '';
}

function tacFillHTML(inc, B) {
  if (!tacFillOn(B)) return '';
  const E = B.fill,
    nm = E.to >= 0 ? tacNm(B, 0, E.to) : '';
  return (
    '<div class="row"><span>挖土機</span><span>' +
    (nm
      ? E.act === 'go'
        ? '開往' + nm
        : (E.act === 'dig' ? '翻開' : '覆蓋') + nm + '（約 ' + tacRS(E.t) + '）'
      : E.mode === 'dig'
        ? '等水線把火壓下來'
        : E.mode === 'cover'
          ? '沒有適合覆土的垃圾堆'
          : '待命') +
    '</span></div><div class="row"><span>挖土機做什麼</span><span>' +
    Object.keys(TAC_FILL_MODE)
      .map(
        (m) =>
          '<button data-tfill="' +
          m +
          '" title="' +
          esc(TAC_FILL_MODE[m][1]) +
          '" aria-pressed="' +
          (E.mode === m) +
          '"' +
          (E.mode === m ? ' class="on"' : m === 'cover' && !E.soil ? ' disabled' : '') +
          '>' +
          TAC_FILL_MODE[m][0] +
          '</button>',
      )
      .join(' ') +
    '</span></div><div class="row"><span>覆土</span><span>還夠 ' +
    E.soil +
    ' 堆</span></div>'
  );
}

function tacFillCiv(inc, B, k) {
  if (!tacFillOn(B)) return undefined;
  if (k === 'open')
    return ['這幾天底下就一直在冒煙，今天風大，整個燒出來。', '挖土機在旁邊，你們水先打，我可以進去翻。'];
  if (k === 'who') return '今天場內只有我們兩個，都出來了。';
  if (k === 'fire') {
    B.ocKnown = 1;
    return '從' + tacNm(B, 0, B.oc) + '先燒起來的。';
  }
  if (k === 'gas') return '底下有沼氣，抽氣的管線我已經關了。常常有人把鋰電池混在垃圾裡。';
  if (k === 'lock') return '大門鑰匙在我這裡，鎖著的話你們可以直接剪開。';
  if (k === 'layout') return '場內道路從中間穿過去，地磅站在門口，最裡面是滲出水池，不要踩進去。';
  return undefined;
}

const tacFillDone = (B) =>
  tacFillOn(B)
    ? '掩埋場火勢撲滅' +
      (B.cells.some((x) => x.dug) ? '、翻堆降溫' : '') +
      (B.cells.some((x) => x.cov) ? '、覆土' : '') +
      '完成，交由場方持續監看'
    : '';

function tacFillDraw(g, _G, B, n, x, r, k, dark, rnd) {
  if (!tacFillOn(B)) return false;
  const blob = (/** @type {string[]} */ cols, /** @type {number} */ nb, /** @type {number} */ s) => {
    for (let i = 0; i < nb; i++) {
      g.fillStyle = cols[i % cols.length];
      g.beginPath();
      g.ellipse(
        r[0] + r[2] * (0.12 + 0.76 * rnd()),
        r[1] + r[3] * (0.12 + 0.76 * rnd()),
        r[2] * s * (0.6 + rnd()),
        r[3] * s * (0.5 + 0.7 * rnd()),
        rnd() * 3,
        0,
        TAU,
      );
      g.fill();
    }
  };
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2], r[3]);
  g.clip();
  let hit = true;
  if (k === 'gmix') {
    if (x.cov) blob(['#6b5437', '#77603f', '#5f4a30'], 26, 0.13);
    else {
      blob(dark ? ['#1d1a16', '#25201a'] : ['#5b5648', '#6a6350', '#4d4a3e'], 12, 0.15);
      blob(dark ? ['#1a1815', '#2a251f'] : ['#7d8fa8', '#a39a86', '#6f8763', '#94705f', '#c9c3b2'], 46, 0.022);
    }
    if (x.dug) {
      g.strokeStyle = 'rgba(20,18,15,.7)';
      g.lineWidth = 2;
      for (let i = 1; i < 5; i++) {
        g.beginPath();
        g.moveTo(r[0] + 8, r[1] + (r[3] * i) / 5);
        g.lineTo(r[0] + r[2] - 8, r[1] + (r[3] * i) / 5);
        g.stroke();
      }
    }
  } else if (k === 'gcov') blob(['#5f5a38', '#6b6540', '#57613a'], 24, 0.13);
  else if (k === 'soil') blob(['#7a5f3c', '#6b5333', '#8a6d47'], 14 + 6 * B.fill.soil, 0.05 + 0.03 * B.fill.soil);
  else if (k === 'leach') {
    g.fillStyle = '#23302a';
    g.beginPath();
    g.roundRect(r[0] + r[2] * 0.12, r[1] + r[3] * 0.12, r[2] * 0.76, r[3] * 0.76, 10);
    g.fill();
    g.strokeStyle = '#8a857a';
    g.lineWidth = 2;
    g.stroke();
  } else hit = false;
  g.restore();
  return hit;
}
/** 挖土機 */
function tacFillOver(g, G, B, _vf, _T) {
  if (!tacFillOn(B)) return;
  const E = B.fill,
    a = G.r(E.c),
    b = E.to >= 0 ? G.r(E.to) : a,
    p = E.act === 'go' ? 1 - Math.max(0, E.t) / TAC_FILL_T.go : 1,
    at = (/** @type {number[]} */ q) => [q[0] + q[2] * 0.5, q[1] + q[3] * (q[1] < G.by + G.bh / 2 ? 0.8 : 0.22)],
    [ax, ay] = at(a),
    [bx, by] = at(b),
    s = G.t * 0.2;
  g.save();
  g.translate(ax + (bx - ax) * p, ay + (by - ay) * p);
  g.fillStyle = '#26241f';
  g.fillRect(-s * 0.75, -s * 0.62, s * 1.5, s * 0.28);
  g.fillRect(-s * 0.75, s * 0.34, s * 1.5, s * 0.28);
  g.fillStyle = '#d9a21b';
  g.fillRect(-s * 0.6, -s * 0.4, s * 1.1, s * 0.8);
  g.fillStyle = 'rgba(30,40,50,.8)';
  g.fillRect(-s * 0.05, -s * 0.32, s * 0.38, s * 0.34);
  const wk = E.act === 'dig' || E.act === 'cover';
  g.rotate(-0.5 + (wk ? 0.35 * Math.sin(S.t * 2) : 0));
  g.strokeStyle = '#b98512';
  g.lineWidth = Math.max(2, s * 0.16);
  g.beginPath();
  g.moveTo(s * 0.3, 0);
  g.lineTo(s * 1.45, 0);
  g.stroke();
  g.fillStyle = '#3a3832';
  g.fillRect(s * 1.35, -s * 0.2, s * 0.32, s * 0.4);
  g.restore();
}

registerTacScenario({
  id: 'fill',
  priority: 81,
  lay: tacFillLay,
  init: tacFillInit,
  step: tacFillStep,
  civ: tacFillCiv,
  done: tacFillDone,
  structHTML: tacFillHTML,
  draw: tacFillDraw,
  overlay: tacFillOver,
});
