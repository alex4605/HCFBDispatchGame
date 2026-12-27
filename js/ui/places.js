// 地圖上可以點開的地標：市政府、市議會、警察局局本部，以及有搶救資料的大型場所
// 選取方式和消防學校一樣用保留的負數 id；大型場所共用一個 id，另外記選了哪一處
'use strict';

/** 選取用的保留負數 id（-7～-10 見 school.js 與 hq.js） */
/** @type {Record<string, { id: number, html: (m: any) => string }>} */
const PLACE = {
  polhq: { id: -11, html: () => polHqHTML() },
  city: { id: -12, html: () => cityHallHTML() },
  council: { id: -13, html: () => councilHTML() },
  cga: { id: -15, html: (m) => cgaHqHTML(m) },
  doh: { id: -16, html: () => dohHqHTML() },
};
const VENUE_ID = -14;
/** 目前選取的大型場所 */
let venueSel = '';

/** 目前選取的地標（沒有就 null） */
function placeSel() {
  if (sel === null || sel > -11 || sel < -16) return null;
  if (sel === VENUE_ID) return venues().find((m) => venueKey(m) === venueSel) || null;
  return LMK.find((m) => PLACE[m.k] && PLACE[m.k].id === sel) || null;
}
function placeHTML() {
  const m = placeSel();
  return !m ? '' : PLACE[m.k] ? PLACE[m.k].html(m) : venueHTML(m);
}
/** 選取一個地標（不移動鏡頭） */
function placePick(m) {
  sel = PLACE[m.k] ? PLACE[m.k].id : VENUE_ID;
  if (sel === VENUE_ID) venueSel = venueKey(m);
  selU = null;
}
/** 點到地標就選取，回傳有沒有點到 */
function placeHit(x, y) {
  const m = LMK.find((q) => (PLACE[q.k] || VENUE[q.k]) && x >= q.x0 && x <= q.x0 + q.w && y >= q.y0 && y <= q.y0 + q.h);
  if (m) placePick(m);
  return !!m;
}
/** 由按鈕前往：k 為 city／council／polhq／cga／doh */
function placeGo(k) {
  const m = LMK.find((q) => q.k === k);
  if (!m) return;
  placePick(m);
  center({ x: m.p[0], y: m.p[1] });
}
