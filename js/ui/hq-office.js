// 局本部各科室的辦公區（只讀：不寫存檔、不用模擬亂數）
// 每個局處畫面下方多一條辦公區：背對背的 Cubicle 與科長辦公桌，依遊戲時間跑日常：
// 08:00 晨會 → 辦公（打字、講電話、去印表機、倒水、跑去隔壁討論）→ 12:00 關燈午休（趴桌、吃便當）
// → 13:30 辦公（每週一天下午開科務會議，座位會空）→ 18:00 少數人加班 → 19:30 熄燈
'use strict';

const HQ_OFF_H = 66;
const HQ_OFF_DEPT = {
  sec: ['秘書室', '#7db3e8'],
  acct: ['會計室', '#34d399'],
  stats: ['勤務指揮中心', '#60a5fa'],
  civil: ['民力運用科', '#e9a13b'],
  ems: ['緊急救護科', '#38bdf8'],
  rescue: ['災害搶救科', '#f87171'],
  prev: ['火災預防科', '#fb923c'],
  insp: ['督察室', '#a78bfa'],
  mgmt: ['災害管理科', '#4ade80'],
};
const HQ_OFF_TXT = {
  night: '下班熄燈',
  brief: '晨會',
  work: '辦公中',
  nap: '午休（關燈）',
  meet: '科務會議中',
  ot: '加班',
};

/** 穩定雜湊（只讀畫面用） */
function hqOffHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 目前的科室作息 */
function hqOffMode(tab, m) {
  if (m < 480 || m >= 1170) return 'night';
  if (m < 510) return 'brief';
  if (m >= 720 && m < 810) return 'nap';
  if (m >= 840 && m < 930 && hqOffHash(tab + '|meet') % 5 === (S.day || 0) % 5) return 'meet';
  if (m >= 1080) return 'ot';
  return 'work';
}

/** 一格 Cubicle：top=true 時人在上方面朝下 */
function hqCubicle(g, cx, y0, w, top, on, col) {
  const dh = 7,
    dy = top ? y0 - dh : y0;
  // 隔板：背板共用，兩側隔板往外延伸
  g.fillStyle = '#4b5563';
  const sy = top ? y0 - 24 : y0;
  g.fillRect(cx - w / 2, sy, 1.4, 24);
  g.fillRect(cx + w / 2 - 1.4, sy, 1.4, 24);
  // 桌面（L 型）
  g.fillStyle = '#2b3441';
  g.fillRect(cx - w / 2 + 1.6, dy, w - 3.2, dh);
  g.fillRect(cx + w / 2 - 8, top ? y0 - 15 : y0 + dh, 6.4, 8);
  // 螢幕
  g.fillStyle = '#0c1017';
  g.fillRect(cx - 7, top ? y0 - 2.6 : y0 + 0.6, 14, 2);
  if (on) {
    g.fillStyle = col;
    g.globalAlpha = 0.7;
    g.fillRect(cx - 6, top ? y0 - 2.2 : y0 + 1, 12, 1.2);
    g.globalAlpha = 1;
  }
}

/** 個人小物：馬克杯、文件、盆栽、相框 */
function hqCubItems(g, cx, y0, w, top, h) {
  const dy = top ? y0 - 5 : y0 + 2;
  if (h & 1) {
    g.fillStyle = '#e2e8f0';
    g.fillRect(cx - w / 2 + 3, dy, 5, 3.5);
    g.fillStyle = '#cbd5e1';
    g.fillRect(cx - w / 2 + 4, dy + 0.5, 5, 3.5);
  }
  if (h & 2) {
    g.fillStyle = '#16a34a';
    g.beginPath();
    g.arc(cx + w / 2 - 5, top ? y0 - 11 : y0 + 11, 2.4, 0, TAU);
    g.fill();
  }
  if (h & 4) {
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.arc(cx + 9, dy + 1.5, 1.4, 0, TAU);
    g.fill();
  }
  if (h & 8) {
    g.fillStyle = '#facc15';
    g.fillRect(cx - 11, dy + 0.5, 2.5, 2);
  }
}

