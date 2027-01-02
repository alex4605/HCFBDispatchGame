// 分隊平面圖：玩家在大型分隊四樓設的設施（大隊部、禮堂複合教室、民力戰術訓練基地、心理諮商室、防災教育館、救護訓練教室）
// 房間裡的人是受訓、協勤或來訪的人，不是本隊人力；夜間與出勤時不畫
'use strict';

/** 房間裡有沒有活動：[起, 迄) 小時之間且沒有出勤 */
const stnFacBusy = (c, a, b) => !c.lead && !!c.life && c.life.hr >= a && c.life.hr < b;

/** 小標籤 */
function stnFacTag(g, s, x, y, col) {
  g.fillStyle = col || '#f1f5f9';
  g.font = '600 6.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  stnTxt(g, s, x, y);
}

/** 大隊部：大隊長辦公桌、作業圖台、無線電台、會議桌 */
function stnRmBrig(g, R, c) {
  const t = c.t || 0,
    on = stnFacBusy(c, 8, 18);
  stnFacTag(g, '大隊長', R.x + 25, R.y + R.h - 8);
  // 轄區圖台：各分隊燈號
  const mx = R.x + R.w * 0.3,
    mw = R.w * 0.3;
  for (let k = 0; k < 7; k++) {
    g.fillStyle = Math.floor(t * 1.2 + k) % 7 ? '#34d399' : '#fbbf24';
    g.beginPath();
    g.arc(mx + 9 + ((k * 23) % (mw - 16)), R.y + 21 + ((k * 11) % 17), 1.8, 0, TAU);
    g.fill();
  }
  stnFacTag(g, '大隊轄區圖', mx + mw / 2, R.y + R.h - 8);
  // 無線電台的燈
  const rx = R.x + R.w * 0.65;
  for (let k = 0; k < 3; k++) {
    g.fillStyle = (Math.floor(t * 2) + k) % 3 ? '#22c55e' : '#f59e0b';
    g.fillRect(rx + 1.6 + k * 12, R.y + 14, 5.4, 1.8);
  }
  if (!on) return;
  stnPerson(g, R.x + 25, R.y + 38, -Math.PI / 2, { i: 81, t, sit: true, cloth: 'duty' });
  stnPerson(g, mx + mw * 0.35, R.y + 49, -Math.PI / 2, { i: 82, t, cloth: 'duty' });
  for (let k = 0; k < 3; k++)
    stnPerson(g, rx + 4 + R.w * 0.27 * ((k + 0.5) / 4), R.y + 49, -Math.PI / 2, {
      i: 83 + k,
      t,
      sit: true,
      cloth: 'duty',
    });
}

/** 禮堂複合教室：舞台與投影幕、講台、成排座椅 */
function stnRmHall(g, R, c) {
  const t = c.t || 0,
    on = stnFacBusy(c, 9, 17);
  stnBox(g, R.x + 8, R.y + 17, 3, R.h - 26, on ? '#cfe3f7' : '#e8ebea', 0.6);
  const n = Math.floor((R.w - 70) / 13);
  for (let k = 0; k < n; k++)
    for (let r = 0; r < 4; r++) {
      const x = R.x + 60 + k * 13,
        y = R.y + 14 + r * 12;
      if (on && (k * 5 + r * 3) % 7 < 3)
        stnPerson(g, x + 3, y + 3.5, Math.PI, { i: 90 + k * 4 + r, t, sit: true, cloth: 'duty' });
    }
  if (on) stnPerson(g, R.x + 28, R.y + 27 + Math.sin(t * 0.4) * 4, 0, { i: 89, t, cloth: 'duty' });
}

