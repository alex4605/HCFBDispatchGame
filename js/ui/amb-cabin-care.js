// 車內畫面的處置與人員：病人的樣子、壓胸與給氣、止血固定、輸液、新生兒，以及去程的準備
// 座標同 amb-cabin-draw.js（公尺）；病人頭朝左，病人的左側在畫面上方
'use strict';

/** 傷處畫在推床的哪裡（公尺，相對於推床左上角） @type {Record<string, [number, number]>} */
const AMBC_AT = { head: [0.27, 0.21], neck: [0.44, 0.29], chest: [0.66, 0.2], belly: [0.84, 0.24], pelvis: [1.0, 0.29], arm: [0.76, 0.03], hand: [0.98, 0.02], leg: [1.26, 0.17] }; // prettier-ignore

/** 做心電圖時蓋著衣服：女性與未成年 @param {AmbcState} s */
function ambcCovered(s) {
  const k = civLook(s.id, s.pt);
  return !!k.fem || civCover(k);
}

/** 躺在推床上的病人 @param {CanvasRenderingContext2D} g @param {AmbcState} s @param {number} t @param {number} L */
function ambcPatient(g, s, t, L) {
  const arrest = s.ty === 'ohca',
    big = s.ty === 'trauma',
    /** @type {any} */ pt = { ...s.pt },
    foil = ambcDone(s, 'warm') > 0.4;
  // 急救時剪開上衣；做心電圖時男性敞開上衣，女性與未成年蓋著衣服、導線由領口與衣擺拉出
  const pads = arrest || s.ty === 'rosc',
    k = civLook(s.id, pt),
    ecg = s.ty === 'acs' && s.i >= 1;
  if (s.pack) tacPackUnder(g, L, s.pack);
  civLie(g, L, k, {
    // 孕婦左側躺，子宮不壓到大血管
    lie: s.ty === 'med' && s.tags.has('ob') ? 'side' : 'supine',
    pale: s.crit ? 1 : 0,
    br: arrest ? 0 : Math.sin(t * 2.2) * 0.012,
    chest: pads || (ecg && !ambcCovered(s)) ? 1 : 0,
    // 重大創傷先露出傷處檢查，做到保暖那一步才蓋上保暖毯；傷在腳上的不蓋
    blanket: big ? (foil ? '#e3c766' : undefined) : s.hurt.at.includes('leg') ? undefined : s.ty === 'birth' ? '#e7b9c6' : '#9fc3d8', // prettier-ignore
    fold: s.ty === 'birth' ? 0.05 : ecg ? -0.28 : -0.12,
  });
  if (pads) civPads(g, L, k);
  if (s.pack && !foil) tacPackOver(g, L, s.pack, pads);
  if (s.gave && s.ty !== 'rosc') scOrdCabin(g, L, s.ids, t);
}

/** 靜脈輸液：車頂掛著的點滴袋，一滴一滴流到手臂 @param {any} P @param {AmbcState} s @param {number} t @param {number} x */
function ambcDrip(P, s, t, x) {
  const B = AMBC_BED,
    q = ambcDone(s, 'iv');
  if (q <= 0) return;
  P.R(x + 1.36, B.y - 0.26, 0.13, 0.19, 'rgba(224,242,254,.95)', 0.03);
  P.R(x + 1.38, B.y - 0.18, 0.09, 0.1, '#7dd3fc', 0.02);
  if (q < 0.5) return;
  const to = [x + 0.8, B.y + 0.03];
  P.Q([x + 1.42, B.y - 0.07, x + 1.1, B.y - 0.02, to[0], to[1]], 'rgba(125,211,252,.95)', 1.3);
  P.R(to[0] - 0.03, to[1] - 0.025, 0.07, 0.05, '#f8fafc', 0.01);
  const k = (t * 0.8) % 1;
  P.C(x + 1.42 - k * 0.6, B.y - 0.07 + k * 0.1, 0.014, '#e0f2fe');
}

