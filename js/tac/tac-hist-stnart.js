// @ts-check
// 戰術指揮：歷史性案件站點實景俯視素材（以公尺繪製）
// 指揮站／醫療站／後勤照護站／氣瓶暨輜重區／遺體暫置處／聯訪處，依標準佔地設計，
// 場地不足時整體等比縮小；人員、帳篷、桌椅、氣瓶、擔架皆為真實尺寸
'use strict';

// 各站標準佔地（公尺，寬 × 深 = W × W·54/84）
const TAC_HIST_ART_NOM = { icp: 16, treat: 24, rehab: 16, air: 14, morgue: 16, media: 22 };

function tacHistArtInc() {
  return typeof S !== 'undefined' && S.inc && TAC.id ? S.inc.find((i) => i.id === TAC.id) : null;
}

// 繪製站點實景：(cx, cy) 為佔地中心（像素），wm 為佔地寬（公尺）；回傳 false 表示無此素材
function tacHistDrawStnReal(g, k, cx, cy, wm, T, B) {
  const nom = TAC_HIST_ART_NOM[k];
  if (!nom) return false;
  const ppm = TAC_HIST_PPM;
  const f = Math.min(1, wm / nom); // 場地不足才縮小，否則維持真實尺寸
  const W = nom,
    D = (nom * 54) / 84;
  const inc = tacHistArtInc();
  const HS = inc && inc.hist ? inc.hist : null;
  g.save();
  g.translate(cx, cy);
  g.scale(ppm * f, ppm * f);
  const px = 1 / (ppm * f); // 1 像素對應的公尺
  const t = T || 0;
  const A = tacHistArtKit(g, px, t);
  // 佔地警戒帶（黃黑相間，0.1 m）
  A.tape(-W / 2, -D / 2, W, D);
  if (k === 'icp') tacHistArtIcp(g, A, W, D, t, B, HS);
  else if (k === 'treat') tacHistArtTreat(g, A, W, D, t, B, HS);
  else if (k === 'rehab') tacHistArtRehab(g, A, W, D, t, B, HS);
  else if (k === 'air') tacHistArtAir(g, A, W, D, t, B, HS);
  else if (k === 'morgue') tacHistArtMorgue(g, A, W, D, t, B, HS);
  else if (k === 'media') tacHistArtMedia(g, A, W, D, t, B, HS);
  g.restore();
  return true;
}

