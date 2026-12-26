// 補習班火警：樓上幾層是補習班，學生先帶到樓下集合。請老師點名才知道少了誰、最後在哪一間；沒點名就得一間一間找
'use strict';

Object.assign(TACK, {
  cramfire: { f: [4, 6], lay: 'corridor', k: [2, 3], b: 0, vic: [1, 3], gas: 0.1, ofF: 1, ofK: 'copyrm' },
});
Object.assign(TAC_RK, {
  cramrm: { n: '教室', fk: 1, sr: 1 },
  copyrm: { n: '影印室', fk: 1.35, sr: 1.2 },
});
TAC_KINDS.cramfire = ['cramrm', 'cramrm', 'cramrm', 'office'];
TAC_CVW.cramfire = TAC_OFW;

/** 點名要幾秒；多算的那一位，家長多久後打電話來 */
const TAC_ROLL_T = { count: 9, call: 22 };

/** 一樓是店面，二樓起到倒數第二層是補習班，再上去是住家；要在起火點決定之前呼叫 @param {any} inc @param {any} B @param {(f: number, c: number, k: string) => void} use */
function tacCramFloors(inc, B, use) {
  if (inc.k !== 'cramfire') return;
  const f0 = B.bf + 1,
    f1 = Math.max(f0, Math.min(B.F - 2, f0 + 2)),
    rooms = B.L.N.filter(
      (/** @type {any} */ n) => n.ty === 'room' && !n.court && !n.ev && !/^(bath|wc)$/.test(n.kind),
    ).sort((/** @type {any} */ a, /** @type {any} */ b) => a.gw * a.gh - b.gw * b.gh);
  for (const [i, n] of rooms.entries())
    for (let f = B.bf; f < B.F; f++)
      use(f, n.c, f < f0 ? 'shop' : f > f1 ? 'bed' : i ? 'cramrm' : f === f0 ? 'copyrm' : 'office');
  B.L.nm = '補習班';
  B.roll = { f0, f1, st: 'wait', t: 0, w: 0, extra: 0 };
}

/** 沒下來的學生都在補習班的樓層；要在受困者決定之後、tacSelfInit 之前呼叫 @param {any} inc @param {any} B */
function tacCramPost(inc, B) {
  const R = B.roll;
  if (inc.k !== 'cramfire' || !R) return;
  const at = B.cells.filter(
    (/** @type {any} */ x) =>
      x.f >= R.f0 && x.f <= R.f1 && x.ty === 'room' && !(x.f === B.of && x.c === B.oc) && !B.L.N[x.c].ev,
  );
  const cls = at.filter((/** @type {any} */ x) => tacK(B, x.f, x.c) === 'cramrm'),
    wc = at.filter((/** @type {any} */ x) => /^(bath|wc)$/.test(tacK(B, x.f, x.c)));
  if (!cls.length) return;
  let n = 0;
  for (const x of B.cells) {
    n += x.vic || 0;
    x.vic = 0;
  }
  for (let i = 0; i < n; i++) (wc.length && rng() < 0.25 ? pick(wc) : pick(cls)).vic++;
  // 有時候老師會多算一位：家長早就接走了
  R.extra = rng() < 0.3 ? 1 : 0;
  B.hint = -1;
  B.intro =
    '補習班火警：' +
    tacFlr(B, R.f0) +
    (R.f1 > R.f0 ? '到' + tacFlr(B, R.f1) : '') +
    '是補習班，學生在樓下集合。先請老師點名，才知道少了誰、最後在哪一間；一組壓制火勢，一組上去找人。';
}

/** 補習班樓層還沒找到的人所在的房間 @param {any} B */
const tacRollLeft = (B) =>
  B.cells.filter((/** @type {any} */ x) => x.f >= B.roll.f0 && x.f <= B.roll.f1 && (x.vic || 0) + (x.hid || 0) > 0);

/** 請老師點名 @param {any} inc @param {any} B */
function tacRollGo(inc, B) {
  const R = B.roll;
  if (!R || R.st !== 'wait') return;
  R.st = 'count';
  R.t = TAC_ROLL_T.count;
  radio(inc, '指揮官', '請各班老師拿點名簿點名，少了誰、最後在哪一間教室，都告訴我。');
}

