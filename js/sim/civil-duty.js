// 義消活動的公務用車：活動辦理後，依規模與性質派出不同數量的警備車（載人、載物、交管），列在「公務案件」
// 自動派最近的待命警備車，沒有車時先排著、有車就補上；等不到車由義消自己張羅，不扣評鑑
'use strict';

/** 等車的時限（遊戲秒），比一般公務長 */
const CIV_CAR_WAIT = 150;
/** 餐會、招募營、典禮：都市板塊分隊多、人多，再加一輛 */
const CIV_CAR_BIG = new Set(['banquet', 'youth_rec', 'honor_pass']);

/** 這場活動要幾輛警備車 @param {string} sec @param {any} def */
function civCarN(sec, def) {
  if (!def.car) return 0;
  const n = S.duties ? SPOT.slice(0, S.nst).filter((p) => sec === 'all' || civSectorOfStation(p.n) === sec).length : 0;
  return def.car[0] + (CIV_CAR_BIG.has(def.k) && n >= 8 ? 1 : 0);
}

/**
 * 建立活動的公務用車並馬上派車；活動地點在該板塊某個分隊附近
 * @param {string} sec urban、rural 或 all @param {any} def @param {string} title @returns {{ n: number, sent: number }}
 */
function civCarDuties(sec, def, title) {
  const n = civCarN(sec, def),
    out = { n: 0, sent: 0 };
  if (!n) return out;
  const sis = [];
  for (let i = 0; i < S.nst; i++) if (sec === 'all' || civSectorOfStation(SPOT[i].n) === sec) sis.push(i);
  // 有些分隊附近剛好找不到能停車的地方：換一個分隊再找
  let si = 0,
    p = null;
  for (let k = 0; k < 12 && !p; k++) p = stnRtSpot((si = sis.length ? pick(sis) : 0));
  if (!p) return out;
  const gid = uid; // 同一場活動的車共用第一輛的編號，清單上合成一列
  for (let i = 0; i < n; i++) {
    const d = {
      id: uid++,
      n: title,
      code: '警',
      dur: def.car[1],
      rep: 0.4,
      sc: 15,
      ev: null,
      x: p.x,
      y: p.y,
      ax: p.ax,
      ay: p.ay,
      left: CIV_CAR_WAIT,
      unit: null,
      run: 0,
      addr: SPOT[si].n + '分隊轄區・' + def.car[2],
      civ: gid,
    };
    S.duties.push(d);
    out.n++;
    if (dutyAutoSend(d, false)) out.sent++;
  }
  return out;
}

/** 活動紀錄後面的派車說明 @param {{ n: number, sent: number }} r */
function civCarNote(r) {
  if (!r.n) return '';
  return '；出動警備車 ' + r.n + ' 輛' + (r.sent < r.n ? '（' + (r.n - r.sent) + ' 輛等車中）' : '');
}

/** 還沒派到車的活動用車：每 5 秒再找一次 @param {any} d */
function civCarRetry(d) {
  if (S.t < (d.tryT || 0)) return;
  d.tryT = S.t + 5;
  dutyAutoSend(d, false);
}