/** 傷處：出血、加壓、紗布、固定 @param {any} P @param {AmbcState} s @param {number} t @param {number} x */
function ambcWounds(P, s, t, x) {
  const B = AMBC_BED,
    h = s.hurt,
    big = s.ty === 'trauma',
    stop = ambcDone(s, h.burn ? 'cool' : 'stop'),
    wrap = big ? stop : ambcDone(s, 'wrap'),
    fix = big ? stop : ambcDone(s, 'splint');
  for (const at of h.at) {
    const [a, b] = AMBC_AT[at],
      px = x + a,
      py = B.y + b;
    if (h.open && at !== 'neck' && wrap < 0.6) {
      // 還沒包好之前看得到傷口，加壓後慢慢縮小
      const r = (at === 'leg' ? 0.06 : 0.04) * (big ? 1.25 : 1) * (1 - stop * 0.45);
      P.C(px, py, r + 0.012, 'rgba(127,29,29,.5)');
      P.C(px, py, r, '#b91c1c');
    }
    if (h.burn && wrap < 0.6) {
      P.R(px - 0.09, py - 0.035, 0.18, 0.07, '#f29a8e', 0.03);
      if (stop > 0.2) P.R(px - 0.11, py - 0.045, 0.22, 0.09, 'rgba(186,230,253,.85)', 0.02);
    }
    if ((h.open || h.burn) && at !== 'neck' && wrap >= 0.6) {
      // 繃帶：幾圈斜線
      P.R(px - 0.09, py - 0.065, 0.18, 0.13, '#f8fafc', 0.03);
      for (let i = 0; i < 3; i++) P.R(px - 0.055 + i * 0.05, py - 0.065, 0.01, 0.13, 'rgba(100,116,139,.5)');
    }
    if (at === 'leg' && big && h.open && stop > 0.3) {
      // 止血帶綁在傷口近心端
      P.R(px - 0.2, py - 0.075, 0.05, 0.15, '#111827', 0.01);
      P.R(px - 0.205, py - 0.02, 0.06, 0.03, '#ef4444');
    }
    if (!h.fix || fix < 0.4 || (at === 'neck' && s.pack)) continue;
    if (at === 'neck') {
      // 頸圈與兩側的頭部固定塊
      P.R(px - 0.05, py - 0.13, 0.09, 0.26, '#f1f5f9', 0.03);
      P.R(px - 0.05, py - 0.03, 0.09, 0.06, '#38bdf8');
      if (big) for (const d of [-0.24, 0.15]) P.R(x + 0.16, py + d, 0.24, 0.09, '#f97316', 0.02);
    } else if (at === 'pelvis') {
      P.R(px - 0.07, py - 0.24, 0.14, 0.48, '#1f2937', 0.02);
      P.R(px - 0.05, py - 0.05, 0.1, 0.1, '#f97316', 0.02);
    } else if (at !== 'head') {
      const w = at === 'leg' ? 0.56 : 0.26;
      for (const d of at === 'leg' ? [-0.1, 0.07] : [0.03]) P.R(px - w * 0.45, py + d, w, 0.035, '#fb923c', 0.01);
      for (const q of [0.12, 0.8]) P.R(px - w * 0.45 + w * q, py - 0.1, 0.03, 0.2, '#334155');
    }
  }
  // 胸部受傷：貼片與看呼吸起伏
  if (h.at.includes('chest') && stop > 0.4) {
    P.R(x + 0.59, B.y + 0.13, 0.13, 0.13, 'rgba(248,250,252,.92)', 0.02);
    P.C(x + 0.655, B.y + 0.195, 0.02, '#94a3b8');
  }
}

