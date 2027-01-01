// 辦公大樓機房火警：電腦機房有氣體滅火設備，放出來很快就能把火悶熄，但裡面不能有人；火太大才放就壓不住
'use strict';

Object.assign(TACK, {
  officefire: { f: [6, 10], lay: 'corridor', k: [3, 3], b: 0.4, vic: [0, 2], ofK: 'srvroom', ofF: 1 },
});
Object.assign(TAC_RK, { srvroom: { n: '電腦機房', fk: 1.1, sr: 1.1 } });
TAC_KINDS.officefire = ['office', 'office', 'office', 'meet'];
TAC_CVW.officefire = TAC_OFW;

/** 按下去到放出來的警報秒數 */
const TAC_GASX_T = 8;
/** 火勢超過這個程度，氣體只壓得小、悶不熄 */
const TAC_GASX_MAX = 0.62;

/** 樓上某一層的一間單獨隔間是電腦機房；要在起火點決定之前呼叫 @param {any} inc @param {any} B @param {any} T @param {(f: number, c: number, k: string) => void} use */
function tacOfficeFloors(inc, B, T, use) {
  if (inc.k !== 'officefire') return;
  const { L, F, bf } = B,
    f = bf + 1 + Math.floor(rng() * Math.max(1, F - bf - 2)),
    alone = L.N.filter(
      (/** @type {any} */ n) =>
        n.ty === 'room' &&
        !n.court &&
        !n.ev &&
        n.kind !== 'wc' &&
        !(n.nbF && n.nbF[f] && n.nbF[f].length) &&
        n.nb.every((/** @type {number} */ o) => L.N[o].ty === 'hall'),
    ).sort((/** @type {any} */ a, /** @type {any} */ b) => b.gw * b.gh - a.gw * a.gh);
  T.ofF = f - bf;
  L.nm = '辦公大樓';
  if (alone.length) use(f, alone[Math.min(1, alone.length - 1)].c, 'srvroom');
}

/** 機房的門關著；偶爾有工程師進去關機還沒出來。要在火勢初始化之後呼叫 @param {any} inc @param {any} B */
function tacOfficeInit(inc, B) {
  if (inc.k !== 'officefire' || tacK(B, B.of, B.oc) !== 'srvroom') return;
  const x = tacCel(B, B.of, B.oc);
  x.h = 0.42 + rng() * 0.08;
  for (const o of B.L.N[B.oc].nb) if (!tacOpn(B, B.oc, o, B.of)) B.cd.add(tacDK(B, B.of, B.oc, o));
  // 受困者多半在外面的辦公室；約四分之一是還在機房裡的工程師
  const inn = rng() < 0.25;
  if (x.vic && !inn) {
    const y = B.cells.find(
      (/** @type {any} */ z) => z.f === B.of && z.ty === 'room' && z !== x && /^(office|meet)$/.test(tacK(B, z.f, z.c)),
    );
    if (y) y.vic += x.vic;
    else B.vtot -= x.vic;
    x.vic = 0;
  } else if (!x.vic && inn) {
    x.vic = 1;
    B.vtot++;
  }
  B.gasx = { f: B.of, c: B.oc, st: 'ready', t: 0, w: 0, inn: inn ? 1 : 0 };
  B.intro = '辦公大樓機房火警：電腦機房有氣體滅火設備，趁火還小放出來很快就能悶熄。放之前要確認裡面沒有人。';
}

/** 現在不能放的原因 @param {any} B */
function tacGasxNo(B) {
  const G = B.gasx;
  if (!G.said) return '正在向資訊主管確認機房裡有沒有人';
  if (B.sq.some((/** @type {any} */ q) => !q.down && tacIn(q) && q.f === G.f && q.c === G.c))
    return '小組還在機房裡，先退出來再放';
  return '';
}

/** 啟動氣體滅火；不能放時回傳原因 @param {any} inc @param {any} B */
function tacGasxGo(inc, B) {
  const G = B.gasx;
  if (!G || G.st !== 'ready') return '';
  const no = tacGasxNo(B);
  if (no) return no;
  G.st = 'count';
  G.t = TAC_GASX_T;
  radio(inc, '指揮官', '準備放氣體滅火，機房警報響了，所有人離開門口，門不要打開。');
  return '';
}

