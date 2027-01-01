// 鄰接房屋與防火巷：哪幾側隔著防火巷、有沒有後門。防火巷很窄，只有人能走進去，不能停車、架梯，也沒有過渡射水的站位
// 由地點的雜湊決定，不耗用模擬亂數；同一個地點每次都一樣
'use strict';

/** 屋後、兩側有防火巷的比例，防火巷那一側有後門的比例與上鎖的比例；heat 隔著防火巷時鄰棟受熱的倍率 */
const TAC_ALLEY = { rear: 0.65, side: 0.3, rearDoor: 0.65, sideDoor: 0.35, lock: 0.6, heat: 0.4 };

/** 這一側是不是防火巷 @param {any} B @param {string} s */
const tacAlley = (B, s) => !!(B.sd && B.sd[s] && !B.sd[s].road && B.sd[s].alley);
/** 這一側緊貼鄰棟，人也站不進去 @param {any} B @param {string} s */
const tacWalled = (B, s) => !B.out && !B.sd[s].road && B.sd[s].nm === '鄰棟' && !B.sd[s].alley;
/** 防火巷的後門 @param {any} B @param {string | null | undefined} s */
const tacBackDoor = (B, s) => B.ents.find((/** @type {any} */ e) => e.back && e.side === s);
/** 店面鐵捲門與後門鎖著時，裡面的人也不從這裡出去 @param {any} e */
const tacEntShut = (e) => !!((e.shop || e.back) && e.lock);
/** 出入口的稱呼 @param {any} e */
const tacEntNm = (e) => (e && e.gate ? e.gateNm || '圍籬閘門' : e && e.back ? '後門' : '入口');

/** 開場：決定防火巷與後門（出入口排好之後） @param {any} inc @param {any} B */
function tacAlleyInit(inc, B) {
  if (B.out || B.ship || inc.hist) return;
  const sd = B.sd,
    nb = TAC_SIDES.filter((s) => !sd[s].road && sd[s].nm === '鄰棟'),
    h = (/** @type {string} */ s, /** @type {number} */ i) => hsh(K(inc.x, inc.y) + 7, s.charCodeAt(0) * 5 + i),
    rear = (/** @type {string} */ s) => tacOpp(s, B.arr);
  for (const s of nb) if (h(s, 1) < (rear(s) ? TAC_ALLEY.rear : TAC_ALLEY.side)) sd[s].alley = 1;
  // 屋後的防火巷要走得進去：旁邊沒有路也沒有防火巷時，從其中一側留一條
  const open = (/** @type {string} */ s) => !sd[s].road || sd[s].road !== 4;
  for (const s of nb) {
    if (!sd[s].alley || !rear(s)) continue;
    const adj = TAC_SIDES.filter((o) => o !== s && !tacOpp(o, s));
    if (adj.some((o) => (sd[o].road && open(o)) || sd[o].alley || sd[o].nm !== '鄰棟')) continue;
    sd[h(s, 2) < 0.5 ? adj[0] : adj[1]].alley = 1;
  }
  if (B.rtf || (B.T && B.T.rtf)) return; // 嫌犯還在裡面：警方只守臨路的出入口
  for (const s of nb)
    if (sd[s].alley && B.L.ent[s] !== undefined && h(s, 3) < (rear(s) ? TAC_ALLEY.rearDoor : TAC_ALLEY.sideDoor))
      B.ents.push({ side: s, c: B.L.ent[s], back: 1, lock: h(s, 4) < TAC_ALLEY.lock ? 1 : 0 });
}

/** 這一側的名稱，防火巷與後門一起說 @param {any} B @param {string} s */
const tacSideNm = (B, s) =>
  B.sd[s].nm + (tacAlley(B, s) ? (tacBackDoor(B, s) ? '（防火巷，有後門）' : '（隔防火巷）') : '');

/** 窗戶都不面向道路時的原因 @param {any} B @param {string[]} wins @param {string} what 做不到的事 @param {string} why 其他原因 */
const tacAlleyWhy = (B, wins, what, why) =>
  wins.some((s) => tacAlley(B, s)) ? '此室窗戶面向防火巷，巷子太窄，只能走人，無法' + what : why;
