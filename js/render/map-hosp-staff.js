// 醫院俯視圖的人：醫護（花上衣／深藍刷手服／白袍／手術室深綠）、穿裝備的救護組員，以及急診醫局與 Doctor Car 待命區
// 畫法與戰術畫面、分隊畫面同一套（tacPArms、tacPTorso、tacMan），只讀狀態不寫
'use strict';

/** 花上衣的底色與花色 @type {ReadonlyArray<readonly [string, string, string]>} */
const HOSP_FLORAL = [
  ['#f3b8cb', '#d9467a', '#fff7ed'],
  ['#b9dcf2', '#f472b6', '#fef08a'],
  ['#cdeac0', '#fb923c', '#f8fafc'],
  ['#dccbf3', '#7c3aed', '#fde68a'],
  ['#fbe3a6', '#ef4444', '#34d399'],
];
const HOSP_NAVY = '#1f3a68';
const HOSP_OR_GREEN = '#17573c';
const HOSP_HAIR = ['#2a1f1a', '#3b2f2a', '#51372a', '#1c1917'];

/** 護理師穿花上衣（約三分之二），其餘穿深藍刷手服 @param {number} id */
const hospFloral = (id) => id % 3 !== 1;

/**
 * 一位院內人員（面向 +x，原點在身體中心）
 * @param {CanvasRenderingContext2D} g @param {number} r @param {string} role nurse 護理師、doc 醫師（白袍）、scrub 醫師（深藍刷手服）、or 手術室、guard 保全、tech 放射師與行政、porter 傳送員
 * @param {number} id 決定花色與髮型 @param {{ step?: number, pose?: string, t?: number, clip?: number, dc?: number }} o dc 為 Doctor Car 背心
 */
function hospStaffBody(g, r, role, id, o) {
  const fl = role === 'nurse' && hospFloral(id) ? HOSP_FLORAL[id % HOSP_FLORAL.length] : null;
  const top = fl
    ? fl[0]
    : { doc: '#f8fafc', or: HOSP_OR_GREEN, guard: '#27364f', tech: '#7c9ab5', porter: '#0f9f95' }[role] || HOSP_NAVY;
  const step = o.step || 0;
  tacPShadow(g, r);
  tacPFeet(g, r, step, role === 'guard' ? '#111827' : '#f1f5f9', null);
  const pose = o.clip ? 'hands' : o.pose || '';
  // 短袖：手臂露膚色；白袍與手術衣是長袖
  const long = role === 'doc' || role === 'or' || role === 'guard';
  tacPArms(g, r, pose, step, long ? top : '#dba982', role === 'or' ? '#d8e7ee' : '#dba982', 0.32, o.t);
  tacPTorso(g, r, top, 'rgba(15,23,42,.35)');
  tacPClip(g, r, () => {
    if (fl) {
      // 小碎花：固定位置，不閃爍
      for (let i = 0; i < 12; i++) {
        g.fillStyle = fl[1 + (i % 2)];
        g.beginPath();
        g.arc((hsh(i, id + 3) - 0.5) * r * 1.4, ((i + 0.5) / 12 - 0.5) * r * 2.2, r * 0.13, 0, TAU);
        g.fill();
      }
    } else if (role === 'doc') {
      // 白袍敞開，裡面是深藍刷手服
      g.fillStyle = HOSP_NAVY;
      g.fillRect(r * 0.25, -r * 0.24, r * 0.7, r * 0.48);
    } else if (role === 'guard') {
      g.fillStyle = '#facc15';
      g.fillRect(-r * 0.4, -r * 1.2, r * 0.16, r * 2.4);
    }
    if (o.dc) {
      // Doctor Car 出勤背心：桃紅底、反光條
      g.fillStyle = '#be185d';
      g.fillRect(-r, -r * 0.74, r * 2, r * 1.48);
      g.fillStyle = '#f1f5f9';
      g.fillRect(-r * 0.46, -r * 0.74, r * 0.16, r * 1.48);
      g.fillRect(r * 0.3, -r * 0.74, r * 0.12, r * 1.48);
    }
  });
  if (role === 'porter') {
    // 傳送員背心的反光條
    g.fillStyle = '#fef08a';
    g.fillRect(-r * 0.5, -r * 0.8, r * 0.16, r * 1.6);
  }
  if (role === 'doc' || role === 'scrub') {
    // 聽診器掛脖子
    g.strokeStyle = role === 'doc' ? '#334155' : '#94a3b8';
    g.lineWidth = r * 0.13;
    g.beginPath();
    g.arc(r * 0.12, 0, r * 0.62, -1.25, 1.25);
    g.stroke();
  }
  if (o.clip) {
    g.fillStyle = '#8b6b4c';
    g.fillRect(r * 0.72, -r * 0.46, r * 0.72, r * 0.92);
    g.fillStyle = '#f8fafc';
    g.fillRect(r * 0.78, -r * 0.38, r * 0.58, r * 0.76);
  }
  // 頭：手術帽、保全帽或頭髮
  const cap = role === 'or' ? '#2b7a55' : role === 'guard' ? '#0f172a' : '';
  g.fillStyle = cap || HOSP_HAIR[id % HOSP_HAIR.length];
  if (!cap && role === 'nurse' && id % 4 !== 3) {
    // 包頭或馬尾
    g.beginPath();
    g.arc(-r * 0.56, 0, r * (id % 2 ? 0.22 : 0.28), 0, TAU);
    g.fill();
  }
  g.beginPath();
  g.arc(0, 0, r * 0.52, 0, TAU);
  g.fill();
  if (role === 'or' || role === 'guard') {
    g.fillStyle = role === 'or' ? '#a7d3e8' : '#1e293b';
    g.beginPath();
    g.ellipse(r * 0.44, 0, r * 0.16, r * 0.32, 0, 0, TAU);
    g.fill();
  }
}