/** 民力戰術訓練基地：水帶佈線道、破門練習門、假人、義消橘色裝備架 */
function stnRmVol(g, R, c) {
  const t = c.t || 0,
    on = stnFacBusy(c, 18, 22) || stnFacBusy(c, 9, 11);
  // 兩條佈線道
  for (let k = 0; k < 2; k++) {
    const y = R.y + 36 + k * 13;
    g.strokeStyle = k ? '#f8fafc' : '#dc2626';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(R.x + 12, y);
    for (let x = 0; x <= 10; x++) g.lineTo(R.x + 12 + (x * R.w * 0.52) / 10, y + Math.sin(x * 1.3) * 1.6);
    g.stroke();
  }
  // 破門架與搬運假人
  const dx = R.x + R.w * 0.7;
  stnFacTag(g, '破門', dx + 2, R.y + 47);
  stnFacTag(g, '搬運假人', dx + 35, R.y + 47);
  if (!on) return;
  for (let k = 0; k < 2; k++) {
    const p = (Math.sin(t * 0.6 + k * 2) + 1) / 2;
    stnPerson(g, R.x + 24 + p * R.w * 0.42, R.y + 36 + k * 13, 0, { i: 100 + k, t, cloth: 'vol', walk: true });
  }
  stnPerson(g, dx - 9, R.y + 28, 0, { i: 103, t, cloth: 'vol' });
  stnPerson(g, dx + 16, R.y + 30, 0, { i: 104, t, cloth: 'duty' });
}

/** 心理諮商室：等候區、兩間諮商室、團體減壓的圍圈椅 */
function stnRmPsy(g, R, c) {
  const t = c.t || 0,
    on = stnFacBusy(c, 9, 20);
  stnFacTag(g, '等候區', R.x + 32, R.y + R.h - 9);
  for (let k = 0; k < 2; k++) {
    const x = R.x + R.w * (0.2 + k * 0.23),
      w = R.w * 0.21;
    stnFacTag(g, '諮商室 ' + (k + 1), x + w / 2, R.y + R.h - 9);
    if (on && !k) {
      stnPerson(g, x + 10, R.y + 31, 0, { i: 111, t, sit: true, cloth: 'civ' });
      stnPerson(g, x + w - 10, R.y + 31, Math.PI, { i: 112, t, sit: true, cloth: 'civ' });
    }
  }
  const cx = R.x + R.w * 0.83,
    cy = R.y + 33;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    if (stnFacBusy(c, 14, 16) && k % 2)
      stnPerson(g, cx + Math.cos(a) * 18, cy + Math.sin(a) * 14, a + Math.PI, {
        i: 113 + k,
        t,
        sit: true,
        cloth: 'duty',
      });
  }
  stnFacTag(g, '團體減壓', cx, R.y + R.h - 7);
}