/** 母親與新生兒 @param {any} P @param {AmbcState} s @param {number} t @param {number} x */
function ambcBirth(P, s, t, x) {
  const B = AMBC_BED,
    m = AMBC_M,
    out = s.i > 1 || (s.k === 'push' && s.p >= 0.6),
    cy = B.y + B.h / 2;
  // 蓋著布單的肚子與曲起的膝蓋
  const push = s.k === 'push' && !out ? Math.sin(t * 2.6) * 0.012 : 0;
  P.C(x + 0.9, cy, (out ? 0.13 : 0.215) + push, 'rgba(190,120,140,.35)');
  P.C(x + 0.89, cy - 0.01, (out ? 0.115 : 0.2) + push, '#efc7d2');
  if (s.i < 3) for (const d of [-0.17, 0.17]) P.C(x + 1.28, cy + d, 0.085, '#efc7d2');
  if (!out) return;
  const v = s.k === 'push' ? 0 : s.k === 'dry' ? Math.min(1, Math.max(0, (s.p - 0.35) / 0.25)) : 1,
    // 先在產婦腳邊擦乾，再移到媽媽胸口
    bx = x + 1.66 - v * 1.02,
    by = cy + Math.sin(v * Math.PI) * -0.1;
  if (v < 1 || s.i < 3) P.Q([bx + 0.02, by, x + 1.3, cy + 0.14, x + 1.12, cy], '#d8b4c4', 1.6);
  if (s.k === 'dry' && v < 0.1) P.R(bx - 0.2, by - 0.15, 0.4, 0.3, '#f8fafc', 0.04);
  civBaby(P.g, bx * m, by * m, Math.PI, 0.2 * m, 0, t);
  // 蓋住母子的暖毯
  if (v === 1) P.R(x + 0.64, cy - 0.2, 0.26, 0.4, 'rgba(253,230,138,.85)', 0.06);
}

/** 壓胸給氣的器材：貼片、甦醒球、自動心肺復甦機 @param {any} P @param {AmbcState} s @param {number} t @param {number} x */
function ambcArrest(P, s, t, x) {
  const B = AMBC_BED,
    { g } = P,
    m = AMBC_M,
    zap = ambcZap(s);
  // 兩片貼片（ambcPatient 畫）的導線接到監視電擊器
  const o = ambcMonAt(s),
    pad = civPadAt(civLook(s.id, s.pt)).map((q) => [x + 0.86 - q[0] * 0.83, B.y + B.h / 2 - q[1] * 0.83]);
  P.Q([pad[0][0], pad[0][1], x + 0.42, B.y + 0.05, o[0], o[1]], '#334155', 1.1);
  P.Q([pad[1][0], pad[1][1], x + 0.6, B.y - 0.1, o[0] + 0.05, o[1]], '#334155', 1.1);
  if (s.ty === 'ohca' && s.lucas) {
    g.save();
    g.translate((x + 0.86) * m, (B.y + B.h / 2) * m);
    g.rotate(Math.PI);
    tacLucasDraw(g, 0.83 * m * 0.8, ambcPressing(s) ? t : 0);
    g.restore();
  }
  // 面罩與甦醒球：約六秒一次
  const k = Math.max(0, Math.sin(t * (s.ty === 'rosc' ? 1.05 : 1.5))) ** 6;
  P.C(x + 0.27, B.y + 0.29, 0.075, 'rgba(186,230,253,.85)');
  P.C(x + 0.27, B.y + 0.29, 0.03, '#0ea5e9');
  g.fillStyle = '#38bdf8';
  g.beginPath();
  g.ellipse((x + 0.12) * m, (B.y + 0.29) * m, 0.11 * m, (0.08 - k * 0.035) * m, 0, 0, TAU);
  g.fill();
  if (zap) {
    g.strokeStyle = 'rgba(250,204,21,' + zap.toFixed(2) + ')';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo((x + 0.56) * m, (B.y + 0.4) * m);
    for (const [a, b] of [[0.62, 0.27], [0.65, 0.32], [0.77, 0.15]]) g.lineTo((x + a) * m, (B.y + b) * m); // prettier-ignore
    g.stroke();
  }
}

