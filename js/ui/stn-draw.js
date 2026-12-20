// 分隊平面圖繪製工具（stn-view.js 的接續檔）：人物、房間外框、門、燈號、車輛、路徑
// 房間配置與家具在 stn-rooms.js，整張圖由 stn-scene.js 組合
// 出勤時（u.st === 'go' 且整裝倒數未完）：牆上燈號依案件類別亮起、播派遣音、馬路上方廣播案件與地址；
// 人員從起居室起身（被喚醒的從二樓寢室下樓、召回的從馬路騎車回來）、到著裝區穿防火衣戴頭盔、走到駕駛室旁上車，
// 倒數最後 2 秒車輛駛出。時間全部取自模擬（u.turn 隨戰略時間倒數），畫面只讀不寫
'use strict';

/** 各車本次整裝倒數的起始秒數（只供畫面算進度） */
const STN_T0 = new Map();
/** 已播過派遣音的出勤（車號｜案件） */
const STN_TONED = new Set();

const STN_LIGHT = { red: '#ef4444', blue: '#3b82f6', yellow: '#f5b81f' };
const STN_HAIR = ['#1f1a17', '#3b2f2a', '#111111', '#4a3b2c', '#2a2522'];
const STN_DUTY = '#2b4a7a'; // 勤務服（深藍）
const STN_GEAR = '#b8935a'; // 防火衣（卡其）

/** 整裝進度 0～1（開啟平面圖時已經在倒數的，以至少 7 秒估算起點） */
function stnProg(u) {
  const t0 = Math.max(STN_T0.get(u.id) || 0, u.turn, 7);
  STN_T0.set(u.id, t0);
  return Math.max(0, Math.min(1, 1 - u.turn / t0));
}

function stnIncOf(u) {
  return u.inc == null ? null : S.inc.find((i) => i.id === u.inc) || null;
}

// ── 人物（俯視） ──

/**
 * 俯視的人：肩膀橢圓、雙臂、頭（髮色）；ang 為面向角度（0 朝右、-π/2 朝上）
 * o.gear 0～1：防火衣與頭盔；o.walk：走路時腳步交替；o.sit：坐著（手臂前伸）
 */