/** 氣體放出來 @param {any} inc @param {any} B */
function tacGasxFire(inc, B) {
  const G = B.gasx,
    x = tacCel(B, G.f, G.c),
    big = x.h > TAC_GASX_MAX;
  G.st = 'done';
  G.big = big ? 1 : 0;
  x.o2 = 12;
  x.gh = (x.gh || 0) * 0.5;
  x.h = big ? x.h * 0.5 : 0;
  x.bd = 1;
  for (const o of B.L.N[G.c].nb) if (!tacOpn(B, G.c, o, G.f)) B.cd.add(tacDK(B, G.f, G.c, o));
  if (x.vic > 0) {
    x.vh = Math.max(0.12, Math.min(x.vh || 1, 0.8) - 0.4);
    x.why = 'hurt';
    x.rep = 1;
    radio(inc, '資訊主管', '監視器看到裡面有人倒在地上！他還沒出來氣體就放了！');
    tacEvt(inc, B, 'danger', '放氣體時機房裡還有人', 1);
    repLose(1, '人還在裡面就放氣體滅火', inc);
  }
  radio(
    inc,
    '防災中心',
    big ? '氣體放完了，火變小但還在燒，要派水線進去收。' : '氣體放完，看不到火光了。派一組帶水線進去檢查，把餘燼收掉。',
  );
  tacEvt(inc, B, 'milestone', big ? '氣體滅火壓低火勢' : '氣體滅火成功');
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacGasxStep(inc, B, dt) {
  const G = B.gasx;
  if (!G) return;
  G.w += dt;
  const x = tacCel(B, G.f, G.c);
  if (G.st === 'ready' && G.w > 3 && !G.said) {
    G.said = 1;
    if (x.vic > 0) {
      x.rep = 1;
      radio(inc, '資訊主管', '有一位工程師進去機房關機，到現在還沒出來！先不要放氣體！');
      tacDecide(inc, B, 'gasx', '機房裡可能還有人，氣體要不要放？', '起火的機房在' + tacNm(B, G.f, G.c) + '。', [
        ['先派人進去找', '找到人帶出來之後再放；這段時間火會繼續變大', () => {}],
        [
          '現在就放',
          '火多半會熄，但裡面的人會缺氧倒下，救出來時狀況會很差',
          (/** @type {any} */ i, /** @type {any} */ b) => tacGasxGo(i, b),
        ],
      ]);
    } else radio(inc, '資訊主管', '機房裡面的人都出來了，門我有關上，氣體滅火可以放。');
  }
  // 沒有人下令：確定裡面沒有人，標準作業就放
  if (G.st === 'ready' && G.w > 14 && (B.sop || !B.played) && !(x.vic > 0) && !tacGasxNo(B)) tacGasxGo(inc, B);
  if (G.st !== 'count') return;
  G.t -= dt;
  if (G.t <= 0) tacGasxFire(inc, B);
}

/** 「下一步」 @param {any} B @returns {TacHow | null} */
function tacGasxHow(B) {
  const G = B.gasx;
  if (!G || G.st === 'done') return null;
  const at = { f: G.f, c: G.c },
    x = tacCel(B, G.f, G.c);
  if (G.st === 'count') return { how: '氣體再 ' + Math.ceil(G.t) + ' 秒放出來，不要打開機房的門', ...at };
  // 火太大時氣體悶不熄，回到一般的射水提示
  if (x.h < 0.04 || x.h > TAC_GASX_MAX || tacGasxNo(B)) return null;
  if (x.rep && x.vic > 0)
    return { how: '機房裡還有人，先不要放氣體：派小組到' + tacNm(B, G.f, G.c) + '「初期搜索」', ...at };
  return { how: '趁火還小，到「結構與設施」按「放出氣體滅火」，火會自己悶熄', ...at };
}

/** @param {any} B */
function tacGasxHTML(B) {
  const G = B.gasx;
  if (!G) return '';
  const no = G.st === 'ready' ? tacGasxNo(B) : '',
    x = tacCel(B, G.f, G.c),
    tx =
      G.st === 'count'
        ? '警報中（' + Math.ceil(G.t) + ' 秒）'
        : G.st === 'done'
          ? '已放完'
          : x.rep && x.vic > 0
            ? '可以用，裡面可能有人'
            : '可以用';
  return (
    '<div class="row"><span>機房氣體滅火</span><span>' +
    tx +
    (G.st === 'ready'
      ? ' <button data-tgasx="1"' +
        (no ? ' disabled title="' + esc(no) + '"' : ' title="約 8 秒後放出；裡面有人會缺氧倒下，火太大時只壓得小"') +
        '>放出氣體滅火</button>'
      : '') +
    '</span></div>'
  );
}
