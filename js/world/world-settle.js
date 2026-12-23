// 鄉間與山區的農路、產業道路、對岸、散落聚落與沿海漁港
'use strict';
// 鄉間稀疏農路：從鄉間既有道路出發走 4～12 格，遇到其他道路就接上（小環路），不穿越山區、水域、國道與快速道路
// box：[x0,y0,x1,y1] 只在這個範圍內出發（區域加密用）；省略為全圖
const inBox = (b, x, y) => !b || (x >= b[0] && y >= b[1] && x <= b[2] && y <= b[3]);
function farmRoads(n, box) {
  const seeds = [];
  for (let x = 1; x < N - 1; x++)
    for (let y = 1; y < N - 1; y++) {
      const k = K(x, y),
        r = RD[k];
      if (inBox(box, x, y) && r >= 1 && r <= 3 && !inCity(x, y) && TR[k] !== 2 && TR[k] !== 4 && TR[k] !== 7)
        seeds.push([x, y]);
    }
  for (let i = 0; i < n && seeds.length; i++) {
    let [x, y] = seeds[Math.floor(rng() * seeds.length)],
      d = Math.floor(rng() * 4);
    const L = 4 + Math.floor(rng() * 9),
      add = [];
    let ok = true;
    for (let s = 0; s < L; s++) {
      if (s > 1 && rng() < 0.2) d = (d + (rng() < 0.5 ? 1 : 3)) % 4;
      const nx = x + DIR[d][0],
        ny = y + DIR[d][1];
      if (nx < 1 || ny < 1 || nx >= N - 1 || ny >= N - 1 || inCity(nx, ny)) {
        ok = s > 2;
        break;
      }
      const k = K(nx, ny);
      if (
        TR[k] === 1 ||
        TR[k] === 2 ||
        TR[k] === 4 ||
        TR[k] === 7 ||
        HG[k] ||
        RD[k] === 4 ||
        RD[k] === 7 ||
        RD[k] === 5 ||
        held(nx, ny) ||
        inFacility(nx, ny)
      ) {
        ok = s > 2;
        break;
      }
      if (RD[k]) {
        ok = s >= 2;
        break;
      } // 接上其他道路
      let nb = 0;
      for (let j = 0; j < 4; j++) {
        const xx = nx + DIR[j][0],
          yy = ny + DIR[j][1];
        if ((xx !== x || yy !== y) && cls(xx, yy)) nb++;
      }
      if (nb > 1) {
        ok = s > 2;
        break;
      } // 避免貼著既有道路平行走
      add.push(k);
      x = nx;
      y = ny;
    }
    if (ok)
      for (const k of add) {
        RD[k] = 1;
        RGF[k] = RGK.IND;
        if (TR[k] === 6) TR[k] = 5;
      }
  }
}
// 山區產業道路：從山區既有道路出發，沿等高線蜿蜒，接上另一條道路才保留（不留死路）
function mtnRoads(n, box) {
  const seeds = [];
  for (let x = 1; x < N - 1; x++)
    for (let y = 1; y < N - 1; y++) {
      const k = K(x, y);
      if (inBox(box, x, y) && RD[k] && TR[k] === 2 && RD[k] !== 4 && RD[k] !== 7 && !HWL[k]) seeds.push([x, y]);
    }
  for (let i = 0; i < n && seeds.length; i++) {
    let [x, y] = seeds[Math.floor(rng() * seeds.length)],
      d = Math.floor(rng() * 4);
    const L = 5 + Math.floor(rng() * 14),
      add = [];
    let ok = false;
    for (let s = 0; s < L; s++) {
      if (s > 1 && rng() < 0.3) d = (d + (rng() < 0.5 ? 1 : 3)) % 4;
      const nx = x + DIR[d][0],
        ny = y + DIR[d][1];
      if (nx < 1 || ny < 1 || nx >= N - 1 || ny >= N - 1) break;
      const k = K(nx, ny);
      if (TR[k] === 1 || HG[k] || RD[k] === 4 || RD[k] === 7 || held(nx, ny) || inFacility(nx, ny)) break;
      if (RD[k]) {
        ok = s >= 3 && !add.includes(k);
        break;
      }
      let nb = 0;
      for (let j = 0; j < 4; j++) {
        const xx = nx + DIR[j][0],
          yy = ny + DIR[j][1];
        if ((xx !== x || yy !== y) && cls(xx, yy)) nb++;
      }
      if (nb > 1) {
        ok = s >= 3;
        add.push(k);
        break;
      }
      add.push(k);
      x = nx;
      y = ny;
    }
    if (ok)
      for (const k of add) {
        RD[k] = TR[k] === 2 ? 5 : 1;
        RGF[k] = RGK.IND;
      }
  }
}
// 港屏溪對岸是南屏縣：不屬於本市，只留農地與河灘，拆掉省道和快速道路以外的路
function farBank() {
  const far = (x, y) => x > riverX(y);
  for (let x = N - 40; x < N; x++)
    for (let y = 0; y < N; y++) {
      const k = K(x, y);
      if (!far(x, y)) continue;
      if (TR[k] === 0 || TR[k] === 6) TR[k] = 5;
      if ((RD[k] === 1 || RD[k] === 2 || RD[k] === 5) && !HWL[k]) RD[k] = RGF[k] = 0;
    }
  // 只剩半截的橋也拆掉
  for (let n = 1; n;) {
    n = 0;
    for (let x = N - 40; x < N - 1; x++)
      for (let y = 1; y < N - 1; y++) {
        const k = K(x, y);
        if ((RD[k] !== 6 && !(far(x, y) && RD[k] === 3)) || HWL[k]) continue;
        if (DIR.filter((d) => cls(x + d[0], y + d[1])).length > 1) continue;
        RD[k] = RGF[k] = 0;
        n++;
      }
  }
}
// 散落的小聚落：東南平原、溪岸、山區部落；每個聚落有短街，並和鄰近的聚落或鄉鎮以鄉道（山區為產業道路）相連
const HAMLET = /** @type {[string, number, number, number][]} */ ([
  ['竹寮', 80, 60.5, 2.2],
  ['昭光', 75, 68, 2.4],
  ['潮寮', 67.5, 71, 2],
  ['過溪', 84, 70.5, 2],
  ['翁園', 91, 64, 2.6],
  ['磚窯', 95.5, 74.5, 2],
  ['溪洲', 87.5, 79.5, 2.6],
  ['三隆', 76.5, 77, 2],
  ['中庄', 69, 84, 2.2],
  ['溪尾', 98, 84.5, 2],
  ['九曲寮', 106.5, 72, 2.4],
  ['溪畔', 107, 58, 2.4],
  ['溪口', 105, 83, 2],
  ['港埔', 24.5, 78, 2.2],
  ['鳳林', 41, 80.5, 2.2],
  ['福安', 77, 49.5, 1.8],
  ['中寮', 85, 42, 1.8],
  ['竹滬', 15, -14.5, 2],
  ['北嶺', 33, -16.5, 2],
  ['木寨', 67, -17, 1.8],
  ['霧嶺', 73, -25, 1.6],
  ['桃谷', 81, -20, 1.8],
  ['寶萊', 88.5, -5, 2.4],
  ['楠瑪', 103, -20, 1.8],
  ['多拉', 107, 4, 1.8],
  ['萬嶺', 107, 29, 1.8],
  ['月眉', 75, 5.5, 2],
  ['尾庄', 66.5, 11.5, 1.8],
  ['新威', 91, 22, 1.8],
]);
const HLINK = [
  ['木寨', '田埔'],
  ['木寨', '霧嶺'],
  ['霧嶺', '桃谷'],
  ['桃谷', '寶萊'],
  ['寶萊', '六溪'],
  ['桃谷', '楠瑪'],
  ['楠瑪', '多拉'],
  ['多拉', '甲嵐'],
  ['多拉', '萬嶺'],
  ['萬嶺', '茂谷'],
  ['月眉', '六溪'],
  ['月眉', '尾庄'],
  ['月眉', '木寨'],
  ['寶萊', '月眉'],
  ['新威', '六溪'],
  ['新威', '甲嵐'],
  ['新威', '杉嶺'],
];
let HAM = [];
function hamlets() {
  HAM = [];
  for (const [n, a, b, r] of HAMLET) {
    const cx = OX + Math.round(a * MF),
      cy = OY + Math.round(b * MF);
    HAM.push({ n, c: [cx, cy], r });
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++)
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
        if (x < 1 || y < 1 || x > N - 2 || y > N - 2) continue;
        const k = K(x, y);
        if (TR[k] !== 1 && TR[k] !== 7 && !RD[k] && Math.hypot(x - cx, y - cy) + 0.7 * Math.sin(x * 2.3 + y * 1.7) <= r)
          TR[k] = 0;
      }
    for (let d = -2; d <= 2; d++) {
      rset(cx + d, cy, 2, RGK.TWN);
      if (d < 2) rset(cx + (cx % 3) - 1, cy + d, 2, RGK.TWN);
    }
  }
  const all = HAM.concat(RTOWN.map((t) => ({ n: t.n, c: t.c, r: t.r }))),
    of = (n) => all.find((t) => t.n === n),
    done = new Set();
  const join = (p, q) => {
    const key = [p.n, q.n].sort().join();
    if (done.has(key)) return;
    done.add(key);
    const m = TR[K((p.c[0] + q.c[0]) >> 1, (p.c[1] + q.c[1]) >> 1)] === 2;
    rroad(p.c, q.c, 2, 0.2, m ? RGK.IND : RGK.TWN);
  };
  for (const [a, b] of HLINK) join(of(a), of(b));
  for (const h of HAM) {
    if (HLINK.some((l) => l.includes(h.n))) continue;
    const near = all
      .filter((t) => t !== h)
      .sort((a, b) => Math.hypot(a.c[0] - h.c[0], a.c[1] - h.c[1]) - Math.hypot(b.c[0] - h.c[0], b.c[1] - h.c[1]));
    join(h, near[0]);
    join(h, near[1]);
  }
  mtnRoads(70);
}
// 沿海小漁村與漁港：在指定海岸附近找臨海陸地，挖出小澳池（港區格，畫漁船與碼頭），旁邊一小片聚落，接到最近的道路
let FPORT = new Set(),
  FVIL = [];
