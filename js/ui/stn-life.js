// 分隊平面圖：分隊的日常（只讀，依遊戲時刻、分隊與日數雜湊、全局狀態決定，不寫存檔、不用模擬亂數）
// 時段：07–08 內務打掃、08:00 交接點名、08:15 勤前教育、08:45–09:30 車輛保養與器材檢查、13–13:40 午後打掃、轄區近日有火警時 14–15 開 AAR 檢討、
//       16–18 與 19:30–21 健身、22–06 夜間只有值宿醒著（某些晚上一群人在電腦室打遊戲）
// 穿著：白天勤務服；傍晚有人換便服；夜裡睡衣；健身穿運動服；出勤才穿現場裝備
// 洽公民眾：救護紀錄表、申請住警器、交消防防護計畫、問路、帶小朋友看消防車；轄區有火調案時有人來做火災筆錄；
//          民意高時有人送飲料點心。義消協勤人數依協勤率，年紀依板塊青壯年比例
'use strict';

/** 雜湊（分隊、日數、鹽） */
function stnLifeHash(si, salt) {
  let h = Math.imul((S.day | 0) + 1, 2654435761) ^ Math.imul(si + 7, 40503);
  for (let i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 離 (x, y) 最近的分隊 */
function stnNearest(x, y) {
  let best = -1,
    bd = Infinity;
  const n = Math.min(SPOT.length, S.nst || SPOT.length);
  for (let k = 0; k < n; k++) {
    const P = SPOT[k] && SPOT[k].x;
    if (!P) continue;
    const d = Math.hypot(x - P[0], y - P[1]);
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}

/** 轄區近 days 天內的火警（只讀執勤統計） */
function stnLocalFire(si, days) {
  const hist = (S.stats && S.stats.hist) || [];
  for (const h of hist) {
    if (S.day - h.day > days) break;
    if (h.ck === 'fire' && stnNearest(h.x || 0, h.y || 0) === si) return h;
  }
  return null;
}

/** 轄區有沒有還沒結的火災調查案 */
function stnFiCase(si) {
  const cs = (S.fi && S.fi.cases) || [];
  return cs.find((c) => c.st === 'open' && stnNearest(c.x || 0, c.y || 0) === si) || null;
}

/**
 * 分隊此刻在做什麼
 * mode：night 夜間、roll 交接點名、brief 勤前教育、check 器材檢查、drill 常訓（見 stn-drill.js）、aar 檢討、clean 打掃、gym 健身、day 平常
 * 另有 tea 鄉間泡茶、drink 休假的人喝酒、stairRun 穿消防衣走樓梯
 */
function stnLife(si, lead) {
  const m = typeof gameMinOfDay === 'function' ? gameMinOfDay() : 720;
  const hr = Math.floor(m / 60);
  const mor = S.hr && typeof S.hr.morale === 'number' ? S.hr.morale : 70;
  // 轄區一天內有火警：洗衣間在洗火場衣物、裝備庫房晾水帶
  const L = { mode: 'day', m, hr, gameNight: false, run: 0, afterFire: !!stnLocalFire(si, 1) };
  if (lead) return L;
  if (hr >= 22 || hr < 6) {
    L.mode = 'night';
    // 士氣不差的晚上，偶爾一群人聚在電腦室打遊戲到半夜（都市分隊較常見）
    const rural = typeof stnIsRural === 'function' && stnIsRural(si);
    L.gameNight = (hr >= 22 || hr < 1) && mor >= 50 && stnLifeHash(si, 'game') % (rural ? 6 : 2) === 0;
  } else if (m >= 420 && m < 480) L.mode = 'clean';
  else if (m >= 480 && m < 495) L.mode = 'roll';
  else if (m >= 495 && m < 525) L.mode = 'brief';
  else if (m >= 525 && m < STN_CHECK_END) L.mode = 'check';
  else if (m >= 600 && m < 690 && typeof stnDrillOf === 'function' && stnDrillOf(si)) {
    L.mode = 'drill';
    L.drill = stnDrillOf(si);
  } else if (m >= 780 && m < 820) L.mode = 'clean';
  else if (hr === 14 && stnLocalFire(si, 1)) L.mode = 'aar';
  else if ((hr >= 16 && hr < 18) || (m >= 1170 && m < 1260)) L.mode = mor >= 40 ? 'gym' : 'day';
  if (typeof stnIsRural === 'function' && L.mode !== 'night') {
    const rural = stnIsRural(si);
    // 鄉間分隊：下午在交誼廳泡茶
    L.tea = rural && L.mode === 'day' && hr >= 14 && hr < 17;
    // 晚上偶爾有休假的人留下來喝兩杯（鄉間較常見）
    L.drink = hr >= 20 && hr < 22 && mor >= 45 && stnLifeHash(si, 'drink') % (rural ? 2 : 5) === 0;
    // 士氣高：有人自主穿全套消防衣走樓梯
    L.stairRun = mor >= 75 && hr === 15 && stnLifeHash(si, 'stair') % 2 === 0;
  }
  return L;
}

/** 這個人現在穿什麼：duty 勤務服、civ 便服、pj 睡衣、gym 運動服 */
function stnCloth(life, pose, i) {
  if (pose === 'run' || pose === 'lift' || pose === 'stretch') return 'gym';
  if (pose === 'hazsuit') return 'haz';
  if (life.mode === 'night') return life.gameNight && i % 2 ? 'civ' : 'pj';
  if (life.hr >= 18 && (i * 7) % 3 === 0) return 'civ';
  return 'duty';
}

/** 打掃的位置：車庫地板拖地、洗車、走廊拖地 */
function stnCleanSeats(L, bays) {
  const s = [];
  const b = bays.find((x) => stnUnitWhere(x.u) === 'home');
  if (b) s.push([b.cx + b.sz.W / 2 + 5, b.cy, Math.PI, 'wash', 'desk']);
  s.push([L.W * 0.3, L.h1Y, 0, 'mop', 'office']);
  s.push([L.W * 0.62, L.gy + L.gh - 10, Math.PI, 'mop', 'desk']);
  s.push([L.W * 0.5, L.h2Y, 0, 'mop', 'boss']);
  s.push([L.dine.x + 16, L.dine.y + L.dine.h - 10, -Math.PI / 2, 'mop', 'dine']);
  return s;
}

/** 早上器材檢查結束（09:30）；例行外出在這之後才出門 */
const STN_CHECK_END = 570;

/** 交接點名：在車庫門口的前庭排一列，帶班的站在前面 */
function stnRollSeats(L, n) {
  const k = Math.max(1, Math.min(n - 1, Math.floor((L.W - 60) / 10)));
  const x0 = L.W / 2 - ((k - 1) * 10) / 2;
  const s = [[L.W / 2, 6, Math.PI / 2, 'stand', 'desk']];
  for (let i = 0; i < k; i++) s.push([x0 + i * 10, 14, -Math.PI / 2, 'stand', 'desk']);
  return s;
}

/**
 * 早上的器材檢查：每台在隊的車有人站在車頭檢查油水電、有人拿板子清點器材；
 * 救護車消毒補耗材；空壓機灌氣瓶
 */
function stnCheckSeats(L, bays) {
  const s = [];
  for (const b of bays) {
    if (stnUnitWhere(b.u) !== 'home') continue;
    const amb = typeof isAmb === 'function' && isAmb(b.u);
    if (amb) s.push([b.cx + b.sz.W / 2 + 5, b.cy + 4, Math.PI, 'wash', 'desk']);
    else {
      s.push([b.cx, b.cy - b.sz.L / 2 - 4, Math.PI / 2, 'stand', 'desk']);
      s.push([b.cx - b.sz.W / 2 - 5, b.cy + 6, 0, 'board', 'desk']);
    }
  }
  s.push([L.comp.x + L.comp.w * 0.5, L.comp.y + L.hB - 14, -Math.PI / 2, 'fill', 'comp']);
  return s;
}

/** 夜裡打遊戲的位置：辦公室三台電腦前，旁邊站一兩個看的人 */
function stnGameSeats(L) {
  const O = L.office;
  const s = [];
  for (let k = 0; k < 3; k++) {
    const dx = O.x + 4 + k * 20;
    if (dx + 16 > O.x + O.w - 12) break;
    s.push([dx + 8.5, O.y + 22, -Math.PI / 2, 'game', 'office']);
  }
  s.push([O.x + 18, O.y + 34, -Math.PI / 2, 'stand', 'office']);
  s.push([O.x + 30, O.y + 36, -Math.PI / 2, 'stand', 'office']);
  return s;
}

/**
 * 依時段把醒著待命的 n 人排到位置上；回傳 { seats, toBed }，toBed 是夜裡去睡的人數
 * 平常時段沿用 stnSeats 的優先序（煮飯只在用餐時段）
 */
function stnLifeSeats(L, life, n, bays, cooking) {
  const base = stnSeats(L).filter((s) => s[3] !== 'cook' || cooking);
  const pick = (list) => {
    const out = list.slice(0, n);
    for (const s of base) {
      if (out.length >= n) break;
      if (!out.includes(s) && s[3] !== 'shower') out.push(s);
    }
    return out;
  };
  if (life.mode === 'night') {
    if (!life.gameNight) return { seats: [], toBed: n };
    const g = stnGameSeats(L).slice(0, Math.min(n, 5));
    return { seats: g, toBed: n - g.length };
  }
  if (life.mode === 'brief' || life.mode === 'aar') return { seats: pick(stnBriefSeats(L)), toBed: 0 };
  if (life.mode === 'roll') return { seats: pick(stnRollSeats(L, n)), toBed: 0 };
  if (life.mode === 'drill') return { seats: pick(stnDrillSeats(L, bays, life.drill)), toBed: 0 };
  if (life.mode === 'check') {
    // 氣瓶一定要灌；其他人依車輛分配，車多人少時先顧前面幾台
    const cs = stnCheckSeats(L, bays);
    const fill = cs.pop();
    return { seats: pick([fill, ...cs]), toBed: 0 };
  }
  if (life.mode === 'clean') return { seats: pick(stnCleanSeats(L, bays).slice(0, Math.ceil(n * 0.6))), toBed: 0 };
  if (life.mode === 'gym') {
    const gs = stnGymSeats(L).slice(0, Math.min(3, Math.ceil(n / 3)));
    life.run = gs.filter((s) => s[3] === 'run').length;
    return { seats: pick(gs), toBed: 0 };
  }
  return { seats: pick([]), toBed: 0 };
}

/** 洽公的事由：文字、會不會進到車庫（帶小朋友） */
const STN_CIV_WHY = {
  ems: '救護紀錄表',
  alarm: '申請住警器',
  plan: '交消防防護計畫',
  way: '問路',
  kids: '帶小朋友看消防車',
  fire: '火災筆錄',
  snack: '送飲料點心',
};

/** 此刻來洽公的民眾（白天約三分之一的時段有人；問路到晚上九點） */
function stnVisitor(si, life) {
  const { m, hr } = life;
  if (hr < 8 || hr >= 21 || life.mode === 'brief' || life.mode === 'roll') return null;
  const slot = Math.floor(m / 35);
  const h = stnLifeHash(si, 'civ' + slot);
  if (h % 3 !== 0) return null;
  const pool = hr >= 18 ? ['way'] : ['ems', 'alarm', 'plan', 'way', 'ems', 'alarm'];
  if (hr >= 9 && hr < 16) pool.push('kids');
  if (hr < 18 && stnFiCase(si)) pool.push('fire', 'fire');
  const pv = typeof pubGet === 'function' ? pubGet() : 60;
  if (pv >= 70) pool.push('snack', 'snack');
  const k = pool[(h >>> 4) % pool.length];
  return { k, why: STN_CIV_WHY[k], kids: k === 'kids' ? 2 + ((h >>> 9) % 2) : 0 };
}

/**
 * 在分隊協勤的義消：人數看協勤率（鳳凰救護義消隨車率；沒有板塊資料時看義消強度），
 * 年紀看板塊青壯年比例（低時多是白髮的大哥大姐）
 */
function stnVols(si, life) {
  const n = SPOT[si] ? SPOT[si].n : '';
  if (/^港務|^機場|^特/.test(n) || typeof civCreateState !== 'function') return [];
  const key = typeof civSectorOfStation === 'function' ? civSectorOfStation(n) : 'urban';
  // 還沒有民力資料時用開局預設值（不建立存檔欄位）
  const has = !!(S.civ && S.civ.sectors && S.civ.sectors[key]);
  const sec = has ? S.civ.sectors[key] : civCreateState().sectors[key];
  if (!sec) return [];
  const rate =
    has && typeof civPhoenixRate === 'function' ? civPhoenixRate(key) : life.hr >= 8 && life.hr < 18 ? 0.21 : 0.29;
  if (life.mode === 'night' && life.hr >= 0 && life.hr < 6) return [];
  const cnt = rate >= 0.45 ? 3 : rate >= 0.3 ? 2 : rate >= 0.18 ? 1 : 0;
  const out = [];
  for (let k = 0; k < cnt; k++) {
    const h = stnLifeHash(si, 'vol' + k);
    out.push({ old: h % 100 >= (sec.youth ?? 50), i: 40 + k * 3 + (h % 3) });
  }
  return out;
}

/** 畫洽公民眾：站在洽公窗口，旁邊一個說明事由的小標籤；帶小朋友的在車庫看車，送點心的手上拎一箱 */
function stnDrawVisitor(g, L, bays, v, t) {
  const R = L.desk;
  const col = {
    ems: '#7c3aed',
    alarm: '#0891b2',
    plan: '#475569',
    way: '#65a30d',
    fire: '#78350f',
    snack: '#db2777',
    kids: '#0d9488',
  }[v.k];
  let px = R.x + 10,
    py = R.y + 18;
  if (v.k === 'kids') {
    const b = bays.find((x) => stnUnitWhere(x.u) === 'home') || bays[0];
    if (!b) return;
    px = Math.min(L.W - 20, b.cx + b.sz.W / 2 + 7);
    py = b.cy + 8;
    stnPerson(g, px, py, Math.PI, { i: 11, t, col });
    for (let k = 0; k < v.kids; k++) {
      g.save();
      g.translate(px - 2 + k * 5, py - 10 - (k % 2) * 4);
      g.scale(0.68, 0.68);
      stnPerson(g, 0, 0, Math.PI + Math.sin(t + k) * 0.4, {
        i: 13 + k * 5,
        t,
        col: ['#facc15', '#f472b6', '#38bdf8'][k % 3],
      });
      g.restore();
    }
    // 帶看的隊員
    stnPerson(g, px - 9, py - 16, 0, { i: 3, t });
  } else {
    stnPerson(g, px, py, Math.PI / 2, { i: 7 + v.k.length, t, col });
    if (v.k === 'snack') {
      stnBox(g, px + 3.5, py + 2, 6, 4.5, '#fde68a', 0.8);
      g.fillStyle = '#b45309';
      g.fillRect(px + 3.5, py + 3.8, 6, 0.6);
    } else if (v.k !== 'way') {
      g.fillStyle = '#f8fafc';
      g.fillRect(px + 3, py + 2.5, 3.5, 4.5);
    }
  }
  // 事由標籤
  g.font = '600 6.5px ' + FONT;
  const tw = g.measureText(v.why).width + 6;
  const lx = v.k === 'kids' ? Math.max(8, Math.min(L.W - tw - 8, px - tw / 2)) : R.x + 16,
    ly = v.k === 'kids' ? py + 9 : R.y + 11;
  stnBox(g, lx, ly, tw, 9, 'rgba(15,23,42,.88)', 2);
  g.strokeStyle = col;
  g.lineWidth = 0.8;
  scRR(g, lx, ly, tw, 9, 2);
  g.stroke();
  g.fillStyle = '#f1f5f9';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(v.why, lx + 3, ly + 4.7);
}
