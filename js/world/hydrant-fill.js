// 補消防栓：郊區過渡帶與鄉間的幹道、一般道路，沿路太久沒有消防栓就補一支
// 位置只看地圖與既有的消防栓，不呼叫 rng()：原有的栓不動，舊存檔讀進來也會補上
'use strict';
/** 沿路多少格內要有一支（1 格約 35 公尺）：郊區約 280 公尺、鄉間約 420 公尺 */
const HYD_GAP_SUB = 8,
  HYD_GAP_RUR = 12;

/** 農地工廠旁：沒有拉過消防水管 @param {number} x @param {number} y */
const hydDry = (x, y) => LMK.some((m) => m.hid && Math.abs(m.p[0] - x) + Math.abs(m.p[1] - y) <= 5);

/** 這一格該多密；0＝不補（棋盤市區、田間小路、山區、機場、港區、農地工廠旁） @param {number} x @param {number} y */
function hydGap(x, y) {
  const k = K(x, y),
    t = TR[k];
  if ((RD[k] !== 2 && RD[k] !== 3) || (t !== 0 && t !== 5 && t !== 6)) return 0;
  if (hydDry(x, y)) return 0;
  return isSub(x, y) ? HYD_GAP_SUB : inCity(x, y) ? 0 : HYD_GAP_RUR;
}

/** 從一支消防栓沿平面道路往外算距離，只更新比原本近的格 @param {Uint8Array} D @param {number[]} h */
function hydSpread(D, h) {
  let edge = [K(h[0], h[1])];
  D[edge[0]] = 0;
  for (let d = 1; d < HYD_GAP_RUR && edge.length; d++) {
    const next = [];
    for (const k of edge) {
      const x = (k / N) | 0,
        y = k % N;
      for (const [dx, dy] of DIR) {
        const c = cls(x + dx, y + dy),
          j = K(x + dx, y + dy);
        if (!c || c === 4 || !linkOK(RD[k], c) || D[j] <= d) continue;
        D[j] = d;
        next.push(j);
      }
    }
    edge = next;
  }
}

/** 開新局與讀檔重建地圖時，接在原有消防栓之後呼叫 */
function hydrantFill() {
  const D = new Uint8Array(N * N).fill(255);
  for (const h of S.hyd) hydSpread(D, h);
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      const gap = hydGap(x, y);
      if (!gap || D[K(x, y)] < gap) continue;
      S.hyd.push([x, y]);
      hydSpread(D, [x, y]);
    }
  // 山區隧道兩端洞口外各一支（農地工廠旁除外）
  for (const T of TUNNELS) {
    if (T.sea) continue;
    for (const { a } of T.mouths)
      if (!hydDry(a[0], a[1]) && !S.hyd.some((h) => h[0] === a[0] && h[1] === a[1])) S.hyd.push([a[0], a[1]]);
  }
}
