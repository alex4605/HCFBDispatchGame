// 戰術平面圖的鏡頭：地圖尺寸在開啟案件時就固定，縮放面板只改變看得到的範圍；按住滑鼠左／右鍵拖曳或 WASD 移動，滾輪縮放
'use strict';
const TAC_PAN = 640; // WASD 每秒移動的螢幕像素
/** 按住中的移動鍵 @type {Set<string>} */
const tacPanKeys = new Set();
let tacPanT = 0;
/** 現在畫面是不是一般的戰術平面圖（總指揮總覽、站點與道路配置各有自己的版面） */
const tacMapOn = (inc) => tacVzKey(inc).startsWith('tac:');
/** 樓層列佔用的寬度（畫布像素），固定在螢幕左側不隨地圖移動 */
function tacRailW(B) {
  const mob = tW <= 680;
  return mob ? (B.out ? 0 : 52) : 164;
}
/** 固定地圖尺寸：開啟案件、換視窗大小時重新決定；剛開啟的半秒內面板還在排版，跟著更新 */
function tacPlate(inc) {
  const p = TAC.pl,
    now = performance.now(),
    key = inc.id + '|' + innerWidth + '|' + TAC_UIS;
  // 手機網址列伸縮只改高度一點點，不重排
  if (p && p.key === key && Math.abs(p.ih - innerHeight) < 150 && now - p.t > 500) return p;
  const same = p && p.key === key && Math.abs(p.ih - innerHeight) < 150;
  TAC.pl = { key, ih: innerHeight, t: same ? p.t : now, w: tW, h: tH };
  return TAC.pl;
}
/** 可移動範圍：四周各留三分之一，建物不會被移到完全看不見 */
function tacCamBox(vz, inc) {
  const p = tacPlate(inc),
    r = tacRailW(inc.tac);
  vz.box = {
    x0: -p.w * 0.35,
    y0: -p.h * 0.35,
    x1: p.w * 1.35,
    y1: p.h * 1.35,
    min: Math.min(0.7, (tW - r) / (p.w - r), tH / p.h),
  };
  return vz;
}
/** 看得到的地圖範圍（地圖座標）；xl 是樓層列右緣 */
function tacCamVis(vz, B) {
  const v = vz || { z: 1, x: 0, y: 0 };
  TAC.vr = { x: v.x, y: v.y, w: tW / v.z, h: tH / v.z, xl: v.x + (B ? tacRailW(B) : 0) / v.z };
  return TAC.vr;
}
/** 套用鏡頭後執行（畫地圖上的東西）；其餘直接畫在螢幕上 */
function tacInCam(g, vz, fn) {
  const k = dpr * TAC_UIS,
    // 比例沒在變時對齊整數像素，移動中才能沿用存好的圖（tac-still.js）；縮放途中不對齊，免得抖動
    at = (/** @type {number} */ v) => (vz.snap ? Math.round(v) : v);
  g.save();
  g.setTransform(k * vz.z, 0, 0, k * vz.z, at(-vz.x * k * vz.z), at(-vz.y * k * vz.z));
  fn();
  g.restore();
}
/** 放大時字卡縮小的比例：地圖放大一倍，字卡在螢幕上只大一點點，不會蓋住現場 */
const tacCardK = () => {
  const z = TAC.vz && TAC.vr ? TAC.vz.z : 1;
  return z > 1 ? Math.pow(z, -0.85) : 1;
};
/** 以 (x, y) 為定點把 fn 畫的字卡縮到 tacCardK */
function tacCard(g, x, y, fn) {
  const k = tacCardK();
  g.save();
  g.translate(x * (1 - k), y * (1 - k));
  g.scale(k, k);
  fn();
  g.restore();
}
/** 看得到的地圖範圍；還沒畫過時是整張畫布 @returns {{x:number, y:number, w:number, h:number, xl:number}} */
const tacVr = () => TAC.vr || { x: 0, y: 0, w: tW, h: tH, xl: 0 };
/** 看得到的地圖範圍，換算成以 (x, y) 為定點的字卡座標 */
function tacCardVr(x, y) {
  const v = tacVr(),
    k = tacCardK(),
    X = (a) => x + (a - x) / k,
    Y = (a) => y + (a - y) / k;
  return { x: X(v.x), y: Y(v.y), w: v.w / k, h: v.h / k, xl: X(v.xl) };
}
/** 地圖座標 → 螢幕（畫布）座標 */
const tacToScr = (p) => {
  const v = TAC.vz;
  return v ? [(p[0] - v.x) * v.z, (p[1] - v.y) * v.z] : p.slice();
};
/** 移動地圖（螢幕像素）；回傳 false 表示這個畫面不能移動 */
function tacPan(dx, dy) {
  const inc = findInc(TAC.id);
  if (!inc || !inc.tac || TFX.out) return false;
  if (tacRoadOn(inc)) {
    tacRoadPan(inc, dx, dy);
    return true;
  }
  const vz = tacVz(inc);
  if (tacMapOn(inc)) tacCamBox(vz, inc);
  vz.x += dx / vz.z;
  vz.y += dy / vz.z;
  viewClamp(vz, tW, tH);
  if (TAC.hov && !TAC.pin) TAC.hov = null;
  tacZoomSync();
  return true;
}
/** 看全圖：整張地圖縮進目前看得到的範圍 */
function tacCamFit(inc) {
  const vz = tacVz(inc);
  if (tacRsInc(inc) && tacRoadOn(inc)) {
    tacRsLook(inc, false);
    return;
  }
  if (!tacMapOn(inc)) {
    viewClamp(Object.assign(vz, { z: 1 }), tW, tH);
    return;
  }
  Object.assign(vz, tacCamHome(inc));
}
/** 全圖時的鏡頭位置 */
function tacCamHome(inc) {
  const p = tacPlate(inc),
    r = tacRailW(inc.tac),
    z = Math.min(1, (tW - r) / (p.w - r), tH / p.h);
  return { z, x: r - r / z, y: 0 };
}
/** 每幀：按住 WASD 時平順移動 */
function tacPanStep() {
  const now = performance.now(),
    dt = Math.min(0.05, (now - tacPanT) / 1000);
  tacPanT = now;
  if (!tacPanKeys.size) return;
  const k = (c) => (tacPanKeys.has(c) ? 1 : 0),
    dx = k('d') - k('a'),
    dy = k('s') - k('w');
  if (dx || dy) tacPan(dx * TAC_PAN * dt, dy * TAC_PAN * dt);
}
/** 戰術畫面的移動與縮放鍵；回傳 true 表示已處理 @param {KeyboardEvent} e */
function tacCamKey(e) {
  const c = e.code || '',
    k = c.startsWith('Key') ? c.slice(3).toLowerCase() : e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if ('wasd'.includes(k) && k.length === 1) {
    if (!tacPanKeys.size) tacPanT = performance.now() - 16;
    tacPanKeys.add(k);
    return true;
  }
  const inc = findInc(TAC.id);
  if (!inc || !inc.tac) return false;
  if (k === '+' || k === '=' || k === '-' || k === '_') {
    tacZoomBy(k === '+' || k === '=' ? 1.2 : 1 / 1.2, tW / 2, tH / 2, 0, 0);
    return true;
  }
  if (k === 'home' && (!tacRoadOn(inc) || tacRsInc(inc))) {
    tacCamFit(inc);
    tacZoomSync();
    return true;
  }
  return false;
}
document.addEventListener('keyup', (e) => {
  const c = e.code || '';
  tacPanKeys.delete(c.startsWith('Key') ? c.slice(3).toLowerCase() : e.key.toLowerCase());
});
window.addEventListener('blur', () => tacPanKeys.clear());
