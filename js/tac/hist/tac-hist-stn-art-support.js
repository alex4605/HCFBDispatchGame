// @ts-check
// 歷史性案件站點實景俯視素材：後勤照護站、氣瓶充填區、遺體暫置處、聯訪處
'use strict';

// ===== 後勤照護站（Rehab）：遮陽帳＋休息椅＋噴霧風扇＋補水冰桶＋血壓量測 =====
function tacHistArtRehab(g, A, W, D, t, B, HS) {
  void HS;
  const x0 = -W / 2,
    y0 = -D / 2;
  A.rect(x0 + 0.3, y0 + 0.3, W - 0.6, D - 0.6, 'rgba(30,41,59,.3)');
  // 兩座 6 × 3 m 遮陽帳（掀頂），各兩排休息椅
  const crew = ((B && B.sq) || []).filter((q) => q.fat > 0.05).length;
  let seat = 0;
  for (let k = 0; k < 2; k++) {
    const tx = x0 + 1.4 + k * 7,
      ty = y0 + 1.5;
    A.open(tx, ty, 6, 4, '#7c3aed');
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 6; c++) {
        const x = tx + 0.6 + c * 0.95,
          y = ty + 1.1 + r * 1.8;
        A.chair(x, y, '#334155');
        if (seat < Math.max(3, crew * 2)) A.man(x, y, r ? -Math.PI / 2 : Math.PI / 2, '#78350f', '#facc15');
        seat++;
      }
  }
  // 噴霧降溫風扇（Ø1.2 m，扇葉旋轉）＋水霧（吹向休息帳）
  const fx = x0 + 9.2,
    fy = y0 + 8;
  g.fillStyle = 'rgba(186,230,253,.16)';
  g.beginPath();
  g.moveTo(fx, fy);
  g.arc(fx, fy, 3.2, -Math.PI * 0.7, -Math.PI * 0.3);
  g.fill();
  A.rect(fx - 0.6, fy - 0.6, 1.2, 1.2, '#334155', 0.15);
  g.save();
  g.translate(fx, fy);
  g.rotate(t * 12);
  g.fillStyle = '#bae6fd';
  for (let i = 0; i < 3; i++) {
    g.rotate(i ? TAU / 3 : 0);
    g.beginPath();
    g.ellipse(0.28, 0, 0.26, 0.1, 0, 0, TAU);
    g.fill();
  }
  g.restore();
  // 補水：冰桶 ×3、瓶裝水棧板 ×2
  for (let i = 0; i < 3; i++) A.rect(x0 + 10.6 + i * 0.9, y0 + 6.3, 0.7, 0.5, i === 1 ? '#2563eb' : '#dc2626', 0.1);
  A.pallet(x0 + 13.6, y0 + 6.1, '#bfdbfe', 4);
  A.pallet(x0 + 13.6, y0 + 7.4, '#bfdbfe', 3);
  A.label('補水', x0 + 11.8, y0 + 7.3, 'rgba(226,232,240,.7)', 0.55);
  // 血壓量測桌（EMT）＋毛巾架
  A.table(x0 + 1.5, y0 + 7.4, 1.8, 0.7);
  A.man(x0 + 2.4, y0 + 6.8, Math.PI / 2, '#7dd3fc', '#f8fafc', '#bef264');
  A.chair(x0 + 2.4, y0 + 8.5);
  A.man(x0 + 2.4, y0 + 8.5, -Math.PI / 2, '#78350f', '#facc15');
  A.label('血壓量測', x0 + 2.4, y0 + 9.6, 'rgba(226,232,240,.75)', 0.55);
  // 卸下的空氣呼吸器與消防衣（排在地上）
  for (let i = 0; i < 5; i++) {
    A.cyl(x0 + 5.6 + i * 0.6, y0 + 8.4, '#facc15', '#111827');
    A.rect(x0 + 5.35 + i * 0.6, y0 + 8.7, 0.5, 0.6, '#78350f');
  }
  // 編組輪休出入動線
  const ph = (t * 0.1) % 1;
  A.man(x0 + 4 + ph * 4, y0 + D - 1.2, 0, '#78350f', '#facc15');
  A.label('後勤照護站', x0 + 8, y0 + 5.9, '#c4b5fd', 0.75);
}