/** 走路的步伐 @param {number} t @param {number} [ph] */
const hospStep = (t, ph = 0) => Math.sin(t * 7 + ph);

/** 救護組員的外觀：與災害現場同一套，跟著全市救護裝備升級 @param {any} G @param {any} u @param {{ x: number, y: number, a: number, clip?: number }} q @param {number} i 第幾位 @param {boolean} mv @param {boolean} push 推著床 */
function hospEmsMan(G, u, q, i, mv, push) {
  G.fig(q.x, q.y, q.a, (/** @type {any} */ g, /** @type {number} */ r, /** @type {number} */ t) => {
    tacManBody(g, r, '#f3c43b', {
      role: 'ems',
      emsR: (u.als || u.mode === 'ALS') && i === 0 ? 'als' : '',
      kit: push || i ? undefined : 0,
      step: mv ? hospStep(t, i * 1.6) : 0,
      pose: q.clip || (push && !i) ? 'hands' : '',
      t,
    });
    if (!q.clip) return;
    g.fillStyle = '#f8fafc';
    g.fillRect(r * 0.75, -r * 0.4, r * 0.62, r * 0.8);
  });
}

/** Doctor Car：0 沒有（未核定或非重度級）、1 待命、2 出勤中 @param {number} hi */
function hospDocCar(hi) {
  const P = S.emsProto && S.emsProto.unlocked;
  if (!P || !P.doctor_car || !EMOC_HOSP_META[hi] || EMOC_HOSP_META[hi].tier !== 'heavy') return 0;
  const id = S.emsDc && S.emsDc.busy ? S.emsDc.busy[hi] : undefined;
  return id !== undefined && S.inc.some((x) => x.id === id) ? 2 : 1;
}

/** 急診醫局的範圍（公尺）：緊鄰急救室，小院區在右下角；放不下就不畫 @param {any} L @param {any} Q */
function hospOfficeBox(L, Q) {
  if (Q.low) {
    const x = Q.st.x + Q.st.w + 1.2;
    return { x, y: L.hall.y + L.hall.h - 3.7, w: L.hall.x + L.hall.w - x, h: 3.7 };
  }
  const right = L.hall.x + L.hall.w - Q.resus.length * Q.rw,
    left = Math.max(Q.desk.x + 3, right - 12.5);
  return right - left < 3 ? null : { x: left, y: L.hall.y, w: right - left, h: Q.rh };
}

/**
 * 急診醫局：上班的醫師與護理師打病歷、開會、倒咖啡；有 Doctor Car 時右側是待命區
 * @param {any} G @param {any} L @param {any} Q @param {number} hi @param {number} t
 * @returns {{ duty: number[][], dc: number[][] }} 可以說話的人的位置
 */
