// 精神急症當事人的約束、擔架搬運與陪同步出（俯視圖）：人跟著編組的畫面位置走，全場只畫一個
'use strict';

/** 正帶著當事人離開的編組；步行陪同與擔架搬運都算 @param {any} B */
const tacPsychEsc = (B) => (B.psych && B.sq.find((q) => q.psychCarry)) || null;
/** 正在當事人身旁做約束的編組 @param {any} B */
const tacPsychTying = (B) => {
  const pat = B.psych && B.psych.pat;
  return (
    (pat && B.sq.find((q) => q.task === 'restrain' && q.wk > 0 && q.f === pat.f && q.c === pat.c && !q.down)) || null
  );
};
/** 擔架上的人畫大一點，約束帶才看得清楚 */
const tacPsychL = (G) => tacVicSc(G.t) * 1.2;
/** 用了約束帶；昏迷與自傷止血後送只繫一般固定帶 @param {any} P */
const tacPsychTied = (P) => !!P.restrained && !P.unresponsive && !P.bleedCtl;

/**
 * 編組成員的位置：搬運時擔架頭尾各一人、兩側扶護；約束時四人各顧一肢
 * @returns {{ x: number, y: number, a: number } | null} 不適用時回傳 null
 */
function tacPsychCrewAt(G, B, q, i, p, a, fr, gait) {
  const P = B.psych;
  if (!P) return null;
  if (q.mate && i === 1) return tacPsychMateAt(G, q);
  const L = tacPsychL(G);
  if (q.psychCarry && !q.escort) {
    // [沿擔架方向, 側向]：第 1 人在前、第 2 人在後，其餘扶在兩側
    const s = [[L * 1.05 + fr * 1.1, 0], [-L * 1.05 - fr * 1.1, 0], [L * 0.15, -L * 0.52 - fr], [-L * 0.15, L * 0.52 + fr]][i & 3]; // prettier-ignore
    const u = s[0] + gait * fr * 0.12;
    return { x: p[0] + Math.cos(a) * u - Math.sin(a) * s[1], y: p[1] + Math.sin(a) * u + Math.cos(a) * s[1], a };
  }
  if (q !== tacPsychTying(B)) return null;
  const cx = G.bx + P.pat.vgx * G.t,
    cy = G.by + P.pat.vgy * G.t,
    s = [[L * 0.5, -L * 0.56 - fr], [-L * 0.62, L * 0.5 + fr], [L * 0.2, L * 0.56 + fr], [-L * 0.62, -L * 0.5 - fr]][i & 3]; // prettier-ignore
  return { x: cx + s[0], y: cy + s[1], a: s[1] > 0 ? -Math.PI / 2 : Math.PI / 2 };
}

/**
 * 當事人在畫面上的位置：有編組帶著走時跟著編組，不在這個畫面則回傳 null
 * @returns {{ x: number, y: number, a: number, esc: any } | null}
 */
function tacPsychPatAt(G, B, vf) {
  const pat = B.psych.pat,
    q = tacPsychEsc(B);
  if (!q) return pat.f === vf ? { x: G.bx + pat.vgx * G.t, y: G.by + pat.vgy * G.t, a: pat.ang || 0, esc: null } : null;
  const p = TAC.sqp && TAC.sqp[q.u],
    v = TAC.vis && TAC.vis[q.u];
  if (!p) return null;
  const a = v ? v.a : -Math.PI / 2;
  if (!q.escort) return { x: p[0], y: p[1], a, esc: q };
  // 自己走：走在帶隊的救護員旁邊
  const r = tacPR(G.t);
  return { x: p[0] - Math.cos(a) * r * 0.8 - Math.sin(a) * r * 2.3, y: p[1] - Math.sin(a) * r * 0.8 + Math.cos(a) * r * 2.3, a, esc: q }; // prettier-ignore
}

/**
 * 擔架上的當事人：頭在後、腳在前。tie 為約束進度 0～1（胸、骨盆、大腿、小腿的寬帶與四肢軟式約束帶依序繫上），未約束為 0
 * @param {CanvasRenderingContext2D} g @param {number} L @param {number} ang
 * @param {{ tie: number, kick?: number, belt?: boolean, coat?: string, uni?: any, seed: number, T: number, mask?: boolean, wrap?: boolean }} o
 */
