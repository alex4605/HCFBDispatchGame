// 夜晚與雨天：車頭燈照得到誰、人員跟著變暗、入室後的頭燈與胸燈
// 高低：車頭燈照得亮警車、轎車的車頂；救護車只沾到一點；消防車車頂太高照不到，只有迎光那一端的車身亮一條
// 只負責畫面，不用 rng()、不改遊戲狀態
'use strict';
/**
 * 目前這個室外場景：原點與比例用來把各自旋轉過的車與人換算回同一座標；now 為這一幀登記的車頭燈，beams 為上一幀登記的
 * @type {{ key: string, m: DOMMatrix, inside: ((x: number, y: number) => boolean) | null, dim: number, now: any[], beams: any[] } | null}
 */
let SKY_OUT = null;
let SKY_LAST = { key: '', beams: /** @type {any[]} */ ([]) };
/**
 * 開始畫室外的車與人（地面畫完之後呼叫）：先鋪好雨中的車頭燈光柱，後面畫的車自然蓋在上面
 * @param {CanvasRenderingContext2D} g @param {string} key 場景代號，換場景時不沿用上一幀的燈
 * @param {((x: number, y: number) => boolean) | null} [inside] 這個位置是不是在室內
 * @param {number} [dim] 人員變暗的程度（有照明燈塔的場地較亮）
 */
