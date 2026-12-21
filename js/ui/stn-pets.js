// 分隊平面圖的動物：
// - 隊貓：約三分之一的分隊養貓，依遊戲時段換地方（值班台機器上取暖、辦公室窗台、餐桌下、裝備庫房、夜裡睡隊員床尾），
//   警鈴一響就縮到餐桌底下瞪大眼睛
// - 搜救犬：特搜分隊在隊時，領犬員在交誼廳空地陪搜救犬玩拋接（丟球→狗衝出去叼回→放在腳邊），出勤時跟著特搜一起走
// 只讀遊戲時間與分隊雜湊，不用模擬亂數
'use strict';
const STN_CAT_NM = ['小橘', '煤球', '警報', '水管', '豆漿', '乾粉', '虎斑', '雲梯'];
const STN_CAT_COL = [
  ['#e8913a', '#b8641c'],
  ['#1b1b1b', '#000'],
  ['#d9d4c8', '#8b857a'],
  ['#8a7f73', '#4d453c'],
];
/** 這個分隊的貓（沒有養就回傳 null） */
function stnCatOf(si) {
  const n = SPOT[si] ? SPOT[si].n : '';
  let h = 7;
  for (let i = 0; i < n.length; i++) h = (h * 131 + n.charCodeAt(i)) >>> 0;
  if (h % 3 !== 0) return null;
  return { nm: STN_CAT_NM[(h >>> 4) % STN_CAT_NM.length], col: STN_CAT_COL[(h >>> 9) % STN_CAT_COL.length], h };
}
/** 搜救犬在不在隊上：特搜分隊且有特搜車在隊待命 */
function stnK9Home(si, us) {
  return stnIsUsar(si) && us.some((u) => u.usar && stnUnitWhere(u) === 'home');
}
// 貓：sleep=蜷成一團、sit=坐著尾巴繞腳、hide=壓低身體瞪大眼睛
function stnCatSprite(g, x, y, cat, pose, t) {
  const [c0, c1] = cat.col;
  g.save();
  g.translate(x, y);
  if (pose === 'sleep') {
    const br = 1 + Math.sin(t * 1.6) * 0.05;
    g.fillStyle = c0;
    g.beginPath();
    g.ellipse(0, 0, 4.2 * br, 3.4 * br, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = c1;
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(0, 0, 3.6, 0.3, 2.6);
    g.stroke();
    g.fillStyle = c0;
    g.beginPath();
    g.arc(2.6, -1.4, 2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = c1;
    g.beginPath();
    g.moveTo(1.6, -3.1);
    g.lineTo(2.2, -4.4);
    g.lineTo(2.8, -3.2);
    g.moveTo(3.2, -2.9);
    g.lineTo(4.3, -3.8);
    g.lineTo(4.2, -2.4);
    g.fill();
  } else {
    const hide = pose === 'hide';
    g.fillStyle = c0;
    g.beginPath();
    g.ellipse(0, hide ? 0.6 : 0, hide ? 4.4 : 2.8, hide ? 2.4 : 3.2, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(0, hide ? -2.2 : -3.6, 2.1, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(-1.9, hide ? -3.2 : -4.6);
    g.lineTo(-1.4, hide ? -5 : -6.4);
    g.lineTo(-0.4, hide ? -4 : -5.4);
    g.moveTo(1.9, hide ? -3.2 : -4.6);
    g.lineTo(1.4, hide ? -5 : -6.4);
    g.lineTo(0.4, hide ? -4 : -5.4);
    g.fill();
    // 尾巴輕甩
    g.strokeStyle = c1;
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(2.2, 1.6);
    g.quadraticCurveTo(5, 2 + Math.sin(t * (hide ? 9 : 2.2)) * 1.5, 4.6, -0.6);
    g.stroke();
    // 眼睛：躲起來時瞳孔放大發亮
    g.fillStyle = hide ? '#facc15' : '#a3e635';
    const ey = hide ? -2.4 : -3.8;
    g.fillRect(-1.2, ey, hide ? 0.9 : 0.6, hide ? 0.9 : 0.5);
    g.fillRect(0.4, ey, hide ? 0.9 : 0.6, hide ? 0.9 : 0.5);
  }
  g.restore();
}
/** 隊貓此刻的位置與姿勢（遊戲時段 + 分隊雜湊決定，每 20 分鐘換一次地方） */
function stnCatSpot(L, cat, life, lead) {
  if (lead) return [L.dine.x + L.dine.w * 0.5, L.dine.y + L.dine.h * 0.5 + 2, 'hide'];
  if (life && life.mode === 'night') return [L.crew.x + L.crew.w * 0.2, L.crew.y + L.crew.h * 0.42, 'sleep'];
  const m = typeof gameMinOfDay === 'function' ? gameMinOfDay() : 0;
  const k = (Math.floor(m / 20) + cat.h) % 5;
  return [
    [L.desk.x + 30, L.desk.y + 16, 'sleep'], // 值班台機器上取暖
    [L.office.x + L.office.w - 10, L.office.y + 10, 'sit'], // 辦公室窗台
    [L.dine.x + L.dine.w * 0.5, L.dine.y + L.dine.h * 0.5 + 2, 'sleep'], // 餐桌下
    [L.store.x + L.store.w - 9, L.store.y + L.store.h - 9, 'sleep'], // 裝備庫房紙箱
    [L.desk.x + L.desk.w * 0.62, L.desk.y + L.desk.h - 14, 'sit'], // 交誼廳地上
  ][k];
}
/** 搜救犬：牧羊犬配色，跑動時四腳交替 */
function stnK9Sprite(g, x, y, ang, run, t) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  if (run) {
    const s = Math.sin(t * 16) * 1.3;
    g.fillStyle = '#2b2116';
    g.fillRect(-3.5 + s, -2.6, 1.2, 1);
    g.fillRect(-3.5 - s, 1.6, 1.2, 1);
    g.fillRect(2.5 - s, -2.6, 1.2, 1);
    g.fillRect(2.5 + s, 1.6, 1.2, 1);
  }
  g.fillStyle = '#a8742f';
  g.beginPath();
  g.ellipse(0, 0, 5, 2.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2b2116'; // 黑背
  g.beginPath();
  g.ellipse(-0.6, 0, 3.2, 1.5, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#a8742f';
  g.beginPath();
  g.arc(5.4, 0, 1.9, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2b2116';
  g.fillRect(6.6, -0.6, 1.4, 1.2); // 嘴
  g.beginPath();
  g.moveTo(4.6, -1.4);
  g.lineTo(5, -3);
  g.lineTo(5.6, -1.6);
  g.moveTo(4.6, 1.4);
  g.lineTo(5, 3);
  g.lineTo(5.6, 1.6);
  g.fill();
  // 搜救背心
  g.fillStyle = '#f97316';
  g.fillRect(-1.6, -1.6, 2.6, 3.2);
  // 尾巴
  g.strokeStyle = '#7a5222';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(-5, 0);
  g.lineTo(-7.5, Math.sin(t * (run ? 14 : 5)) * 1.8);
  g.stroke();
  g.restore();
}
// 拋接一輪 4.5 秒：0～0.12 丟球（球飛到遠端）、0.12～0.5 狗衝過去、0.5～0.85 叼回、0.85～1 放在腳邊等下一球
function stnDrawK9Play(g, L, t, si) {
  const hx = L.desk.x + L.desk.w * 0.52,
    hy = L.desk.y + 34,
    bx = L.desk.x + L.desk.w * 0.84,
    by = L.desk.y + 24;
  const ph = (t / 4.5 + si * 0.13) % 1;
  const lerp = (a, b, k) => a + (b - a) * k;
  let dx, dy, ang, run, ball;
  if (ph < 0.12) {
    const k = ph / 0.12;
    ball = [lerp(hx, bx, k), lerp(hy, by, k) - Math.sin(k * Math.PI) * 10];
    dx = hx + 7;
    dy = hy;
    ang = Math.atan2(by - hy, bx - hx);
    run = false;
  } else if (ph < 0.5) {
    const k = (ph - 0.12) / 0.38;
    ball = [bx, by];
    dx = lerp(hx + 7, bx - 5, k);
    dy = lerp(hy, by, k);
    ang = Math.atan2(by - hy, bx - hx);
    run = true;
  } else if (ph < 0.85) {
    const k = (ph - 0.5) / 0.35;
    dx = lerp(bx - 5, hx + 7, k);
    dy = lerp(by, hy, k);
    ang = Math.atan2(hy - by, hx - bx);
    ball = [dx + Math.cos(ang) * 7.5, dy + Math.sin(ang) * 7.5];
    run = true;
  } else {
    dx = hx + 7;
    dy = hy;
    ang = Math.atan2(by - hy, bx - hx);
    ball = [hx + 4, hy + 4];
    run = false;
  }
  // 領犬員：深藍特搜服，面向狗
  stnPerson(g, hx, hy, Math.atan2(dy - hy, dx - hx) || 0, {
    i: 31 + si,
    t,
    col: '#1e3a5f',
    pose: ph < 0.12 || ph > 0.85 ? 'tool' : '',
  });
  stnK9Sprite(g, dx, dy, ang, run, t);
  g.fillStyle = '#facc15';
  g.beginPath();
  g.arc(ball[0], ball[1], 1.4, 0, Math.PI * 2);
  g.fill();
}
/** 分隊平面圖畫動物（貓、搜救犬） */
function stnDrawPets(g, L, life, lead, t, si, us) {
  const cat = stnCatOf(si);
  if (cat) {
    const [x, y, pose] = stnCatSpot(L, cat, life, lead);
    stnCatSprite(g, x, y, cat, pose, t);
  }
  if (!lead && stnK9Home(si, us)) stnDrawK9Play(g, L, t, si);
}
/** 分隊說明：有貓、有搜救犬時多一句 */
function stnPetNotes(si) {
  const out = [];
  const cat = stnCatOf(si);
  if (cat) out.push('隊上養了一隻貓叫「' + cat.nm + '」，最愛趴在值班台機器上取暖；警鈴一響就鑽到餐桌底下。');
  if (stnIsUsar(si)) out.push('搜救犬跟著特搜一起值勤：沒出勤時，領犬員常在交誼廳陪牠玩拋接，維持搜索動機。');
  return out;
}
