// 戰術俯視：工作犬（搜救犬、偵爆犬）與領犬員
// 搜救犬：特搜搜救犬組，橘色「搜救 RESCUE」背心，在瓦礫堆上鬆繩來回嗅聞，嗅到活體氣味即趴下吠叫示警
// 偵爆犬：警察局警犬隊，黑色「警犬 POLICE K9」背心，由領犬員牽繩沿管制區內繞行，搜索二次爆裂物；被動示警（坐下不吠）
'use strict';

const TAC_K9_LOOK = {
  // 拉布拉多（黃）：國內消防搜救犬常見犬種
  sar: { fur: '#d9a54e', dark: '#b07f33', vest: '#f97316', strip: '#f8fafc', tag: '#fde68a' },
  // 比利時馬利諾（棕褐黑面）：國內警犬隊偵爆犬常見犬種
  eod: { fur: '#b5813f', dark: '#2a2117', vest: '#111827', strip: '#facc15', tag: '#94a3b8' },
};

/**
 * 俯視工作犬（已平移、旋轉；+x 為面向）。r 為人員單位半徑。
 * o.kind: 'sar' | 'eod'；o.pose: '' | 'sniff' | 'sit' | 'down'；o.step: 步伐（-1..1）；o.t: 時間；o.bark: 吠叫示警
 */
function tacK9Dog(g, ur, o) {
  // 人員單位半徑約 0.25 m（肩寬一半）；工作犬身長約 1 m、胸寬約 0.25 m
  const r = ur * 2.1,
    L = TAC_K9_LOOK[o.kind] || TAC_K9_LOOK.sar,
    pose = o.pose || '',
    t = o.t || 0,
    st = o.step || 0,
    sit = pose === 'sit' || pose === 'down',
    bl = sit ? 1.15 : 1.45, // 身長
    bw = 0.5;
  g.save();
  // 影子
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.beginPath();
  g.ellipse(r * 0.12, r * 0.14, r * bl * 0.62, r * bw * 0.85, 0, 0, TAU);
  g.fill();
  // 四肢（行進時前後腳交錯；坐姿／趴下收在身側）
  g.fillStyle = L.dark;
  const legs = sit
    ? [
        [r * 0.38, -r * 0.27],
        [r * 0.38, r * 0.27],
        [-r * 0.32, -r * 0.31],
        [-r * 0.32, r * 0.31],
      ]
    : [
        [r * 0.42 + st * r * 0.18, -r * 0.27],
        [r * 0.42 - st * r * 0.18, r * 0.27],
        [-r * 0.42 - st * r * 0.18, -r * 0.27],
        [-r * 0.42 + st * r * 0.18, r * 0.27],
      ];
  for (const [lx, ly] of legs) {
    g.beginPath();
    g.ellipse(lx, ly, r * 0.13, r * 0.09, 0, 0, TAU);
    g.fill();
  }
  // 尾巴：工作中快速擺動；示警時豎直靜止
  const wag = pose === 'down' || o.bark ? 0 : Math.sin(t * (pose === 'sniff' ? 16 : 9)) * 0.55;
  g.strokeStyle = L.fur;
  g.lineCap = 'round';
  g.lineWidth = Math.max(1, r * 0.13);
  g.beginPath();
  g.moveTo(-r * bl * 0.46, 0);
  g.quadraticCurveTo(
    -r * bl * 0.62,
    Math.sin(wag) * r * 0.2,
    -r * bl * 0.46 - Math.cos(wag) * r * 0.42,
    Math.sin(wag) * r * 0.42,
  );
  g.stroke();
  // 軀幹
  g.fillStyle = L.fur;
  g.beginPath();
  g.ellipse(0, 0, r * bl * 0.5, r * bw * 0.5 * 1.05, 0, 0, TAU);
  g.fill();
  if (o.kind === 'eod') {
    // 馬利諾背部黑鞍
    g.fillStyle = L.dark;
    g.beginPath();
    g.ellipse(-r * 0.06, 0, r * bl * 0.3, r * bw * 0.3, 0, 0, TAU);
    g.fill();
  }
  // 工作背心（背部識別布＋反光條＋提把）
  g.fillStyle = L.vest;
  scRR(g, -r * bl * 0.3, -r * bw * 0.48, r * bl * 0.52, r * bw * 0.96, r * 0.08);
  g.fill();
  g.fillStyle = L.strip;
  g.fillRect(-r * bl * 0.08, -r * bw * 0.48, r * 0.07, r * bw * 0.96);
  g.fillStyle = L.tag;
  g.fillRect(-r * bl * 0.24, -r * 0.05, r * 0.14, r * 0.1);
  // 頭：嗅聞時頭壓低前伸，示警時抬頭
  const hx = r * bl * (pose === 'sniff' ? 0.62 : 0.52),
    hy = pose === 'sniff' ? Math.sin(t * 7) * r * 0.08 : 0;
  g.fillStyle = L.fur;
  g.beginPath();
  g.arc(hx, hy, r * 0.25, 0, TAU);
  g.fill();
  // 口鼻
  g.fillStyle = o.kind === 'eod' ? L.dark : L.fur;
  g.beginPath();
  g.ellipse(hx + r * 0.26, hy, r * 0.16, r * 0.11, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#111';
  g.beginPath();
  g.arc(hx + r * 0.4, hy, r * 0.05, 0, TAU);
  g.fill();
  // 耳朵：拉布拉多垂耳（頭側兩片）；馬利諾立耳（三角）
  g.fillStyle = L.dark;
  for (const s of [-1, 1]) {
    g.beginPath();
    if (o.kind === 'eod') {
      g.moveTo(hx - r * 0.06, hy + s * r * 0.12);
      g.lineTo(hx - r * 0.2, hy + s * r * 0.34);
      g.lineTo(hx + r * 0.08, hy + s * r * 0.22);
    } else g.ellipse(hx - r * 0.04, hy + s * r * 0.23, r * 0.13, r * 0.07, 0, 0, TAU);
    g.fill();
  }
  // 項圈
  g.strokeStyle = o.kind === 'eod' ? '#ef4444' : '#2563eb';
  g.lineWidth = Math.max(0.6, r * 0.07);
  g.beginPath();
  g.moveTo(hx - r * 0.24, hy - r * 0.18);
  g.lineTo(hx - r * 0.24, hy + r * 0.18);
  g.stroke();
  // 吠叫示警：口前聲波
  if (o.bark) {
    const ph = (t * 2.2) % 1;
    g.strokeStyle = 'rgba(253,224,71,' + (0.9 - ph * 0.8).toFixed(2) + ')';
    g.lineWidth = Math.max(0.8, r * 0.09);
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.arc(hx + r * 0.4, hy, r * (0.35 + ph * 0.5 + k * 0.3), -0.6, 0.6);
      g.stroke();
    }
  }
  g.lineCap = 'butt';
  g.restore();
}

