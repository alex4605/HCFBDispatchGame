// 戰術俯視：工作犬（搜救犬、偵爆犬）與領犬員
// 搜救犬：特搜搜救犬組，橘色「搜救 RESCUE」背心，在瓦礫堆上鬆繩來回嗅聞，嗅到活體氣味即趴下吠叫示警
// 偵爆犬：警察局警犬隊，黑色「警犬 POLICE K9」背心，由領犬員牽繩沿管制區內繞行，搜索二次爆裂物；被動示警（坐下不吠）
'use strict';

const TAC_K9_LOOK = {
  // 拉布拉多：國內消防搜救犬常見犬種；黃、巧克力、黑三種毛色（依編號）
  sar: { fur: ['#dcae62', '#7a4a2b', '#33302e'], dark: ['#b17f3a', '#54301a', '#191716'], vest: '#f97316', strip: '#f8fafc', tag: '#fde68a' }, // prettier-ignore
  // 比利時馬利諾（棕褐黑面）：國內警犬隊偵爆犬常見犬種
  eod: { fur: ['#bd8a48'], dark: ['#2a2117'], vest: '#111827', strip: '#facc15', tag: '#94a3b8' },
};

/** 狗的身體輪廓：胸寬、腰收、臀部圓；b 為半身長 @param {any} g @param {number} r @param {number} b */
function tacK9Body(g, r, b) {
  g.beginPath();
  g.moveTo(-b * r, 0);
  const q = (/** @type {number[]} */ ...v) =>
    g.bezierCurveTo(v[0] * b * r, v[1] * r, v[2] * b * r, v[3] * r, v[4] * b * r, v[5] * r);
  q(-1, -0.2, -0.72, -0.27, -0.45, -0.24);
  q(-0.15, -0.18, 0.1, -0.24, 0.45, -0.28);
  q(0.8, -0.26, 1, -0.18, 1, 0);
  q(1, 0.18, 0.8, 0.26, 0.45, 0.28);
  q(0.1, 0.24, -0.15, 0.18, -0.45, 0.24);
  q(-0.72, 0.27, -1, 0.2, -1, 0);
  g.closePath();
}

/**
 * 俯視工作犬（已平移、旋轉；+x 為面向）。ur 為人員單位半徑。
 * o.kind: 'sar' | 'eod'；o.pose: '' | 'sniff' | 'sit' | 'down'；o.step: 步伐（-1..1）；o.t: 時間；o.bark: 吠叫示警；o.sd 編號（毛色）
 */
