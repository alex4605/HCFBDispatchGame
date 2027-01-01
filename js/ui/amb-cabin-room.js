// 車內畫面的車廂格局：車頭朝左、車子右側在畫面上方
// 左側整排器材櫃、中間擔架、頭側放監視電擊器等器材與氧氣面板、右側三張可旋轉的座椅，車尾右側是車充氧開關與氧氣包
// 需要有人在頭側（甦醒球給氣、扶住頭頸）時，器材移到第一張座椅，人坐到頭側。底盤等級與車內裝備會改變樣子
'use strict';

/** 三張座椅的中心 @type {ReadonlyArray<readonly [number, number]>} */
const AMBC_SEAT = [[1.86, 0.5], [2.5, 0.5], [3.14, 0.5]]; // prettier-ignore
/** 頭側的座位：人坐在這裡面向病人 */
const AMBC_HEAD = [1.33, 1.3];
/** 氧氣面板的出口：頭側靠器材櫃那一邊 */
const AMBC_O2 = [1.17, 1.55];
/** 各級底盤的內裝：車殼、地板、地板線、座椅、椅背、櫃面、照明 @type {ReadonlyArray<readonly string[]>} */
const AMBC_TRIM = [
  ['#d9d5c9', '#b9b3a2', 'rgba(87,83,70,.28)', '#6b4f3a', '#4f3a2b', '#a8a294', 'rgba(254,240,190,.10)'],
  ['#eef2f5', '#c9d3d9', 'rgba(100,116,139,.2)', '#33597d', '#27445f', '#aab7c1', ''],
  ['#f4f7fa', '#cfdbe3', 'rgba(71,118,150,.22)', '#1d5f8a', '#164666', '#b6c6d2', 'rgba(224,242,254,.16)'],
  ['#fbfdff', '#dbe6ec', 'rgba(56,120,160,.2)', '#0f766e', '#115e59', '#c3d3dd', 'rgba(224,250,255,.26)'],
];
/** 器材櫃上看得到的裝備：改裝欄位 → [字, 底色, 字色]，照這個順序排 @type {ReadonlyArray<readonly [string, string, string, string]>} */
const AMBC_GEAR = [
  ['airway', '呼吸道', '#0e7490', '#ecfeff'],
  ['trauma', '外傷', '#dc2626', '#fef2f2'],
  ['vent', '呼吸機', '#0f766e', '#f0fdfa'],
  ['lucas', 'CPR機', '#1f2937', '#fda4af'],
  ['cooler', '保冷', '#e0f2fe', '#075985'],
  ['cpap', 'CPAP', '#475569', '#e0f2fe'],
  ['ultrasound', '超音波', '#312e81', '#e0e7ff'],
  ['fluidwarmer', '加溫', '#ea580c', '#fff7ed'],
];

/** 這輛車的車廂配備 @param {any} u */
function ambcFit(u) {
  const cfg = (u && u.cfg) || {},
    /** @type {Record<string, string>} */ at = {};
  for (const x of cfg.items || []) if (x.tier !== 'none') at[x.slot] = x.tier;
  return {
    lv: tacVehLv(u),
    bed: (cfg.body && cfg.body.stretcher) || 'std',
    mon: at.monitor || 'aed12',
    lock: !!at.ctrlbox,
    gear: AMBC_GEAR.filter((x) => at[x[0]]).map((x) => x[0]),
  };
}

/** 頭側有沒有坐人：給氣、扶住頭頸時才移開器材 @param {AmbcState} s */
const ambcAtHead = (s) => s.men > 1 && s.i >= 0 && (s.ty === 'ohca' || s.ty === 'rosc' || s.ty === 'trauma');

/** 監視電擊器的導線接頭：平常在頭側，頭側坐人時移到第一張座椅 @param {AmbcState} s @returns {[number, number]} */
const ambcMonAt = (s) =>
  ambcLeaving(s) ? ambcMonOff(s) : ambcAtHead(s) ? [AMBC_SEAT[0][0] + 0.1, 0.72] : [1.52, 1.06];

/** 一張可旋轉的座椅，面向 a @param {any} P @param {number} x @param {number} y @param {number} a @param {readonly string[]} c @param {number} lv */
function ambcChair(P, x, y, a, c, lv) {
  const { g } = P,
    m = AMBC_M;
  // 底座轉盤固定在地板
  P.C(x, y, 0.17, 'rgba(30,41,59,.45)');
  g.save();
  g.translate(x * m, y * m);
  g.rotate(a);
  g.fillStyle = c[3];
  scRR(g, -0.2 * m, -0.23 * m, 0.43 * m, 0.46 * m, 0.07 * m);
  g.fill();
  g.fillStyle = c[4];
  scRR(g, -0.25 * m, -0.23 * m, 0.13 * m, 0.46 * m, 0.05 * m);
  g.fill();
  // 扶手與安全帶；較新的車是四點式
  for (const d of [-0.25, 0.2]) g.fillRect(-0.1 * m, d * m, 0.24 * m, 0.05 * m);
  g.fillStyle = lv > 1 ? '#f59e0b' : '#1f2937';
  for (const d of lv > 1 ? [-0.1, 0.07] : [0.1]) g.fillRect(-0.12 * m, d * m, 0.3 * m, 0.03 * m);
  g.restore();
}

