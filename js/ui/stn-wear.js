// 分隊平面圖隊員的外觀：髮型、膚色、體格與在隊的衣著，全部由人物編號決定（同一個人每次都一樣）
// 人物本身由 stn-draw.js 的 stnPerson 畫；本地座標 -y 為面向
'use strict';

const STN_HAIR = ['#1f1a17', '#3b2f2a', '#111111', '#4a3b2c', '#2a2522', '#6b4a33'];
const STN_SKIN = ['#d8b08c', '#e3bd9a', '#c99a72', '#d8b08c', '#b98a63'];
/** 便服顏色 */
const STN_CIV = ['#be185d', '#0f766e', '#a16207', '#4338ca', '#e5e7eb', '#525252', '#15803d'];

/**
 * 在隊的勤務衣著：bare 1 短袖、2 捲起袖子；cut 決定胸前與背後的樣子
 * @type {{ cut: string, col: string, bare: number }[]}
 */
const STN_DUTY = [
  { cut: 'shirt', col: '#2b4a7a', bare: 0 }, // 長袖勤務服
  { cut: 'tee', col: '#1f3357', bare: 1 }, // 深藍短袖棉衫，背後有隊名
  { cut: 'shirt', col: '#2f5288', bare: 2 }, // 勤務服捲起袖子
  { cut: 'tee', col: '#334155', bare: 1 }, // 訓練用灰色短袖
  { cut: 'polo', col: '#2a5a94', bare: 1 }, // 排汗衫，領口紅邊
  { cut: 'jacket', col: '#1b2b4a', bare: 0 }, // 薄外套，肩上反光條
  { cut: 'vest', col: '#27426d', bare: 1 }, // 短袖外加反光背心
];

/** 女性隊員（依人物編號固定，約五分之一） */
function stnFemale(i) {
  return ((i * 2654435761) >>> 0) % 5 === 0;
}

/** 這位隊員平常的樣子：衣著、體格、膚色、戴不戴帽子 @param {number} i */
function stnWear(i) {
  const h = (/** @type {number} */ k) => hsh(i + 1, 420 + k),
    w = h(1);
  return {
    ...STN_DUTY[Math.floor(h(0) * STN_DUTY.length)],
    wd: w < 0.2 ? 0.92 : w < 0.72 ? 1 : w < 0.92 ? 1.08 : 1.16,
    skin: STN_SKIN[Math.floor(h(2) * STN_SKIN.length)],
    cap: h(3) < 0.18,
  };
}

/** 在隊穿著的上衣顏色：civ 便服、pj 睡衣、gym 運動背心、vol 義消背心…；勤務服（duty）見 stnWear */
function stnClothCol(cloth, i) {
  if (cloth === 'civ') return STN_CIV[(i * 5 + 3) % STN_CIV.length];
  if (cloth === 'pj') return ['#c4b5fd', '#93c5fd', '#a7c4b5', '#d6c3a5'][(i >> 1) % 4];
  if (cloth === 'gym') return ['#7f1d1d', '#334155', '#1e40af', '#3f3f46'][(i >> 2) % 4];
  if (cloth === 'vol') return '#ea580c';
  if (cloth === 'sub') return '#5b7290'; // 消防役男：灰藍色役男服
  if (cloth === 'haz') return '#d4e157'; // 化學防護衣
  if (cloth === 'cppe') return '#f1f5f9'; // C 級防護衣（白色連身）
  return stnWear(i).col;
}

/** 勤務衣著的細節：左胸局徽、棉衫背後的隊名、外套與背心的反光條 @param {CanvasRenderingContext2D} g @param {any} W @param {number} sh 肩寬 */
function stnDutyTrim(g, W, sh) {
  const R = (/** @type {string} */ c, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }; // prettier-ignore
  if (W.cut === 'vest') {
    for (const s of [-1, 1]) {
      R('#d9f99d', s * sh * 0.5 - 0.65, -1.5, 1.3, 3.8);
      R('#f8fafc', s * sh * 0.5 - 0.2, -1.5, 0.4, 3.8);
    }
    return;
  }
  if (W.cut === 'tee') R('rgba(248,250,252,.75)', -1.7, 1.6, 3.4, 0.6);
  else if (W.cut === 'jacket') {
    R('#cbd5e1', -sh + 0.5, 0.9, sh * 2 - 1, 0.5);
    R('rgba(0,0,0,.35)', -0.15, -1.9, 0.3, 1.6);
  } else if (W.cut === 'polo') R('#dc2626', -1.6, -1.7, 3.2, 0.5);
  R('#facc15', -sh * 0.55, -0.6, 1, 1);
}

/** 勤務小帽：深藍帽身、帽簷朝前 @param {CanvasRenderingContext2D} g */
function stnCap(g) {
  g.fillStyle = '#0f1d38';
  g.beginPath();
  g.ellipse(0, -2.3, 1.6, 1.3, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1e3a6b';
  g.beginPath();
  g.arc(0, -0.2, 2.15, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#facc15';
  g.fillRect(-0.4, -1.9, 0.8, 0.6);
}

/** 頭髮：男性短髮、旁分或平頭；女性馬尾、包頭、辮子、高馬尾或短髮（戴頭盔時只露出後面綁起來的部分）；old 為白髮 */
function stnHair(g, i, helmet, old) {
  const col = old ? '#d1d5db' : STN_HAIR[i % STN_HAIR.length],
    dy = helmet ? 0.8 : 0;
  const el = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b) => { g.beginPath(); g.ellipse(x, y + dy, a, b, 0, 0, Math.PI * 2); g.fill(); }; // prettier-ignore
  const top = (/** @type {number} */ r, /** @type {number} */ a) => {
    g.beginPath();
    g.arc(0, 0, r, -a, Math.PI + a);
    g.fill();
  };
  g.fillStyle = col;
  if (stnFemale(i)) {
    const hs = Math.floor(hsh(i + 1, 424) * 5);
    if (hs === 0) el(0, 2.6, 0.9, 1.8);
    else if (hs === 1) el(0, 2.2, 1.2, 1.2);
    else if (hs === 2) for (let k = 0; k < 4; k++) el(k % 2 ? 0.2 : -0.2, 2 + k * 0.95, 0.75 - k * 0.08, 0.7);
    else if (hs === 3) {
      el(0, 3, 1.1, 1.9);
      g.fillStyle = '#e11d48';
      g.fillRect(-0.7, 1.7 + dy, 1.4, 0.5);
      g.fillStyle = col;
    }
    if (helmet) return;
    top(hs === 4 ? 2.6 : 2.2, 0.25);
    return;
  }
  if (helmet) return;
  const hs = hsh(i + 1, 425);
  if (hs < 0.25) {
    // 平頭：看得到頭皮
    g.save();
    g.globalAlpha *= 0.72;
    top(2, 0.15);
    g.restore();
    return;
  }
  top(2.1, hs < 0.6 ? 0.1 : 0.32);
}
