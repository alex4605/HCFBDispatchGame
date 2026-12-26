// 旅館火警：客房門都是自動上鎖，一間一間破門很慢；向櫃台拿萬用房卡和房客名冊，門才開得快、也知道哪幾間有人住
'use strict';

Object.assign(TACK, {
  hotelfire: { f: [4, 7], lay: 'corridor', k: [3, 3], b: 0, vic: [2, 6], poor: 0.3 },
});
TAC_KINDS.hotelfire = ['guestrm'];
TAC_CVW.hotelfire = { end: 0.3, center: 0.3, lshape: 0.2, cross: 0.1, ring: 0.1 };

/** 客房上鎖的比例 */
const TAC_HOTEL_LK = 0.85;
/** 拿到房卡要幾秒：櫃台還待得住人、櫃台都是煙要等主管從外面拿備用的來 */
const TAC_HOTEL_T = { desk: 8, late: 28 };
/** 沒有人下令時，標準作業在第一組到場後幾秒去拿 */
const TAC_HOTEL_SOP = 15;

/** 1F 是大廳 @param {any} inc @param {any} B @param {(f: number, c: number, k: string) => void} use */
function tacHotelFloors(inc, B, use) {
  if (inc.k !== 'hotelfire') return;
  B.L.nm = '旅館';
  for (const n of B.L.N)
    if (n.ty === 'room' && !n.court && !n.ev && n.kind !== 'wc') use(B.bf, n.c, n.small ? 'store' : 'lobby');
  // 樓上每層只留一間備品室，其餘都是客房
  const st = B.L.N.filter((/** @type {any} */ n) => n.ty === 'room' && n.kind === 'store').sort(
    (/** @type {any} */ a, /** @type {any} */ b) => a.gw * a.gh - b.gw * b.gh,
  );
  for (const n of st.slice(1)) for (let f = B.bf + 1; f < B.F; f++) use(f, n.c, 'guestrm');
}

/** 客房的門 @param {any} B @returns {any[]} */
function tacHotelDoors(B) {
  const L = [];
  for (let f = B.bf + 1; f < B.F; f++)
    for (const n of B.L.N)
      if (n.ty === 'room' && tacK(B, f, n.c) === 'guestrm')
        for (const o of n.nb) if (B.L.N[o].ty !== 'room' && !tacOpn(B, n.c, o, f)) L.push(tacDK(B, f, n.c, o));
  return L;
}

/** 房門自動上鎖；要在門與自衛消防編組都建好之後呼叫 @param {any} inc @param {any} B */
function tacHotelInit(inc, B) {
  if (inc.k !== 'hotelfire') return;
  B.hotel = { st: 'no', t: 0, w: 0 };
  tacHotelDoors(B).forEach((dk, i) => {
    if (B.fd.has(dk) || hsh(inc.id * 31 + i, 881) > TAC_HOTEL_LK) return;
    B.lk.add(dk);
    B.cd.add(dk);
  });
  B.intro = '旅館火警：客房門會自動上鎖，逐間破門很慢。先向櫃台拿萬用房卡和房客名冊，再從起火層開始逐間找人。';
  if (B.sdb && B.sdb.lv === 'good') {
    B.intro = '旅館火警：員工已經在門口準備好萬用房卡和房客名冊，從起火層開始逐間找人。';
    tacHotelGot(inc, B, true);
  }
}

/** 請櫃台交出房卡 @param {any} inc @param {any} B */
function tacHotelAsk(inc, B) {
  const H = B.hotel;
  if (!H || H.st !== 'no') return;
  const desk = tacDeskOK(B);
  H.st = 'wait';
  H.t = desk ? TAC_HOTEL_T.desk : TAC_HOTEL_T.late;
  radio(inc, '指揮官', desk ? '請櫃台把萬用房卡跟房客名冊拿出來。' : '櫃台都是煙，請旅館主管把備用房卡送過來。');
}

/** 拿到房卡：門不用破壞，名冊上有人住的房間標出來（有的房客剛好外出） @param {any} inc @param {any} B @param {boolean} [quiet] */
function tacHotelGot(inc, B, quiet) {
  B.hotel.st = 'got';
  for (const dk of tacHotelDoors(B)) B.lk.delete(dk);
  let n = 0;
  for (const x of B.cells) {
    if (x.f <= B.bf || tacK(B, x.f, x.c) !== 'guestrm' || x.srch >= 1) continue;
    const r = hsh(inc.id * 31 + x.f * 97 + x.c, 882);
    if (x.vic > 0 ? r < 0.85 : r < 0.06) {
      x.rep = 1;
      n++;
    }
  }
  if (quiet) return;
  radio(inc, '櫃台', '房卡在這裡，每一間都能開。名冊上還沒看到人出來的有 ' + n + ' 間，都幫你們圈起來了。');
  tacEvt(inc, B, 'milestone', '拿到萬用房卡與房客名冊');
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacHotelStep(inc, B, dt) {
  const H = B.hotel;
  if (!H || H.st === 'got') return;
  if (H.st === 'no') {
    if (B.sop || !B.played) H.w += dt;
    if (H.w > TAC_HOTEL_SOP) tacHotelAsk(inc, B);
    return;
  }
  H.t -= dt;
  if (H.t <= 0) tacHotelGot(inc, B);
}

/** 「下一步」：還沒拿房卡就先拿 @param {any} B @returns {TacHow | null} */
const tacHotelHow = (B) =>
  B.hotel && B.hotel.st === 'no'
    ? { how: '客房門都上鎖：到「結構與設施」按「拿萬用房卡」，不用逐間破門，也知道哪幾間有人' }
    : null;

/** @param {any} B */
function tacHotelHTML(B) {
  const H = B.hotel;
  if (!H) return '';
  return (
    '<div class="row"><span>客房門鎖</span><span>' +
    (H.st === 'no'
      ? '都上鎖 <button data-tcard="ask" title="向櫃台拿萬用房卡和房客名冊">拿萬用房卡</button>'
      : H.st === 'wait'
        ? '房卡送來中（約 ' + tacRS(H.t) + '）'
        : '已有萬用房卡與名冊') +
    '</span></div>'
  );
}
