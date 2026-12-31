// 報廢車輛停進訓練中心的舊車停車場：保養廠辦報廢與出勤撞毀的車，照報廢先後一格一格停
// 停滿以後，新來的換掉停最久的那輛（已經拍賣拖走），其他車留在原本的格子
// 只記畫面要用的欄位，不用亂數；停車場畫在 js/render/school-closeup.js
'use strict';
const SCRAP_LOT_KEEP = 24; // 最多記幾輛（比停車格多就夠用）

/**
 * 停車場的紀錄，先報廢的在前；n 是第幾輛報廢的車，決定停哪一格
 * 還沒有這份紀錄的舊存檔，用理賠紀錄裡撞毀的車接上
 * @returns {any[]}
 */
function scrapLotList() {
  if (S.scrapLot) return S.scrapLot;
  return (S.crashLog || [])
    .filter((r) => r.severe)
    .reverse()
    .map((r, n) => ({ n, cs: r.cs, code: r.code, day: r.day, crash: 1 }));
}

/** 一輛車報廢了，拖進停車場 @param {any} u @param {boolean} crash 是不是出勤撞毀的 */
function scrapLotAdd(u, crash) {
  const L = scrapLotList(),
    V = u.vstats || {};
  L.push({
    n: L.length ? L[L.length - 1].n + 1 : 0,
    cs: u.cs,
    code: u.code,
    day: S.day,
    crash: crash ? 1 : 0,
    // 外觀照原車：車頂配置看車號與分隊，底盤世代與雲梯長度看改裝
    id: u.id,
    si: u.si,
    lv: tacVehLv(u),
    len: V.ladLen,
    body: u.cfg && u.cfg.body ? { ...u.cfg.body } : undefined,
  });
  S.scrapLot = L.slice(-SCRAP_LOT_KEEP);
}

/** 現在停在場上的車：每輛配到第幾個車位 @param {number} cap 可用的車位數 @returns {{ i: number, r: any }[]} */
function scrapLotParked(cap) {
  return cap > 0
    ? scrapLotList()
        .slice(-cap)
        .map((r) => ({ i: r.n % cap, r }))
    : [];
}
