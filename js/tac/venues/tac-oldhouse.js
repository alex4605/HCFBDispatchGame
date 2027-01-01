// 三合院火警：一層樓的古厝圍著稻埕，每間都有門開向稻埕，煙會散掉；麻煩在屋頂的木樑整排相連，火會從天花板上面跨到隔壁間，要掀瓦斷火路
'use strict';

Object.assign(TACK, {
  oldhouse: { f: [1, 1], lay: 'house', hv: 'court', k: [1, 1], b: 0, vic: [1, 2], gas: 0.7 },
});
TAC_KINDS.oldhouse = ['bed'];
TAC_VAR.oldhouse = [
  [/灶腳/, { ofK: 'kitchen' }],
  [/香爐/, { ofK: 'shrine' }],
  [/柴火/, { ofK: 'store' }],
];

/** 掀開瓦片、鋸斷木樑要花的時間（小組在還沒燒到的地方累計） */
const TAC_RIDGE_T = 12;
/** 火沿著木樑傳到隔壁間的速度 */
const TAC_RIDGE_K = 0.014;

/** 三合院：北側一排正身（中間是正廳），左右兩排護龍，中間是稻埕 @param {any} D 見 tacLayBlocks */
function tacLayHouseCourt(D) {
  const { R, L, add, room } = D,
    wl = 0.95 + R() * 0.12,
    wr = 0.95 + R() * 0.12,
    d = 1.05 + R() * 0.1,
    cw = 2.3 + R() * 0.3;
  L.GW = wl + cw + wr;
  L.GH = d + 2.05 + R() * 0.2;
  L.hv = 'court';
  L.nm = '三合院';
  // 節點 0 是稻埕：露天，煙和熱留不住，也不會燒
  Object.assign(add({ ty: 'hall', gx: wl, gy: d, gw: cw, gh: L.GH - d }), { sky: 1, darkRm: 1 });
  const mw = cw * (0.4 + R() * 0.05),
    s = (cw - mw) / 2;
  room(0, 0, wl, d, 'store');
  room(wl, 0, s, d, 'bed');
  room(wl + s, 0, mw, d, 'shrine');
  room(wl + s + mw, 0, s, d, 'bed');
  room(L.GW - wr, 0, wr, d, 'kitchen');
  const m = d + (L.GH - d) * (0.48 + R() * 0.06);
  room(0, d, wl, m - d, 'bed');
  room(0, m, wl, L.GH - m, 'bed');
  room(L.GW - wr, d, wr, m - d, 'bed');
  room(L.GW - wr, m, wr, L.GH - m, R() < 0.5 ? 'bath' : 'store');
  // 版面轉向（tacLayMirror）以道路在北建立：稻埕開口朝路
  for (const n of L.N) n.gy = L.GH - n.gy - n.gh;
}

/** 稻埕開口朝著停車的那條路 @param {any} inc @param {any} T */
function tacOldVar(inc, T) {
  if (inc.k === 'oldhouse') T.qfd = tacDirOf(inc.ax - inc.x, inc.ay - inc.y);
}

/** 屋頂相連的狀態；要在起火點決定之前呼叫 @param {any} inc @param {any} B */
function tacOldFloors(inc, B) {
  if (inc.k !== 'oldhouse') return;
  B.ridge = { st: 'no', t: 0, w: 0 };
  B.intro =
    '三合院火警：屋頂的木樑整排相連，火會從天花板上面傳到隔壁間，要派人掀瓦斷火路。中間的稻埕是露天的，水線從那裡進各間最快。';
}

/** 木造屋頂燒得快、稻埕不會燒；要在火勢初始化之後呼叫 @param {any} inc @param {any} B */
function tacOldInit(inc, B) {
  if (inc.k !== 'oldhouse') return;
  for (const x of B.cells) if (x.ty === 'room') x.fk = (x.fk || 1) * 1.15;
  const o = tacCel(B, B.of, B.oc);
  o.h = Math.max(o.h, 0.55);
  o.s = Math.max(o.s, 0.6);
  for (const n of B.L.N) if (n.sky) Object.assign(tacCel(B, B.bf, n.c), { fu: 0, h: 0, s: 0, gh: 0 });
  // 稻埕開口沒有大門
  for (const e of B.ents) if (B.L.N[e.c].sky) Object.assign(e, { lock: 0, known: 1, ajar: 1 });
}

/** @param {any} inc @param {any} B */
function tacRidgeAsk(inc, B) {
  const G = B.ridge;
  if (!G || G.st !== 'no') return;
  G.st = 'wait';
  radio(inc, '指揮官', '找一組在還沒燒到的那一間掀瓦、鋸木樑，把火路斷開。');
}

/** 能去掀瓦的小組：人在還沒燒到的地方 @param {any} B */
const tacRidgeCrew = (B) =>
  B.sq.find(
    (/** @type {any} */ q) => !q.down && tacIn(q) && q.ty !== 'robot' && q.ty !== 'ems' && tacCel(B, q.f, q.c).h < 0.25,
  );

