// 入室人員的低姿勢與爬行：什麼時候壓低、畫的時候身體怎麼變形（人物本體在 tac-draw-man.js、隊員站位在 tac-draw-squad-crew.js）
// 姿勢 low 是 0–2 的連續值：0 站著、1 低姿勢（蹲低前進、跪姿作業）、2 雙膝著地爬行。只管畫面，移動變慢另由 tacLowPost 計算
'use strict';

/** 爬行時也做得到的動作；其餘作業（破門、救人、開關門等）要跪起來，最低只到低姿勢 */
const TAC_CRAWL_ACT = ['', 'nozzle', 'hose', 'search', 'radio'];
/**
 * 在這一間要壓多低：頭要留在煙層下面，所以煙層下緣約 1.8 公尺以下就蹲低，約 1.2 公尺以下或濃煙看不到路就爬行；
 * 房間裡有火也蹲低避開上方的熱。剛好在門檻上下時維持原姿勢，不會一直起身蹲下
 * @param {any} x 空間 @param {number} was 目前的姿勢
 */
function tacLowLv(x, was) {
  const l = tacLayV(x),
    d1 = was ? 0.05 : 0,
    d2 = was === 2 ? 0.05 : 0;
  if (l < 0.4 + d2 || x.s > 0.65 - d2) return 2;
  return l < 0.6 + d1 || x.h > 0.25 - d1 ? 1 : 0;
}
/**
 * 一組（或拆開的那一人）現在的姿勢。v 是 TAC.vis 的顯示狀態，記住上一次的姿勢
 * @param {any} B @param {any} G @param {any} v @param {number[]} p 畫面位置 @param {number} f 樓層
 */
function tacLowOf(B, G, v, p, f) {
  if (f < 0 || f >= B.F) return (v.low = 0);
  const box = tacRoomAt(B, G, p);
  if (!box) return v.low || 0; // 走在兩間之間（牆或門上）：維持原姿勢
  const x = tacCel(B, f, box[4]);
  // 露天（車禍、停機坪等）沒有煙層，照常站著
  return (v.low = tacOpenAir(B, x) ? 0 : Math.min(x.ty === 'stair' ? 1 : 2, tacLowLv(x, v.low || 0)));
}
/** 第 i 位隊員的姿勢，約半秒內蹲下或起身 @param {any} v @param {number} i @param {number} to @param {number} fdt */
function tacLowEase(v, i, to, fdt) {
  const m = v.lowM || (v.lowM = []),
    was = m[i] === undefined ? to : m[i],
    d = fdt * 4;
  return (m[i] = was + Math.max(-d, Math.min(d, to - was)));
}
/** 隊員位置：爬行時身體拉長，改成左右錯開的兩列、前後拉開 @returns {number[]} 往後、往側邊幾個 fr */
const tacLowSlot = (i, back, lat, low) => {
  const k = Math.max(0, low - 1);
  return [back + (i * 2.3 - back) * k, lat + ((i % 2 ? 1 : -1) * 1.05 - lat) * k];
};
/** 同一間有兩組以上在爬行：身體較長，後到的組往上下讓開，不疊在前一組身上 @param {number[]} p 站位 @param {number} k 這一間的第幾組 */
function tacLowApart(B, G, q, p, k, fr) {
  const v = TAC.vis[q.u];
  if (k < 2 || !v || v.low !== 2) return p;
  const box = tacRoomAt(B, G, p);
  if (!box) return p;
  const y = p[1] + (k % 2 ? -1 : 1) * Math.floor(k / 2) * fr * 4.2,
    m = Math.min(fr * 2.2, box[3] / 2);
  return [p[0], Math.max(box[1] + m, Math.min(box[1] + box[3] - m, y))];
}
/** 不在 TAC.vis 裡的人（軍警編組、自行走動的民眾）目前的姿勢：只給畫面用，不寫回模擬 @type {WeakMap<object, {low: number, t: number, lowM?: number[]}>} */
const TAC_LOW_VIS = new WeakMap();
/** 這個人（或這一組）在所在的房間要壓多低 @param {any} B @param {{f: number, c: number}} p @returns {{v: any, to: number, dt: number}} v 給 tacLowEase 記住每一位的姿勢 */
function tacFreeLow(B, p) {
  let v = TAC_LOW_VIS.get(p);
  const now = performance.now();
  if (!v) TAC_LOW_VIS.set(p, (v = { low: 0, t: now }));
  const dt = Math.max(0, Math.min(0.1, (now - v.t) / 1000)),
    x = p.f >= 0 && p.f < B.F ? tacCel(B, p.f, p.c) : null;
  v.t = now;
  v.low = !x || tacOpenAir(B, x) ? 0 : Math.min(x.ty === 'stair' ? 1 : 2, tacLowLv(x, v.low));
  return { v, to: v.low, dt };
}

/** 在 0、1、2 三個姿勢的數值之間內插 */
const tacLowMix = (low, a, b, c) => (low <= 1 ? a + (b - a) * low : b + (c - b) * (low - 1));
/** 壓低時的軀幹：往後移、前後拉長、左右收窄；頭留在原來的位置附近，頭燈與手上的器材才對得上 */
function tacPLowBody(g, r, low, fn) {
  if (!low) return fn();
  g.save();
  g.translate(-r * tacLowMix(low, 0, 0.3, 0.78), 0);
  g.scale(tacLowMix(low, 1, 1.12, 1.42), tacLowMix(low, 1, 0.9, 0.74));
  fn();
  g.restore();
}
/**
 * 背上的氣瓶與背架。站著時從上面只看得到瓶身露在背後；越往前趴，越看得到整支氣瓶順著背脊平躺在兩肩之間，瓶閥在腰側那一端
 * @param {number} lv 等級（TAC_CYL_COL）：2 級上端有數位氣量顯示
 */
