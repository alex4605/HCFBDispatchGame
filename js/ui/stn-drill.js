// 分隊平面圖：各類型分隊自己的訓練與生活小事（只讀，不寫存檔、不用模擬亂數）
// 10:00–11:30 的常訓依分隊車種與人員：特搜繩索垂降（三樓是繩索訓練場）、救助器材車破壞救助、化災車穿脫防護衣、
// 雲梯車操車、救生艇保養船外機與檢查 IRB、有 EMT-P 的分隊做案例回顧，其他分隊練水帶佈線
// 生活：鄉間分隊下午在交誼廳泡茶；晚上偶爾有休假的人在餐廳喝酒（鄉間較常見）；都市分隊較常集體打遊戲；
//       士氣高時有人自主穿消防衣走樓梯
'use strict';

const STN_DRILL_TXT = {
  rope: '常訓：繩索垂降與確保',
  resc: '常訓：破壞救助（廢車練習）',
  haz: '常訓：化學防護衣穿脫計時',
  ladder: '常訓：雲梯車操車',
  boat: '常訓：保養船外機、檢查 IRB',
  case: 'EMT-P 案例回顧',
  robot: '常訓：45 車卸下消防機器人、遙控操作',
  cppe: '練習穿脫 C 級防護衣（疫情防護）',
  hose: '常訓：水帶佈線',
};

/** 練習用的車位（那台車要在隊） */
function stnDrillBay(bays, kind) {
  const cs = STN_DRILL_CODES[kind];
  if (!cs) return null;
  return (
    bays.find(
      (b) => cs.includes(b.u.code) && stnUnitWhere(b.u) === 'home' && (!STN_DRILL_HOLD[kind] || stnDrillHeld(b.u)),
    ) || null
  );
}

/** 常訓的站位 */
function stnDrillSeats(L, bays, kind) {
  if (kind === 'case') return stnBriefSeats(L);
  if (kind === 'rope') {
    const R = L.gym;
    return [
      [R.x + R.w * 0.3, R.y + R.h - 11, -Math.PI / 2, 'stand', 'gym'],
      [R.x + R.w * 0.42, R.y + R.h - 11, -Math.PI / 2, 'stand', 'gym'],
      [R.x + R.w * 0.62, R.y + R.h - 12, Math.PI, 'board', 'gym'],
      [R.x + R.w * 0.8, R.y + 30, -Math.PI / 2, 'stand', 'gym'],
    ];
  }
  const b = stnDrillBay(bays, kind);
  if (!b) return [];
  const x = b.cx;
  if (kind === 'resc')
    return [
      [x - 17, 9, 0, 'tool', 'desk'],
      [x + 17, 9, Math.PI, 'tool', 'desk'],
      [x + 29, 12, Math.PI, 'board', 'desk'],
    ];
  if (kind === 'haz')
    return [
      [x - 7, 10, Math.PI / 2, 'hazsuit', 'desk'],
      [x + 7, 10, Math.PI / 2, 'hazsuit', 'desk'],
      [x + 19, 12, Math.PI, 'board', 'desk'],
    ];
  if (kind === 'cppe')
    return [
      [x - 8, 10, Math.PI / 2, 'cppe', 'desk'],
      [x + 6, 10, Math.PI / 2, 'cppe', 'desk'],
      [x + 19, 12, Math.PI, 'board', 'desk'],
    ];
  if (kind === 'ladder')
    return [
      // 轉台操作盤在車尾側邊，其他人在另一側看腳架、帶班的在車頭前拿夾板
      [x + b.sz.W / 2 + 6, b.cy + b.sz.L * 0.3, Math.PI, 'stand', 'desk'],
      [x - b.sz.W / 2 - 6, b.cy + b.sz.L * 0.3, 0, 'stand', 'desk'],
      [x - b.sz.W / 2 - 6, b.cy - b.sz.L * 0.1, 0, 'stand', 'desk'],
      [x, 12, Math.PI / 2, 'board', 'desk'],
    ];
  if (kind === 'boat')
    return [
      [x - 18, 9, 0, 'wash', 'desk'],
      [x + 25, 10, Math.PI, 'board', 'desk'],
    ];
  if (kind === 'robot')
    return [
      [x + 24, 11, Math.PI, 'board', 'desk'],
      [x - 16, 10, 0, 'stand', 'desk'],
    ];
  // 水帶佈線：沿前庭拉兩條水帶，瞄子手在前
  return [
    [x + 14, 9, 0, 'stand', 'desk'],
    [x + 30, 9, 0, 'stand', 'desk'],
    [x + 42, 12, Math.PI, 'board', 'desk'],
  ];
}