function skyScene(g, key, inside, dim) {
  SKY_OUT = null;
  if ((dayNF() < 0.02 && !sirenWx()) || !g.getTransform) return;
  const m = g.getTransform();
  if (!m || !m.a) return;
  SKY_OUT = {
    key,
    m,
    inside: inside || null,
    dim: dim || 1,
    now: [],
    beams: SKY_LAST.key === key ? SKY_LAST.beams : [],
  };
  skyBeamsDraw(g, SKY_OUT.beams);
}
/** 室外的車與人都畫完了：留下這一幀的車頭燈給下一幀用 */
function skySceneEnd() {
  if (SKY_OUT) SKY_LAST = { key: SKY_OUT.key, beams: SKY_OUT.now };
  SKY_OUT = null;
}
/** 目前畫筆原點在場景裡的位置與朝向 @returns {[number, number, number] | null} */
function skyAt(g) {
  if (!SKY_OUT) return null;
  const m = g.getTransform(),
    o = SKY_OUT.m;
  return [(m.e - o.e) / o.a, (m.f - o.f) / o.a, Math.atan2(m.b, m.a)];
}
/** 登記一輛開著車頭燈的車 @param {number} high 1 大車（燈位高）、0 轎車 @param {number} hd 光柱濃度 */
function skyBeamAdd(g, id, L, W, high, hd) {
  const p = skyAt(g);
  if (!p || !SKY_OUT) return;
  const c = Math.cos(p[2]),
    s = Math.sin(p[2]);
  SKY_OUT.now.push({
    id,
    x: p[0] + (c * L) / 2,
    y: p[1] + (s * L) / 2,
    a: p[2],
    c,
    s,
    W,
    R: Math.min(190, high ? L * 1.9 : L * 2.4),
    high,
    hd,
  });
}
/** 雨中的車頭燈光柱與光柱裡被照亮的雨滴 */
function skyBeamsDraw(g, list) {
  const wx = sirenWx();
  if (!wx || !list.length) return;
  const q = wx.rain * (0.3 + 0.7 * dayNF());
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const b of list) {
    g.save();
    g.translate(b.x, b.y);
    g.rotate(b.a);
    g.globalAlpha = b.hd * q;
    g.drawImage(skyBeam(), 0, -b.W * 1.5, b.R, b.W * 3);
    g.fillStyle = '#fff2d2';
    for (let i = 0; i < 16; i++) {
      const v = skyT * 3 + hsh(i, 144),
        n = i + tacUidN(b.id) * 5 + Math.floor(v) * 19,
        d = 0.06 + 0.8 * hsh(n, 145);
      g.globalAlpha = q * (1 - d) * Math.sin(Math.PI * (v % 1));
      g.fillRect(b.R * d, b.W * (0.3 + 1.1 * d) * (hsh(n, 146) - 0.5) * 2, 1.4, 1.4);
    }
    g.restore();
  }
  g.restore();
}
/** 車陣裡較高的民車 @type {Record<string, number>} */
const SKY_CIV_H = { van: 1, truck: 2, semi: 2, bus: 2 };
/** 某個位置被這道車頭燈照到多亮（0–1） */
function skyBeamLv(b, x, y) {
  const dx = x - b.x,
    dy = y - b.y,
    f = dx * b.c + dy * b.s,
    side = Math.abs(dy * b.c - dx * b.s),
    w = b.W * (0.5 + f / b.R);
  return f <= 0 || f >= b.R || side >= w ? 0 : (1 - f / b.R) * (1 - (side / w) * 0.5);
}
/** 車頂高度：0 轎車、休旅車；1 救護車、廂型車；2 消防車、大客車 @param {any} u */
function skyVehH(u) {
  if (u.code === '警') return pvOf(u) === 'van' ? 1 : 0;
  if (u.code === '41') return tacCmdKind(u) === 'van' ? 1 : 0;
  const st = TAC_VSTYLE[u.code] || 'pump';
  return st === 'boat' || st === 'robot' ? 0 : st === 'amb' || st === 'util4' || st === 'cmd' ? 1 : 2;
}
/** 別輛車的車頭燈照在這輛車車頂的比例：[轎車燈, 大車燈] 對各車高 */
const SKY_ROOF = [
  [0.2, 0.7],
  [0.04, 0.14],
  [0, 0],
];
/** 畫好車身、變暗之後，補上被其他車頭燈照亮的部分（座標原點在車中心、車頭朝 +x） @param {number} h 車高（skyVehH） */
function skyRoofLit(g, id, L, W, h) {
  const p = skyAt(g);
  if (!p || !SKY_OUT) return;
  const lv = Math.max(dayNF(), 0.4);
  for (const b of SKY_OUT.beams) {
    if (b.id === id) continue;
    const dx = b.x - p[0],
      dy = b.y - p[1];
    if (Math.hypot(dx, dy) > b.R + L / 2) continue;
    // 光源在這輛車的座標裡；最靠近光源的那一端
    const c = Math.cos(p[2]),
      s = Math.sin(p[2]),
      lx = dx * c + dy * s,
      ex = Math.max(-L / 2, Math.min(L / 2, lx)),
      ly = dy * c - dx * s,
      ey = Math.max(-W / 2, Math.min(W / 2, ly)),
      hit = skyBeamLv(b, p[0] + ex * c - ey * s * 0.4, p[1] + ex * s + ey * c * 0.4);
    if (!hit) continue;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const k = SKY_ROOF[h][b.high];
    if (k) {
      g.save();
      scRR(g, -L / 2, -W / 2, L, W, W * 0.2);
      g.clip();
      const m = SKY_OUT.m;
      g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      g.translate(b.x, b.y);
      g.rotate(b.a);
      g.globalAlpha = k * lv;
      g.drawImage(skyBeam(), 0, -b.W * 1.5, b.R, b.W * 3);
      g.restore();
    }
    // 迎光那一端的車身立面
    g.globalAlpha = 0.55 * hit * lv;
    g.fillStyle = '#ffeccb';
    const t = Math.max(1, W * 0.07);
    if (Math.abs(lx) > L / 2) g.fillRect(lx > 0 ? L / 2 - t : -L / 2, -W * 0.42, t, W * 0.84);
    else g.fillRect(Math.max(-L / 2, ex - W * 0.6), ly > 0 ? W / 2 - t : -W / 2, W * 1.2, t);
    g.restore();
  }
}
/** 車身跟周圍地面一樣暗 */
function skyDimCar(g, L, W) {
  const nf = dayNF(),
    wx = sirenWx();
  g.save();
  g.globalAlpha *= 0.5 * nf + (wx ? wx.rain : 0) * (0.26 - 0.14 * nf);
  g.fillStyle = '#060b18';
  scRR(g, -L / 2, -W / 2, L, W, W * 0.2);
  g.fill();
  g.restore();
}
/** 警車、軍車與民車：變暗、被車頭燈照亮；警車另把燈條與自己的車頭燈亮回來 @param {number} h 車高 @param {boolean} [pol] 警車 */
function skyCar(g, id, L, W, h, pol) {
  const p = skyAt(g);
  if (!p || !SKY_OUT || (SKY_OUT.inside && SKY_OUT.inside(p[0], p[1]))) return;
  skyDimCar(g, L, W);
  skyRoofLit(g, 'c' + id, L, W, h);
  if (!pol || PARKED) return;
  const seg = tacPolFlashSegs(polFlashMode(id, false), tacLightClock() + (id || 0) * 0.137),
    nf = Math.max(dayNF(), 0.45);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const bar = (on, rgb, sy) => {
    if (!on) return;
    g.globalAlpha = 0.8 * nf;
    skyPut(g, skySpr(rgb, 0.7), L * 0.06, sy * W * 0.24, W * 0.42);
    g.globalAlpha = 0.45 * nf;
    skyPut(g, skySpr(rgb, 0.7), L * 0.06, sy * W * 0.45, W * 1.5);
  };
  bar(seg[0] || seg[1], '255,46,40', -1);
  bar(seg[2] || seg[3], '60,120,255', 1);
  g.globalAlpha = 0.8 * nf;
  for (const y of [-0.34, 0.34]) skyPut(g, skySpr('255,240,205', 0.7), L / 2, W * y, W * 0.18);
  g.restore();
  skyBeamAdd(g, 'c' + id, L, W, 0, 0.24);
}
/**
 * 室外的人跟著變暗；站在車頭燈前就亮回來。反光條會反光，夜裡仍看得到人（座標原點在人身上、面向 +x）
 * @param {number} r 人的半徑 @param {boolean} [refl] 衣服有反光條 @param {boolean} [low] 蹲著，頭比胸燈低
 */
