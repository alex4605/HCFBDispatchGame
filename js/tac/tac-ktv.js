// KTV 火警：包廂隔音又開著音樂，裡面的人聽不到警報。先關掉音響、開大燈，客人才會開門往外走
'use strict';

Object.assign(TACK, {
  ktvfire: { f: [3, 5], lay: 'corridor', k: [3, 3], b: 0, vic: [3, 7], poor: 0.5 },
});
TAC_KINDS.ktvfire = ['ktv', 'ktv', 'ktv', 'ktv', 'ktv', 'kitchen'];
TAC_CVW.ktvfire = { ring: 0.3, end: 0.25, center: 0.2, cross: 0.15, ushape: 0.1 };

/** 包廂裡沒聽到警報的比例 */
const TAC_KTV_DEAF = 0.75;
/** 關音響要幾秒：櫃台沒有煙時、櫃台進不去改關總電源時 */
const TAC_KTV_T = { desk: 6, main: 16 };
/** 沒有人下令時，標準作業在第一組到場後幾秒處理 */
const TAC_KTV_SOP = 18;

/** 1F 是櫃台與等候區 @param {any} inc @param {any} B @param {(f: number, c: number, k: string) => void} use */
function tacKtvFloors(inc, B, use) {
  if (inc.k !== 'ktvfire') return;
  B.L.nm = 'KTV';
  for (const n of B.L.N)
    if (n.ty === 'room' && !n.court && !n.ev && !/^(kitchen|wc)$/.test(n.kind))
      use(B.bf, n.c, n.small ? 'store' : 'lobby');
}

/** 誰沒聽到警報；要在 tacSelfInit 之後呼叫 @param {any} inc @param {any} B */
function tacKtvInit(inc, B) {
  if (inc.k !== 'ktvfire') return;
  B.ktv = { on: 1, t: 0 };
  B.intro = 'KTV 火警：包廂隔音，裡面還開著音樂，客人聽不到警報。先關掉音響、開大燈，再逐間找人。';
  // 訓練良好的員工已經先關了
  if (B.sdb && B.sdb.lv === 'good') {
    B.ktv.on = 0;
    B.intro = 'KTV 火警：員工已經關掉音響、請客人離開，還沒出來的人要逐間找。';
    return;
  }
  for (const x of B.cells)
    if (x.vic > 0 && !x.why && x.s < 0.2 && tacK(B, x.f, x.c) === 'ktv')
      if (hsh(inc.id * 31 + x.f * 97 + x.c, 871) < TAC_KTV_DEAF) x.why = 'song';
}

/** 櫃台還待得住人嗎 @param {any} B */
const tacKtvDesk = (B) =>
  B.cells.some((/** @type {any} */ x) => x.f === B.bf && tacK(B, x.f, x.c) === 'lobby' && x.s < 0.4 && x.h < 0.2);

/** 開始關音響 @param {any} inc @param {any} B */
function tacKtvCut(inc, B) {
  const K = B.ktv;
  if (!K || K.on !== 1) return;
  const desk = tacKtvDesk(B);
  K.on = 2;
  K.t = desk ? TAC_KTV_T.desk : TAC_KTV_T.main;
  radio(inc, '指揮官', desk ? '櫃台把音響全部關掉、燈打開，廣播請客人走樓梯。' : '櫃台都是煙，改從外面關掉總電源。');
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacKtvStep(inc, B, dt) {
  const K = B.ktv;
  if (!K || !K.on) return;
  if (K.on === 1) {
    if ((B.sop || !B.played) && B.sq.some((/** @type {any} */ q) => !q.down && q.task) && (K.w = (K.w || 0) + dt) > TAC_KTV_SOP) tacKtvCut(inc, B); // prettier-ignore
    return;
  }
  K.t -= dt;
  if (K.t > 0) return;
  K.on = 0;
  let n = 0;
  for (const x of B.cells)
    if (x.why === 'song') {
      x.why = '';
      x.vgo = S.t + 4 + hsh(inc.id * 31 + x.f * 97 + x.c, 872) * 8;
      n += x.vic;
    }
  radio(inc, '現場', n ? '音樂停了，有包廂的門打開，客人開始往外走。' : '音樂停了，走廊聽得到警報聲。');
  tacEvt(inc, B, 'milestone', 'KTV 音響已關閉');
}

/** 「下一步」：音樂還開著就先關 @param {any} B @returns {TacHow | null} */
function tacKtvHow(B) {
  if (!B.ktv || !B.ktv.on) return null;
  if (B.ktv.on === 2) return null;
  return { how: '包廂還開著音樂，客人聽不到警報：到「結構與設施」按「關掉音響」' };
}

/** @param {any} B */
function tacKtvHTML(B) {
  if (!B.ktv) return '';
  const K = B.ktv;
  return (
    '<div class="row"><span>包廂音響</span><span>' +
    (K.on === 1
      ? '還開著 <button data-tktv="cut" title="關掉以後，包廂裡的人才聽得到警報">關掉音響</button>'
      : K.on
        ? '關閉中（約 ' + tacRS(K.t) + '）'
        : '已關閉') +
    '</span></div>'
  );
}