function tacPsychStretcher(g, x, y, L, ang, o) {
  const R = (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ c) => { g.fillStyle = c; g.fillRect(L * px, L * py, L * w, L * h); }; // prettier-ignore
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  // 擔架：床面、兩側護欄、頭尾握把與輪子
  g.fillStyle = 'rgba(0,0,0,.36)';
  scRR(g, -L * 1.12 + 1, -L * 0.54 + 1.4, L * 2.24, L * 1.08, L * 0.16);
  g.fill();
  for (const sx of [-0.92, 0.84]) for (const sy of [-0.6, 0.5]) R(sx, sy, 0.13, 0.1, '#0f172a');
  for (const sy of [-0.36, 0.28]) R(-1.26, sy, 2.52, 0.08, '#94a3b8');
  g.fillStyle = '#d97706';
  scRR(g, -L * 1.12, -L * 0.54, L * 2.24, L * 1.08, L * 0.16);
  g.fill();
  g.fillStyle = '#e8edf2';
  scRR(g, -L * 1.03, -L * 0.45, L * 2.06, L * 0.9, L * 0.1);
  g.fill();
  R(0.42, -0.34, 0.54, 0.68, '#ffffff');
  const k = civLook(o.seed, o.uni ? { uni: o.uni } : { coat: o.coat }),
    kick = o.kick || 0;
  civLie(g, L, k, {
    br: Math.sin(o.T * (o.tie ? 3.2 : 1.8) + o.seed) * 0.012,
    pale: o.mask || o.wrap ? 1 : 0,
    tied: o.tie ? kick : undefined,
  });
  for (const sy of [-0.54, 0.47]) R(-0.7, sy, 1.3, 0.07, '#cbd5e1'); // 護欄蓋在手臂外側
  if (o.tie) {
    // 四肢軟式約束帶：藍色護腕、白色繫帶綁到床架
    const cuffs = [[0.62, -0.42, 0.5, -0.54], [-0.12, 0.42, 0.0, 0.54], [-0.82, -0.17, -0.72, -0.54], [-0.79, 0.21, -0.69, 0.54]]; // prettier-ignore
    cuffs.forEach(([cx, cy, tx, ty], i) => {
      if (o.tie < 0.2 + i * 0.13) return;
      const j = Math.sin(o.T * 13 + i * 1.7) * kick * 0.05;
      g.strokeStyle = '#f8fafc';
      g.lineWidth = Math.max(0.9, L * 0.06);
      g.beginPath();
      g.moveTo(L * (cx + j), L * cy);
      g.lineTo(L * tx, L * ty);
      g.stroke();
      g.fillStyle = '#2563eb';
      scRR(g, L * (cx + j - 0.075), L * (cy - 0.1), L * 0.15, L * 0.2, L * 0.05);
      g.fill();
    });
    // 寬固定帶：胸口避開頸部，骨盆、膝上各一條
    [0.2, -0.16, -0.46].forEach((sx, i) => {
      if (o.tie < 0.72 + i * 0.1) return;
      R(sx, -0.52, 0.12, 1.04, '#1e3a5f');
      R(sx, -0.08, 0.12, 0.16, '#f59e0b');
    });
  } else if (o.belt) {
    for (const sx of [-0.56, -0.2, 0.16]) {
      R(sx, -0.5, 0.09, 1.0, 'rgba(30,41,59,.82)');
      R(sx, -0.05, 0.09, 0.1, '#ea580c');
    }
  }
  if (o.wrap) for (const i of [0, 1, 2]) R(-0.06 + i * 0.07, 0.24, 0.05, 0.18, i === 1 ? '#fca5a5' : '#ffffff'); // 前臂加壓包紮
  if (o.mask) {
    // 氧氣面罩與管線
    g.strokeStyle = 'rgba(56,189,248,.85)';
    g.lineWidth = Math.max(0.8, L * 0.04);
    g.beginPath();
    g.moveTo(L * 0.54, 0);
    g.quadraticCurveTo(L * 0.44, L * 0.3, L * 0.72, L * 0.46);
    g.stroke();
    g.fillStyle = 'rgba(186,230,253,.8)';
    g.beginPath();
    g.ellipse(L * 0.55, 0, L * 0.09, L * 0.11, 0, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** 當事人現在是不是在擔架上（約束中或抬著走） */
const tacPsychOnBed = (B, at) =>
  !!at && (at.esc ? !at.esc.escort : !!tacPsychTying(B) || B.psych.pat.state === 'restrained');
/** 畫擔架上（搬運中或約束中）的當事人；不是這兩種情況回傳 false，由呼叫端畫平常的樣子 */
function tacPsychDrawStretcher(g, G, B, P, at, T) {
  const pat = P.pat,
    seed = pat.seed || 13,
    coat = (pat.look && pat.look.coat) || '#7c3aed',
    uni = pat.look && pat.look.uni,
    L = tacPsychL(G);
  const tq = at.esc ? null : tacPsychTying(B);
  if (tq) {
    // 約束中：先扶上擔架，掙扎程度看情緒，越到後面越平穩
    const tie = Math.max(0.05, Math.min(1, tq.wk / (tq.psychNeed || 6.5)));
    tacPsychStretcher(g, at.x, at.y, L, 0, {
      tie,
      kick: (1 - tie * 0.7) * (P.emo > 45 ? 1 : 0.35),
      coat,
      uni,
      seed,
      T,
    });
    return true;
  }
  if (at.esc ? at.esc.escort : pat.state !== 'restrained') return false;
  const tied = tacPsychTied(P);
  tacPsychStretcher(g, at.x, at.y, L, at.a + Math.PI, {
    tie: tied ? 1 : 0,
    belt: !tied,
    mask: !!P.unresponsive,
    wrap: !!P.bleedCtl,
    coat,
    uni,
    seed,
    T,
  });
  return true;
}