function skyMan(g, r, refl, low) {
  if (SKY_CREW.m && !low) {
    const m = g.getTransform(),
      o = SKY_CREW.m;
    SKY_CREW.heads.push([(m.e - o.e) / o.a, (m.f - o.f) / o.a, r * 0.62]);
  }
  const p = skyAt(g);
  if (!p || !SKY_OUT || (SKY_OUT.inside && SKY_OUT.inside(p[0], p[1]))) return;
  const nf = dayNF(),
    wx = sirenWx();
  let lit = 0;
  for (const b of SKY_OUT.beams) lit = Math.max(lit, skyBeamLv(b, p[0], p[1]));
  g.save();
  const a0 = g.globalAlpha;
  g.globalAlpha = a0 * SKY_OUT.dim * (0.5 * nf + (wx ? wx.rain : 0) * (0.24 - 0.12 * nf)) * (1 - 0.75 * lit);
  g.fillStyle = '#060b18';
  g.beginPath();
  g.ellipse(0, 0, r * 0.95, r * 1.25, 0, 0, TAU);
  g.fill();
  if (refl && nf > 0.1) {
    g.globalAlpha = a0 * nf * (0.3 + 0.6 * lit);
    g.fillStyle = '#f4ffd8';
    for (const s of [-1, 1]) g.fillRect(-r * 0.5, s * r * 0.8 - r * 0.24, r * 0.14, r * 0.48);
  }
  g.restore();
}
/** 頭燈與胸燈的光錐（朝 +x），邊緣柔化 @type {HTMLCanvasElement | null} */
let SKY_TORCH = null;
function skyTorch() {
  if (SKY_TORCH) return SKY_TORCH;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 96;
  const g = cv2d(cv),
    gr = g.createRadialGradient(0, 48, 2, 0, 48, 126);
  gr.addColorStop(0, 'rgba(236,244,255,.3)');
  gr.addColorStop(0.45, 'rgba(228,238,255,.12)');
  gr.addColorStop(1, 'rgba(220,232,255,0)');
  g.fillStyle = gr;
  for (const h of [44, 36, 27, 17]) {
    g.beginPath();
    g.moveTo(0, 45);
    g.lineTo(128, 48 - h);
    g.lineTo(128, 48 + h);
    g.lineTo(0, 51);
    g.fill();
  }
  return (SKY_TORCH = cv);
}
/** 室內多暗：濃煙、停電、地下室、夜裡沒開燈的房間；pow 建物有電，lit 為房間的燈亮著 @returns {number} 0–1，太亮時不必開燈 */
function skyRoomDark(B, vf, x, pow, lit) {
  if (lit) return 0.12;
  const nf = dayNF();
  return Math.min(1, 0.3 + 0.3 * nf + (pow ? 0 : 0.2) + (vf < B.bf ? 0.25 : 0) + 0.5 * ((x && x.s) || 0));
}
/**
 * 入室人員的頭燈（窄而遠）；煙越濃光束越明顯、照得越近，光不穿牆。胸燈（寬而近）先記下，下一幀由 skyCrewChest 鋪在人的底下
 * @param {number[]} box 所在房間 x, y, w, h @param {number} a 面向 @param {number} fr 人的半徑
 * @param {number} dark 多暗 @param {number} smk 煙濃度 @param {boolean} chest 有沒有胸燈
 */