// 牽繩：領犬員手部到狗項圈（鬆繩下垂成弧線）
function tacK9Leash(g, hx, hy, dx, dy, r, col) {
  const mx = (hx + dx) / 2,
    my = (hy + dy) / 2 + Math.min(r * 1.2, Math.hypot(dx - hx, dy - hy) * 0.18);
  g.strokeStyle = col || '#7c2d12';
  g.lineWidth = Math.max(0.6, r * 0.09);
  g.beginPath();
  g.moveTo(hx, hy);
  g.quadraticCurveTo(mx, my, dx, dy);
  g.stroke();
}

/**
 * 搜救犬位置與姿勢（特搜小組）。p：小組中心；a：朝向；tgt：作業位置中心（可為 null）
 * 生命探測時在瓦礫上來回 8 字形嗅聞；進度過八成鎖定氣味趴下吠叫；其餘時間隨領犬員（第 1 員）左後側。
 */
function tacK9SarPos(p, a, tgt, fr, T, prog, moving, seed) {
  if (tgt && !moving && prog !== null) {
    if (prog >= 0.8)
      return { x: tgt[0] + fr * 0.6, y: tgt[1] - fr * 0.3, a: Math.PI * 0.9, pose: 'down', bark: 1, off: 1 };
    const w = T * 0.9 + seed,
      R = fr * 3;
    const x = tgt[0] + Math.sin(w) * R,
      y = tgt[1] + Math.sin(w * 2) * R * 0.45;
    return {
      x,
      y,
      a: Math.atan2(Math.cos(w * 2) * R * 0.9, Math.cos(w) * R),
      pose: 'sniff',
      step: Math.sin(T * 14),
      off: 1,
    };
  }
  const bx = p[0] + Math.cos(a) * fr * 0.4 + Math.cos(a - Math.PI / 2) * fr * 2.4,
    by = p[1] + Math.sin(a) * fr * 0.4 + Math.sin(a - Math.PI / 2) * fr * 2.4;
  return { x: bx, y: by, a, pose: moving ? '' : 'sit', step: moving ? Math.sin(T * 13) : 0 };
}

// 特搜小組是否帶搜救犬：特搜（usar）且在瓦礫、倒塌、土石或山搜現場；火場室內不帶犬
function tacK9SarOn(B, q) {
  if (!q.usar || q.down || q.ty === 'med') return false;
  if (B.sar) return true;
  if (q.f < 0) return !!B.cells.some((x) => x.rub);
  const x = tacCel(B, q.f, q.c);
  return !!(x && (x.rub || q.task === 'locate'));
}

// 偵爆犬組：防爆小組到場後，領犬員牽偵爆犬繞可疑包裹外圈搜索二次爆裂物；完成後在管制區邊坐下待命
function tacK9EodTeam(g, p, sw, t, r) {
  r = r || 5.2;
  const done = sw >= 1,
    R = r * 6,
    ang = done ? Math.PI * 0.8 : -Math.PI / 2 + sw * TAU,
    dx = p[0] + Math.cos(ang) * R,
    dy = p[1] + Math.sin(ang) * R,
    da = done ? 0 : ang + Math.PI / 2,
    // 搜索時領犬員落後狗約一個繩長，沿同一圓周；完成後狗坐在領犬員身側
    ha = ang - (done ? -0.5 : 0.75),
    hx = p[0] + Math.cos(ha) * (R + r * 0.6),
    hy = p[1] + Math.sin(ha) * (R + r * 0.6);
  g.save();
  if (!done) {
    // 已搜索弧線（淡綠）
    g.strokeStyle = 'rgba(74,222,128,.35)';
    g.lineWidth = 1.2;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.arc(p[0], p[1], R, -Math.PI / 2, ang);
    g.stroke();
    g.setLineDash([]);
  }
  const step = done ? 0 : Math.sin(t * 12);
  tacK9Leash(g, hx + Math.cos(da) * r * 0.6, hy + Math.sin(da) * r * 0.6, dx, dy, r, '#1f2937');
  g.save();
  g.translate(hx, hy);
  g.rotate(done ? ha + Math.PI : da);
  if (typeof tacRtfOfficer === 'function') tacRtfOfficer(g, 'patrol', r * 0.92, { step, gun: null });
  g.restore();
  g.save();
  g.translate(dx, dy);
  g.rotate(done ? ha + Math.PI : da);
  tacK9Dog(g, r, { kind: 'eod', pose: done ? 'sit' : 'sniff', step, t });
  g.restore();
  g.restore();
}