/** 車外的路面、車殼、駕駛座與車廂地板 @param {any} P @param {AmbcState} s @param {number} t */
function ambcShell(P, s, t) {
  const c = AMBC_TRIM[s.fit.lv];
  P.R(0, 0, 4.5, 2.26, '#23272c');
  // 車道線：車頭朝左，路面往右退
  const off = s.drive ? (t * 2.6) % 1 : 0;
  for (let i = -1; i < 5; i++) for (const y of [0.05, 2.17]) P.R(i + off, y, 0.5, 0.035, 'rgba(236,236,228,.45)');
  P.R(0.1, 0.19, 4.3, 1.93, 'rgba(0,0,0,.35)', 0.22);
  P.R(0.07, 0.14, 4.32, 1.93, c[0], 0.22);
  P.R(0.9, 0.14, 3.3, 0.05, '#dc2626');
  P.R(0.9, 2.02, 3.3, 0.05, '#dc2626');
  // 駕駛座：擋風玻璃、儀表台、座椅；台灣靠右行駛，駕駛在車子左側（畫面下方）
  P.R(0.15, 0.3, 0.2, 1.61, '#7fb4cf', 0.08);
  P.R(0.34, 0.24, 0.62, 1.73, '#2f3740', 0.05);
  P.R(0.36, 0.26, 0.12, 1.69, '#1b2127');
  // 電控底盤以上有中控觸控螢幕
  if (s.fit.lv > 1) P.R(0.4, 0.96, 0.07, 0.3, '#22d3ee', 0.01);
  P.R(0.58, 0.4, 0.34, 0.46, '#475569', 0.06);
  P.R(0.58, 1.32, 0.34, 0.46, '#475569', 0.06);
  // 後車廂：地板與隔間牆，牆上的小窗可以跟前座說話
  P.R(1.03, 0.24, 3.24, 1.73, c[1]);
  for (let x = 1.2; x < 4.2; x += 0.24) P.R(x, 0.24, 0.012, 1.73, c[2]);
  P.R(0.96, 0.24, 0.07, 1.73, '#94a3b8');
  P.R(0.965, 0.78, 0.06, 0.5, '#a5d3e6');
  // 車廂照明：舊車是昏黃的燈，較新的是整條白光
  if (c[6]) P.R(1.05, 0.86, 3.2, 0.82, c[6], 0.1);
  // 右側滑門的踏板
  P.R(1.1, 0.24, 0.46, 0.07, '#facc15');
  // 電動擔架的固定座；有舉升器的多兩條長滑軌伸到車尾
  if (s.fit.bed !== 'std') P.R(1.75, 1.27, 1.7, 0.1, '#64748b', 0.02);
  if (s.fit.bed === 'elec_lift') {
    for (const y of [1.12, 1.47]) P.R(1.75, y, 2.5, 0.05, '#475569');
    P.R(3.98, 1.07, 0.26, 0.5, 'rgba(250,204,21,.75)', 0.02);
  }
  ambcSeats(P, s, c);
  ambcO2Box(P, s);
}

/** 右側三張座椅：沒人坐時面向前方，有人照顧病人時轉向擔架 @param {any} P @param {AmbcState} s @param {readonly string[]} c */
function ambcSeats(P, s, c) {
  const care = s.k !== 'go' && s.k !== 'wait',
    used = [ambcAtHead(s) ? 0 : s.men > 1, care, s.cop || (s.kin && s.kin.back)];
  AMBC_SEAT.forEach(([x, y], i) => ambcChair(P, x, y, care && used[i] ? Math.PI / 2 : Math.PI, c, s.fit.lv));
}

/** 車尾右側：車充氧開關，上面放氧氣包 @param {any} P @param {AmbcState} s */
function ambcO2Box(P, s) {
  P.R(3.56, 0.26, 0.68, 0.46, AMBC_TRIM[s.fit.lv][5], 0.03);
  P.R(3.6, 0.3, 0.38, 0.28, '#15803d', 0.07);
  P.R(3.65, 0.42, 0.28, 0.03, '#bbf7d0');
  P.T('氧氣包', 3.79, 0.36, 6.5, '#f0fdf4');
  // 轉盤開關與壓力表：給氧時打開
  P.C(4.1, 0.38, 0.07, '#f8fafc');
  P.C(4.1, 0.38, 0.05, s.o2 || ambcAtHead(s) ? '#22c55e' : '#94a3b8');
  P.R(4.09, 0.32, 0.02, 0.07, '#0f172a');
  P.T('充氧', 4.1, 0.57, 6.5, '#0f172a');
}