function skyCrewLamp(g, box, x, y, a, fr, dark, smk, chest) {
  if (!SKYFX.on) return;
  if (chest) SKY_CREW.now.push({ box, x, y, a, fr, dark, smk });
  g.save();
  g.beginPath();
  g.rect(box[0], box[1], box[2], box[3]);
  g.clip();
  g.globalCompositeOperation = 'lighter';
  g.translate(x, y);
  g.rotate(a);
  const R = fr * (15 - 7 * smk);
  g.globalAlpha = Math.min(1, dark * (0.42 + 0.4 * smk));
  g.drawImage(skyTorch(), fr * 0.4, -R * 0.3, R, R * 0.6);
  // 照在自己腳邊的散光
  g.globalAlpha = dark * 0.15;
  skyPut(g, skySpr('226,238,255', 0.7), fr * 1.2, 0, fr * 2.6);
  g.restore();
}
/**
 * 胸燈掛在胸前，照得到地面、趴著與蹲著的人，照不到站著的人頭頂：鋪在所有隊員底下，並讓開先畫好的人的頭部
 * m 為平面圖原點與比例，heads 為這一幀畫過、站著的人的頭部，now 為這一幀登記的胸燈
 * @type {{ key: string, m: DOMMatrix | null, heads: number[][], now: any[] }}
 */
const SKY_CREW = { key: '', m: null, heads: [], now: [] };
/** 開始畫平面圖 */
function skyCrewStart(g) {
  SKY_CREW.m = (g.getTransform && g.getTransform()) || null;
  SKY_CREW.heads = [];
}
/** 畫隊員之前呼叫：鋪上一幀登記的胸燈 @param {string} key 案件與樓層，換了就不沿用 */
function skyCrewChest(g, key) {
  const list = SKY_CREW.key === key ? SKY_CREW.now : [],
    heads = SKY_CREW.heads;
  SKY_CREW.key = key;
  SKY_CREW.now = [];
  SKY_CREW.m = null;
  if (!SKYFX.on) return;
  for (const c of list) {
    const R = c.fr * (9 - 4.2 * c.smk),
      [bx, by, bw, bh] = c.box;
    g.save();
    for (const h of [null, ...heads.filter((p) => Math.hypot(p[0] - c.x, p[1] - c.y) < R + p[2])]) {
      g.beginPath();
      g.rect(bx, by, bw, bh);
      if (h) {
        g.moveTo(h[0] + h[2], h[1]);
        g.arc(h[0], h[1], h[2], 0, TAU);
      }
      g.clip('evenodd');
    }
    g.globalCompositeOperation = 'lighter';
    g.translate(c.x, c.y);
    g.rotate(c.a);
    g.globalAlpha = Math.min(1, c.dark * (0.4 + 0.35 * c.smk));
    g.drawImage(skyTorch(), c.fr * 0.5, -R * 0.7, R, R * 1.4);
    g.restore();
  }
}
/** 頭盔上的燈頭亮點 */
function skyLampDot(g, x, y, a, fr, dark) {
  if (!SKYFX.on) return;
  g.save();
  g.globalAlpha = 0.5 + 0.5 * dark;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(x + Math.cos(a) * fr * 0.5, y + Math.sin(a) * fr * 0.5, Math.max(0.7, fr * 0.13), 0, TAU);
  g.fill();
  g.restore();
}