// 共用繪圖元件（座標單位：公尺）
function tacHistArtKit(g, px, t) {
  const fontPx = (sz) => '600 ' + Math.max(sz, 8.5 * px).toFixed(3) + 'px ' + FONT;
  const K = {
    px,
    shadow(x, y, w, h, off) {
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(x + (off || 0.25), y + (off || 0.25), w, h);
    },
    rect(x, y, w, h, col, sh) {
      if (sh) K.shadow(x, y, w, h, sh);
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    },
    label(txt, x, y, col, sz) {
      g.fillStyle = col || 'rgba(241,245,249,.85)';
      g.font = fontPx(sz || 0.8);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(txt, x, y);
    },
    // 黃黑警戒帶外框，於前方（+y）中央留 3 m 出入口
    tape(x, y, w, h) {
      g.save();
      g.lineWidth = Math.max(0.1, 1.2 * px);
      const seg = (x0, y0, x1, y1) => {
        g.strokeStyle = '#facc15';
        g.setLineDash([0.6, 0.6]);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
        g.strokeStyle = '#111827';
        g.lineDashOffset = 0.6;
        g.stroke();
        g.lineDashOffset = 0;
      };
      seg(x, y, x + w, y);
      seg(x, y, x, y + h);
      seg(x + w, y, x + w, y + h);
      seg(x, y + h, x + w / 2 - 1.5, y + h);
      seg(x + w / 2 + 1.5, y + h, x + w, y + h);
      g.setLineDash([]);
      // 出入口三角錐
      for (const cx of [x + w / 2 - 1.6, x + w / 2 + 1.6]) K.cone(cx, y + h);
      g.restore();
    },
    cone(x, y) {
      g.fillStyle = '#f97316';
      g.beginPath();
      g.arc(x, y, 0.22, 0, TAU);
      g.fill();
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.arc(x, y, 0.09, 0, TAU);
      g.fill();
    },
    // 快速折疊帳（四角錐頂，屋頂四面明暗），col 為帳面色
    tent(x, y, w, h, col, title) {
      K.shadow(x, y, w, h, 0.5);
      const cx = x + w / 2,
        cy = y + h / 2;
      const faces = [
        [x, y, x + w, y, 0.0],
        [x + w, y, x + w, y + h, 0.14],
        [x + w, y + h, x, y + h, 0.24],
        [x, y + h, x, y, 0.08],
      ];
      for (const [x0, y0, x1, y1, dk] of faces) {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.lineTo(cx, cy);
        g.closePath();
        g.fill();
        g.fillStyle = 'rgba(0,0,0,' + dk + ')';
        g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,.35)';
      g.lineWidth = Math.max(0.05, px);
      g.strokeRect(x, y, w, h);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + w, y + h);
      g.moveTo(x + w, y);
      g.lineTo(x, y + h);
      g.stroke();
      // 四角腳架
      g.fillStyle = '#cbd5e1';
      for (const [qx, qy] of [
        [x, y],
        [x + w, y],
        [x, y + h],
        [x + w, y + h],
      ])
        g.fillRect(qx - 0.08, qy - 0.08, 0.16, 0.16);
      if (title) K.label(title, cx, y + h + 0.6, 'rgba(241,245,249,.9)', 0.7);
    },
    // 帳篷內部（掀頂呈現）：淡化帳面底色＋外框
    open(x, y, w, h, col) {
      K.shadow(x, y, w, h, 0.4);
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(15,23,42,.55)';
      g.fillRect(x + 0.15, y + 0.15, w - 0.3, h - 0.3);
      g.strokeStyle = col;
      g.lineWidth = 0.15;
      g.strokeRect(x, y, w, h);
    },
    table(x, y, w, h, col) {
      K.rect(x, y, w, h, col || '#e2e8f0', 0.12);
    },
    chair(x, y, col) {
      K.rect(x - 0.22, y - 0.22, 0.44, 0.44, col || '#475569', 0.06);
    },
    // 俯視人員（肩寬 0.6 m），vest 為背心色
    man(x, y, ang, coat, helm, vest) {
      g.save();
      g.translate(x, y);
      g.rotate(ang || 0);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.ellipse(0.06, 0.07, 0.24, 0.34, 0, 0, TAU);
      g.fill();
      g.fillStyle = coat;
      g.beginPath();
      g.ellipse(0, 0, 0.2, 0.3, 0, 0, TAU);
      g.fill();
      if (vest) {
        g.fillStyle = vest;
        g.beginPath();
        g.ellipse(0, 0, 0.17, 0.27, 0, 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(241,245,249,.85)';
        g.fillRect(-0.1, -0.27, 0.04, 0.54);
        g.fillRect(0.06, -0.27, 0.04, 0.54);
      }
      g.fillStyle = helm;
      g.beginPath();
      g.arc(0.02, 0, 0.13, 0, TAU);
      g.fill();
      g.restore();
    },
    // 擔架／行軍床 2.0 × 0.7 m；pt 為傷患檢傷色（null 表示空床）
    cot(x, y, horiz, pt) {
      const w = horiz ? 2 : 0.7,
        h = horiz ? 0.7 : 2;
      K.rect(x - w / 2, y - h / 2, w, h, '#94a3b8', 0.1);
      g.fillStyle = '#e2e8f0';
      g.fillRect(x - w / 2 + 0.06, y - h / 2 + 0.06, w - 0.12, h - 0.12);
      if (pt) {
        g.fillStyle = '#1e3a8a';
        if (horiz) g.fillRect(x - 0.55, y - 0.26, 1.3, 0.52);
        else g.fillRect(x - 0.26, y - 0.55, 0.52, 1.3);
        g.fillStyle = '#fcd34d';
        g.beginPath();
        g.arc(horiz ? x - 0.75 : x, horiz ? y : y - 0.75, 0.13, 0, TAU);
        g.fill();
        g.fillStyle = pt;
        g.fillRect(horiz ? x + 0.3 : x - 0.12, horiz ? y - 0.12 : y + 0.3, 0.24, 0.24);
      }
    },
    // 立式氣瓶（Ø0.2 m）
    cyl(x, y, body, cap) {
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.arc(x + 0.04, y + 0.05, 0.11, 0, TAU);
      g.fill();
      g.fillStyle = body;
      g.beginPath();
      g.arc(x, y, 0.1, 0, TAU);
      g.fill();
      g.fillStyle = cap;
      g.beginPath();
      g.arc(x, y, 0.045, 0, TAU);
      g.fill();
    },
    // 棧板（1.2 × 1.0 m）＋紙箱，wrap 為收縮膜
    pallet(x, y, col, n) {
      K.rect(x, y, 1.2, 1.0, '#a16207', 0.15);
      const boxes = n || 4;
      for (let i = 0; i < boxes; i++) {
        const bx = x + 0.06 + (i % 2) * 0.56,
          by = y + 0.06 + Math.floor(i / 2) * 0.46;
        g.fillStyle = col || '#d6b98c';
        g.fillRect(bx, by, 0.52, 0.42);
        g.strokeStyle = 'rgba(0,0,0,.25)';
        g.lineWidth = 0.03;
        g.strokeRect(bx, by, 0.52, 0.42);
      }
      g.fillStyle = 'rgba(226,232,240,.12)';
      g.fillRect(x, y, 1.2, 1.0);
    },
    // 發電機 2.0 × 1.0 m
    gen(x, y) {
      K.rect(x, y, 2, 1, '#ca8a04', 0.2);
      g.fillStyle = '#1f2937';
      g.fillRect(x + 0.2, y + 0.25, 0.6, 0.5);
      g.fillStyle = 'rgba(255,255,255,.2)';
      for (let i = 0; i < 4; i++) g.fillRect(x + 1.05 + i * 0.22, y + 0.15, 0.1, 0.7);
    },
    // 白板／看板（橫向 w m）
    board(x, y, w, col) {
      K.rect(x, y, w, 0.12, col || '#f8fafc', 0.08);
      g.fillStyle = '#64748b';
      g.fillRect(x - 0.05, y - 0.15, 0.1, 0.42);
      g.fillRect(x + w - 0.05, y - 0.15, 0.1, 0.42);
    },
    t,
  };
  return K;
}