function fishPorts() {
  FPORT = new Set();
  FVIL = [];
  /** @type {Array<[string,number,number]>} */
  const spots = [
    ['興津港', OX + Z(10), OY - Z(42)],
    ['永泰漁港', OX + 6, OY - Z(23)],
    ['彌岸漁港', OX + 6, OY - Z(13)],
    ['梓港漁港', OX + 6, OY - Z(4)],
    ['左屯漁港', OX + 4, OY + Math.round(12 * MF)],
    ['旗后漁港', OX + Math.round(3 * MF), OY + Math.round(39 * MF)],
    ['中洲漁港', OX + Math.round(8.5 * MF), OY + Math.round(65 * MF)],
    ['鳳鼻漁港', OX + Math.round(18.5 * MF), OY + Math.round(86 * MF)],
    ['中澳漁港', OX + Z(66), OY + Z(143)],
    ['汕岸漁港', OX + Z(80), OY + Z(145)],
  ];
  const sea = (x, y) => x >= 0 && y >= 0 && x < N && y < N && TR[K(x, y)] === 1;
  for (const [nm, tx, ty] of spots) {
    let best = null,
      bd = 1e9;
    for (let x = tx - 10; x <= tx + 10; x++)
      for (let y = ty - 10; y <= ty + 10; y++) {
        if (x < 2 || y < 2 || x > N - 3 || y > N - 3) continue;
        const k = K(x, y);
        if (TR[k] === 1 || TR[k] === 7 || RD[k] || HG[k] || inFacility(x, y) || held(x, y)) continue;
        let s = 0;
        for (let j = 0; j < 4; j++) if (sea(x + DIR[j][0], y + DIR[j][1])) s++;
        if (!s) continue;
        const d = Math.hypot(x - tx, y - ty);
        if (d < bd) {
          bd = d;
          best = [x, y];
        }
      }
    if (!best) continue;
    const [px, py] = best;
    // 港池：臨海這格與一個相鄰陸地格為港區（TR 3），外側一格海面為防波堤內水域
    const port = [[px, py]];
    for (let j = 0; j < 4; j++) {
      const x = px + DIR[j][0],
        y = py + DIR[j][1];
      if (!sea(x, y) && TR[K(x, y)] !== 7 && !RD[K(x, y)] && port.length < 4) port.push([x, y]);
    }
    for (const [x, y] of port) {
      const k = K(x, y);
      TR[k] = 3;
      FPORT.add(k);
    }
    // 漁村：港邊 3×3 範圍內的陸地蓋屋
    const v = [];
    for (let x = px - 2; x <= px + 2; x++)
      for (let y = py - 2; y <= py + 2; y++) {
        if (x < 1 || y < 1 || x > N - 2 || y > N - 2) continue;
        const k = K(x, y);
        if (TR[k] === 5 || TR[k] === 6) {
          TR[k] = 0;
          v.push([x, y]);
        }
      }
    FVIL.push({ n: nm, p: [px, py] });
    // 接路：從港邊往最近的道路鋪一條漁港路
    let rb = null,
      rd = 1e9;
    for (let x = px - 14; x <= px + 14; x++)
      for (let y = py - 14; y <= py + 14; y++) {
        if (x < 1 || y < 1 || x > N - 2 || y > N - 2) continue;
        const r = RD[K(x, y)];
        if (!r || r === 4 || r === 7 || HG[K(x, y)]) continue;
        const d = Math.abs(x - px) + Math.abs(y - py);
        if (d < rd) {
          rd = d;
          rb = [x, y];
        }
      }
    const st = port.length > 1 ? port[1] : [px, py];
    let a = null;
    for (let j = 0; j < 4; j++) {
      const x = st[0] + DIR[j][0],
        y = st[1] + DIR[j][1];
      if (!sea(x, y) && !FPORT.has(K(x, y))) {
        a = [x, y];
        break;
      }
    }
    if (rb && a) rroad(a, rb, 1, 0.1, RGK.TWN);
  }
}
