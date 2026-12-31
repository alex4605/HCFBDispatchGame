// 火、煙、水的細節：破窗竄出的火舌、順風飄的火星與飛火、射水翻起的蒸汽、由黑轉白的煙、流出門口的水
// 只讀模擬狀態來畫圖，不用 rng()、不改遊戲狀態
'use strict';
/** 屋外風向；還沒決定風向的現場回傳 null（tacOWind 會抽亂數，畫面不能呼叫） @returns {{d: number[], v: number} | null} */
const tacFxWind = (B) => {
  const w = B.wind || B.owind;
  // 歷史事件風向突變後的風只有方向，風力取中等
  return !w ? null : Number.isFinite(w.v) ? w : { ...w, v: 0.5 };
};

/** 每格最近有沒有射到水：射水時 1.5 秒內升到 1，停水後約 7 秒退回 0 @type {WeakMap<object, {t: number, w: number}>} */
const TAC_WETV = new WeakMap();
function tacWetLv(x) {
  let v = TAC_WETV.get(x);
  if (!v) TAC_WETV.set(x, (v = { t: S.t, w: x.wet ? 1 : 0 }));
  const dt = Math.max(0, Math.min(5, S.t - v.t));
  v.t = S.t;
  v.w = Math.max(0, Math.min(1, v.w + (x.wet ? dt / 1.5 : -dt / 7)));
  return v.w;
}
/** 煙的顏色：悶燒灰、全面燃燒黑、水打到之後轉白 @returns {{base: string, puff: string, w: number}} */
function tacSmokeCol(x) {
  const w = tacWetLv(x) * (x.bd || x.h > 0.05 ? 1 : 0),
    k = Math.max(0, Math.min(1, (x.h - 0.3) / 0.4)),
    mix = (a, b, c) => Math.round((a + (b - a) * k) * (1 - w) + c * w);
  return {
    base: mix(66, 30, 122) + ',' + mix(68, 28, 128) + ',' + mix(74, 28, 136),
    puff: mix(120, 62, 214) + ',' + mix(122, 56, 220) + ',' + mix(128, 52, 226),
    w,
  };
}
/** 水打到高溫處：一團團往上翻、越來越大的白色蒸汽（畫在煙層之上） */
function tacSteamDraw(g, r, x, t, seed) {
  const hot = Math.max(x.h, (x.gh || 0) * 0.7),
    // 泡沫蓋住表面，翻起來的蒸汽比清水少
    a = tacWetLv(x) * Math.min(1, hot * 3) * (1 - 0.45 * Math.max(x.fmA || 0, x.fmB || 0));
  if (a < 0.05) return;
  const im = skySpr('236,241,247', 0.75);
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2], r[3]);
  g.clip();
  for (let i = 0; i < 8; i++) {
    const v = S.t * 0.75 + hsh(i + seed, 61),
      ph = v % 1,
      k = i + seed + Math.floor(v) * 13,
      s = t * (0.12 + 0.34 * ph);
    g.globalAlpha = a * 0.75 * Math.sin(Math.PI * Math.min(1, ph * 1.15));
    skyPut(g, im, r[0] + r[2] * (0.15 + 0.7 * hsh(k, 62)), r[1] + r[3] * (0.25 + 0.6 * hsh(k, 63)) - t * 0.35 * ph, s);
  }
  g.restore();
}
/** 一串順風飄、忽明忽暗的火星 @param {number} n 數量 @param {number} reach 飄多遠 */
function tacEmbers(g, p, d, W, n, reach, seed) {
  const wx = W ? W.d[0] * (0.35 + W.v) : 0,
    wy = W ? W.d[1] * (0.35 + W.v) : -0.3;
  for (let i = 0; i < n; i++) {
    const v = S.t * (0.35 + 0.25 * hsh(i + seed, 64)) + hsh(i + seed, 65),
      ph = v % 1,
      k = i + seed + Math.floor(v) * 17,
      out = (1 - Math.pow(1 - ph, 2)) * reach * 0.45,
      dr = ph * ph * reach,
      sw = Math.sin(S.t * 5 + k * 1.7) * 5 * ph + (hsh(k, 66) - 0.5) * reach * 0.5 * ph;
    g.globalAlpha = (1 - ph) * (0.55 + 0.45 * Math.sin(S.t * 17 + k * 3));
    g.fillStyle = ph < 0.4 ? '#ffd27a' : '#ff8a3c';
    const z = 1.1 + 1.3 * hsh(k, 67);
    g.fillRect(p[0] + d[0] * out + wx * dr - wy * sw * 0.2 + d[1] * sw, p[1] + d[1] * out + wy * dr + d[0] * sw, z, z);
  }
  g.globalAlpha = 1;
}
/** 屋外的火：破窗火舌、火星、落在下風鄰棟的飛火（樓層畫好之後） */
function tacFireFx(g, B, G, vf) {
  const W = tacFxWind(B),
    t = G.t;
  if (vf >= B.F) return;
  g.save();
  for (const n of B.L.N) {
    const x = tacCel(B, vf, n.c);
    if (x.h < 0.3) continue;
    const seed = n.c * 5 + vf * 31;
    if (B.out) {
      if (tacOpenAir(B, x)) tacEmbers(g, G.ctr(n.c), [0, 0], W, Math.round(4 + 8 * x.h), t * 1.5, seed);
      continue;
    }
    if (!x.v || !n.wins || vf < B.bf) continue;
    const wet = tacWetLv(x),
      k = x.h * (1 - 0.7 * wet);
    for (const s of n.wins) {
      const p = tacWinPt(G, n.c, s),
        d = TAC_SDV[s],
        L = t * (0.3 + 0.6 * k);
      // 火舌：沿外牆往外捲，末端被風帶偏，兩道交錯擺動
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 7; i++) {
          const u = i / 6,
            sw =
              Math.sin(S.t * (9 + j * 3) + i * 0.9 + seed + j * 2) * t * 0.09 * u + (j ? 1 : -1) * t * 0.07 * (1 - u),
            bend = W ? u * u * L * 0.5 * W.v : 0,
            fl = 0.85 + 0.25 * Math.sin(S.t * 13 + i * 2 + j * 4 + seed);
          tacFlameGlow(
            g,
            p[0] + d[0] * L * u + d[1] * sw + (W ? W.d[0] * bend : 0),
            p[1] + d[1] * L * u + d[0] * sw + (W ? W.d[1] * bend : 0),
            t * (0.15 - 0.1 * u) * (0.6 + 0.6 * k) * fl,
            (0.95 - 0.75 * u) * Math.min(1, k * 1.8),
          );
        }
      tacEmbers(g, p, d, W, Math.round(3 + 9 * k), t * 1.7, seed + s.charCodeAt(0));
    }
  }
  // 飛火：鄰棟受熱越高，落下的火星越密
  for (const s of TAC_SIDES) {
    const e = B.exp && B.exp[s];
    if (!(e > 0.15) || !B.cells.some((x) => x.h > 0.3)) continue;
    const b = G.band[s],
      hz = s === 'n' || s === 's',
      a0 = hz ? G.bx : G.by,
      al = hz ? G.bw : G.bh;
    for (let i = 0; i < Math.round(4 + 16 * e); i++) {
      const v = S.t * 0.3 + hsh(i, 68),
        ph = v % 1,
        k = i + Math.floor(v) * 23,
        along = a0 + al * hsh(k, 69),
        deep = 0.15 + 0.7 * hsh(k, 70),
        x = hz ? along : b[0] + b[2] * deep,
        y = hz ? b[1] + b[3] * deep : along,
        a = Math.sin(Math.PI * ph) * (0.6 + 0.4 * Math.sin(S.t * 11 + k));
      tacFlameGlow(g, x, y, 3 + 5 * e * hsh(k, 74), Math.max(0.02, a));
    }
  }
  g.restore();
}
/** 樓層的濕度：射水留下的濕痕總量 */
function tacFloorWet(B, f) {
  let w = 0;
  for (const x of B.cells) if (x.f === f) w += Math.min(1, (x.wq || 0) / 14);
  return w;
}
/** 這層往下流的水量 0～1（本層與樓上射的水） */
function tacRunLv(B, vf) {
  if (B.out || vf >= B.F) return 0;
  let w = 0;
  for (let f = Math.max(vf, B.bf); f < B.F; f++) w += tacFloorWet(B, f) * (f === vf ? 1 : 0.7);
  return Math.max(0, Math.min(1, (w - 0.8) / 4));
}
/** 樓梯間往下流的水（畫在人員之前） */
function tacRunoff(g, B, G, vf) {
  const k = tacRunLv(B, vf);
  if (!k) return;
  const mk = tacFoamRunoff(B, vf);
  g.save();
  g.lineWidth = 1.2;
  for (const n of B.L.N) {
    if (n.ty !== 'stair') continue;
    const r = G.r(n.c);
    g.fillStyle = tacFoamCol([70, 128, 178], [226, 230, 224], mk, (0.2 + 0.18 * mk) * k);
    g.fillRect(r[0] + r[2] * 0.12, r[1] + r[3] * 0.1, r[2] * 0.76, r[3] * 0.8);
    // 沿階流下的水紋
    for (let i = 0; i < 9; i++) {
      const ph = (S.t * 0.8 + hsh(i, 75)) % 1,
        x = r[0] + r[2] * (0.18 + 0.64 * hsh(i, 76));
      g.strokeStyle = 'rgba(190,224,248,' + (0.55 * k * Math.sin(Math.PI * ph)).toFixed(3) + ')';
      g.beginPath();
      g.moveTo(x, r[1] + r[3] * (0.1 + 0.68 * ph));
      g.lineTo(x + 1.5, r[1] + r[3] * (0.2 + 0.68 * ph));
      g.stroke();
    }
  }
  g.restore();
}
/** 一樓門口漫到屋外的水（畫在車輛之前） */
function tacRunoffOut(g, B, G, vf) {
  const k = vf === B.bf ? tacRunLv(B, vf) : 0;
  if (!k) return;
  const mk = tacFoamRunoff(B, vf);
  g.save();
  for (const e of B.ents) {
    if (e.isLad) continue;
    const p = tacEDoor(G, e),
      d = TAC_SDV[e.side],
      R = G.t * (0.16 + 0.34 * k),
      cx = p[0] + d[0] * R * 0.8,
      cy = p[1] + d[1] * R * 0.8,
      rx = d[0] ? R : R * 0.7,
      ry = d[1] ? R : R * 0.7;
    g.fillStyle = tacFoamCol([64, 112, 156], [222, 226, 220], mk, (0.34 + 0.2 * mk) * k);
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    g.fill();
    for (let i = 0; i < 3; i++) {
      const ph = (S.t * 0.35 + i / 3) % 1;
      g.strokeStyle = 'rgba(190,224,248,' + (0.45 * k * (1 - ph)).toFixed(3) + ')';
      g.beginPath();
      g.ellipse(p[0] + d[0] * R * ph * 1.3, p[1] + d[1] * R * ph * 1.3, rx * ph * 0.8, ry * ph * 0.8, 0, 0, TAU);
      g.stroke();
    }
  }
  g.restore();
}
/** 積水現場：流動的水紋與漂流物，抽水後變淺、漂流物停下（水位 floodLv） */
function tacFloodDraw(g, B, G) {
  const W = B.water;
  if (!W || W.mode !== 'flood' || !(W.floodLv > 0.03)) return;
  const lv = Math.min(1, W.floodLv),
    dir = W.dir || 1,
    rs = B.L.N.filter((n) => n.flood).map((n) => G.r(n.c));
  if (!rs.length) return;
  const x0 = Math.min(...rs.map((r) => r[0])),
    x1 = Math.max(...rs.map((r) => r[0] + r[2])),
    y0 = Math.min(...rs.map((r) => r[1])),
    y1 = Math.max(...rs.map((r) => r[1] + r[3])),
    w = x1 - x0,
    h = y1 - y0;
  g.save();
  g.beginPath();
  g.rect(x0, y0, w, h);
  g.clip();
  // 泥水
  g.fillStyle = 'rgba(112,92,58,' + (0.3 * lv).toFixed(3) + ')';
  g.fillRect(x0, y0, w, h);
  g.lineWidth = 1.3;
  for (let i = 0; i < 26; i++) {
    const v = S.t * (0.05 + 0.05 * hsh(i, 101)) + hsh(i, 102),
      ph = v % 1,
      x = dir > 0 ? x0 - 40 + (w + 80) * ph : x1 + 40 - (w + 80) * ph,
      y = y0 + h * hsh(i, 103) + Math.sin(S.t * 1.3 + i) * 3,
      l = 16 + 26 * hsh(i, 104);
    g.strokeStyle = 'rgba(214,226,226,' + (0.34 * lv).toFixed(3) + ')';
    g.beginPath();
    g.moveTo(x - l / 2, y);
    g.quadraticCurveTo(x, y - 4, x + l / 2, y);
    g.stroke();
  }
  // 漂流物：木板、寶特瓶、保麗龍、枝葉
  const drift = Math.min(1, lv * 1.6);
  for (let i = 0; i < 12; i++) {
    const ph = (S.t * 0.028 * drift + hsh(i, 105)) % 1,
      x = dir > 0 ? x0 - 12 + (w + 24) * ph : x1 + 12 - (w + 24) * ph,
      y = y0 + h * (0.08 + 0.84 * hsh(i, 106)) + Math.sin(S.t * 0.9 + i * 2) * 4,
      z = G.t * (0.05 + 0.05 * hsh(i, 107));
    g.save();
    g.translate(x, y);
    g.rotate(hsh(i, 108) * TAU + Math.sin(S.t * 0.6 + i) * 0.35);
    g.fillStyle = ['#8a6a42', '#9ec9d8', '#e8e6df', '#5f7a3c'][i % 4];
    if (i % 4 === 0) g.fillRect(-z * 1.6, -z * 0.28, z * 3.2, z * 0.56);
    else if (i % 4 === 1) scRR(g, -z * 0.8, -z * 0.25, z * 1.6, z * 0.5, z * 0.2);
    else if (i % 4 === 2) g.fillRect(-z * 0.7, -z * 0.5, z * 1.4, z);
    else {
      g.beginPath();
      g.ellipse(0, 0, z, z * 0.36, 0, 0, TAU);
    }
    if (i % 2) g.fill();
    g.restore();
  }
  g.restore();
}
// ===== 地震：主震與餘震來的時候現場搖晃、天花板落灰 =====
/** 正在搖的這一次 @type {{key: number, t: number, a: number} | null} */
let tacQuake = null;
function tacQuakeStep() {
  const cur = S.sday && S.sday.cur;
  if (!cur || cur.k !== 'quake' || S.t - cur.t0 > 2 || S.t < cur.t0 || (tacQuake && tacQuake.key === cur.t0)) return;
  tacQuake = { key: cur.t0, t: performance.now(), a: cur.lv ? 1 : 0.55 };
  tfxShake(cur.lv ? 13 : 7, cur.lv ? 6500 : 4000);
  sfxQuake(cur.lv ? 1.4 : 0.8);
}
/** 室內才有天花板落灰；戶外與屋頂只有搖晃 */
function tacQuakeDust(g, B, G, vf) {
  if (!tacQuake || B.out || vf >= B.F) return;
  const ms = performance.now() - tacQuake.t;
  g.save();
  g.beginPath();
  g.rect(G.bx, G.by, G.bw, G.bh);
  g.clip();
  for (const n of B.L.N) {
    const r = G.r(n.c);
    for (let i = 0; i < 2; i++) {
      const k = n.c * 5 + i + vf * 41,
        m = ms - 300 - 2600 * hsh(k, 121),
        p = [r[0] + r[2] * (0.2 + 0.6 * hsh(k, 122)), r[1] + r[3] * (0.2 + 0.6 * hsh(k, 123))];
      if (m <= 0 || m >= TAC_BOOM_MS.dust) continue;
      const u = m / TAC_BOOM_MS.dust,
        im = skySpr('176,166,148', 0.85);
      g.globalAlpha = tacQuake.a * Math.min(1, m / 200) * Math.pow(1 - u, 1.5) * 0.8;
      for (let j = 0; j < 4; j++) {
        const z = G.t * (0.1 + 0.28 * u) * (0.7 + 0.6 * hsh(k * 3 + j, 124));
        skyPut(
          g,
          im,
          p[0] + (hsh(k * 3 + j, 125) - 0.5) * G.t * (0.2 + 0.5 * u),
          p[1] + (hsh(k * 3 + j, 126) - 0.5) * G.t * (0.2 + 0.5 * u),
          z,
        );
      }
      // 小碎片：先落下的幾粒
      if (m < 700) {
        g.fillStyle = '#c9bfae';
        for (let j = 0; j < 5; j++)
          g.fillRect(
            p[0] + (hsh(k + j, 127) - 0.5) * G.t * 0.5 * (m / 700),
            p[1] + (hsh(k + j, 128) - 0.5) * G.t * 0.5 * (m / 700),
            2,
            2,
          );
      }
    }
  }
  g.restore();
}