/** 病人身上的處置 @param {any} P @param {AmbcState} s @param {number} t @param {number} x 推床左緣 */
function ambcCare(P, s, t, x) {
  const B = AMBC_BED;
  if (s.ty === 'ohca' || s.ty === 'rosc') ambcArrest(P, s, t, x);
  else if (s.ty === 'birth') ambcBirth(P, s, t, x);
  else if (s.hurt.at.length) ambcWounds(P, s, t, x);
  ambcDrip(P, s, t, x);
  // 血壓計：量的時候壓脈帶充氣
  if (s.ty !== 'birth' && ambcDone(s, 'vs') > 0) {
    const k = s.k === 'vs' ? 0.012 + 0.012 * Math.sin(t * 3) : 0;
    const o = ambcMonAt(s);
    P.R(x + 0.62, B.y + 0.01 - k, 0.15, 0.09 + k * 2, '#1d4ed8', 0.02);
    P.Q([x + 0.66, B.y + 0.03, x + 0.3, B.y - 0.08, o[0], o[1] + 0.03], 'rgba(30,64,175,.8)', 1.3);
  }
}

/** 照顧病人的救護員在中間座椅附近的位置：步驟 → [x, y, 手勢] @type {Record<string, [number, number, string]>} */
const AMBC_STAND = {
  cpr: [2.3, 0.96, 'aid'],
  check: [2.55, 0.62, 'hands'],
  shock: [2.55, 0.5, 'hands'],
  pulse: [2.38, 0.76, 'assess'],
  look: [2.4, 0.74, 'assess'],
  warm: [2.55, 0.74, 'assess'],
  iv: [2.4, 0.74, 'assess'],
  rx: [2.42, 0.74, 'assess'],
  vs: [2.4, 0.74, 'assess'],
  mom: [2.55, 0.78, 'assess'],
  baby: [2.42, 0.78, 'assess'],
  ask: [2.46, 0.55, 'hands'],
  card: [2.44, 0.58, 'hands'],
  form: [2.5, 0.54, 'hands'],
};

/** 後車廂的救護員；回傳主要照顧者的位置 @param {any} P @param {AmbcState} s @param {number} t @returns {[number, number]} */
function ambcCrew(P, s, t) {
  const down = Math.PI / 2,
    emsR = s.als ? 'als' : '',
    reach = Math.sin(t * 2.4) * 0.025,
    /** @type {any} */ o = { emsR, t };
  let [x, y, pose] = AMBC_STAND[s.k] || [2.5, 0.54, 'hands'];
  // 傷在哪裡，人就站到哪裡
  if (['stop', 'cool', 'wrap', 'splint'].includes(s.k)) {
    const at = s.k === 'splint' ? s.hurt.at[s.hurt.at.length - 1] : s.hurt.at[0];
    [x, y, pose] = [AMBC_BED.x + (at ? AMBC_AT[at][0] : 0.8), 0.74, 'assess'];
  }
  if (s.ty === 'birth' && s.i < 3) {
    // 生產時在產婦腳邊接生
    P.man(3.86, 1.32, Math.PI, { ...o, pose: s.k === 'load' ? 'hands' : 'assess' });
    if (s.men > 1) P.man(1.95, 0.7, down, { t, pose: 'hands' });
    return [3.86, 1.32];
  }
  const press = ambcPressing(s);
  if (s.ty === 'ohca' && s.i >= 0) {
    if (s.lucas || !press) [x, y, pose] = s.k === 'rx' ? AMBC_STAND.rx : [2.55, 0.58, 'hands'];
    else [x, y, pose] = AMBC_STAND.cpr;
    // 身體跟著壓胸上下
    if (press && !s.lucas) y += Math.max(0, Math.sin(t * 11.5)) * 0.025;
  } else if (pose === 'assess') y += reach;
  // 處置離第三張座椅太近時，往前讓一點給坐在那裡的人
  if ((s.cop || (s.kin && s.kin.back)) && y < 0.8) x = Math.min(x, 2.62);
  P.man(x, y, down, { ...o, pose });
  // 第二位：要顧呼吸道、扶頭頸時坐到頭側，其餘坐在空著的座椅
  if (s.men > 1 && ambcAtHead(s))
    P.man(s.k === 'shock' && !press ? 1.24 : AMBC_HEAD[0], AMBC_HEAD[1], 0, { t, pose: 'hands' }); // prettier-ignore
  else if (s.men > 1) P.man(x < 2.3 ? 2.56 : 1.8, 0.5, down, { t });
  if (s.k === 'rx' && pose === 'assess' && !s.gave) {
    // 針筒：一支一支推
    const k = (t * 0.5) % 1,
      sy = y + 0.27;
    P.R(x - 0.035, sy, 0.05, 0.13, 'rgba(248,250,252,.95)', 0.01);
    P.R(x - 0.025, sy + 0.02 + k * 0.05, 0.03, 0.09 - k * 0.05, '#f43f5e');
    P.R(x - 0.014, sy + 0.13, 0.008, 0.06, '#94a3b8');
  }
  if (s.k === 'card') {
    P.R(x - 0.09, y + 0.24, 0.18, 0.115, '#fdf2f8', 0.02);
    P.R(x - 0.07, y + 0.265, 0.05, 0.035, '#d4a017');
    P.R(x - 0.09, y + 0.325, 0.18, 0.02, '#f472b6');
  }
  if (s.k === 'form' || s.k === 'ask' || (s.k === 'watch' && s.ty !== 'ohca')) {
    // 夾板與紀錄表，筆在動
    P.R(x - 0.12, y + 0.2, 0.24, 0.2, '#92400e', 0.02);
    P.R(x - 0.1, y + 0.22, 0.2, 0.17, '#fefce8');
    for (let i = 0; i < 4; i++)
      P.R(x - 0.08, y + 0.245 + i * 0.034, 0.15 * (i < 3 ? 1 : (t * 0.7) % 1), 0.01, '#64748b');
  }
  return [x, y];
}

