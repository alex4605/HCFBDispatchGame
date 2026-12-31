// T-CERT 社區防災士俯視圖：就是附近的居民，穿自己的便服。多數人戴一頂安全帽、帶一樣小東西；偶爾有人只套反光背心、沒戴帽子
// 人形本體用民眾那一套（tac-draw-civ.js），這裡只決定帶了什麼並畫上去；不耗用模擬亂數
'use strict';

const TCERT_HAT = ['#f8fafc', '#facc15', '#f8fafc', '#facc15', '#3b82f6', '#f97316'];
const TCERT_CUT = ['tee', 'polo', 'shirt', 'plaid', 'open', 'hood', 'tee'];
/** 戴安全帽的人帶的一樣東西：手電筒、棉手套、背包、腰包；空字串是只戴帽子 */
const TCERT_KIT = ['torch', 'glove', 'pack', 'pouch', 'glove', ''];

/** 第 i 位防災士：外觀編號、帽子（或反光背心）與隨身物；第一位一定戴安全帽、拿手電筒 @param {number} id 案件編號 @param {number} i */
function tcertWho(id, i) {
  const H = (/** @type {number} */ n) => hsh(id * 31 + i * 7 + 1, 940 + n),
    q = (/** @type {number} */ n, /** @type {readonly string[]} */ a) => a[Math.floor(H(n) * a.length)],
    vest = i > 0 && H(0) < 0.22 ? (H(1) < 0.6 ? '#f97316' : '#c4dc3c') : '';
  return {
    seed: Math.floor(H(2) * 65000) + 1,
    cut: q(3, TCERT_CUT),
    teen: 0,
    vest,
    hat: vest ? '' : q(4, TCERT_HAT),
    kit: vest ? '' : i ? q(5, TCERT_KIT) : 'torch',
  };
}

/** 作業動作對應的手臂姿勢（見 civArms）；沒列的自然垂手 @type {Record<string, string>} */
const TCERT_ARMS = { search: 'sweep', carry: 'open', hands: 'hands', door: 'hands', aid: 'hands', radio: 'phone' };

/** 一位防災士（面向 +x）；沒有熱顯像儀，搜索時靠手電筒與雙手 @param {CanvasRenderingContext2D} g @param {number} r @param {any} o tacMan 的選項，who 為 tcertWho 的結果 */
function tacManTcert(g, r, o) {
  const who = o.who || tcertWho(0, 0),
    act = o.act || o.pose || '';
  tacCivFig(g, r, {
    ...who,
    gear: who,
    T: o.t || 0,
    walk: o.act ? 0 : o.step || 0,
    arms: TCERT_ARMS[act] || '',
    prop: act === 'radio' ? 'phone' : '',
  });
  if (act === 'decon') tacPProp(g, r, act, o.t);
}

/** 穿戴在身上、頭以下的東西 @param {CanvasRenderingContext2D} g @param {number} r @param {any} w tcertWho 的結果 @param {any} k civLook 的結果 @param {number} hx 拿東西的手 @param {number} hy */
function tcertBody(g, r, w, k, hx, hy) {
  const R = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b, /** @type {string} */ c, d = 0.06) => { g.fillStyle = c; scRR(g, x * r, y * r, a * r, b * r, d * r); g.fill(); }; // prettier-ignore
  if (w.vest) {
    // 反光背心套在便服外面：前襟敞開，肩上兩條、背後一條反光條
    g.save();
    g.scale(1, k.wd);
    tacPClip(g, r, () => {
      R(-0.8, -0.84, 1.6, 1.68, w.vest, 0.2);
      R(0.12, -0.16, 0.8, 0.32, k.coat);
      for (const s of [-1, 1]) R(-0.8, s * 0.56 - 0.09, 1.6, 0.18, '#f1f5d0');
      R(-0.62, -0.84, 0.17, 1.68, '#f1f5d0');
    });
    g.restore();
  }
  if (w.kit === 'pack') {
    const c = ['#3f5f7a', '#6b4f3a', '#4b5563', '#5b6b3f'][k.sd % 4];
    R(-1.1, -0.48, 0.62, 0.96, c, 0.2);
    R(-0.96, -0.32, 0.12, 0.64, 'rgba(0,0,0,.25)');
    for (const s of [-1, 1]) R(-0.5, s * 0.5 - 0.06, 0.85, 0.12, c);
  } else if (w.kit === 'pouch') R(-0.24, 0.92 * k.wd, 0.5, 0.34, '#475569', 0.1);
  else if (w.kit === 'torch') {
    g.fillStyle = 'rgba(254,240,138,.2)';
    g.beginPath();
    g.moveTo(hx + r * 0.4, hy);
    g.lineTo(hx + r * 1.5, hy - r * 0.42);
    g.lineTo(hx + r * 1.5, hy + r * 0.42);
    g.closePath();
    g.fill();
    R(hx / r - 0.12, hy / r - 0.09, 0.5, 0.18, '#1f2937');
    R(hx / r + 0.34, hy / r - 0.13, 0.12, 0.26, '#fef08a');
  }
}

/** 工地用的安全帽：帽簷朝前，頂上三道凸稜 @param {CanvasRenderingContext2D} g @param {number} r @param {string} c */
function tcertHat(g, r, c) {
  const el = (/** @type {number} */ x, /** @type {number} */ a, /** @type {number} */ b, /** @type {string} */ f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x * r, 0, a * r, b * r, 0, 0, TAU); g.fill(); }; // prettier-ignore
  el(0.26, 0.45, 0.42, 'rgba(15,23,42,.5)');
  el(0.24, 0.42, 0.39, c);
  el(0.02, 0.54, 0.54, 'rgba(15,23,42,.5)');
  el(0.02, 0.5, 0.5, c);
  g.strokeStyle = 'rgba(15,23,42,.28)';
  g.lineWidth = Math.max(0.4, r * 0.07);
  g.beginPath();
  for (const s of [-1, 0, 1]) {
    g.moveTo(-r * 0.3, s * r * 0.17);
    g.lineTo(r * 0.32, s * r * 0.17);
  }
  g.stroke();
}