/** 防災教育館：濃煙體驗走道、地震平台、住警器與滅火器展示、報案電話 */
function stnRmEdu(g, R, c) {
  const t = c.t || 0,
    on = stnFacBusy(c, 9, 16);
  const w = R.w * 0.3;
  for (let k = 0; k < 6; k++) {
    g.fillStyle = 'rgba(226,232,240,' + (0.24 + 0.1 * Math.sin(t * 0.9 + k)).toFixed(2) + ')';
    g.beginPath();
    g.arc(R.x + 14 + (k * (w - 16)) / 5, R.y + 26 + Math.sin(t * 0.5 + k * 2) * 6, 7, 0, TAU);
    g.fill();
  }
  stnFacTag(g, '濃煙體驗', R.x + 6 + w / 2, R.y + R.h - 9);
  // 地震平台：有參觀時搖晃
  const qx = R.x + R.w * 0.37 + (on ? Math.sin(t * 14) * 0.9 : 0);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(R.x + R.w * 0.37 + 1.5, R.y + 17, R.w * 0.2, 30);
  stnBox(g, qx, R.y + 15, R.w * 0.2, 30, '#8a8f93', 1);
  stnBox(g, qx + 2, R.y + 17, R.w * 0.2 - 4, 26, '#8a6440', 0.6);
  stnBox(g, qx + 7, R.y + 22, 15, 10, '#b98a55', 1);
  for (const [a, b] of [
    [14.5, 19],
    [14.5, 35],
  ])
    stnBox(g, qx + a - 3, R.y + b - 2.6, 6, 5.2, '#5f7f9a', 1.4);
  stnBox(g, qx + R.w * 0.2 - 14, R.y + 19, 8, 17, '#6f4c30', 0.6);
  for (let k = 0; k < 4; k++)
    stnBox(g, qx + R.w * 0.2 - 13, R.y + 20 + k * 4, 6, 3, ['#c9473d', '#e8e3d6', '#3f7fa8', '#d9a63a'][k], 0.3);
  stnFacTag(g, '地震體驗', R.x + R.w * 0.47, R.y + R.h - 9);
  // 展示牆與報案電話
  const sx = R.x + R.w * 0.62;
  for (let k = 0; k < 5; k++) {
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.arc(sx + 5 + k * 10, R.y + 17, 3.2, 0, TAU);
    g.fill();
    g.fillStyle = Math.floor(t * 1.5 + k) % 5 ? '#7f1d1d' : '#ef4444';
    g.fillRect(sx + 4.3 + k * 10, R.y + 16.3, 1.4, 1.4);
  }
  stnFacTag(g, '住警器・滅火器・報案練習', sx + R.w * 0.17, R.y + R.h - 9);
  if (!on) return;
  stnPerson(g, sx - 6, R.y + 33, 0, { i: 120, t, cloth: 'duty' });
  for (let k = 0; k < 5; k++)
    stnPerson(g, sx + 6 + k * 10, R.y + 45 + (k % 2) * 3, -Math.PI / 2, {
      i: 121 + k,
      t,
      cloth: 'civ',
      col: ['#facc15', '#38bdf8', '#f472b6', '#4ade80', '#fb923c'][k],
    });
}

/** 救護訓練教室：高擬真假人與監視器、模擬救護車廂、插管練習台 */
function stnRmEmsEd(g, R, c) {
  const t = c.t || 0,
    on = stnFacBusy(c, 9, 17);
  for (let k = 0; k < 2; k++) {
    const x = R.x + 8 + k * 42;
    stnBox(g, x + 32.6, R.y + 13.8, 6.8, 5.6, '#0b1220', 0.6);
    g.strokeStyle = '#22c55e';
    g.lineWidth = 0.7;
    g.beginPath();
    for (let j = 0; j <= 6; j++) {
      const y = R.y + 17 - ((j + Math.floor(t * 6)) % 4 === 1 ? 2 : 0);
      if (j) g.lineTo(x + 32.5 + j, y);
      else g.moveTo(x + 32.5, y);
    }
    g.stroke();
    if (on) {
      stnPerson(g, x + 14, R.y + 36 + Math.abs(Math.sin(t * 5 + k)) * 1.2, -Math.PI / 2, {
        i: 130 + k * 2,
        t,
        cloth: 'duty',
      });
      stnPerson(g, x + 2, R.y + 36, -Math.PI / 2, { i: 131 + k * 2, t, cloth: 'duty' });
    }
  }
  stnFacTag(g, '高擬真假人', R.x + 45, R.y + R.h - 8);
  // 模擬車廂
  const vx = R.x + R.w * 0.38,
    vw = R.w * 0.32;
  stnFacTag(g, '模擬車廂', vx + vw / 2, R.y + R.h - 8);
  // 插管練習頭
  const tx = R.x + R.w * 0.75;
  stnFacTag(g, '氣道處置', tx + R.w * 0.105, R.y + R.h - 8);
  if (on)
    for (let k = 0; k < 3; k++) stnPerson(g, tx + 8 + k * 14, R.y + 39, -Math.PI / 2, { i: 136 + k, t, cloth: 'duty' });
}

/** 設施代號 → 畫法 @type {Record<string, (g: any, R: any, c: any) => void>} */
const STN_FAC_DRAW = {
  brig: stnRmBrig,
  hall: stnRmHall,
  vol: stnRmVol,
  psy: stnRmPsy,
  edu: stnRmEdu,
  emsed: stnRmEmsEd,
};