// ===== 指揮站（ICP）：6×6 m 指揮帳（掀頂呈現指揮桌）＋3×3 m 報到帳＋狀態看板＋綠色指揮燈 =====
function tacHistArtIcp(g, A, W, D, t, B, HS) {
  void HS;
  const x0 = -W / 2,
    y0 = -D / 2;
  // 地坪
  A.rect(x0 + 0.3, y0 + 0.3, W - 0.6, D - 0.6, 'rgba(30,41,59,.35)');
  // 主指揮帳（掀頂）
  const tx = x0 + 1.2,
    ty = y0 + 1.2;
  A.open(tx, ty, 7, 7, '#ea580c');
  // 指揮桌（2.4 × 1.2 m）＋作戰地圖＋筆電＋無線電
  A.table(tx + 2.3, ty + 2.6, 2.4, 1.2, '#e5e7eb');
  g.fillStyle = '#86efac';
  g.fillRect(tx + 2.45, ty + 2.7, 1.2, 0.9);
  g.strokeStyle = '#1e3a8a';
  g.lineWidth = 0.04;
  g.strokeRect(tx + 2.5, ty + 2.75, 0.5, 0.4);
  g.strokeRect(tx + 3.05, ty + 3.1, 0.5, 0.4);
  A.rect(tx + 3.85, ty + 2.75, 0.4, 0.3, '#1f2937');
  A.rect(tx + 3.85, ty + 3.2, 0.4, 0.3, '#1f2937');
  g.fillStyle = '#38bdf8';
  g.fillRect(tx + 3.9, ty + 2.78, 0.3, 0.2);
  // 指揮幕僚：指揮官（紅背心）、安全官（綠）、計畫（藍）、聯絡（黃）
  const staff = [
    [tx + 3.5, ty + 2.1, Math.PI / 2, '#dc2626'],
    [tx + 3.5, ty + 4.3, -Math.PI / 2, '#16a34a'],
    [tx + 1.8, ty + 3.2, 0, '#2563eb'],
    [tx + 5.2, ty + 3.2, Math.PI, '#facc15'],
  ];
  for (const [x, y, a, v] of staff) {
    A.chair(x, y);
    A.man(x, y, a, '#1e293b', '#f8fafc', v);
  }
  // 帳內狀態看板（後牆）
  A.board(tx + 0.6, ty + 0.5, 2.6);
  A.board(tx + 3.8, ty + 0.5, 2.6, '#fde68a');
  // 無線電充電架
  A.rect(tx + 0.4, ty + 5.6, 1.4, 0.5, '#334155', 0.08);
  for (let i = 0; i < 5; i++) A.rect(tx + 0.5 + i * 0.25, ty + 5.7, 0.12, 0.3, '#0f172a');
  // 報到帳（T-Card 車輛報到）
  const rx = x0 + 9.2,
    ry = y0 + 1.2;
  A.tent(rx, ry, 3, 3, '#f59e0b', '人車報到');
  A.table(rx + 0.3, ry + 4.1, 1.8, 0.6);
  A.man(rx + 1.2, ry + 5.1, -Math.PI / 2, '#1e293b', '#facc15', '#f59e0b');
  // T-Card 看板
  A.board(rx + 3.5, ry + 0.6, 2.4, '#e0f2fe');
  for (let i = 0; i < 8; i++)
    A.rect(rx + 3.6 + i * 0.28, ry + 0.62, 0.2, 0.08, ['#ef4444', '#22c55e', '#3b82f6'][i % 3]);
  // 綠色指揮站旗＋旋轉綠燈
  g.fillStyle = '#e2e8f0';
  g.fillRect(x0 + 10, y0 + D - 3, 0.1, 0.1);
  g.fillStyle = '#16a34a';
  g.beginPath();
  g.moveTo(x0 + 10.05, y0 + D - 3);
  g.lineTo(x0 + 11.4, y0 + D - 2.7);
  g.lineTo(x0 + 10.05, y0 + D - 2.4);
  g.fill();
  const lit = Math.floor(t * 2.5) % 2 === 0;
  g.fillStyle = lit ? 'rgba(74,222,128,.35)' : 'rgba(74,222,128,.08)';
  g.beginPath();
  g.arc(x0 + 10.05, y0 + D - 3, 1.4, 0, TAU);
  g.fill();
  A.label('指揮站 ICP', tx + 3.5, ty + 7.6, '#fdba74', 0.8);
  // 前線聯絡人員往返
  const ph = (t * 0.15) % 1;
  A.man(x0 + W / 2 + Math.sin(ph * TAU) * 3, y0 + D - 2.4, ph < 0.5 ? 0 : Math.PI, '#1e293b', '#f8fafc', '#facc15');
  // 發電機
  A.gen(x0 + W - 3, y0 + D - 2.6);
  void B;
}

