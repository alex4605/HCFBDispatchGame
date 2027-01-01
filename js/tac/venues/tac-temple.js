// 宮廟火警：木造屋頂、金紙與供桌燒得快；信徒急著進去請神尊，要決定護送他們請出來，還是拉封鎖線不准進
'use strict';

Object.assign(TACK, {
  templefire: { f: [1, 2], lay: 'open', k: [2, 3], st: 1, b: 0, vic: [0, 2], gas: 0.4, thin: 1 },
});
TAC_KINDS.templefire = ['sidehall', 'sidehall', 'store', 'office'];

/** 神尊受熱到這個程度就保不住（熱度乘秒數） */
const TAC_IDOL_MAX = 22;
/** 小組在正殿要多久才能把神尊請出來 */
const TAC_IDOL_T = 9;
/** 沒有人處理時，信徒自己衝進去的時間 */
const TAC_IDOL_RUN = 45;

/** 1F 最大間是正殿，放神尊 @param {any} inc @param {any} B @param {(f: number, c: number, k: string) => void} use */
function tacTempleFloors(inc, B, use) {
  if (inc.k !== 'templefire') return;
  const L = B.L.N.filter((/** @type {any} */ n) => n.ty === 'room' && !n.court && !n.small).sort(
    (/** @type {any} */ a, /** @type {any} */ b) => b.gw * b.gh - a.gw * a.gh,
  );
  if (!L.length) return;
  use(B.bf, L[0].c, 'mainhall');
  B.L.nm = '宮廟';
  B.idol = { f: B.bf, c: L[0].c, st: 'in', heat: 0, t: 0 };
  B.intro = '宮廟火警：屋頂是木頭，金紙和供桌燒得快。信徒急著進去請神尊，要先把人攔在外面。';
}

/** 木造、金紙多：接報時已經燒到隔壁間；要在火勢初始化之後呼叫 @param {any} inc @param {any} B */
function tacTempleInit(inc, B) {
  if (inc.k !== 'templefire') return;
  for (const x of B.cells) if (x.ty === 'room') x.fk = (x.fk || 1) * 1.3;
  const o = tacCel(B, B.of, B.oc),
    n = B.L.N[B.oc];
  o.h = Math.max(o.h, 0.65);
  o.s = Math.max(o.s, 0.7);
  for (const c of [...n.nb, ...n.wl]) {
    const x = tacCel(B, B.of, c);
    if (x.ty !== 'room') continue;
    x.h = Math.max(x.h, 0.3 + rng() * 0.15);
    x.s = Math.max(x.s, 0.5);
    break;
  }
}

/** @param {any} inc @param {any} B @param {'esc' | 'hold'} k */
function tacIdolSet(inc, B, k) {
  const I = B.idol;
  if (!I || I.st !== 'in') return;
  I.st = k;
  if (k === 'esc') radio(inc, '指揮官', '派進正殿的小組順便把神尊請出來，信徒在外面等，不要跟進去。');
  else radio(inc, '指揮官', '封鎖線拉起來，誰都不能進去，火滅了再去看神尊。');
}

/** 正殿裡現在有沒有能幫忙搬的小組 @param {any} B */
const tacIdolCrew = (B) =>
  B.sq.find((/** @type {any} */ q) => !q.down && q.f === B.idol.f && q.c === B.idol.c && tacIn(q) && q.ty !== 'robot');

/** @param {any} inc @param {any} B @param {number} dt */
function tacIdolStep(inc, B, dt) {
  const I = B.idol;
  if (!I || I.end) return;
  const x = tacCel(B, I.f, I.c);
  if (x.h > 0.25) I.heat += x.h * dt * (B.sq.some((/** @type {any} */ q) => q.f === I.f && q.c === I.c && q.line) ? 0.3 : 1); // prettier-ignore
  if (I.heat >= TAC_IDOL_MAX) {
    I.end = 'lost';
    radio(inc, '現場', '正殿的神尊燒到了，廟方的人在外面看著，有人哭了。');
    tacEvt(inc, B, 'warn', '神尊沒能保住');
    repLose(1, '宮廟神尊受損', inc);
    return;
  }
  I.w = (I.w || 0) + dt;
  if (I.st === 'in' && I.w > 10 && !I.ask) {
    I.ask = 1;
    radio(inc, '廟方', '神尊還在裡面！讓我們進去請出來，很快就好！');
    tacDecide(inc, B, 'idol', '信徒要進去請神尊，怎麼辦？', '神尊在' + tacNm(B, I.f, I.c) + '，火還在燒。', [
      [
        '拉封鎖線，誰都不准進',
        '沒有人會衝進去；神尊能不能保住，看火多快壓下來',
        (/** @type {any} */ i, /** @type {any} */ b) => tacIdolSet(i, b, 'hold'),
      ],
      [
        '由小組請出來',
        '進到正殿的小組多花約 9 秒把神尊帶出來，信徒留在外面',
        (/** @type {any} */ i, /** @type {any} */ b) => tacIdolSet(i, b, 'esc'),
      ],
    ]);
  }
  if (I.st === 'in' && I.w > 25 && (B.sop || !B.played) && !B.dec) tacIdolSet(inc, B, 'esc');
  // 一直沒有人管：有信徒自己跑進去
  if (I.st === 'in' && I.w > TAC_IDOL_RUN && !B.dec) {
    I.st = 'hold';
    x.vic++;
    x.vh = Math.min(x.vh || 1, 0.9);
    x.rep = 1;
    B.vtot++;
    radio(inc, '廟方', '有人跑進去請神尊了，到現在還沒出來！');
    tacEvt(inc, B, 'danger', '一名信徒衝進正殿', 1);
  }
  if (I.st === 'esc' && tacIdolCrew(B) && x.h < 0.6) {
    I.t += dt;
    if (I.t >= TAC_IDOL_T) tacIdolSaved(inc, B, '小組把神尊請出來了，廟方在廟埕接手。');
  } else if (x.h < 0.04 && !B.cells.some((/** @type {any} */ y) => y.h >= 0.04))
    tacIdolSaved(inc, B, '火滅了，神尊只有燻黑，廟方說擦一擦就好，謝謝大家。');
}

/** @param {any} inc @param {any} B @param {string} tx */
function tacIdolSaved(inc, B, tx) {
  B.idol.end = 'ok';
  radio(inc, '現場', tx);
  tacEvt(inc, B, 'milestone', '神尊平安');
  repGain(1, '保住宮廟神尊', inc);
}

const TAC_IDOL_ST = { in: '信徒想進去請出來', hold: '封鎖線已拉起，火滅後再看', esc: '等小組進正殿請出來' };
/** @param {any} B */
function tacIdolHTML(B) {
  const I = B.idol;
  if (!I) return '';
  const tx = I.end === 'ok' ? '平安' : I.end ? '沒能保住' : TAC_IDOL_ST[/** @type {'in'} */ (I.st)];
  return (
    '<div class="row"><span>正殿神尊</span><span>' +
    tx +
    (I.st === 'in' && !I.end
      ? ' <button data-tidol="hold" title="誰都不准進去">拉封鎖線</button> <button data-tidol="esc" title="進到正殿的小組順便帶出來">由小組請出來</button>'
      : '') +
    '</span></div>'
  );
}