// ===== 氣瓶充填區：充填站（鋼瓶充氣保護籠）＋滿瓶／空瓶架＋器材棧板＋手推車 =====
function tacHistArtAir(g, A, W, D, t, B, HS) {
  void B;
  void HS;
  const x0 = -W / 2,
    y0 = -D / 2;
  A.rect(x0 + 0.3, y0 + 0.3, W - 0.6, D - 0.6, 'rgba(30,41,59,.3)');
  // 充填保護籠（2.4 × 1.4 m）＋高壓軟管
  const cx = x0 + 1.5,
    cy = y0 + 1.5;
  A.rect(cx, cy, 2.4, 1.4, '#334155', 0.2);
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 0.05;
  for (let i = 1; i < 8; i++) {
    g.beginPath();
    g.moveTo(cx + i * 0.3, cy);
    g.lineTo(cx + i * 0.3, cy + 1.4);
    g.stroke();
  }
  for (let i = 0; i < 3; i++) A.cyl(cx + 0.5 + i * 0.7, cy + 0.7, '#facc15', '#111827');
  g.strokeStyle = '#111827';
  g.lineWidth = 0.08;
  g.beginPath();
  g.moveTo(cx + 2.4, cy + 0.7);
  g.bezierCurveTo(cx + 3.5, cy + 0.7, cx + 3.5, cy + 2.6, cx + 4.6, cy + 2.6);
  g.stroke();
  A.label('充填站', cx + 1.2, cy + 2, 'rgba(226,232,240,.8)', 0.6);
  // 滿瓶架（黃瓶）與空瓶區（灰瓶紅蓋）
  for (let i = 0; i < 30; i++)
    A.cyl(x0 + 7 + (i % 10) * 0.32, y0 + 1.7 + Math.floor(i / 10) * 0.4, '#facc15', '#16a34a');
  A.rect(x0 + 6.7, y0 + 1.2, 3.4, 0.12, '#64748b');
  A.label('滿瓶', x0 + 8.5, y0 + 3.1, '#fde047', 0.6);
  for (let i = 0; i < 12; i++)
    A.cyl(x0 + 11.1 + (i % 6) * 0.32, y0 + 1.7 + Math.floor(i / 6) * 0.4, '#9ca3af', '#dc2626');
  A.label('空瓶', x0 + 12, y0 + 2.75, '#fca5a5', 0.6);
  // 器材棧板
  [
    ['照明', '#e2e8f0'],
    ['破壞', '#bfdbfe'],
    ['耗材', '#d6b98c'],
  ].forEach(([nm, col], i) => {
    const px0 = x0 + 6.8 + i * 1.5,
      py0 = y0 + 3.9;
    A.pallet(px0, py0, col, 4 - i);
    A.label(nm, px0 + 0.6, py0 + 1.25, 'rgba(226,232,240,.75)', 0.5);
  });
  // 200 L 泡沫原液桶
  for (let i = 0; i < 3; i++) {
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath();
    g.arc(x0 + 11.85 + i * 0.7, y0 + 4.45, 0.3, 0, TAU);
    g.fill();
    g.fillStyle = '#1d4ed8';
    g.beginPath();
    g.arc(x0 + 11.8 + i * 0.7, y0 + 4.4, 0.3, 0, TAU);
    g.fill();
    g.fillStyle = '#93c5fd';
    g.beginPath();
    g.arc(x0 + 11.7 + i * 0.7, y0 + 4.3, 0.06, 0, TAU);
    g.fill();
  }
  // 換瓶手推車（往返）
  const ph = (t * 0.12) % 1,
    back = ph > 0.5;
  const hx = x0 + 3 + (back ? 1 - ph : ph) * 2 * (W - 6);
  A.rect(hx - 0.5, y0 + D - 3.2, 1, 0.6, '#475569', 0.08);
  for (let i = 0; i < 3; i++) A.cyl(hx - 0.3 + i * 0.3, y0 + D - 2.9, '#facc15', '#16a34a');
  A.man(hx + (back ? 0.8 : -0.8), y0 + D - 2.9, back ? Math.PI : 0, '#1e3a8a', '#facc15', '#bef264');
  A.man(x0 + 2.7, y0 + 3.8, -Math.PI / 2, '#1e293b', '#f8fafc', '#f97316');
  A.label('氣瓶充填區', x0 + W / 2, y0 + D - 0.9, '#7dd3fc', 0.7);
}

