// 大地圖放大後的房屋：市區街廓、郊區與鄉鎮的透天連棟、三合院、農舍、鐵皮工廠、廟宇與學校操場
// 樣式與大小由格子雜湊決定，畫面穩定不閃動；門口朝著最近的路
'use strict';
const ROOF_COL = ['#4a3a30', '#3a3a38', '#56402f', '#40362c', '#37424c', '#38463d', '#5e3b2c', '#54524c'];
const SHED_COL = ['#3e4a56', '#4a4f55', '#56504a', '#3f4d4a', '#33506a', '#4b3a38'];
/** 街廓裡的牆面色偏差：紅磚、灰藍、米黃、水泥 */
const CITY_TINT = [
  [12, 11, 8],
  [12, 11, 8],
  [16, 10, 6],
  [8, 11, 15],
  [16, 14, 7],
];

/** 一棟樓：量體、受光的上緣與背光的右緣 */
function cityBox(x, y, w, h, col) {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  ctx.fillRect(x, y, w, Math.max(1, h * 0.12));
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.fillRect(x + w * 0.9, y, w * 0.1, h);
}
/** 市區一格：多半是成排的公寓，偶爾是整棟大樓、口字型社區或小公園 */
function cityBlockDetail(k, s, px, py, c) {
  const g = c * 0.07,
    v = hsh(k, 61),
    tint = CITY_TINT[(hsh(k, 62) * 5) | 0],
    col = (/** @type {number} */ a) => {
      const lv = 16 + ((a * 22) | 0);
      return 'rgb(' + (lv + tint[0]) + ',' + (lv + tint[1]) + ',' + (lv + tint[2]) + ')';
    };
  if (v < 0.035) return pocketPark(k, px, py, c);
  if (v < 0.13) return cityTower(k, px, py, c, col);
  if (v < 0.21) return cityCourt(k, px, py, c, col);
  const n = s < 0.4 ? 3 : 2,
    q = (c - g * 2) / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const a = hsh(k, i * 3 + j);
      if (a < 0.18) continue;
      const bx = px + g + i * q + q * 0.08,
        by = py + g + j * q + q * 0.08,
        bw = q * (0.62 + 0.3 * hsh(k, i + j * 5 + 9)),
        bh = q * (0.62 + 0.3 * hsh(k, i * 7 + j + 4));
      cityBox(bx, by, bw, bh, col(a));
      if (a > 0.8 && c >= SC_MAP) {
        ctx.fillStyle = 'rgba(255,214,140,.12)';
        ctx.fillRect(bx + bw * 0.25, by + bh * 0.35, bw * 0.15, bh * 0.12);
        ctx.fillRect(bx + bw * 0.6, by + bh * 0.6, bw * 0.15, bh * 0.12);
      } else if (a > 0.55) {
        // 頂樓水塔與加蓋
        ctx.fillStyle = a > 0.68 ? 'rgba(150,160,170,.35)' : 'rgba(70,110,90,.4)';
        ctx.fillRect(bx + bw * 0.15, by + bh * 0.55, bw * (a > 0.68 ? 0.16 : 0.45), bh * (a > 0.68 ? 0.16 : 0.3));
      }
    }
}
/** 整格一棟大樓：裙樓加塔樓 */
function cityTower(k, px, py, c, col) {
  const o = c * (0.1 + 0.05 * hsh(k, 63)),
    w = c - o * 2;
  cityBox(px + o, py + o, w, w, col(0.35));
  const tw = w * (0.5 + 0.2 * hsh(k, 64)),
    tx = px + o + (w - tw) * hsh(k, 65),
    ty = py + o + (w - tw) * hsh(k, 66);
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.fillRect(tx + c * 0.04, ty + c * 0.04, tw, tw);
  cityBox(tx, ty, tw, tw, col(0.95));
  ctx.fillStyle = 'rgba(255,255,255,.09)';
  ctx.fillRect(tx + tw * 0.3, ty + tw * 0.3, tw * 0.4, tw * 0.4);
}
/** 口字型或 L 型社區，中庭種樹 */
function cityCourt(k, px, py, c, col) {
  const a = c * 0.09,
    w = c - a * 2,
    t = w * 0.27,
    L = hsh(k, 67) < 0.45;
  ctx.fillStyle = 'rgba(44,72,48,.55)';
  ctx.fillRect(px + a + t, py + a + t, w - t, w - t);
  cityBox(px + a, py + a, w, t, col(0.75));
  cityBox(px + a, py + a + t, t, w - t, col(0.6));
  if (!L) {
    cityBox(px + a + w - t, py + a + t, t, w - t, col(0.65));
    cityBox(px + a + t, py + a + w - t, w - t * 2, t, col(0.7));
  }
  treeDots(k, L ? 4 : 2, px + a + t, py + a + t, w - t * (L ? 1 : 2), 0.05 * c);
}
function pocketPark(k, px, py, c) {
  ctx.fillStyle = '#1f3524';
  rr(px + c * 0.07, py + c * 0.07, c * 0.86, c * 0.86, c * 0.16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(170,160,130,.35)';
  ctx.lineWidth = Math.max(1, c * 0.05);
  ctx.beginPath();
  ctx.moveTo(px + c * 0.07, py + c * (0.3 + 0.4 * hsh(k, 68)));
  ctx.quadraticCurveTo(px + c * 0.5, py + c * 0.5, px + c * 0.93, py + c * (0.3 + 0.4 * hsh(k, 69)));
  ctx.stroke();
  treeDots(k, 7, px + c * 0.14, py + c * 0.14, c * 0.72, c * 0.075);
}
/** 幾棵樹：深色樹影加亮面 */
function treeDots(k, n, x, y, w, r) {
  for (let i = 0; i < n; i++) {
    const tx = x + w * hsh(k, i + 70),
      ty = y + w * hsh(k, i + 90),
      q = r * (0.75 + 0.6 * hsh(k, i + 110));
    ctx.fillStyle = 'rgba(38,72,44,.85)';
    ctx.beginPath();
    ctx.arc(tx, ty, q, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(88,130,78,.35)';
    ctx.beginPath();
    ctx.arc(tx - q * 0.25, ty - q * 0.3, q * 0.5, 0, TAU);
    ctx.fill();
  }
}

/** 門口朝哪邊：旁邊有路的方向（DIR 的索引），都沒有就看雜湊 */
function houseFace(x, y, k) {
  for (let j = 0; j < 4; j++) {
    const i = (j + ((hsh(k, 40) * 4) | 0)) % 4;
    if (cls(x + DIR[i][0], y + DIR[i][1])) return i;
  }
  return (hsh(k, 41) * 4) | 0;
}
/** 郊區與鄉鎮的一格 */
function townDetail(x, y, k, px, py, c) {
  const a = hsh(k, 1);
  if (CROP[k] === 9) return shedDetail(k, px, py, c);
  if (CROP[k] === 8) return schoolYardDetail(px, py, c);
  if (a < 0.05) return templeDetail(px, py, c);
  // 以門口朝下（南）為準畫，再轉到面向道路的方向
  const f = houseFace(x, y, k);
  ctx.save();
  ctx.translate(px + c / 2, py + c / 2);
  ctx.rotate([-Math.PI / 2, Math.PI / 2, 0, Math.PI][f]);
  ctx.translate(-c / 2, -c / 2);
  if (a < 0.16) sanheyuan(k, c);
  else if (a < 0.5) rowHouses(k, c);
  else if (a < 0.68) farmHouse(k, c);
  else scatterHouses(k, c);
  ctx.restore();
}
/** 一間房：屋頂、受光面、屋脊 */
function roofBox(x, y, w, h, col, ridge) {
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(x + w * 0.06, y + h * 0.08, w, h);
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  if (ridge) {
    if (w > h) ctx.fillRect(x, y, w, h / 2);
    else ctx.fillRect(x, y, w / 2, h);
  } else ctx.fillRect(x, y, w, h * 0.16);
}
const roofOf = (k, i) => ROOF_COL[(hsh(k, i) * ROOF_COL.length) | 0];
/** 三合院：正身加左右護龍，中間是曬穀場 */
function sanheyuan(k, c) {
  const col = ROOF_COL[(hsh(k, 2) * 4) | 0],
    w = 0.17 + 0.05 * hsh(k, 3),
    d = 0.5 + 0.2 * hsh(k, 4);
  ctx.fillStyle = 'rgba(120,108,86,.28)';
  ctx.fillRect(c * 0.24, c * 0.3, c * 0.52, c * 0.5);
  roofBox(c * 0.1, c * 0.12, c * 0.8, c * 0.22, col, 1);
  roofBox(c * 0.1, c * 0.34, c * w, c * d * 0.85, col, 1);
  roofBox(c * (0.9 - w), c * 0.34, c * w, c * d, col, 1);
}
/** 透天連棟：沿路一排，每戶寬窄與深淺不一，屋後是防火巷與增建 */
function rowHouses(k, c) {
  const n = 4 + ((hsh(k, 5) * 2) | 0);
  let x = 0.05;
  for (let i = 0; i < n; i++) {
    const w = (0.9 / n) * (0.86 + 0.28 * hsh(k, i + 6)),
      d = 0.44 + 0.2 * hsh(k, i + 12);
    if (x + w > 0.97) break;
    roofBox(c * x, c * (0.92 - d), c * w * 0.94, c * d, roofOf(k, i + 18), 0);
    if (hsh(k, i + 24) > 0.45) {
      ctx.fillStyle = hsh(k, i + 24) > 0.75 ? 'rgba(70,110,90,.5)' : 'rgba(150,155,160,.3)';
      ctx.fillRect(c * (x + 0.02), c * (0.92 - d + 0.08), c * w * 0.5, c * 0.12);
    }
    if (hsh(k, i + 30) > 0.5) {
      ctx.fillStyle = '#33322f';
      ctx.fillRect(c * x, c * 0.1, c * w * 0.8, c * (0.7 - d) * 0.8);
    }
    x += w;
  }
}
/** 獨棟農舍：L 形屋、院子、菜圃與樹 */
function farmHouse(k, c) {
  const m = hsh(k, 7) < 0.5 ? 0 : 1,
    col = roofOf(k, 8),
    X = (/** @type {number} */ v, /** @type {number} */ w) => c * (m ? 1 - v - w : v);
  ctx.fillStyle = 'rgba(110,100,80,.22)';
  rr(c * 0.08, c * 0.1, c * 0.84, c * 0.82, c * 0.1);
  ctx.fill();
  roofBox(X(0.16, 0.42), c * 0.2, c * 0.42, c * 0.26, col, 1);
  roofBox(X(0.16, 0.2), c * 0.46, c * 0.2, c * (0.16 + 0.12 * hsh(k, 9)), col, 1);
  ctx.strokeStyle = 'rgba(110,140,80,.4)';
  ctx.lineWidth = Math.max(1, c * 0.025);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.moveTo(X(0.64, 0), c * (0.22 + i * 0.07));
    ctx.lineTo(X(0.86, 0), c * (0.22 + i * 0.07));
  }
  ctx.stroke();
  treeDots(k, 3, X(0.5, 0.36), c * 0.56, c * 0.36, c * 0.06);
}
/** 大小不一的散屋 */
function scatterHouses(k, c) {
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const v = hsh(k, i * 2 + j + 20);
      if (v < 0.22) {
        treeDots(k + i, 2, c * (0.14 + i * 0.46), c * (0.14 + j * 0.46), c * 0.26, c * 0.055);
        continue;
      }
      const w = 0.26 + 0.14 * hsh(k, i + j * 2 + 50),
        h = 0.24 + 0.14 * hsh(k, i + j * 2 + 55);
      roofBox(
        c * (0.08 + i * 0.46 + (0.4 - w) * hsh(k, i + j + 45)),
        c * (0.08 + j * 0.46 + (0.4 - h) * v),
        c * w,
        c * h,
        roofOf(k, i + j * 2 + 30),
        v > 0.6 ? 1 : 0,
      );
    }
}
/** 鐵皮工廠：寬窄、屋脊方向與裝卸區各不相同 */
function shedDetail(k, px, py, c) {
  const col = SHED_COL[(hsh(k, 6) * SHED_COL.length) | 0],
    two = hsh(k, 42) < 0.4,
    w = 0.78 + 0.12 * hsh(k, 43);
  ctx.fillStyle = '#2c2b27';
  ctx.fillRect(px + c * 0.04, py + c * 0.05, c * 0.92, c * 0.9);
  const shed = (
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ a,
    /** @type {number} */ b,
    /** @type {string} */ q,
  ) => {
    ctx.fillStyle = q;
    ctx.fillRect(px + c * x, py + c * y, c * a, c * b);
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    if (a > b) ctx.fillRect(px + c * x, py + c * y, c * a, (c * b) / 2);
    else ctx.fillRect(px + c * x, py + c * y, (c * a) / 2, c * b);
    ctx.strokeStyle = 'rgba(255,255,255,.09)';
    ctx.lineWidth = Math.max(1, c * 0.012);
    ctx.beginPath();
    for (let i = 1; i < 6; i++) {
      if (a > b) {
        ctx.moveTo(px + c * (x + (a * i) / 6), py + c * y);
        ctx.lineTo(px + c * (x + (a * i) / 6), py + c * (y + b));
      } else {
        ctx.moveTo(px + c * x, py + c * (y + (b * i) / 6));
        ctx.lineTo(px + c * (x + a), py + c * (y + (b * i) / 6));
      }
    }
    ctx.stroke();
  };
  if (two) {
    const sp = 0.4 + 0.16 * hsh(k, 44);
    shed(0.07, 0.1, sp - 0.05, 0.78, col);
    shed(sp + 0.06, 0.1, 0.87 - sp, 0.5 + 0.2 * hsh(k, 46), SHED_COL[(hsh(k, 47) * SHED_COL.length) | 0]);
  } else shed(0.07, 0.09, w, 0.56 + 0.2 * hsh(k, 48), col);
  ctx.fillStyle = 'rgba(200,200,190,.22)';
  ctx.fillRect(px + c * (0.1 + 0.5 * hsh(k, 49)), py + c * 0.88, c * 0.16, c * 0.05);
}
function schoolYardDetail(px, py, c) {
  ctx.fillStyle = '#3d4a2e';
  ctx.fillRect(px + c * 0.04, py + c * 0.04, c * 0.92, c * 0.92);
  ctx.strokeStyle = '#8a4a3a';
  ctx.lineWidth = Math.max(2, c * 0.07);
  ctx.beginPath();
  ctx.ellipse(px + c * 0.5, py + c * 0.55, c * 0.36, c * 0.24, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#4a4540';
  ctx.fillRect(px + c * 0.08, py + c * 0.06, c * 0.84, c * 0.16);
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  ctx.fillRect(px + c * 0.47, py + c * 0.02, Math.max(1, c * 0.02), c * 0.1);
}
/** 廟：前埕、前殿後殿，屋脊兩端翹起 */
function templeDetail(px, py, c) {
  ctx.fillStyle = 'rgba(130,118,100,.35)';
  ctx.fillRect(px + c * 0.1, py + c * 0.1, c * 0.8, c * 0.82);
  for (const [y, h, x] of [
    [0.12, 0.26, 0.2],
    [0.42, 0.24, 0.14],
  ]) {
    ctx.fillStyle = '#5a2a22';
    ctx.fillRect(px + c * x, py + c * y, c * (1 - x * 2), c * h);
    ctx.fillStyle = 'rgba(255,190,120,.1)';
    ctx.fillRect(px + c * x, py + c * y, c * (1 - x * 2), (c * h) / 2);
    ctx.strokeStyle = '#b8862e';
    ctx.lineWidth = Math.max(1, c * 0.04);
    ctx.beginPath();
    ctx.moveTo(px + c * (x - 0.03), py + c * (y + h / 2 - 0.04));
    ctx.quadraticCurveTo(px + c * 0.5, py + c * (y + h / 2 + 0.05), px + c * (1.03 - x), py + c * (y + h / 2 - 0.04));
    ctx.stroke();
  }
  ctx.fillStyle = '#d8b050';
  ctx.beginPath();
  ctx.arc(px + c * 0.5, py + c * 0.78, c * 0.04, 0, TAU);
  ctx.fill();
}

/** 遠景屋頂的顏色：[影子, 市區三色, 郊區兩色, 貨櫃四色, 鐵皮] */
const FAR_ROOF = ['rgba(0,0,0,.28)', '#2a2925', '#272a2c', '#30291f', '#332b22', '#2b302c', '#55362b', '#33485a', '#4b4a36', '#384c42', '#363d44']; // prettier-ignore
/** 遠景的房屋與貨櫃輪廓：照顏色分批上色，讓街廓和港區不是一片棋盤格 */
function farRoofs(c, x0, x1, y0, y1) {
  const L = FAR_ROOF.map(() => /** @type {number[]} */ ([])),
    o = Math.max(0.6, c * 0.05),
    sh = c >= 12, // 更小時影子看不出來
    box = (i, x, y, w, h) => (sh && L[0].push(x + o, y + o, w, h), L[i].push(x, y, w, h));
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const k = K(x, y),
        t = TR[k];
      if ((t !== 0 && t !== 3 && t !== 7) || RD[k] || LMKC.has(k) || CANAL[k]) continue;
      const px = x * c,
        py = y * c,
        v = hsh(k, 61);
      if (t === 3) {
        // 櫃場：一格兩三排，有空位
        for (let j = 0; j < 3; j++) if (hsh(k, j + 40) > 0.3) L[6 + ((hsh(k, j + 50) * 4) | 0)].push(px + c * (0.06 + 0.2 * hsh(k, j + 45)), py + c * (0.1 + j * 0.3), c * 0.66, c * 0.17); // prettier-ignore
      } else if (t === 7) {
        if (zoneAt(x - OX, y - OY) < 0 && v > 0.2) box(10, px + c * 0.1, py + c * 0.14, c * (0.5 + 0.3 * v), c * 0.6);
      } else if (inCity(x, y) && !isSub(x, y)) {
        if (v < 0.035) continue; // 小公園
        const i = 1 + ((hsh(k, 62) * 3) | 0),
          w = 0.34 + 0.12 * hsh(k, 9);
        if (v < 0.21) box(i, px + c * 0.14, py + c * 0.14, c * 0.68, c * 0.68);
        else
          for (let a = 0; a < 4; a++) if (hsh(k, a) > 0.18) box(i, px + c * (0.07 + (a & 1) * 0.46), py + c * (0.07 + (a >> 1) * 0.46), c * w, c * (0.3 + 0.12 * hsh(k, a + 4))); // prettier-ignore
      } else if (v > 0.3) {
        // 郊區與鄉鎮：連棟一長排或一兩棟散戶
        const i = 4 + (hsh(k, 62) < 0.5 ? 0 : 1);
        if (v > 0.65) box(i, px + c * 0.1, py + c * 0.2, c * 0.74, c * 0.3);
        else for (let a = 0; a < 2; a++) box(i, px + c * (0.1 + 0.5 * a * hsh(k, 5)), py + c * (0.12 + 0.44 * a), c * 0.34, c * 0.28); // prettier-ignore
      }
    }
  L.forEach((r, i) => {
    if (!r.length) return;
    ctx.fillStyle = FAR_ROOF[i];
    for (let q = 0; q < r.length; q += 4) ctx.fillRect(r[q], r[q + 1], r[q + 2], r[q + 3]);
  });
}