function tacK9Dog(g, ur, o) {
  // 人員單位半徑約 0.25 m（肩寬一半）；工作犬鼻尖到臀部約 1 m、胸寬約 0.25 m
  const r = ur * 1.9,
    K = TAC_K9_LOOK[o.kind] || TAC_K9_LOOK.sar,
    n = Math.abs(o.sd || 0) % K.fur.length,
    fur = K.fur[n],
    dark = K.dark[n],
    eod = o.kind === 'eod',
    pose = o.pose || '',
    t = o.t || 0,
    st = o.step || 0,
    sit = pose === 'sit',
    down = pose === 'down',
    b = sit ? 0.5 : 0.66, // 半身長
    { E, R, L } = tacPBrush(g, r);
  g.save();
  E(0.1, 0.1, b + 0.2, 0.34, 'rgba(0,0,0,.3)');
  // 尾巴：工作中快速擺動；示警時靜止
  const wag = down || o.bark ? 0 : Math.sin(t * (pose === 'sniff' ? 16 : 9)) * 0.5;
  g.lineCap = 'round';
  for (const [w, c] of /** @type {[number, string][]} */ ([[eod ? 0.15 : 0.19, 'rgba(0,0,0,.35)'], [eod ? 0.1 : 0.14, eod ? dark : fur]])) {
    g.strokeStyle = c;
    g.lineWidth = Math.max(0.8, r * w);
    g.beginPath();
    g.moveTo(-r * b * 0.94, 0);
    g.quadraticCurveTo(-r * (b + 0.16), Math.sin(wag) * r * 0.06, -r * (b + 0.14 + Math.cos(wag) * 0.22), Math.sin(wag) * r * 0.36);
    g.stroke();
  } // prettier-ignore
  // 四肢：大腿、前臂與腳掌；坐下時後腿往外張，趴下時前腿往前伸
  for (const s of [-1, 1]) {
    const f = st * 0.2 * s,
      fx = down ? b + 0.24 : b * 0.62 + (sit ? 0.14 : 0.08 - f),
      bx = sit ? -b * 0.3 : down ? -b * 0.35 : -b * 0.72 + f;
    L([b * 0.5, s * 0.2, fx, s * (down ? 0.2 : 0.25)], 0.15, dark);
    E(fx + 0.05, s * (down ? 0.2 : 0.25), 0.1, 0.075, fur);
    E(-b * 0.55, s * (sit || down ? 0.27 : 0.19), 0.22, sit || down ? 0.16 : 0.12, dark);
    L([-b * 0.5, s * (sit || down ? 0.34 : 0.24), bx, s * (sit || down ? 0.38 : 0.25)], 0.13, dark);
    E(bx + 0.05, s * (sit || down ? 0.38 : 0.25), 0.1, 0.07, fur);
  }
  g.lineCap = 'butt';
  // 軀幹：背脊較亮、兩側較暗
  tacK9Body(g, r, b);
  g.fillStyle = fur;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = Math.max(0.4, r * 0.05);
  g.stroke();
  if (eod) E(-b * 0.1, 0, b * 0.72, 0.15, dark); // 馬利諾背部黑鞍
  E(-b * 0.66, -0.04, 0.16, 0.1, 'rgba(255,255,255,.18)');
  // 工作背心：胸帶、反光條、提把與識別布
  const v0 = -b * 0.34;
  R(v0, -0.27, b * 0.86, 0.54, K.vest, 0.09);
  R(v0, -0.27, b * 0.86, 0.07, 'rgba(0,0,0,.25)', 0.03);
  R(v0, 0.2, b * 0.86, 0.07, 'rgba(0,0,0,.25)', 0.03);
  R(v0 + b * 0.6, -0.27, 0.06, 0.54, K.strip, 0.02);
  R(v0 + 0.06, -0.12, 0.2, 0.24, K.tag, 0.03);
  L([v0 + 0.06, 0, v0 + b * 0.56, 0], 0.045, 'rgba(0,0,0,.5)');
  // 頸與頭：嗅聞時頭壓低前伸、左右掃，示警時抬頭
  const hx = b + (pose === 'sniff' ? 0.26 : 0.14),
    hy = pose === 'sniff' ? Math.sin(t * 7) * 0.09 : 0;
  L([b * 0.72, 0, hx, hy], 0.3, 'rgba(0,0,0,.35)');
  L([b * 0.72, 0, hx, hy], 0.25, fur);
  L([b + 0.0, hy * 0.3 - 0.15, b + 0.0, hy * 0.3 + 0.15], 0.07, eod ? '#ef4444' : '#2563eb'); // 項圈
  // 口鼻、頭顱、額頭的亮面
  E(hx + 0.22, hy, 0.17, 0.1, 'rgba(0,0,0,.35)');
  E(hx + 0.21, hy, 0.16, 0.085, eod ? dark : fur);
  E(hx, hy, 0.195, 0.175, fur);
  if (eod) E(hx + 0.08, hy, 0.11, 0.12, dark);
  E(hx - 0.02, hy - 0.05, 0.08, 0.05, 'rgba(255,255,255,.22)');
  E(hx + 0.35, hy, 0.04, 0.05, '#0b0b0b');
  for (const s of [-1, 1]) {
    E(hx + 0.1, hy + s * 0.085, 0.025, 0.02, n === 2 ? '#8a5a2b' : '#1b120c');
    // 耳朵：拉布拉多垂耳（頭側兩片）；馬利諾立耳（三角）
    if (eod) {
      g.fillStyle = dark;
      g.beginPath();
      g.moveTo((hx + 0.03) * r, (hy + s * 0.09) * r);
      g.lineTo((hx - 0.1) * r, (hy + s * 0.27) * r);
      g.lineTo((hx - 0.14) * r, (hy + s * 0.08) * r);
      g.fill();
    } else E(hx - 0.05, hy + s * 0.175, 0.12, 0.065, dark);
  }
  // 吠叫示警：口前聲波
  if (o.bark) {
    const ph = (t * 2.2) % 1;
    g.strokeStyle = 'rgba(253,224,71,' + (0.9 - ph * 0.8).toFixed(2) + ')';
    g.lineWidth = Math.max(0.8, r * 0.09);
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.arc((hx + 0.35) * r, hy * r, r * (0.3 + ph * 0.5 + k * 0.3), -0.6, 0.6);
      g.stroke();
    }
  }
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
function tacK9EodTeam(g, p, sw, t) {
  const r = 5.2;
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
  tacRtfOfficer(g, 'patrol', r * 0.92, { step, gun: null });
  g.restore();
  g.save();
  g.translate(dx, dy);
  g.rotate(done ? ha + Math.PI : da);
  tacK9Dog(g, r, { kind: 'eod', pose: done ? 'sit' : 'sniff', step, t });
  g.restore();
  g.restore();
}