// ===== 遺體暫置處：不透明隱私圍幕（2 m 高圍板）＋遮蔽帳內屍袋列＋登錄桌＋警戒與消毒 =====
function tacHistArtMorgue(g, A, W, D, t, B, HS) {
  void B;
  void HS;
  const x0 = -W / 2,
    y0 = -D / 2;
  A.rect(x0 + 0.3, y0 + 0.3, W - 0.6, D - 0.6, 'rgba(30,41,59,.3)');
  const inc = tacHistArtInc();
  const M = inc && inc.hist ? inc.hist.morgue : { bodies: 0 };
  // 圍幕（深綠不透明，留一處遮蔽入口）
  const fx = x0 + 1.5,
    fy = y0 + 1.5,
    fw = W - 3,
    fh = D - 3.8;
  A.rect(fx, fy, fw, fh, 'rgba(15,23,42,.6)');
  g.strokeStyle = '#14532d';
  g.lineWidth = 0.35;
  g.beginPath();
  g.moveTo(fx + fw / 2 - 1, fy + fh);
  g.lineTo(fx, fy + fh);
  g.lineTo(fx, fy);
  g.lineTo(fx + fw, fy);
  g.lineTo(fx + fw, fy + fh);
  g.lineTo(fx + fw / 2 + 1, fy + fh);
  g.stroke();
  // 入口遮擋屏（錯位）
  A.rect(fx + fw / 2 - 1.6, fy + fh + 0.5, 3.2, 0.3, '#14532d');
  // 內部遮蔽帳（白）＋屍袋（深藍 2 × 0.8 m，掛識別牌）
  A.open(fx + 0.6, fy + 0.6, fw - 1.2, fh - 1.6, '#e5e7eb');
  const n = Math.min(14, (M && M.bodies) || 0);
  for (let i = 0; i < 14; i++) {
    const bx = fx + 1.4 + (i % 7) * 1.6,
      by = fy + 1.8 + Math.floor(i / 7) * 2.5;
    if (bx + 0.5 > fx + fw - 1) continue;
    if (i < n) {
      A.rect(bx - 0.4, by - 1, 0.8, 2, '#1e293b', 0.08);
      g.fillStyle = '#334155';
      g.fillRect(bx - 0.03, by - 0.95, 0.06, 1.9);
      A.rect(bx + 0.15, by - 0.9, 0.2, 0.14, '#f8fafc');
    } else {
      g.strokeStyle = 'rgba(148,163,184,.25)';
      g.lineWidth = 0.04;
      g.strokeRect(bx - 0.4, by - 1, 0.8, 2);
    }
  }
  // 登錄桌（相驗／身分登錄）＋警員看守＋消毒站
  const ty = y0 + D - 1.6;
  A.table(x0 + 2, ty, 1.8, 0.6);
  A.man(x0 + 2.9, ty - 0.55, Math.PI / 2, '#334155', '#e2e8f0', '#f8fafc');
  A.man(x0 + W / 2 + 2.4, ty + 0.3, -Math.PI / 2, '#1e3a8a', '#1e3a8a');
  A.rect(x0 + W - 3.4, ty, 0.6, 0.6, '#0ea5e9', 0.06);
  A.rect(x0 + W - 2.6, ty, 0.6, 0.6, '#f8fafc', 0.06);
  A.label('消毒', x0 + W - 2.7, ty + 1, 'rgba(226,232,240,.7)', 0.5);
  A.label('遺體暫置處（隱私圍幕）', x0 + W / 2, fy - 0.6 + 0.0 + 0.9, 'rgba(203,213,225,.85)', 0.65);
  void t;
}

