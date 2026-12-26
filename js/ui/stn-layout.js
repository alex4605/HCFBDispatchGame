// 分隊平面圖：版面、座位、床位與出勤路線（只算座標，不畫圖）
// 車庫在上；一樓前排值班台・交誼廳、餐廳・廚房；一樓後排辦公室、廁所・澡堂、空壓機、裝備庫房
// 二樓幹部寢室、隊員寢室、洗衣間；三樓健身房、勤教室；大型分隊多四樓（特色空間或玩家選的設施）
// 右側樓梯間貫穿各層，各層有走廊接到樓梯
// 座位格式 [x, y, 面向角度, 姿勢, 房間]
'use strict';

/** 車輛超過這個數的分隊多一層車庫，車才不會縮到看不清楚 */
const STN_LV_MAX = 10,
  STN_GH = 112, // 一層車庫的高度
  STN_LANE = 18, // 兩層車庫之間的車道
  STN_TOP_H = 87; // 四樓：走廊 14、間隔 9、房間 64
/** 車庫有幾層 @param {number} n 配屬車輛數 */
const stnLevels = (n) => (n > STN_LV_MAX ? 2 : 1);
/** 平面圖高度：多一層車庫、多四樓就往下加高 @param {number} n 車位數 @param {boolean} [top] 有四樓 */
const stnViewH = (n, top) => STN_H + (stnLevels(n) - 1) * (STN_GH + STN_LANE) + (top ? STN_TOP_H : 0);
/** 分隊平面圖的車位數（車比車位多的舊分隊照車數畫）、有沒有四樓、畫布高度 @param {number} si @param {any[]} us 配屬車輛 */
function stnGeo(si, us) {
  const slots = Math.max(us.length, stnSlots(si)),
    top = stnSize(si) === 'L';
  return { slots, top, H: stnViewH(slots, top) };
}
/** 版面（依畫布寬高計算，各房間 {x, y, w, h} 與門的位置） @param {number} [lv] 車庫層數 @param {boolean} [top] 有四樓 */
function stnLayout(W, H, lv, top) {
  const gy = 20,
    gh = STN_GH + ((lv || 1) - 1) * (STN_GH + STN_LANE),
    cy0 = gy + gh + 2, // 著裝區
    ch0 = 22,
    yA = cy0 + ch0 + 4, // 一樓前排
    hA = 88,
    h1 = yA + hA, // 一樓走廊
    yB = h1 + 9, // 一樓後排
    hB = 52,
    h2 = yB + hB + 14, // 二樓走廊
    y2 = h2 + 9,
    hF = 78,
    h3 = y2 + hF + 14, // 三樓走廊
    y3 = h3 + 9,
    hG = H - y3 - 3 - (top ? STN_TOP_H : 0),
    h4 = y3 + hG + 14, // 四樓走廊
    y4 = h4 + 9;
  const sw = Math.max(40, W * 0.13),
    sx = W - 6 - sw,
    x0 = 6,
    IW = sx - x0 - 2;
  const R = (x, y, w, h) => ({ x, y, w, h });
  const L = {
    W,
    H,
    gy,
    gh,
    lv: lv || 1,
    cy0,
    ch0,
    gearY: cy0 + 17,
    yA,
    hA,
    h1Y: h1 + 4.5,
    yB,
    hB,
    h2Y: h2 + 4.5,
    y2,
    hF,
    h3Y: h3 + 4.5,
    y3,
    hG,
    h4Y: h4 + 4.5,
    y4,
    top: top ? R(x0, y4, IW, H - y4 - 3) : null,
    stair: R(sx, yA, sw, H - 3 - yA),
    desk: R(x0, yA, IW * 0.56, hA),
    dine: R(x0 + IW * 0.56 + 2, yA, IW * 0.44 - 2, hA),
    office: R(x0, yB, IW * 0.31, hB),
    bath: R(x0 + IW * 0.31 + 2, yB, IW * 0.27 - 2, hB),
    comp: R(x0 + IW * 0.58 + 2, yB, IW * 0.19 - 2, hB),
    store: R(x0 + IW * 0.77 + 2, yB, IW * 0.23 - 2, hB),
    boss: R(x0, y2, IW * 0.26, hF),
    crew: R(x0 + IW * 0.26 + 2, y2, IW * 0.52 - 2, hF),
    wash: R(x0 + IW * 0.78 + 2, y2, IW * 0.22 - 2, hF),
    gym: R(x0, y3, IW * 0.56, hG),
    brief: R(x0 + IW * 0.56 + 2, y3, IW * 0.44 - 2, hG),
  };
  L.stairMid = sx + sw / 2;
  // 門（在房間上牆）：前排通著裝區，後排通一樓走廊，二樓通二樓走廊
  L.door = {
    desk: L.desk.x + L.desk.w * 0.72,
    pub: L.desk.x + 10,
    dine: L.dine.x + L.dine.w * 0.3,
    office: L.office.x + L.office.w * 0.75,
    bath: L.bath.x + 10,
    comp: L.comp.x + L.comp.w * 0.5,
    boss: L.boss.x + L.boss.w * 0.7,
    crew: L.crew.x + L.crew.w * 0.5,
    wash: L.wash.x + L.wash.w * 0.4,
    store: L.store.x + L.store.w * 0.5,
    gym: L.gym.x + L.gym.w * 0.8,
    brief: L.brief.x + L.brief.w * 0.3,
    top: x0 + IW * 0.5,
  };
  return L;
}

