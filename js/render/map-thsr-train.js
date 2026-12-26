// 戰略地圖：偶爾有高鐵列車從北邊進站、停靠後再往北開出（路線見 map-thsr.js）
// 純畫面：班次與位置由 S.t 換算，不用亂數、不改模擬狀態
'use strict';
const THT_SLOT = 140, // 每 140 秒（約 9 個遊戲小時）看一次這一軌有沒有車
  THT_P = 0.55, // 有車的機率
  THT_V = 8, // 出入地圖時的速度（格／秒）
  THT_STOP = 12, // 停靠秒數
  THT_CARS = 12,
  THT_CAR = 0.62, // 每節車廂的長度（格）
  THT_IN = 3.5, // 停靠時車頭開進車站幾格
  THT_OFF = 0.065, // 高架橋上的軌道離中心線（格）
  THT_OFF_ST = 0.225; // 站內月台兩側的軌道離中心線（格）
/** @type {{ of: any, P: number[][], L: number[] }} 中心線與累計長度；換地圖就重算 */
let THT_LINE = { of: null, P: [], L: [] };
function thtLine() {
  const P = thsrLine();
  if (THT_LINE.of !== P) {
    const L = [0];
    for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    THT_LINE = { of: P, P, L };
  }
  return THT_LINE;
}
/** 離車站 s 格處的位置與往北的方向 @param {number} s @returns {[number, number, number]} */
function thtAt(s) {
  const { P, L } = thtLine();
  let i = 1;
  while (i < L.length - 1 && L[i] < s) i++;
  const f = (s - L[i - 1]) / (L[i] - L[i - 1] || 1),
    a = P[i - 1],
    b = P[i];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])];
}
/**
 * 這一軌現在的列車：s 為靠車站那一端離車站的距離（負的表示已伸進站內），go 為 -1 進站、0 停靠、1 出站；沒有車就是 null
 * @param {number} tr 0 西側、1 東側 @param {number} t
 * @returns {{ s: number, go: number } | null}
 */
function thsrTrainAt(tr, t) {
  const { L } = thtLine();
  if (L.length < 3) return null;
  const T = t + tr * THT_SLOT * 0.45,
    n = Math.floor(T / THT_SLOT),
    q = T - n * THT_SLOT,
    hr = (((n * THT_SLOT - tr * THT_SLOT * 0.45) / DAY_LEN) * 24 + 48) % 24;
  // 進站到出站約 4 個遊戲小時，半夜停駛；其他時段也不是每次都有
  if (hr < 5.5 || hr >= 21 || hsh(n, 61 + tr) > THT_P) return null;
  const D = L[L.length - 1] + THT_IN,
    dur = Math.min((2 * D) / THT_V, (THT_SLOT - THT_STOP) / 2);
  if (q < dur) return { s: D * (1 - q / dur) ** 2 - THT_IN, go: -1 };
  if (q < dur + THT_STOP) return { s: -THT_IN, go: 0 };
  const u = (q - dur - THT_STOP) / dur;
  return u < 1 ? { s: D * u * u - THT_IN, go: 1 } : null;
}
/** 一節車廂，車頭朝 +x @param {number} l @param {number} w @param {number} nose 1 前端、-1 後端是車頭，0 為中間車廂 @param {number} nf 夜色 */
function thtCar(l, w, nose, nf) {
  const h = l / 2,
    v = w / 2,
    f = nose > 0 ? h * 0.2 : h,
    b = nose < 0 ? -h * 0.2 : -h;
  ctx.fillStyle = '#eef0ee';
  ctx.beginPath();
  ctx.moveTo(b, -v);
  ctx.lineTo(f, -v);
  if (nose > 0) ctx.quadraticCurveTo(h, -v * 0.7, h, 0);
  if (nose > 0) ctx.quadraticCurveTo(h, v * 0.7, f, v);
  else ctx.lineTo(f, v);
  ctx.lineTo(b, v);
  if (nose < 0) {
    ctx.quadraticCurveTo(-h, v * 0.7, -h, 0);
    ctx.quadraticCurveTo(-h, -v * 0.7, b, -v);
  }
  ctx.closePath();
  ctx.fill();
  // 兩側的橘色與黑色飾帶、車頂空調
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#e8641b';
    ctx.fillRect(b, s > 0 ? v * 0.72 : -v, f - b, v * 0.28);
    ctx.fillStyle = nf > 0.3 ? '#ffdf9a' : '#2b2d30';
    ctx.fillRect(b + l * 0.05, s > 0 ? v * 0.56 : -v * 0.72, f - b - l * 0.1, v * 0.16);
  }
  ctx.fillStyle = '#c3c8c8';
  if (!nose) for (const x of [-0.28, 0.16]) ctx.fillRect(x * l, -v * 0.34, l * 0.13, v * 0.68);
  else {
    ctx.fillStyle = '#22262b';
    ctx.fillRect(nose * h * 0.5 - l * 0.05, -v * 0.36, l * 0.1, v * 0.72);
  }
}
/** 畫出路線上的列車（在 drawTHSR 之後呼叫） */
function thsrTrainsDraw(c, x0, x1, y0, y1) {
  if (!THSR.length || c < 3) return;
  const end = thtLine().L[thtLine().L.length - 1],
    h = LMK.find((m) => m.k === 'hsr'),
    nf = dayNF(),
    l = THT_CAR * c,
    w = Math.max(2.4, c * 0.095);
  for (let tr = 0; tr < 2; tr++) {
    const T = thsrTrainAt(tr, S.t);
    if (!T) continue;
    ctx.save();
    if (h) {
      // 站體屋頂蓋住的一段不畫
      ctx.beginPath();
      ctx.rect(x0 * c - c, y0 * c - c, (x1 - x0 + 4) * c, (y1 - y0 + 4) * c);
      ctx.rect(h.x0 * c, (h.y0 + h.h * 0.3) * c, h.w * c, h.h * 0.4 * c);
      ctx.clip('evenodd');
    }
    for (let i = 0; i < THT_CARS; i++) {
      const s = T.s + (i + 0.5) * THT_CAR;
      if (s > end) continue; // 還在地圖外
      const [x, y, a] = thtAt(s);
      if (x < x0 - 1 || x > x1 + 2 || y < y0 - 1 || y > y1 + 2) continue;
      const k = Math.max(0, Math.min(1, (1.2 - s) / 1.4)),
        off = (tr ? 1 : -1) * (THT_OFF + (THT_OFF_ST - THT_OFF) * k * k * (3 - 2 * k)) * c;
      ctx.save();
      ctx.translate(x * c - Math.sin(a) * off, y * c + Math.cos(a) * off);
      ctx.rotate(a);
      thtCar(l * 0.97, w, i === 0 ? -1 : i === THT_CARS - 1 ? 1 : 0, nf);
      // 行進方向那一端亮白燈，另一端紅燈
      const e = i === 0 ? -1 : i === THT_CARS - 1 ? 1 : 0;
      if (e && c >= 12) {
        ctx.fillStyle = (T.go || 1) === e ? '#fff6d8' : '#ff4a3c';
        for (const q of [-1, 1]) ctx.fillRect(e * l * 0.42 - c * 0.012, q * w * 0.22 - c * 0.008, c * 0.024, c * 0.016);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