function hospOffice(G, L, Q, hi, t) {
  const out = { duty: /** @type {number[][]} */ ([]), dc: /** @type {number[][]} */ ([]) },
    b = hospOfficeBox(L, Q);
  if (!b) return out;
  const { x, y, w, h } = b,
    wall = '#6b7a88',
    dc = w >= 8 ? hospDocCar(hi) : 0,
    ow = dc ? w - (w < 9 ? 4.2 : 4.8) : w;
  G.R(x, y, w, h, '#e9e3d6');
  G.R(x, y, 0.2, h, wall);
  // 門開在靠走道那一側的左邊
  G.R(x + 1.7, Q.low ? y - 0.2 : y + h, w - 1.7, 0.2, wall);
  const ly = Q.low ? y - 0.75 : y + h + 0.9;
  // 靠牆長桌與電腦：醫師、護理師輪流打病歷
  const dw = ow < 5 ? 1.6 : 1.75,
    n = Math.min(4, Math.max(1, Math.floor((ow - 0.5) / dw)));
  G.R(x + 0.5, y + 0.15, n * dw, 0.75, '#a9835c');
  for (let i = 0; i < n; i++) {
    const cx = x + 1.3 + i * dw,
      sit = i === 0 || i === 1 || (i + Math.floor(t / 40) + hi) % 3 !== 0;
    G.R(cx - 0.45, y + 0.25, 0.9, 0.22, '#1f2937');
    G.R(cx - 0.38, y + 0.29, 0.76, 0.1, '#7dd3fc');
    G.R(cx - 0.42, y + 1.12, 0.84, 0.8, '#475569');
    if (!sit) continue;
    G.staff(cx, y + 1.45, -Math.PI / 2, i % 2 ? 'nurse' : i ? 'scrub' : 'doc', hi * 5 + i + 2, { pose: 'hands' });
    out.duty.push([cx, y + 1.45]);
  }
  if (ow > 5) {
    // 小圓桌、便當與咖啡機；一位護理師在兩者之間來回
    const tx = x + ow * 0.45;
    G.R(tx, y + 2.5, 1.7, 0.95, '#d6c2a1');
    G.R(tx + 0.25, y + 2.7, 0.45, 0.4, '#f59e0b');
    G.R(tx + 1, y + 2.75, 0.28, 0.28, '#f8fafc');
    G.R(x + ow - 0.75, y + 2.3, 0.6, 0.6, '#374151');
    G.R(x + ow - 0.6, y + 2.42, 0.26, 0.26, '#7c4a21');
    const q = ((t / 22 + hi * 0.3) % 1) * 2,
      f = gateEase(Math.max(0, Math.min(1, (Math.abs(q - 1) - 0.25) / 0.5))),
      mv = f > 0.02 && f < 0.98;
    G.staff(tx + 2.2 + f * Math.max(0, ow - (tx - x) - 3.6), y + 2.85, q > 1 === mv ? 0 : Math.PI, 'nurse', hi * 5 + 7, { step: mv ? hospStep(t) : 0 }); // prettier-ignore
  }
  G.T(ow < 5 ? '醫局' : '急診醫局', x + 0.3 + Math.min(2.6, ow / 2), ly, 0.9, '#475569');
  if (dc) hospDocCarRoom(G, x + ow, y, w - ow, h, hi, dc, t, out, ly);
  return out;
}

/** Doctor Car 待命區：置物櫃、急救背包、專線電話；出勤時人和背包都不在 @param {any} G @param {number} x @param {number} y @param {number} w @param {number} h @param {number} hi @param {number} dc @param {number} t @param {{ dc: number[][] }} out @param {number} ly 標籤高度 */
function hospDocCarRoom(G, x, y, w, h, hi, dc, t, out, ly) {
  G.R(x, y, w, h, '#f6e3ea');
  G.R(x, y, 0.14, h - 1.3, '#6b7a88');
  G.R(x + 0.4, y + 0.15, w - 0.7, 0.32, '#be185d');
  // 置物櫃與出勤背包、專線電話
  for (let i = 0; i < 2; i++) G.R(x + w - 1.05, y + 0.65 + i * 0.95, 0.8, 0.85, i ? '#94a3b8' : '#a8b5c4');
  if (dc === 1) {
    G.R(x + w - 1.05, y + 2.8, 0.75, 0.5, '#dc2626');
    G.R(x + w - 0.8, y + 2.88, 0.24, 0.34, '#f8fafc');
  }
  G.R(x + 0.3, y + 2.65, 0.5, 0.5, '#8b6b4c');
  G.R(x + 0.4, y + 2.75, 0.3, 0.28, dc === 2 && Math.sin(t * 6) > 0 ? '#f87171' : '#b91c1c');
  // 沙發
  G.R(x + 0.7, y + 0.75, w - 2.1, 0.95, '#64748b');
  G.R(x + 0.7, y + 0.75, w - 2.1, 0.28, '#475569');
  if (dc === 1) {
    const at = [[x + 1.35, y + 1.35], [x + 2.6, y + 1.35]]; // prettier-ignore
    G.staff(at[0][0], at[0][1], Math.PI / 2, 'scrub', hi * 5 + 11, { dc: 1 });
    G.staff(at[1][0], at[1][1], Math.PI / 2, 'nurse', hi * 5 + 13, { dc: 1, clip: 1 });
    out.dc.push(...at);
  } else G.T('出勤中', x + 0.7 + (w - 2.1) / 2, y + 2.3, 0.9, '#be185d');
  G.T('Doctor Car', x + w / 2, ly, 0.8, '#be185d');
}

/** Doctor Car 停在院區的車位：白車桃紅腰線（出勤時空著） @param {any} G @param {number} x @param {number} y */
function hospDocCarVeh(G, x, y) {
  siteTruck(G.X(x), G.Y(y), Math.PI, 4.6 * G.m, 1.9 * G.m, '#f5f5f4', null);
  G.R(x - 1.9, y - 0.78, 3.8, 0.22, '#be185d');
  G.R(x - 1.9, y + 0.56, 3.8, 0.22, '#be185d');
  G.R(x - 0.45, y - 0.42, 0.24, 0.84, '#2563eb');
  G.R(x - 0.15, y - 0.42, 0.24, 0.84, '#dc2626');
}