/**
 * 一樓待命人員的位置，依優先序：交誼廳沙發、餐桌、辦公室電腦、煮飯、交誼廳單人椅、空壓機、澡堂、站著聊天
 * 每個位置附上所在房間（出勤時從房間門口走出去）
 */
function stnSeats(L) {
  const s = [];
  const D = L.desk,
    N = L.dine,
    O = L.office;
  const lx = D.x + D.w * 0.48; // 交誼廳區起點
  for (let k = 0; k < 3; k++) s.push([lx + 10 + k * 10, D.y + D.h - 16, -Math.PI / 2, 'sit', 'desk']);
  const tx = N.x + 8,
    tw = N.w * 0.5;
  for (let k = 0; k < 3; k++) {
    s.push([tx + 6 + k * (tw / 3), N.y + 38, Math.PI / 2, 'sit', 'dine']);
    s.push([tx + 6 + k * (tw / 3), N.y + 64, -Math.PI / 2, 'sit', 'dine']);
  }
  s.push([O.x + 12, O.y + 22, -Math.PI / 2, 'pc', 'office']);
  s.push([O.x + 32, O.y + 22, -Math.PI / 2, 'game', 'office']);
  s.push([N.x + N.w - 16, N.y + 24, 0, 'cook', 'dine']);
  s.push([D.x + D.w - 10, D.y + 34, Math.PI, 'sit', 'desk']);
  s.push([L.comp.x + L.comp.w * 0.5, L.comp.y + L.hB - 14, -Math.PI / 2, 'fill', 'comp']);
  s.push([L.bath.x + L.bath.w - 12, L.bath.y + L.hB - 13, 0, 'shower', 'bath']);
  for (let k = 0; k < 6; k++)
    s.push([lx + 8 + (k % 3) * 12, D.y + 30 + Math.floor(k / 3) * 12, -Math.PI / 2 + (k - 2.5) * 0.3, 'stand', 'desk']);
  for (let k = 0; k < 4; k++) s.push([N.x + 10 + k * 10, N.y + N.h - 10, -Math.PI / 2, 'stand', 'dine']);
  return s;
}