// ===== 聯訪處：發布背板（6 m）＋講台與麥克風叢＋採訪區隔繩＋腳架攝影機＋SNG 衛星車 =====
function tacHistArtMedia(g, A, W, D, t, B, HS) {
  void B;
  void HS;
  const x0 = -W / 2,
    y0 = -D / 2;
  A.rect(x0 + 0.3, y0 + 0.3, W - 0.6, D - 0.6, 'rgba(30,41,59,.3)');
  const inc = tacHistArtInc();
  const ev = inc && inc.hist && inc.hist.ev ? inc.hist.ev.mediaInc : null;
  const breach = !!(ev && ev.id === 'breach');
  const cx = x0 + W / 2;
  // 背板（step & repeat，6 m）＋講台
  A.rect(cx - 3, y0 + 1.4, 6, 0.3, '#1e3a8a', 0.15);
  for (let i = 0; i < 10; i++) A.rect(cx - 2.9 + i * 0.6, y0 + 1.45, 0.25, 0.2, i % 2 ? '#f8fafc' : '#93c5fd');
  A.rect(cx - 0.4, y0 + 2.3, 0.8, 0.6, '#475569', 0.1);
  // 麥克風叢（各台色塊）
  const micCols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#f8fafc'];
  micCols.forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(cx - 0.3 + (i % 3) * 0.3, y0 + 3.05 + Math.floor(i / 3) * 0.14, 0.07, 0, TAU);
    g.fill();
  });
  A.man(cx, y0 + 2, Math.PI / 2, '#1e3a8a', '#f8fafc', '#dc2626');
  A.man(cx - 1.6, y0 + 2.1, Math.PI / 2, '#334155', '#e2e8f0');
  // 採訪區隔繩（距講台 3 m）
  const ry = y0 + 5.4;
  g.strokeStyle = breach ? '#ef4444' : '#facc15';
  g.lineWidth = 0.08;
  g.beginPath();
  g.moveTo(cx - 7, ry);
  g.lineTo(cx + 6, ry);
  g.stroke();
  for (let x = cx - 7; x <= cx + 6; x += 2) A.rect(x - 0.12, ry - 0.12, 0.24, 0.24, '#94a3b8');
  // 腳架攝影機列＋記者（兩排）
  for (let i = 0; i < 7; i++) {
    const x = cx - 6.5 + i * 1.9,
      y = ry + 1.4;
    g.strokeStyle = '#64748b';
    g.lineWidth = 0.05;
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k * TAU) / 3;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 0.45, y + Math.sin(a) * 0.45);
      g.stroke();
    }
    A.rect(x - 0.15, y - 0.35, 0.3, 0.55, '#111827');
    A.man(x, y + 0.7, -Math.PI / 2, '#334155', i % 3 ? '#1f2937' : '#78350f');
    if (i % 2 === 0)
      A.man(
        x + 1,
        ry + 0.7 + (breach && i === 2 ? -1.2 - Math.sin(t * 3) * 0.3 : 0),
        -Math.PI / 2,
        '#475569',
        '#e2e8f0',
      );
  }
  // 閃光燈
  if (Math.floor(t * 3) % 4 === 0) {
    g.fillStyle = 'rgba(254,249,195,.6)';
    g.beginPath();
    g.arc(cx - 2 + (Math.floor(t * 3) % 5), ry + 1.2, 0.35, 0, TAU);
    g.fill();
  }
  // 電纜走線（橡膠護線槽）
  A.rect(x0 + 1.5, ry + 3.6, W - 6, 0.3, '#1f2937');
  // SNG 衛星轉播車（7 × 2.4 m）＋碟形天線
  const vx = x0 + W - 3.2,
    vy = y0 + 1.5;
  // 這裡的座標以公尺為單位，車體的線寬以像素計，先放大再畫
  g.save();
  g.translate(vx + 1.2, vy + 3.5);
  g.scale(0.1, 0.1);
  tacCivStill(g, 0, 0, -Math.PI / 2, 70, 24, { k: 'truck', col: '#e8e8e4' });
  g.restore();
  g.fillStyle = '#cbd5e1';
  g.beginPath();
  g.arc(vx + 1.2, vy + 4.3, 0.9, 0, TAU);
  g.fill();
  g.fillStyle = '#94a3b8';
  g.beginPath();
  g.arc(vx + 1.2, vy + 4.3, 0.15, 0, TAU);
  g.fill();
  A.label('SNG', vx + 1.2, vy + 6.4, '#1e293b', 0.6);
  // 新聞聯絡官
  A.man(cx - 7.5, ry - 1, 0, '#1e3a8a', '#f8fafc', '#a855f7');
  A.label(breach ? '⚠ 記者越線' : '聯合採訪區', cx, ry + 3.1, breach ? '#fca5a5' : '#ddd6fe', 0.7);
}