function tacPCyl(g, r, low, lv) {
  const [col, ring] = TAC_CYL_COL[lv] || TAC_CYL_COL[0];
  const x0 = -r * tacLowMix(low, 1.0, 1.1, 1.52),
    x1 = -r * tacLowMix(low, 0.34, 0.26, 0.2),
    h = r * tacLowMix(low, 0.36, 0.33, 0.29),
    L = x1 - x0;
  if (low) {
    // 背架底板
    g.fillStyle = '#1f2937';
    scRR(g, x0 + L * 0.12, -h * 1.38, L * 0.82, h * 2.76, r * 0.14);
    g.fill();
  }
  g.fillStyle = col;
  scRR(g, x0, -h, L, h * 2, Math.min(h, r * 0.3));
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.stroke();
  if (low) {
    // 瓶身反光與固定帶，看得出是圓筒
    const k = Math.min(1, low);
    g.fillStyle = 'rgba(255,255,255,' + 0.35 * k + ')';
    g.fillRect(x0 + L * 0.16, -h * 0.55, L * 0.68, h * 0.3);
  }
  g.fillStyle = ring;
  g.fillRect(x0 + L * 0.24, -h, r * 0.1, h * 2);
  if (lv === 2) {
    g.fillRect(x0 + L * 0.42, -h, r * 0.1, h * 2);
    if (low) {
      g.fillStyle = '#a7f3d0';
      g.fillRect(x0 + L * 0.66, -h * 0.5, L * 0.18, h);
    }
  }
  g.fillStyle = '#4b5563';
  g.beginPath();
  g.arc(low ? x0 - r * 0.02 : x1, 0, r * 0.12, 0, TAU);
  g.fill();
}
/** 畫頭之前先把身體的明暗補上；壓低時頭往前伸 */
function tacPLowHead(g, r, low, fn) {
  tacPForm(g, r);
  if (!low) return fn();
  g.save();
  g.translate(r * tacLowMix(low, 0, 0.22, 0.34), 0);
  fn();
  g.restore();
}
/**
 * 壓低時的腿（畫在軀幹下面）：低姿勢一腳踩在前面、一膝跪在後面；爬行時兩條小腿拖在身後，交替往前收
 * @param {number} step 步伐 -1 到 1 @param {string} col 褲子 @param {string} boot 鞋 @param {string} [band] 褲管反光條或鞋頭
 */
function tacPLowLegs(g, r, low, step, col, boot, band) {
  const ease = Math.min(1, low);
  for (const s of [-1, 1]) {
    const k = s * step,
      // 臀、膝、踝：前後位置；低姿勢時 s=-1 的腳在前
      hip = -r * tacLowMix(low, 0, 0.55, 1.5),
      knee = r * (tacLowMix(low, 0, s < 0 ? 0.62 : -0.95, -2.05) + k * 0.34 * ease),
      foot = r * (tacLowMix(low, 0, s < 0 ? 0.3 : -1.75, -2.85) + k * 0.3 * ease),
      y = s * r,
      yk = y * tacLowMix(low, 0.5, s < 0 ? 1.02 : 0.62, 0.56),
      yf = y * tacLowMix(low, 0.5, s < 0 ? 1.0 : 0.55, 0.44);
    g.lineCap = g.lineJoin = 'round';
    // 先畫一層深色外框，和地板、煙分得開
    for (const edge of [true, false]) {
      g.strokeStyle = edge ? 'rgba(0,0,0,.45)' : col;
      g.lineWidth = Math.max(1.4, r * (edge ? 0.66 : 0.5));
      g.beginPath();
      g.moveTo(hip, y * 0.36);
      g.lineTo(knee, yk);
      g.lineTo(foot, yf);
      g.stroke();
    }
    g.lineCap = 'butt';
    g.lineJoin = 'miter';
    if (band) {
      g.strokeStyle = band;
      g.lineWidth = Math.max(0.6, r * 0.13);
      const bx = knee + (foot - knee) * 0.62,
        by = yk + (yf - yk) * 0.62;
      g.beginPath();
      g.moveTo(bx, by - r * 0.25);
      g.lineTo(bx, by + r * 0.25);
      g.stroke();
    }
    g.fillStyle = boot;
    g.beginPath();
    g.ellipse(foot - r * 0.12, yf, r * 0.33, r * 0.22, 0, 0, TAU);
    g.fill();
  }
}
/** 爬行時空著手的手臂：雙手撐地，左右交替往前 */
function tacPLowArms(g, r, step, sleeve, hand, w, cuff) {
  for (const s of [-1, 1])
    tacPArm(g, r, -r * 0.25, s * r * 0.66, r * (0.85 - s * step * 0.42), s * r * 0.72, sleeve, hand, w, cuff);
}
/** 爬行時的影子跟著身體拉長 */
function tacPLowShadow(g, r, low) {
  g.fillStyle = 'rgba(0,0,0,.34)';
  g.beginPath();
  g.ellipse(r * tacLowMix(low, 0.14, -0.3, -1.05), r * 0.16, r * tacLowMix(low, 1, 1.25, 2.0), r * 0.9, 0, 0, TAU);
  g.fill();
}
