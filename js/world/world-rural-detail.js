// 鄉間地圖：地址、地景細節、快速道路與里程
'use strict';

// 鄉間地址：最近的鄉鎮＋里名／路名
const RADDR = {
  杉嶺: ['山仙路', '清水路', '中正路', '合森路'],
  甲嵐: ['文化路', '中正路', '和安街', '東安街'],
  茂谷: ['茂谷巷', '多拉巷', '萬嶺巷', '山地門路'],
  湖濱: ['中山路', '民生路', '忠孝街', '保生路'],
  茄萊: ['濱海路', '民權路', '茄萊路', '白沙路'],
  田埔: ['崗安路', '南安路', '古亭路', '新興路'],
  路田: ['中山路', '大埤路', '國昌路', '竹東街'],
  阿荷: ['中正路', '民生路', '崗原北路', '復安路'],
  旗峰: ['中山路', '延平一路', '峰嵐路', '中華路'],
  美里: ['中山路', '美興街', '泰安路', '中正路'],
  大榕: ['中興路', '龍眼路', '竹寮路', '檨腳路'],
  林港: ['林港北路', '沿海路', '東林西路', '王公路'],
  六溪: ['光復路', '中正路', '新威路', '荖溪路'],
};
function ruralAddr(x, y) {
  const ind = industryAddr(x, y);
  if (ind) return ind;
  let b = RTOWN[0],
    bd = 1e9;
  for (const t of RTOWN) {
    const d = Math.hypot(t.c[0] - x, t.c[1] - y);
    if (d < bd) {
      bd = d;
      b = t;
    }
  }
  const near = bd <= b.r + 1;
  const ham = !near && hamletAt(x, y);
  if (ham) return b.n + '區' + ham.n + ' ' + (1 + Math.floor(rng() * 160)) + '號';
  return (
    b.n +
    '區' +
    (near
      ? pick(RADDR[b.n]) + (1 + Math.floor(rng() * 400)) + '號'
      : pick(['農路', '產業道路', '鄉道', '堤防道路']) + '旁 ' + pick(['一', '二', '三', '五', '七', '九']) + '鄰')
  );
}
// 鄉間地貌細節：作物分區、灌溉水圳、光電魚塭、學校、高壓電塔線（只影響繪製，不影響路網與案件）
// CROP：1 稻田 2 香蕉園 3 檳榔園 4 溫室 5 果園 6 旱作 7 光電魚塭 8 學校操場 9 鐵皮工廠
//       10 航廈 11 停機坪 12 塔台 19～21 機場建物（airport.js） 13～17 消防訓練中心（school.js）
let PYLON = [];
function ruralDetail() {
  CROP.fill(0);
  CANAL.fill(0);
  const T = {};
  for (const t of RTOWN) T[t.n] = t.c;
  const nearT = (x, y, a) => {
    let n = 0;
    for (let dx = -a; dx <= a; dx++)
      for (let dy = -a; dy <= a; dy++) {
        const xx = x + dx,
          yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < N && yy < N && TR[K(xx, yy)] === 2) n++;
      }
    return n;
  };
  // 以 3×3 上下的區塊決定作物，讓同一片田一致；每排錯開、寬窄不一，不排成棋盤
  const blk = (x, y, s) => {
    const j = ((y + 1.6 * Math.sin(x / 9) + 2) / 3) | 0,
      i = ((x + ((j * 7) % 5) + 1.4 * Math.sin(y / 7)) / (3 + (j % 3) * 0.5)) | 0;
    let h = ((i * 73856093) ^ (j * 19349663) ^ (s * 83492791)) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 1274126177) >>> 0;
    return (h >>> 0) / 4294967296;
  };
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      const k = K(x, y);
      if (inCity(x, y)) continue;
      if ((TR[k] === 5 && !isSub(x, y)) || (TR[k] === 5 && !inCity(x, y))) {
        const b = blk(x, y, 1),
          dq = Math.hypot(x - T['旗峰'][0], y - T['旗峰'][1]),
          dm = Math.hypot(x - T['美里'][0], y - T['美里'][1]),
          hill = nearT(x, y, 3);
        let c = 1;
        if (hill > 4 && b < 0.55) c = 3;
        else if (dq < 16 && b < 0.5) c = 2;
        else if (dm < 12 && b < 0.25) c = 4;
        else if (y > OY + Z(100) && b < 0.35) c = 6;
        else if (b > 0.86) c = 5;
        else if (b > 0.8) c = 4;
        CROP[k] = c;
      } else if (TR[k] === 6 && blk(x, y, 2) < 0.3) CROP[k] = 7;
    }
  // 郊區的鐵皮工廠、倉庫（CROP 9）
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      const k = K(x, y);
      if (TR[k] !== 0 || RD[k] || !isSub(x, y) || inFacility(x, y)) continue;
      if (blk(x, y, 5) < 0.38) CROP[k] = 9;
    }
  // 機場：航廈、停機坪、塔台、貨運站、修護棚廠、油庫（配置見 airport.js）
  airportCrops();
  // 學校：每個鄉鎮邊緣一處操場
  for (const t of RTOWN) {
    for (let tries = 0; tries < 30; tries++) {
      const x = t.c[0] + Math.round((rng() - 0.5) * 2 * t.r),
        y = t.c[1] + Math.round((rng() - 0.5) * 2 * t.r),
        k = K(x, y);
      if (x < 0 || y < 0 || x >= N || y >= N || RD[k] || TR[k] !== 0 || inFacility(x, y)) continue;
      CROP[k] = 8;
      break;
    }
  }
  // 灌溉水圳：從港屏溪或山腳往平原流，沿田埂轉折，不穿越道路以外的設施（遇路以涵洞通過）
  const starts = [
    [riverX(OY + 70) - 2, OY + 70],
    [riverX(OY + 100) - 2, OY + 100],
    [riverX(OY + 125) - 2, OY + 125],
    [OX + 124, mtnEdge(OX + 124) + 1],
    [OX + 112, mtnEdge(OX + 112) + 1],
    [OX + 128, mtnEdge(OX + 128) + 2],
    [OX + 30, OY - 10],
    [OX + 55, OY - 6],
  ];
  for (const s of starts) {
    let x = Math.round(s[0]),
      y = Math.round(s[1]),
      d = x > CITY + 18 ? 1 : 2;
    const tx = s[1] < OY ? s[0] + (rng() - 0.5) * 30 : OX + CITY + 2 + rng() * 20,
      ty = s[1] < OY ? OY - 1 : s[1] + 20 + rng() * 25;
    for (let i = 0; i < 70; i++) {
      if (x < 0 || y < 0 || x >= N || y >= N || inCity(x, y)) break;
      const k = K(x, y);
      if (TR[k] === 1 || (TR[k] === 2 && i > 3)) break;
      if (TR[k] === 5 && !RD[k]) CANAL[k] = 1;
      const dx = tx - x,
        dy = ty - y;
      if (Math.abs(dx) + Math.abs(dy) < 2) break;
      if (rng() < 0.25) d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 1) : dy > 0 ? 2 : 3;
      x += DIR[d][0];
      y += DIR[d][1];
    }
  }
  // 高壓電塔線：從市區東緣往東南穿過農田到港屏溪
  PYLON = [];
  const a = [OX + CITY + 1, OY + 56],
    b = [OX + 138, OY + 116],
    n = 14;
  for (let i = 0; i <= n; i++) PYLON.push([a[0] + ((b[0] - a[0]) * i) / n + 0.5, a[1] + ((b[1] - a[1]) * i) / n + 0.5]);
}
// 台 88 快速道路：國道一號往東，高架經大埕一帶到港屏溪（往南屏），沿途幾處匝道
function expressway88() {
  let xs = 0;
  for (let x = Math.round(36 * MF); x < 44 * MF; x++) if (HG[K(x, bend(HW88, x))] === RGK.HWE) xs = x;
  const xe = N - 1 - SHX, // 過港屏溪大橋往南屏，出地圖
    cells = layBend(HW88, xs + 1, xe, false, RGK.EXP),
    k0 = K(xs, bend(HW88, xs));
  RD[k0] = 7;
  HWL[k0] = 0; // 與國一系統交流道
  // 匝道：與地面道路交會處設菱形匝道（RD 7）
  for (const u of [50, 63, 71, 84]) {
    let bk = -1,
      bd = 14;
    for (const [x, y] of cells) {
      const k = K(x, y),
        d = Math.abs(x - u * MF);
      if (d < bd && bendFlat(HW88, x) && HWL[k] && RD[k] >= 2 && RD[k] <= 3) {
        bd = d;
        bk = k;
      }
    }
    if (bk < 0) continue;
    RD[bk] = 7;
    HWL[bk] = 0;
  }
  ROUTES.push({ n: '台88', g: RGK.EXP, cells });
}
// 道路分級：依生成時的指定（RGF）、功能類別（RD）與所在區域決定每格的地面道路等級 RG
function roadGrades() {
  // 市區的台 1 線：中段一條南北向幹道
  const c1 = RC.reduce((b, v) => (Math.abs(v - OX - 36) < Math.abs(b - OX - 36) ? v : b), RC[0]),
    cells = [];
  for (let y = OY; y < OY + CITY; y++) {
    const k = K(c1, y);
    if (RD[k] >= 2 && RD[k] !== 4 && RD[k] !== 7) {
      RGF[k] = RGK.PROV;
      cells.push([c1, y]);
    }
  }
  ROUTES.push({ n: '台1', g: RGK.PROV, cells });
  const inTown = (x, y) => RTOWN.some((t) => Math.hypot(x - t.c[0], y - t.c[1]) <= t.r + 1.5);
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      const k = K(x, y),
        r = RD[k];
      if (!r) {
        RG[k] = 0;
        continue;
      }
      if (r === 4) {
        RG[k] = HG[k] === RGK.EXP ? RGK.EXP : HG[k] === RGK.HWG ? RGK.HWG : RGK.HWE;
        continue;
      }
      if (r === 7) {
        RG[k] = RGK.RAMP;
        continue;
      }
      if (HWL[k] && HG[k] === RGK.HWG) {
        RG[k] = RGK.UND;
        continue;
      }
      if (RGF[k] && !(r === 1 && RGF[k] < RGK.IND)) {
        RG[k] = RGF[k];
        continue;
      }
      if (inCity(x, y)) RG[k] = r === 1 ? RGK.PATH : r === 5 ? RGK.IND : RGK.CITY;
      else RG[k] = r === 1 ? (inTown(x, y) ? RGK.PATH : RGK.IND) : r === 5 ? RGK.IND : RGK.TWN;
    }
}
// 國道／快速道路名稱：依旁邊的高速公路格判斷
/**
 * 國道里程：依地圖位置換算，不會出現超過路線全長的里程
 * 國道1號南北向（本市段 340K～372K），國道10號（0K～34K）與台88線（0K～22K）東西向
 * @param {string} n 路線名 @param {number} x @param {number} y @returns {{ dir: string[], km: string }}
 */
function hwMile(n, x, y) {
  const at = (a, b, k0, k1) => (k0 + Math.max(0, Math.min(1, (a - b[0]) / (b[1] - b[0]))) * (k1 - k0)).toFixed(1) + 'K';
  if (n === '國道1號') return { dir: ['南下', '北上'], km: at(y, [0, 170], 340, 372) };
  return { dir: ['東向', '西向'], km: n === '國道10號' ? at(x, [25, 150], 0, 34) : at(x, [90, 249], 0, 22) };
}
function hwName(x, y) {
  for (let d = 0; d <= 2; d++)
    for (let a = -d; a <= d; a++)
      for (let b = -d; b <= d; b++) {
        const xx = x + a,
          yy = y + b;
        if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
        const k = K(xx, yy);
        if (HG[k] === RGK.EXP) return '台88線快速道路';
        if (HG[k]) {
          return ROUTES.some((r) => r.n === '國1' && r.cells.some((q) => q[0] === xx && q[1] === yy))
            ? '國道1號'
            : '國道10號';
        }
      }
  return '國道1號';
}