/** 常訓的道具（畫在人之前） */
function stnDrawDrill(g, L, bays, life, t) {
  const kind = life.drill;
  if (kind === 'rope') return stnDrawRappel(g, L, t);
  const b = stnDrillBay(bays, kind);
  if (!b) return;
  const x = b.cx;
  if (kind === 'resc') {
    // 練習用廢車：門被撐開、車頂切掉一半
    stnBox(g, x - 11, 3, 22, 12, '#6b7280', 2.5);
    stnBox(g, x - 6, 5, 12, 8, '#9ca3af', 1.2);
    g.fillStyle = '#111827';
    g.fillRect(x - 6, 5, 5, 8); // 車頂切掉一半
    g.fillStyle = '#374151';
    g.fillRect(x - 12.5, 5 + Math.sin(t * 2) * 0.8, 2, 7); // 被撐開的車門
    g.fillRect(x + 10.5, 6, 2, 6);
  } else if (kind === 'haz') {
    // 防護衣收納箱與計時器
    stnBox(g, x - 3, 13, 6, 4, '#facc15', 1);
    g.fillStyle = '#ef4444';
    g.font = '600 5.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(Math.floor(t) % 60).padStart(2, '0') + '″', x + 19, 4);
  } else if (kind === 'cppe') {
    // 脫下的防護衣丟進感染性廢棄物桶（紅色）
    stnBox(g, x - 2.5, 14, 5, 4, '#dc2626', 1);
    g.fillStyle = '#fef2f2';
    g.fillRect(x - 1.5, 15.2, 3, 0.8);
  } else if (kind === 'ladder') {
    // 雲梯操車：車停在車庫裡伸出四支腳架，大家圍在車旁練轉台與腳架操作（車頂閃黃燈表示操作中）
    const hw = b.sz.W / 2,
      hl = b.sz.L / 2;
    g.fillStyle = '#6b7280';
    for (const fy of [-0.3, 0.3])
      for (const sx of [-1, 1]) {
        const ox = b.cx + sx * hw,
          oy = b.cy + fy * hl;
        g.fillRect(sx > 0 ? ox : ox - 4, oy - 0.8, 4, 1.6);
        stnBox(g, sx > 0 ? ox + 3 : ox - 6, oy - 2, 3, 4, '#374151', 0.6);
      }
    if (Math.floor(t * 2) % 2 === 0) {
      g.fillStyle = '#fbbf24';
      g.beginPath();
      g.arc(b.cx, b.cy + hl * 0.35, 1.6, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === 'boat') {
    // IRB 攤在前庭，船外機拆下外殼
    g.fillStyle = '#ea580c';
    g.beginPath();
    g.ellipse(x, 9, 11, 4.5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1f2937';
    g.beginPath();
    g.ellipse(x, 9, 8, 2.6, 0, 0, Math.PI * 2);
    g.fill();
    stnBox(g, x + 8, 7, 5, 4, '#4b5563', 1);
    stnBox(g, x + 14.5, 13, 4, 3, '#9ca3af', 0.8);
  } else if (kind === 'robot') {
    // 消防機器人從 45 車的尾板開下來，在前庭來回練遙控
    const rx = x + Math.sin(t * 0.7) * 9;
    g.fillStyle = '#9ca3af';
    g.fillRect(x - 4, 14, 8, 4); // 尾板
    stnBox(g, rx - 4.5, 4, 9, 10, '#1f2937', 1.5);
    g.fillStyle = '#4b5563';
    g.fillRect(rx - 5.5, 4.5, 1.6, 9);
    g.fillRect(rx + 3.9, 4.5, 1.6, 9);
    g.fillStyle = '#dc2626';
    g.beginPath();
    g.arc(rx, 8, 2.2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#e5e7eb';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(rx, 8);
    g.lineTo(rx, 2);
    g.stroke();
  } else {
    // 水帶兩條沿前庭拉開
    g.strokeStyle = '#e5e7eb';
    g.lineWidth = 1.2;
    for (const dy of [0, 2.4]) {
      g.beginPath();
      g.moveTo(x, 18 + dy * 0.2);
      g.quadraticCurveTo(x + 6, 10 + dy, x + 16, 9 + dy);
      g.lineTo(x + 36, 9 + dy);
      g.stroke();
    }
  }
}

/** 繩索訓練場：三樓垂降架、確保點，有人掛在繩上上下 */
function stnRmRope(g, R, c) {
  const t = c.t || 0;
  // 鋼構架與錨點
  stnBox(g, R.x + R.w * 0.22, R.y + 12, R.w * 0.5, 4, '#475569', 1);
  for (const fx of [0.22, 0.72]) stnBox(g, R.x + R.w * fx - 1.5, R.y + 12, 3, R.h - 18, '#334155', 1);
  // 地墊、繩袋、頭盔架
  stnBox(g, R.x + R.w * 0.3, R.y + R.h - 20, R.w * 0.36, 10, 'rgba(37,99,235,.35)', 2);
  for (let k = 0; k < 3; k++) stnBox(g, R.x + 6, R.y + 14 + k * 9, 8, 6, ['#dc2626', '#2563eb', '#16a34a'][k], 1.5);
  for (let k = 0; k < 4; k++) {
    g.fillStyle = '#f97316';
    g.beginPath();
    g.arc(R.x + R.w - 10, R.y + 15 + k * 6, 2, 0, Math.PI * 2);
    g.fill();
  }
  // 兩條繩
  g.strokeStyle = 'rgba(250,204,21,.8)';
  g.lineWidth = 0.7;
  for (const fx of [0.38, 0.55]) {
    g.beginPath();
    g.moveTo(R.x + R.w * fx, R.y + 14);
    g.lineTo(R.x + R.w * fx + Math.sin(t + fx * 9) * 0.8, R.y + R.h - 12);
    g.stroke();
  }
}

/** 垂降的人：沿繩上下（只在常訓時） */
function stnDrawRappel(g, L, t) {
  const R = L.gym;
  const k = (Math.sin(t * 0.5) + 1) / 2;
  const x = R.x + R.w * 0.38,
    y = R.y + 18 + k * (R.h - 34);
  stnPerson(g, x, y, Math.PI / 2, { i: 21, t, gear: 1, kit: 'resc', G: stnGear() });
  stnPerson(g, R.x + R.w * 0.55, R.y + 22 + (1 - k) * (R.h - 40), Math.PI / 2, {
    i: 26,
    t,
    gear: 1,
    kit: 'resc',
    G: stnGear(),
  });
}

/** 生活小事：鄉間泡茶、晚上喝酒、士氣高時穿消防衣走樓梯（畫在人之後） */
function stnDrawLifeExtras(g, L, life, t) {
  if (life.tea) {
    // 交誼廳茶几上的茶盤：茶壺、四個小杯
    const D = L.desk,
      lx = D.x + D.w * 0.48;
    const tx = lx + 12,
      ty = D.y + D.h - 34;
    stnBox(g, tx, ty, 16, 5, '#3f2a1d', 1);
    g.fillStyle = '#a16207';
    g.beginPath();
    g.arc(tx + 4, ty + 2.5, 1.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f5f5f4';
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.arc(tx + 8 + k * 2.2, ty + 2.5, 0.8, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(226,232,240,' + (0.25 + 0.15 * Math.sin(t * 2)).toFixed(2) + ')';
    g.fillRect(tx + 3.4, ty - 3 - Math.sin(t * 1.5), 1, 2.5);
  }
  if (life.drink) {
    // 休假的人留下來喝兩杯：便服，餐桌上有啤酒罐與花生
    const N = L.dine,
      tx = N.x + 8,
      tw = N.w * 0.5;
    for (let k = 0; k < 4; k++) {
      g.fillStyle = k % 2 ? '#15803d' : '#b45309';
      g.fillRect(tx + tw * 0.25 + k * 4, N.y + 47, 1.6, 2.6);
    }
    g.fillStyle = '#d6a65c';
    g.beginPath();
    g.arc(tx + tw * 0.75, N.y + 50, 2.2, 0, Math.PI * 2);
    g.fill();
    for (let k = 0; k < 2; k++)
      stnPerson(g, tx + tw + 6 + k * 9, N.y + 50 + k * 3, Math.PI, { i: 40 + k * 3, t, sit: true, cloth: 'civ' });
  }
  if (life.stairRun) {
    // 自主訓練：穿全套消防衣在樓梯間上下
    const R = L.stair;
    const k = (Math.sin(t * 0.35) + 1) / 2;
    stnPerson(g, R.x + R.w * 0.62, R.y + 20 + k * (R.h - 40), k > 0.5 ? Math.PI / 2 : -Math.PI / 2, {
      i: 33,
      t,
      gear: 1,
      kit: 'fire',
      G: stnGear(),
      walk: true,
    });
  }
}