/** 頭側的器材架：監視電擊器、抽吸機；頭側坐人時收到第一張座椅上 @param {any} P @param {AmbcState} s @param {number} t */
function ambcRack(P, s, t) {
  const head = ambcAtHead(s),
    c = AMBC_TRIM[s.fit.lv],
    big = s.fit.mon === 'portable';
  // 氧氣面板固定在隔間牆上
  P.R(1.04, 1.44, 0.11, 0.22, '#e2e8f0', 0.01);
  for (const y of [1.5, 1.59]) P.C(1.13, y, 0.026, '#16a34a');
  if (head) ambcChair(P, AMBC_HEAD[0] - 0.02, AMBC_HEAD[1], 0, c, s.fit.lv);
  else {
    P.R(1.06, 0.72, 0.45, 0.7, c[5], 0.03);
    P.R(1.08, 0.74, 0.41, 0.66, 'rgba(15,23,42,.12)', 0.02);
  }
  // 監視電擊器已經放上推床帶下車
  if (ambcLeaving(s)) return;
  const x = head ? AMBC_SEAT[0][0] - 0.22 : 1.09,
    y = head ? 0.34 : 0.84;
  // 監視電擊器：攜行式的螢幕較大；螢幕朝向病人與座椅
  P.R(x, y, 0.42, 0.34, big ? '#334155' : '#b45309', 0.03);
  P.R(x + 0.03, y + 0.03, big ? 0.36 : 0.24, big ? 0.2 : 0.17, '#07130d');
  const wave = ambcTrace(s);
  if (wave && s.i > 0) {
    // 小小一段 II 導程，跟下方監視器同一個心律
    const { g } = P,
      m = AMBC_M;
    g.strokeStyle = '#4ade80';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i <= 20; i++) g.lineTo((x + 0.045 + i * (big ? 0.0165 : 0.0105)) * m, (y + 0.14 - wave(t + i * 0.07) * 0.08) * m); // prettier-ignore
    g.stroke();
  }
  P.C(x + 0.07, y + 0.285, 0.025, '#ef4444');
  P.R(x + 0.13, y + 0.265, 0.16, 0.04, '#facc15');
  if (head) return;
  // 抽吸機與甦醒球，收在架子上
  P.R(1.1, 1.22, 0.18, 0.16, '#e2e8f0', 0.02);
  P.C(1.19, 1.3, 0.05, 'rgba(56,189,248,.7)');
  P.R(1.32, 1.24, 0.15, 0.1, '#38bdf8', 0.05);
}

/** 左側整排器材櫃：藥品、看得到的裝備、視訊螢幕與 5G 主機 @param {any} P @param {AmbcState} s @param {number} t */
function ambcWall(P, s, t) {
  const y = 1.69;
  P.R(1.05, y, 3.2, 0.28, AMBC_TRIM[s.fit.lv][5]);
  // 藥品櫃：處置時打開一格；管制藥品櫃有密碼鎖
  P.R(1.08, y + 0.03, 0.5, 0.22, '#e2e8f0', 0.02);
  for (let i = 0; i < 2; i++) P.R(1.1 + i * 0.24, y + 0.05 - ((s.k === 'rx' || s.prep2) && i ? 0.07 : 0), 0.22, 0.18, i ? '#fca5a5' : '#cbd5e1', 0.02); // prettier-ignore
  P.T('藥品', 1.33, y + 0.14, 8, '#7f1d1d');
  if (s.fit.lock) P.R(1.53, y + 0.08, 0.04, 0.1, Math.sin(t * 3) > 0 ? '#22c55e' : '#14532d');
  // 裝備一格一樣，裝不滿的是空抽屜
  const n = 5,
    gear = s.fit.gear.filter((k) => !(k === 'lucas' && s.ty === 'ohca')).slice(0, n);
  for (let i = 0; i < n; i++) {
    const x = 1.62 + i * 0.3,
      d = AMBC_GEAR.find((q) => q[0] === gear[i]);
    P.R(x, y + 0.03, 0.28, 0.22, d ? d[2] : '#cbd5e1', 0.02);
    if (d) P.T(d[1], x + 0.14, y + 0.14, d[1].length > 2 ? 6.3 : 7.5, d[3]);
    else P.R(x + 0.09, y + 0.12, 0.1, 0.02, '#94a3b8');
  }
  // 視訊螢幕：線上醫療指導時才亮起小小的白袍醫師
  const doc = ambcDocOn(s);
  P.R(3.14, y - 0.03, 0.52, 0.28, '#1e293b', 0.03);
  P.R(3.17, y, 0.46, 0.22, doc ? '#1f6f78' : '#0b1220');
  if (doc) {
    P.C(3.4, y + 0.2, 0.1, '#f8fafc');
    P.C(3.4, y + 0.09, 0.06, '#3a2a26');
    P.C(3.4, y + 0.1, 0.045, '#f1c8a9');
    P.C(3.59, y + 0.035, 0.018, Math.sin(t * 4) > 0 ? '#ef4444' : '#7f1d1d');
  }
  // 5G 主機：燈號在上傳時快閃
  P.R(3.7, y + 0.02, 0.5, 0.22, '#0f172a', 0.03);
  P.T('5G', 3.87, y + 0.135, 9, '#67e8f9');
  for (let i = 0; i < 3; i++) P.R(4.02 + i * 0.05, y + 0.08, 0.03, 0.09, Math.sin(t * (s.k === 'send' ? 16 : 5) + i * 2) > 0 ? '#22d3ee' : '#164e63'); // prettier-ignore
}