function stnPerson(g, x, y, ang, o) {
  const i = o.i || 0,
    gear = o.gear || 0;
  g.save();
  g.translate(x, y);
  g.rotate(ang + Math.PI / 2); // 本地座標：-y 為面向
  if (o.walk) {
    // 腳步
    const s = Math.sin((o.t || 0) * 12 + i) * 1.6;
    g.fillStyle = '#1a1a1a';
    g.beginPath();
    g.ellipse(-1.5, -s, 1, 1.5, 0, 0, Math.PI * 2);
    g.ellipse(1.5, s, 1, 1.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  // 手臂
  const body = gear > 0.5 ? STN_GEAR : o.col || STN_DUTY;
  g.fillStyle = body;
  // 坐著雙手前伸；走路時前後擺動；站著自然下垂
  const sw = o.walk ? Math.sin((o.t || 0) * 12 + i) * 1.2 : 0;
  const armL = o.sit ? -2.4 : 0.4 + sw,
    armR = o.sit ? -2.4 : 0.4 - sw;
  g.beginPath();
  g.ellipse(-3.6, armL, 1.1, 2, 0, 0, Math.PI * 2);
  g.ellipse(3.6, armR, 1.1, 2, 0, 0, Math.PI * 2);
  g.fill();
  // 肩膀
  g.beginPath();
  g.ellipse(0, 0.4, 3.9, 2.3, 0, 0, Math.PI * 2);
  g.fill();
  if (gear > 0.05) {
    // 防火衣反光條：先出現在肩上，再整件換成卡其色
    g.strokeStyle = 'rgba(214,255,110,' + (0.35 + 0.6 * gear).toFixed(2) + ')';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(-3.6, 1.2);
    g.lineTo(3.6, 1.2);
    g.stroke();
  }
  // 頭／頭盔
  if (gear > 0.7) {
    g.fillStyle = o.helmet || '#f2c230';
    g.beginPath();
    g.ellipse(0, -0.2, 2.9, 3.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(-0.4, -2.8, 0.8, 5);
  } else {
    g.fillStyle = '#d8b08c';
    g.beginPath();
    g.arc(0, -0.5, 2.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = STN_HAIR[i % STN_HAIR.length];
    g.beginPath();
    g.arc(0, 0, 2.1, -0.1, Math.PI + 0.1);
    g.fill();
  }
  g.restore();
}

/** 床上睡覺的人：頭在枕頭上，棉被蓋到肩膀 */
function stnSleeper(g, x, y, w, h, headTop, i) {
  const hx = x + w / 2,
    hy = headTop ? y + 4 : y + h - 4;
  g.fillStyle = '#d8b08c';
  g.beginPath();
  g.arc(hx, hy, 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = STN_HAIR[i % STN_HAIR.length];
  g.beginPath();
  g.arc(hx, hy + (headTop ? -0.6 : 0.6), 2, headTop ? Math.PI : 0, headTop ? Math.PI * 2 : Math.PI);
  g.fill();
  // 棉被下的身體起伏
  g.fillStyle = 'rgba(125,160,205,.55)';
  const by = headTop ? y + 7 : y + 2,
    bh = h - 9;
  scRR(g, x + 1.5, by, w - 3, bh, 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.12)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(x + 2, by + bh * 0.4);
  g.lineTo(x + w - 2, by + bh * 0.45);
  g.stroke();
}

// ── 房間與家具 ──

function stnRoom(g, x, y, w, h, title, floor, dash) {
  g.fillStyle = floor || 'rgba(255,255,255,.035)';
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(203,213,225,.28)';
  g.lineWidth = 1.4;
  if (dash) g.setLineDash([4, 3]);
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  g.setLineDash([]);
  if (title) {
    g.fillStyle = 'rgba(203,213,225,.78)';
    g.font = '600 8.5px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(title, x + 4, y + 3);
  }
}

/** 牆上的門洞（在房間上牆挖一段） */
function stnDoor(g, x, y, w) {
  g.fillStyle = '#12161c';
  g.fillRect(x, y - 1, w, 3);
  g.strokeStyle = 'rgba(203,213,225,.25)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.arc(x, y + 1, w, 0, Math.PI / 2);
  g.stroke();
}

function stnBox(g, x, y, w, h, fill, r) {
  g.fillStyle = fill;
  scRR(g, x, y, w, h, r || 1.5);
  g.fill();
}

/** 牆上燈號：平時暗綠，出勤時依案件類別閃爍 */
function stnLamp(g, x, y, col, t) {
  const on = col && Math.sin(t * 9) > -0.2;
  g.fillStyle = col ? (on ? col : 'rgba(80,80,80,.6)') : 'rgba(34,197,94,.35)';
  g.beginPath();
  g.arc(x, y, 2.6, 0, Math.PI * 2);
  g.fill();
  if (on) {
    g.fillStyle = col + '40';
    g.beginPath();
    g.arc(x, y, 5, 0, Math.PI * 2);
    g.fill();
  }
}

// ── 車輛 ──

/** 車位內的車身尺寸（戰術模式同比例，縮到車位大小） */
function stnVehSize(u, maxL, maxW) {
  if (typeof tacVehDim !== 'function') return { L: maxL * 0.8, W: maxW * 0.6 };
  const [l1, w1] = tacVehDim(u.code, 1, 0, u, true);
  const k = Math.min(maxL / l1, maxW / w1);
  return { L: l1 * k, W: w1 * k };
}

/** 停在車位的車：戰術模式同款車輛圖（車頭朝上、在隊時警示燈不亮）；新式車接廢氣排除管 */
function stnDrawVeh(g, u, cx, cy, sz, t, out, rail) {
  const { L, W: Wd } = sz;
  const y = cy - out;
  if (stnNewVeh(u) && rail !== undefined && out < 2) {
    // 廢氣排除管：天花板滑軌垂下，接在車尾右後方的排氣管
    const tx = cx + Wd * 0.3,
      ty = y + L / 2;
    g.strokeStyle = '#d97706';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(cx + Wd * 0.3, rail);
    g.quadraticCurveTo(cx + Wd * 0.75, (rail + ty) / 2, tx, ty + 1);
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 0.8;
    g.setLineDash([1.5, 1.5]);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#111';
    g.fillRect(tx - 2, ty - 1, 4, 3);
  }
  g.save();
  g.translate(cx, y);
  g.rotate(-Math.PI / 2);
  if (typeof tacVeh === 'function') tacVeh(g, u, S.t || t, L, Wd, out > 0 ? 1 : 0);
  else {
    g.fillStyle = '#c0392b';
    g.fillRect(-L / 2, -Wd / 2, L, Wd);
  }
  g.restore();
}

/** 新一筆出勤：播派遣音（只在平面圖開著時） */
function stnTone(u, inc, p) {
  const key = u.id + '|' + u.inc;
  if (STN_TONED.has(key)) return;
  STN_TONED.add(key);
  if (STN_TONED.size > 200) STN_TONED.clear();
  if (p < 0.6 && typeof sfxStation === 'function') sfxStation(inc ? ccCallLight(inc) : 'yellow');
}

// ── 路徑 ──

/** 沿折線走到比例 k（0～1）的位置與面向 */
function stnAlong(pts, k) {
  let tot = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(d);
    tot += d;
  }
  let r = Math.max(0, Math.min(1, k)) * tot;
  for (let i = 0; i < seg.length; i++) {
    if (r <= seg[i] || i === seg.length - 1) {
      const f = seg[i] ? Math.min(1, r / seg[i]) : 1,
        a = pts[i],
        b = pts[i + 1];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])];
    }
    r -= seg[i];
  }
  const z = pts[pts.length - 1];
  return [z[0], z[1], -Math.PI / 2];
}