/** 火沿著木樑往隔壁間傳 @param {any} inc @param {any} B @param {number} dt */
function tacRidgeSpread(inc, B, dt) {
  const G = B.ridge,
    add = [];
  for (const x of B.cells) {
    if (x.ty !== 'room' || x.h < 0.45) continue;
    const n = B.L.N[x.c];
    for (const o of [...n.nb, ...n.wl]) {
      const y = tacCel(B, x.f, o);
      if (y.ty === 'room' && y.fu > 0) add.push([y, dt * TAC_RIDGE_K * (x.h - 0.35) * (y.wet ? 0.2 : 1)]);
    }
  }
  for (const [y, d] of add) {
    const cold = y.h < 0.2;
    y.h = Math.min(1, y.h + d);
    if (cold && y.h >= 0.2 && !G.jump) {
      G.jump = 1;
      radio(inc, '現場', '火從屋頂的木樑傳到' + tacNm(B, y.f, y.c) + '了，天花板在掉火星！');
      tacEvt(inc, B, 'warn', '火從屋頂傳到隔壁間');
    }
  }
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacRidgeStep(inc, B, dt) {
  const G = B.ridge;
  if (!G) return;
  // 稻埕是露天的，煙和熱往上散掉
  for (const n of B.L.N)
    if (n.sky) {
      const x = tacCel(B, B.bf, n.c),
        k = Math.exp(-dt * 0.9);
      x.s *= k;
      x.gh = (x.gh || 0) * k;
      x.h = 0;
    }
  if (G.st === 'cut') return;
  if (!B.cells.some((/** @type {any} */ x) => x.h >= 0.2)) return;
  G.w += dt;
  tacRidgeSpread(inc, B, dt);
  if (G.st === 'no' && G.w > 4 && !G.ask) {
    G.ask = 1;
    tacDecide(inc, B, 'ridge', '火在屋頂的木樑裡往隔壁走，怎麼辦？', '正身和護龍的屋頂是連在一起的。', [
      [
        '掀瓦斷火路',
        '一組在還沒燒到的地方花約 12 秒掀瓦鋸樑，之後火不會再從屋頂傳過去',
        (/** @type {any} */ i, /** @type {any} */ b) => tacRidgeAsk(i, b),
      ],
      [
        '先集中射水',
        '所有人專心滅火；火沒壓下來之前，屋頂的火會繼續往隔壁傳',
        (/** @type {any} */ i) => radio(i, '指揮官', '先把火壓下來，屋頂晚一點再處理。'),
      ],
    ]);
  }
  if (G.st === 'no' && G.w > 10 && (B.sop || !B.played) && !B.dec) tacRidgeAsk(inc, B);
  if (G.st !== 'wait' || !tacRidgeCrew(B)) return;
  G.t += dt;
  if (G.t < TAC_RIDGE_T) return;
  G.st = 'cut';
  radio(inc, '現場', '屋瓦掀開、木樑鋸斷了，火路斷了，隔壁間守得住。');
  tacEvt(inc, B, 'milestone', '屋頂斷火路完成');
}

/** @param {any} B */
function tacRidgeHTML(B) {
  const G = B.ridge;
  if (!G) return '';
  const tx = G.st === 'cut' ? '火路已斷開' : G.st === 'wait' ? '等小組掀瓦（' + Math.round((G.t / TAC_RIDGE_T) * 100) + '%）' : '木樑相連，火會往隔壁傳'; // prettier-ignore
  return (
    '<div class="row"><span>屋頂</span><span>' +
    tx +
    (G.st === 'no'
      ? ' <button data-tridge="1" title="一組在還沒燒到的地方掀瓦鋸樑，約 12 秒">掀瓦斷火路</button>'
      : '') +
    '</span></div>'
  );
}

/** 下一步：已經有小組在裡面滅火，屋頂的火路還沒斷 @param {any} B */
function tacRidgeHow(B) {
  const G = B.ridge;
  if (!G || G.st !== 'no' || !B.sq.some((/** @type {any} */ q) => !q.down && tacIn(q) && q.line)) return null;
  if (!B.cells.some((/** @type {any} */ x) => x.h > 0.3)) return null;
  return { how: '火會沿著屋頂的木樑傳到隔壁間：到「結構與設施」按「掀瓦斷火路」' };
}

/** 稻埕：水泥地、曬穀的竹蓆、一口井 @param {CanvasRenderingContext2D} g @param {number[]} r @param {any} n */
function tacCourtDraw(g, r, n) {
  const [x, y, w, h] = r,
    u = Math.min(w, h);
  g.fillStyle = '#6b6457';
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(0,0,0,.16)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 1; i < 5; i++) {
    g.moveTo(x + (w * i) / 5, y);
    g.lineTo(x + (w * i) / 5, y + h);
  }
  for (let i = 1; i < 4; i++) {
    g.moveTo(x, y + (h * i) / 4);
    g.lineTo(x + w, y + (h * i) / 4);
  }
  g.stroke();
  // 曬穀的竹蓆
  for (let i = 0; i < 2; i++) {
    const mx = x + w * (0.12 + i * 0.2),
      my = y + h * (0.2 + hsh(n.c + i, 77) * 0.1);
    g.fillStyle = '#8d7238';
    g.fillRect(mx, my, w * 0.16, h * 0.3);
    g.fillStyle = '#c49a3c';
    g.fillRect(mx + 2, my + 2, w * 0.16 - 4, h * 0.3 - 4);
  }
  // 井
  g.fillStyle = '#8b8a84';
  g.beginPath();
  g.arc(x + w * 0.84, y + h * 0.3, u * 0.09, 0, 7);
  g.fill();
  g.fillStyle = '#16212b';
  g.beginPath();
  g.arc(x + w * 0.84, y + h * 0.3, u * 0.055, 0, 7);
  g.fill();
}
