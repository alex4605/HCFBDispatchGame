// 機場場內配置（座標以機場範圍左上角 AP.x0,AP.y0 為原點，所以地圖位移後仍成立）：
// 東西向扁長方形，南側一條跑道（RUN）與平行滑行道（車輛可行駛，等級「滑行道」）、跑道聯絡滑行道；
// 北側由西往東是機場消防隊、航廈、塔台、貨運站、修護棚廠、油庫，前面一條機場聯絡道接環場道路
'use strict';
const AL = {
  runways: [9],
  rx: [2, 36], // 跑道列、跑道起訖欄（東西向長方形）
  twys: [7], // 平行滑行道列
  links: [3, 12, 25, 35], // 跑道與平行滑行道之間的聯絡滑行道欄
  term: [8, 17, 2, 3],
  apron: [6, 19, 4, 6], // [欄起, 欄迄, 列起, 列迄]
  tower: [21, 2],
  arff: [4, 3],
  cargo: [23, 27, 2, 3],
  hangar: [29, 33, 2, 3],
  fuel: [35, 37, 2, 3],
};
/** 是不是在機場圍牆內：裡面沒有一般路燈、路口號誌與標線 */
const onAirport = (x, y) => !!AP && x >= AP.x0 && x <= AP.x1 && y >= AP.y0 && y <= AP.y1;
// 基礎地圖生成時呼叫（AP 已設定、場內道路已清除）
function airportLayout() {
  const A = AP;
  if (!A) return;
  const W = A.x1 - A.x0 + 1,
    H = A.y1 - A.y0 + 1,
    at = (i, j) => K(A.x0 + i, A.y0 + j),
    road = (i, j, g) => {
      if (i < 0 || j < 0 || i >= W || j >= H) return;
      const k = at(i, j);
      RD[k] = 2;
      RGF[k] = g;
    };
  for (const r of AL.runways) for (let i = AL.rx[0]; i <= AL.rx[1]; i++) RUN[at(i, r)] = 1;
  for (let i = AL.rx[0]; i <= AL.rx[1]; i++) road(i, AL.twys[0], RGK.TWY);
  for (const c of AL.links) road(c, AL.twys[0] + 1, RGK.TWY);
  // 機場聯絡道：西側兩個管制門，沿航廈前、貨運站與棚廠前往東；欄 3 接到平行滑行道
  for (let i = 0; i <= AL.fuel[1]; i++) road(i, 1, RGK.AIRS);
  for (let i = 0; i <= 3; i++) road(i, 5, RGK.AIRS);
  for (let j = 1; j < AL.twys[0]; j++) for (const c of [3, 21, 34]) road(c, j === 2 && c === 21 ? 1 : j, RGK.AIRS);
}
// 繪製用：航廈 10、停機坪 11、塔台 12、貨運站 19、修護棚廠 20、油庫 21
function airportCrops() {
  const A = AP;
  if (!A) return;
  const set = (i0, i1, j0, j1, v) => {
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const k = K(A.x0 + i, A.y0 + j);
        if (!RD[k]) CROP[k] = v;
      }
  };
  set(AL.term[0], AL.term[1], AL.term[2], AL.term[3], 10);
  set(AL.apron[0], AL.apron[1], AL.apron[2], AL.apron[3], 11);
  set(AL.tower[0], AL.tower[0], AL.tower[1], AL.tower[1], 12);
  set(...AL.cargo, 19);
  set(...AL.hangar, 20);
  set(...AL.fuel, 21);
}
// 機場消防栓：航廈前與貨運站、棚廠、油庫前的勤務道，平行滑行道沿線，以及跑道聯絡滑行道
function airportHydrants() {
  const A = AP;
  if (!A || !S || !S.hyd) return;
  const T = AL.twys[0],
    pts = [];
  for (const i of [3, 8, 13, 18, 24, 29, 34, 37]) pts.push([i, 1]);
  for (let i = 3; i <= AL.rx[1]; i += 4) pts.push([i, T]);
  for (const i of AL.links) pts.push([i, T + 1]);
  for (const [i, j] of pts) {
    const x = A.x0 + i,
      y = A.y0 + j;
    if (RD[K(x, y)] && !S.hyd.some((h) => h[0] === x && h[1] === y)) S.hyd.push([x, y]);
  }
}
