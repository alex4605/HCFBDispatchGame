// 義消活動與防火宣導的公務用車：活動辦理後，依規模與性質派出不同數量的警備車（載人、載物、交管），列在「公務案件」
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
    none = { n: 0, sent: 0 };
  if (!n) return none;
  const sis = [];
  for (let i = 0; i < S.nst; i++) if (sec === 'all' || civSectorOfStation(SPOT[i].n) === sec) sis.push(i);
  // 有些分隊附近剛好找不到能停車的地方：換一個分隊再找
  let si = 0,
    p = null;
  for (let k = 0; k < 12 && !p; k++) p = stnRtSpot((si = sis.length ? pick(sis) : 0));
  if (!p) return none;
  return civCarPush(n, p, { n: title, dur: def.car[1], addr: SPOT[si].n + '分隊轄區・' + def.car[2] });
}

/**
 * 排入同一場活動的警備車並馬上派車；同一場的車共用第一輛的編號，清單上合成一張卡片
 * @param {number} n @param {{x:number,y:number,ax:number,ay:number}} p @param {any} o @returns {{ n: number, sent: number }}
 */
function civCarPush(n, p, o) {
  const gid = uid,
    out = { n: 0, sent: 0 };
  for (let i = 0; i < n; i++) {
    const d = {
      id: uid++,
      code: '警',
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
      civ: gid,
      ...o,
    };
    S.duties.push(d);
    out.n++;
    if (dutyAutoSend(d, false)) out.sent++;
  }
  return out;
}

/** 防火宣導要幾輛警備車：要帶住警器、煙霧體驗器材的兩輛，其他一輛 */
const PREV_CAR_N = { smoke: 2, escape: 2 };
/**
 * 防火宣導的公務用車：到宣導地點，途中沒有車就先排著，等不到車由承辦人自行前往，不扣評鑑
 * @param {string} a 宣導種類 @param {number} x @param {number} y @param {string} addr
 */
function prevCarDuties(a, x, y, addr) {
  // 宣導地點不一定緊鄰道路：由近到遠找第一個能停車的位置
  for (let r = 0; r <= 6; r++)
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const e = nbRoad(x + i, y + j);
        if (e)
          return civCarPush(
            PREV_CAR_N[a] || 1,
            { x: x + i, y: y + j, ax: e[0], ay: e[1] },
            { n: FI_ACT[a].n, dur: 90, addr, pv: 1 },
          );
      }
  return { n: 0, sent: 0 };
}

/** 同一場活動的所有用車（不是活動用車就只有自己） @param {any} d @returns {any[]} */
const dutyMates = (d) => (d.civ ? S.duties.filter((x) => x.civ === d.civ) : [d]);
/** 公務結束或取消：移出清單；正在看這張卡片時，改看同一場還沒結束的車 @param {any} d */
function dutyDrop(d) {
  const i = S.duties.indexOf(d);
  if (i >= 0) S.duties.splice(i, 1);
  if (sel !== d.id) return;
  const m = d.civ && S.duties.find((x) => x.civ === d.civ);
  sel = m ? m.id : null;
}
/** 整批派遣：同一場還沒派到車的全部派最近的待命車 @param {any} d @returns {number} 派出輛數 */
function dutySendAll(d) {
  let n = 0;
  for (const x of dutyMates(d)) if (!x.unit && dutyAutoSend(x, false)) n++;
  return n;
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