/** 推床：手動擔架只有帆布與細框，電動擔架有液壓底座與電池 @param {any} P @param {AmbcState} s @param {number} x 推床左緣 */
function ambcBedFrame(P, s, x) {
  const B = AMBC_BED;
  P.R(x + 0.03, B.y + 0.05, B.w, B.h, 'rgba(0,0,0,.25)', 0.08);
  if (s.fit.bed === 'std') {
    for (const y of [B.y + 0.03, B.y + B.h - 0.07]) P.R(x - 0.07, y, B.w + 0.14, 0.04, '#94a3b8', 0.02);
    P.R(x, B.y, B.w, B.h, '#ea580c', 0.05);
  } else {
    P.R(x - 0.03, B.y + 0.06, B.w + 0.06, B.h - 0.12, '#334155', 0.05);
    P.R(x, B.y, B.w, B.h, '#f5b301', 0.08);
    P.R(x + B.w - 0.02, B.y + 0.17, 0.1, 0.24, '#1f2937', 0.02);
    P.R(x + B.w + 0.02, B.y + 0.21, 0.03, 0.08, '#4ade80');
  }
  P.R(x + 0.04, B.y + 0.04, B.w - 0.08, B.h - 0.08, '#f8fafc', 0.06);
}

/** 同行親友 @param {any} P @param {AmbcState} s @param {number} x @param {number} y @param {number} a @param {number} step @param {number} t */
function ambcKinMan(P, s, x, y, a, step, t) {
  const { g } = P;
  g.save();
  g.translate(x * AMBC_M, y * AMBC_M);
  g.rotate(a);
  tacCivFig(g, 0.235 * AMBC_M, { seed: s.id + 31, fem: s.kin && s.kin.fem, old: s.kin && s.kin.old, teen: 0, T: t, crouch: step ? 0 : 1, walk: step }); // prettier-ignore
  g.restore();
}

/** 戒護的員警 @param {any} P @param {number} x @param {number} y @param {number} a @param {number} step */
function ambcCopMan(P, x, y, a, step) {
  const { g } = P;
  g.save();
  g.translate(x * AMBC_M, y * AMBC_M);
  g.rotate(a);
  tacRtfOfficer(g, 'patrol', 0.235 * AMBC_M, { step, gun: null });
  g.restore();
}

/** 前座與第三張座椅上的同行者：親友在副駕駛座，講病史時轉過來；員警坐後座 @param {any} P @param {AmbcState} s @param {number} t */
function ambcRiders(P, s, t) {
  // 推床固定好，跟車的人才上車；下車時另外畫（amb-cabin-off.js）
  if (s.k === 'wait' || s.k === 'go' || ambcLeaving(s) || (s.k === 'load' && s.p < 0.55)) return;
  if (s.kin) {
    const say = ambcTalk(s),
      on = !!say && say.who === 'kin',
      at = ambcKinAt(s);
    ambcKinMan(P, s, at[0], at[1], s.kin.back ? Math.PI / 2 : Math.PI - (on ? 0.75 : 0), 0, t);
  }
  if (s.cop) ambcCopMan(P, AMBC_SEAT[2][0], AMBC_SEAT[2][1], Math.PI / 2, 0);
}

/** 同行親友坐在哪裡 @param {AmbcState} s */
const ambcKinAt = (s) => (s.kin && s.kin.back ? AMBC_SEAT[2] : [0.76, 0.63]);