// ===== 醫療站：充氣醫療帳（8 × 5 m，掀頂見床位）＋紅黃綠檢傷布＋醫材／氧氣 =====
function tacHistArtTreat(g, A, W, D, t, B, HS) {
  void HS;
  const x0 = -W / 2,
    y0 = -D / 2;
  A.rect(x0 + 0.3, y0 + 0.3, W - 0.6, D - 0.6, 'rgba(30,41,59,.3)');
  const pts = (B && B.pts) || [];
  // 充氣帳（白色氣肋每 1 m）＋紅十字
  const tx = x0 + 2,
    ty = y0 + 2,
    tw = 9,
    th = 5.5;
  A.shadow(tx, ty, tw, th, 0.5);
  g.fillStyle = '#e5e7eb';
  g.beginPath();
  g.roundRect(tx, ty, tw, th, 1.2);
  g.fill();
  g.fillStyle = 'rgba(15,23,42,.55)';
  g.beginPath();
  g.roundRect(tx + 0.35, ty + 0.35, tw - 0.7, th - 0.7, 0.9);
  g.fill();
  g.strokeStyle = 'rgba(226,232,240,.55)';
  g.lineWidth = 0.18;
  for (let x = tx + 1; x < tx + tw - 0.5; x += 1.5) {
    g.beginPath();
    g.moveTo(x, ty + 0.1);
    g.lineTo(x, ty + 0.5);
    g.moveTo(x, ty + th - 0.5);
    g.lineTo(x, ty + th - 0.1);
    g.stroke();
  }
  // 帳內 6 床（紅區重傷）
  for (let i = 0; i < 6; i++) {
    const bx = tx + 1.4 + (i % 3) * 2.8,
      by = ty + 1.5 + Math.floor(i / 3) * 2.4;
    const p = pts.filter((q) => q.sev === 'red')[i];
    A.cot(bx, by, true, p ? '#ef4444' : null);
    if (p) A.man(bx + 0.2, by - 0.75, Math.PI / 2, '#0f766e', '#f8fafc');
  }
  // 氧氣鋼瓶架（綠瓶）
  for (let i = 0; i < 4; i++) A.cyl(tx + tw - 0.6, ty + 0.9 + i * 0.35, '#16a34a', '#f8fafc');
  // 紅十字頂標
  g.fillStyle = 'rgba(220,38,38,.85)';
  g.fillRect(tx + tw / 2 - 0.25, ty - 0.9, 0.5, 1.4);
  g.fillRect(tx + tw / 2 - 0.7, ty - 0.45, 1.4, 0.5);
  // 戶外檢傷布（4 × 4 m）：黃、綠，與黑色區（遮蔽）
  const tarp = (x, y, col, sev, n) => {
    A.rect(x, y, 4, 4, col, 0.1);
    g.fillStyle = 'rgba(15,23,42,.25)';
    g.fillRect(x + 0.15, y + 0.15, 3.7, 3.7);
    const ps = pts.filter((q) => q.sev === sev);
    for (let i = 0; i < n; i++) A.cot(x + 1 + (i % 2) * 2, y + 1.2 + Math.floor(i / 2) * 1.6, true, ps[i] ? col : null);
  };
  tarp(x0 + 13, y0 + 2, '#eab308', 'yellow', 4);
  tarp(x0 + 18, y0 + 2, '#22c55e', 'green', 4);
  A.label('黃', x0 + 15, y0 + 1.4, '#fde047', 0.7);
  A.label('綠', x0 + 20, y0 + 1.4, '#86efac', 0.7);
  // 醫材補給：AED、急救箱、點滴架
  A.rect(x0 + 13, y0 + 7.2, 1.2, 0.8, '#dc2626', 0.1);
  A.rect(x0 + 14.5, y0 + 7.2, 1.2, 0.8, '#f97316', 0.1);
  A.pallet(x0 + 16, y0 + 7.1, '#e2e8f0', 4);
  A.pallet(x0 + 17.5, y0 + 7.1, '#fecaca', 3);
  A.label('醫材', x0 + 15.5, y0 + 8.7, 'rgba(226,232,240,.7)', 0.55);
  // 門口檢傷（檢傷官＋擔架進出）
  const gy = y0 + D - 3;
  A.table(x0 + W / 2 - 0.9, gy, 1.8, 0.6);
  A.man(x0 + W / 2, gy - 0.6, Math.PI / 2, '#0284c7', '#fde047', '#38bdf8');
  const ph = (t * 0.12) % 1;
  const sx = x0 + W / 2 + 4.5,
    sy = gy + 1.5 - ph * 5;
  A.cot(sx, sy, false, '#f59e0b');
  A.man(sx, sy - 1.3, -Math.PI / 2, '#f8fafc', '#f8fafc', '#7dd3fc');
  A.man(sx, sy + 1.3, -Math.PI / 2, '#f8fafc', '#f8fafc', '#7dd3fc');
  A.label('醫療站', tx + tw / 2, ty + th + 0.8, '#6ee7b7', 0.8);
  A.gen(x0 + 2, y0 + D - 2.4);
}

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