/** 一個坐在 Cubicle 的人（縮小版局處人員） */
function hqOffStaff(g, x, y, ang, o) {
  g.save();
  g.translate(x, y);
  g.scale(0.72, 0.72);
  hqDrawStaff(g, 0, 0, { ang, ...o });
  g.restore();
}

/** 科室辦公區：畫在局處畫面下方 (0..W, 0..HQ_OFF_H) */
function drawHQOffice(g, W, tab, t) {
  const H = HQ_OFF_H;
  const [nm, col] = HQ_OFF_DEPT[tab] || ['局本部', '#7db3e8'];
  const m = typeof gameMinOfDay === 'function' ? gameMinOfDay() : 600;
  const mode = hqOffMode(tab, m);
  const slot = Math.floor(m / HQ_OFF_SLOT);
  // 地毯與牆
  g.fillStyle = '#18202c';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(148,163,184,.05)';
  for (let x = 6; x < W; x += 12) g.fillRect(x, 11, 0.6, H - 11);
  g.fillStyle = col;
  g.globalAlpha = 0.6;
  g.fillRect(0, 0, W, 1);
  g.globalAlpha = 1;
  hqTxt(g, nm + '辦公區 · ' + HQ_OFF_TXT[mode], 6, 6, 'rgba(203,213,225,.78)', 6.5, 'left');
  // 右側：科長桌、印表機、飲水機
  const bx = W - 58;
  const boss = { sleeve: '#233f63', trim: col, t, idx: 31, badge: 'gold' };
  hqBox(g, bx + 8, 22, 34, 12, '#2a2f3a', col, 2.5);
  g.fillStyle = '#0c1017';
  g.fillRect(bx + 18, 24, 14, 2.4);
  hqTxt(g, '科長', bx + 25, 15, 'rgba(203,213,225,.6)', 5.5);
  hqBox(g, W - 13, 46, 9, 7, '#9ca3af', 'rgba(0,0,0,.4)', 1); // 印表機
  hqTxt(g, '影印', W - 8.5, 58, 'rgba(203,213,225,.5)', 5);
  hqBox(g, bx + 2, 50, 6, 6, '#bfdbfe', 'rgba(0,0,0,.4)', 2); // 飲水機
  // Cubicle：背對背兩排，背板在 y=38
  const mid = 38,
    cw = 30,
    n = Math.max(2, Math.floor((bx - 8) / cw));
  const x0 = 6 + (bx - 6 - n * cw) / 2;
  g.fillStyle = '#4b5563';
  g.fillRect(x0, mid - 0.8, n * cw, 1.6);
  const seats = [];
  for (let k = 0; k < n; k++)
    for (const top of [true, false]) {
      const cx = x0 + cw * k + cw / 2;
      seats.push({ cx, top, i: seats.length, h: hqOffHash(tab + '|cub|' + k + (top ? 't' : 'b')) });
    }
  // 今天請假或外勤的位子
  const dh = hqOffHash(tab + '|day|' + (S.day || 0));
  const absent = new Set([dh % seats.length, (dh >>> 8) % 3 === 0 ? (dh >>> 12) % seats.length : -1]);
  const lit = mode !== 'night' && mode !== 'nap';
  const otSeats = new Set([
    dh % 7 === 0 ? -1 : (dh >>> 4) % seats.length,
    (dh >>> 9) % 3 ? -1 : (dh >>> 16) % seats.length,
  ]);
  const standers = [];
  for (const s of seats) {
    const here = !absent.has(s.i) && (mode === 'work' || mode === 'nap' || (mode === 'ot' && otSeats.has(s.i)));
    hqCubicle(g, s.cx, mid, cw, s.top, here && mode !== 'nap', col);
    hqCubItems(g, s.cx, mid, cw, s.top, s.h);
    if (!here) continue;
    const py = s.top ? mid - 15 : mid + 15;
    const ang = s.top ? Math.PI : 0;
    const civ = s.h % 4 === 0; // 約聘人員穿便服
    const o = { sleeve: civ ? HQ_CIV[s.h % HQ_CIV.length] : '#233f63', trim: civ ? '#94a3b8' : col, t, idx: s.i };
    if (mode === 'nap') {
      // 午休：多數趴桌，少數吃便當
      const eat = (s.h >>> 3) % 4 === 0;
      hqOffStaff(g, s.cx, py, ang, { ...o, busy: false, pose: eat ? 'hold' : 'type' });
      if (eat) hqBox(g, s.cx - 3, s.top ? mid - 6 : mid + 2.5, 6, 4, '#b45309', '#1f2937', 1);
      continue;
    }
    // 辦公：每 45 分鐘換一件事
    const act = hqOffHash(tab + '|' + s.i + '|' + slot + '|' + (S.day || 0)) % 10;
    if (mode === 'work' && act === 0) {
      standers.push({ ...hqOffWalk(s, x0 + n * cw + 3, W - 18, 46, Math.PI / 2, t), o }); // 去影印
      continue;
    }
    if (mode === 'work' && act === 1) {
      standers.push({ ...hqOffWalk(s, x0 + n * cw + 3, bx + 5, 59, 0, t), o }); // 去倒水
      continue;
    }
    if (mode === 'work' && act === 2) {
      // 跑去隔壁位子討論
      const nb = seats[(s.i + 2) % seats.length];
      standers.push({
        x: nb.cx + 9,
        y: nb.top ? mid - 22 : mid + 22,
        ang: nb.top ? Math.PI * 0.75 : -Math.PI * 0.25,
        o,
      });
      continue;
    }
    hqOffStaff(g, s.cx, py, ang, { ...o, busy: act !== 3, pose: act === 3 ? 'phone' : 'type' });
    if (act === 3) hqRing(g, s.cx + 6, py, t + s.i, col);
  }
  // 科長：晨會時站在桌前、平日坐著、會議與午休時不在座位
  if (mode === 'work' || mode === 'ot') hqOffStaff(g, bx + 25, 41, 0, { ...boss, pose: 'type' });
  if (mode === 'brief') {
    // 晨會：科長站在桌邊，大家在左邊圍成半圈
    const ox = bx + 14,
      oy = 46;
    hqOffStaff(g, ox, oy, -Math.PI / 2, { ...boss, busy: false, chair: false, pose: 'point' });
    const ppl = seats.filter((s) => !absent.has(s.i)).slice(0, 6);
    ppl.forEach((s, k) => {
      const a = Math.PI * (0.6 + (k / Math.max(1, ppl.length - 1)) * 0.8);
      const x = ox + Math.cos(a) * 32,
        y = oy - 4 + Math.sin(a) * 19;
      hqOffStaff(g, x, y, Math.atan2(oy - y, ox - x) + Math.PI / 2, {
        sleeve: s.h % 4 === 0 ? HQ_CIV[s.h % HQ_CIV.length] : '#233f63',
        trim: col,
        t,
        idx: s.i,
        busy: false,
        chair: false,
        pose: 'stand',
      });
    });
  }
  for (const p of standers)
    hqOffStaff(g, p.x, p.y, p.ang, { ...p.o, busy: false, chair: false, pose: 'stand', walk: !!p.walk });
  hqOffAmb(g, W, bx, x0, m, mode, standers, t);
  const tag = (txt, c) => {
    hqBox(g, x0 + (n * cw) / 2 - 36, mid - 6, 72, 12, 'rgba(15,23,42,.92)', c, 3);
    hqTxt(g, txt, x0 + (n * cw) / 2, mid, c, 7);
  };
  if (mode === 'meet') tag('全科在會議室開會', 'rgba(250,204,21,.85)');
  // 熄燈、午休關燈
  if (!lit) {
    g.fillStyle = mode === 'night' ? 'rgba(2,6,15,.55)' : 'rgba(2,6,15,.35)';
    g.fillRect(0, 11, W, H - 11);
    if (mode === 'night') tag('人員已下班', 'rgba(148,163,184,.7)');
  }
}