/** 去程先備好的器材，一樣一樣擺上推床 @param {any} P @param {AmbcState} s */
function ambcKit(P, s) {
  const B = AMBC_BED,
    n = s.prep2 ? Math.min(4, Math.floor(s.p * 5)) : 0;
  P.R(B.x + 0.95, B.y + 0.07, 0.95, B.h - 0.14, '#9fc3d8', 0.05);
  if (n > 0) {
    // 電極片與監視器導線
    P.R(B.x + 0.5, B.y + 0.1, 0.28, 0.18, '#334155', 0.02);
    P.R(B.x + 0.53, B.y + 0.125, 0.22, 0.09, '#0f2f1d');
    P.C(B.x + 0.56, B.y + 0.25, 0.014, '#ef4444');
  }
  if (n > 1) {
    P.R(B.x + 0.52, B.y + 0.34, 0.12, 0.17, '#e0f2fe', 0.02);
    P.R(B.x + 0.535, B.y + 0.4, 0.09, 0.09, '#7dd3fc', 0.01);
  }
  if (n > 2) {
    P.R(B.x + 0.98, B.y + 0.13, 0.27, 0.14, '#38bdf8', 0.07);
    P.C(B.x + 1.3, B.y + 0.2, 0.06, 'rgba(224,242,254,.95)');
  }
  if (n > 3) {
    P.R(B.x + 0.95, B.y + 0.33, 0.36, 0.18, '#dc2626', 0.02);
    for (let i = 0; i < 4; i++) P.R(B.x + 0.98 + i * 0.08, B.y + 0.36, 0.05, 0.12, i % 2 ? '#fde68a' : '#f8fafc', 0.01);
  }
}

/** 去程的人：副駕駛座一位，三人編組時後座一位（ALS 案件邊走邊備器材） @param {any} P @param {AmbcState} s @param {number} t */
function ambcGoCrew(P, s, t) {
  P.man(0.76, 0.63, Math.PI, { emsR: s.als && !s.back ? 'als' : '', t });
  if (!s.back) return;
  if (!s.prep2) return P.man(AMBC_SEAT[1][0], AMBC_SEAT[1][1], Math.PI, { t });
  // 在頭側的器材架與推床之間來回
  const k = 0.5 + 0.5 * Math.sin(t * 0.9);
  P.man(1.84 + k * 0.5, 0.74, k > 0.5 ? Math.PI / 2 : Math.PI * 0.85, { emsR: s.als ? 'als' : '', pose: 'assess', t });
}