// ===== 氣瓶暨輜重區：充填站（鋼瓶充氣保護籠）＋滿瓶／空瓶架＋輜重棧板＋手推車 =====
function tacHistArtAir(g, A, W, D, t, B, HS) {
  void B;
  void HS;
  const x0 = -W / 2,
    y0 = -D / 2;
  A.rect(x0 + 0.3, y0 + 0.3, W - 0.6, D - 0.6, 'rgba(30,41,59,.3)');
  const inc = tacHistArtInc();
  const L = inc && inc.hist && inc.hist.logi ? inc.hist.logi : { air: 100, med: 100, rehab: 100 };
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
  // 滿瓶架（黃瓶，依存量）與空瓶區（灰瓶紅蓋）
  const fullN = Math.round((Math.max(0, Math.min(100, L.air)) / 100) * 30);
  for (let i = 0; i < 30; i++) {
    const x = x0 + 7 + (i % 10) * 0.32,
      y = y0 + 1.7 + Math.floor(i / 10) * 0.4;
    if (i < fullN) A.cyl(x, y, '#facc15', '#16a34a');
    else {
      g.fillStyle = 'rgba(148,163,184,.25)';
      g.beginPath();
      g.arc(x, y, 0.1, 0, TAU);
      g.fill();
    }
  }
  A.rect(x0 + 6.7, y0 + 1.2, 3.4, 0.12, '#64748b');
  A.label('滿瓶 ' + Math.round(L.air) + '%', x0 + 8.5, y0 + 3.1, '#fde047', 0.6);
  for (let i = 0; i < 12; i++)
    A.cyl(x0 + 11.1 + (i % 6) * 0.32, y0 + 1.7 + Math.floor(i / 6) * 0.4, '#9ca3af', '#dc2626');
  A.label('空瓶', x0 + 12, y0 + 2.75, '#fca5a5', 0.6);
  // 輜重棧板（醫材／飲水／照明耗材）依存量顯示箱數
  const pal = [
    ['醫材', L.med, '#e2e8f0'],
    ['飲水', L.rehab, '#bfdbfe'],
    ['耗材', 100, '#d6b98c'],
  ];
  pal.forEach(([nm, v, col], i) => {
    const px0 = x0 + 6.8 + i * 1.5,
      py0 = y0 + 3.9;
    A.pallet(px0, py0, String(col), Math.max(1, Math.round((Number(v) / 100) * 4)));
    A.label(String(nm), px0 + 0.6, py0 + 1.25, 'rgba(226,232,240,.75)', 0.5);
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
  // 搬運手推車與輜重組（往返）
  const ph = (t * 0.12) % 1,
    back = ph > 0.5;
  const hx = x0 + 3 + (back ? 1 - ph : ph) * 2 * (W - 6);
  A.rect(hx - 0.5, y0 + D - 3.2, 1, 0.6, '#475569', 0.08);
  for (let i = 0; i < 3; i++) A.cyl(hx - 0.3 + i * 0.3, y0 + D - 2.9, '#facc15', '#16a34a');
  A.man(hx + (back ? 0.8 : -0.8), y0 + D - 2.9, back ? Math.PI : 0, '#1e3a8a', '#facc15', '#bef264');
  A.man(x0 + 2.7, y0 + 3.8, -Math.PI / 2, '#1e293b', '#f8fafc', '#f97316');
  A.label('氣瓶暨輜重區', x0 + W / 2, y0 + D - 0.9, '#7dd3fc', 0.7);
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
  A.rect(vx, vy, 2.4, 7, '#f8fafc', 0.4);
  A.rect(vx + 0.2, vy + 0.2, 2, 1.2, '#1e293b');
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