/** 二樓床位：幹部寢室單人床（附書桌），隊員寢室雙層床沿上下兩面牆排；回傳 [x, y, 寬, 高, 枕頭在上, 房間] */
function stnBedsAll(L, crewN) {
  const out = [];
  const B = L.boss;
  for (let k = 0; k < 2; k++) out.push([B.x + 5 + k * 15, B.y + 13, 12, Math.min(26, B.h - 30), true, 'boss']);
  const C = L.crew;
  const per = Math.max(2, Math.ceil(crewN / 2)),
    gap = 3,
    bw = Math.max(9, Math.min(14, (C.w - 20) / per - gap)),
    bh = Math.max(16, Math.min(26, (C.h - 24) / 2));
  for (let k = 0; k < crewN; k++) {
    const row = Math.floor(k / per),
      c = k % per;
    if (row > 1) break;
    // 人數夠時最靠窗的一排床是女寢（拉簾隔開）
    const fem = per >= 3 && c === per - 1;
    out.push([C.x + 5 + c * (bw + gap), row ? C.y + C.h - bh - 4 : C.y + 13, bw, bh, !row, 'crew', fem]);
  }
  return out;
}

/** 出勤路線：從座位或床位走到房門、走廊、樓梯，再到著裝區的掛鉤 */
function stnPathFrom(L, src, room, hookX) {
  const d = L.door[room];
  const toGear = [
    [L.stairMid, L.yA + 2],
    [L.stairMid, L.gearY],
    [hookX, L.gearY],
  ];
  if (room === 'desk' || room === 'dine')
    return [
      [src[0], src[1]],
      [d, src[1]],
      [d, L.yA],
      [d, L.gearY],
      [hookX, L.gearY],
    ];
  if (room === 'office' || room === 'bath' || room === 'comp' || room === 'store')
    return [[src[0], src[1]], [d, src[1]], [d, L.yB], [d, L.h1Y], [L.stairMid, L.h1Y], ...toGear];
  if (room === 'gym' || room === 'brief')
    return [[src[0], src[1]], [d, src[1]], [d, L.y3], [d, L.h3Y], [L.stairMid, L.h3Y], ...toGear];
  if (room === 'top') return [[src[0], src[1]], [d, src[1]], [d, L.y4], [d, L.h4Y], [L.stairMid, L.h4Y], ...toGear];
  // 二樓
  return [[src[0], src[1]], [d, src[1]], [d, L.y2], [d, L.h2Y], [L.stairMid, L.h2Y], ...toGear];
}

/** 勤教室座位（兩排，面向白板），第一個是站在白板前帶的人 */
function stnBriefSeats(L) {
  const R = L.brief;
  const s = [[R.x + R.w * 0.3 - 6, R.y + 22, Math.PI / 2, 'stand', 'brief']];
  const n = Math.max(3, Math.min(5, Math.floor((R.w - 16) / 12)));
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < n; k++) s.push([R.x + 13.5 + k * 12, R.y + 31 + r * 15, -Math.PI / 2, 'sit', 'brief']);
  return s;
}

/** 四樓室內球場打球的位置（沒設設施的大型分隊） */
function stnCourtSeats(L) {
  const R = L.top;
  return [
    [R.x + 34, R.y + 28, Math.PI, 'run', 'top'],
    [R.x + 50, R.y + 44, Math.PI, 'run', 'top'],
    [R.x + 64, R.y + 24, Math.PI, 'run', 'top'],
  ];
}

/** 健身房位置：跑步機兩台、臥推、地墊兩個 */
function stnGymSeats(L) {
  const R = L.gym;
  return [
    [R.x + 10, R.y + 30, -Math.PI / 2, 'run', 'gym'],
    [R.x + 39.5, R.y + 30, -Math.PI / 2, 'lift', 'gym'],
    [R.x + 23, R.y + 30, -Math.PI / 2, 'run', 'gym'],
    [R.x + 60, R.y + R.h - 10, -Math.PI / 2, 'stretch', 'gym'],
    [R.x + 72, R.y + R.h - 10, -Math.PI / 2, 'stretch', 'gym'],
  ];
}