/** 點完名：少了幾位、最後在哪裡 @param {any} inc @param {any} B */
function tacRollDone(inc, B) {
  const R = B.roll,
    left = tacRollLeft(B),
    n = left.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + (x.vic || 0) + (x.hid || 0), 0);
  R.st = 'done';
  R.n = n + R.extra;
  for (const x of left) {
    // 知道最後在哪一間，回頭找過的那間也會再仔細找一次
    x.vic += x.hid || 0;
    x.hid = 0;
    x.rep = 1;
    if (x.sl) x.sl = 0;
  }
  if (!R.n) {
    radio(inc, '補習班老師', '點完了，全部的學生都在這裡，一個都沒有少！');
    tacEvt(inc, B, 'milestone', '點名完成，學生都到齊');
    return;
  }
  radio(
    inc,
    '補習班老師',
    '點完了，還少 ' +
      R.n +
      ' 位！' +
      left
        .map(
          (/** @type {any} */ x) =>
            (/^(bath|wc)$/.test(tacK(B, x.f, x.c)) ? '有人說要去' : '有人最後在') + tacNm(B, x.f, x.c),
        )
        .join('，') +
      (R.extra ? (left.length ? '，另外一位' : '這一位') + '沒有人看到他去哪裡。' : '。'),
  );
  tacEvt(inc, B, 'warn', '點名少 ' + R.n + ' 位學生', 0, left.length ? [left[0].f, left[0].c] : undefined);
  R.t = TAC_ROLL_T.call;
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacRollStep(inc, B, dt) {
  const R = B.roll;
  if (!R || R.st === 'end') return;
  R.w += dt;
  if (R.st === 'wait' && R.w > 7 && (B.sop || !B.played)) tacRollGo(inc, B);
  if (R.st === 'wait' || (R.t -= dt) > 0) return;
  if (R.st === 'count') return tacRollDone(inc, B);
  R.st = 'end';
  if (!R.extra) return;
  R.extra = 0;
  R.n--;
  radio(inc, '補習班老師', '那一位的媽媽剛剛打電話來，說提早接走了，人在家裡！不用再找他了。');
}

/** 「下一步」 @param {any} B @returns {TacHow | null} */
function tacRollHow(B) {
  const R = B.roll;
  if (!R || R.st !== 'wait') return null;
  return { how: '還不知道學生有沒有全部下來：到「結構與設施」按「請老師點名」' };
}

/** 結案清單 @param {any} B @returns {any[]} */
function tacRollItems(B) {
  const R = B.roll;
  if (!R) return [];
  const ok = R.st === 'end' || (R.st === 'done' && !R.extra);
  return [
    {
      ok,
      tx: ok ? '學生人數已點清' : R.st === 'done' ? '還有一位學生下落不明' : '學生人數還沒點清',
      how:
        R.st === 'wait' ? '到「結構與設施」按「請老師點名」' : R.st === 'count' ? '老師正在點名' : '老師正在聯絡家長',
    },
  ];
}

/** @param {any} B */
function tacRollHTML(B) {
  const R = B.roll;
  if (!R) return '';
  const left = R.st === 'wait' || R.st === 'count' ? [] : tacRollLeft(B).filter((/** @type {any} */ x) => x.rep),
    tx =
      R.st === 'wait'
        ? '還沒點名'
        : R.st === 'count'
          ? '點名中（' + Math.ceil(R.t) + ' 秒）'
          : R.n
            ? '少 ' + R.n + ' 位' + (left.length ? '，還沒找到的在樓上' : R.extra ? '，正在聯絡家長' : '，都找到了')
            : '全部到齊';
  return (
    '<div class="row"><span>學生點名</span><span>' +
    tx +
    (R.st === 'wait' ? ' <button data-troll="1" title="約 9 秒，就知道少了誰、最後在哪一間">請老師點名</button>' : '') +
    '</span></div>' +
    (left.length
      ? '<div class="row"><span>最後在哪裡</span><span>' +
        left.map((/** @type {any} */ x) => tacNm(B, x.f, x.c)).join('、') +
        '</span></div>'
      : '')
  );
}
