// 醫院俯視圖的人：醫護（花上衣／深藍刷手服／白袍／手術室深綠）、穿裝備的救護組員，以及傳送員、保全
// 畫法與戰術畫面、分隊畫面同一套（tacPArms、tacPTorso、tacMan），只讀狀態不寫
'use strict';

/** 花上衣的底色與花色 @type {ReadonlyArray<readonly [string, string, string]>} */
const HOSP_FLORAL = [
  ['#f3b8cb', '#d9467a', '#fff7ed'],
  ['#b9dcf2', '#f472b6', '#fef08a'],
  ['#cdeac0', '#fb923c', '#f8fafc'],
  ['#dccbf3', '#7c3aed', '#fde68a'],
  ['#fbe3a6', '#ef4444', '#34d399'],
  ['#f1f5f9', '#3b82f6', '#f472b6'],
];
const HOSP_OR_GREEN = '#17573c';
/** 各職務的女性比例：護理師多半是女生，醫師一半一半 @type {Record<string, number>} */
const HOSP_FEM = {
  nurse: 0.88,
  sn: 0.9,
  doc: 0.5,
  scrub: 0.5,
  or: 0.55,
  tech: 0.55,
  porter: 0.3,
  emt: 0.35,
  guard: 0.15,
};
/** 上班的髮型：頭髮多半綁起來或夾起來 */
const HOSP_HS_F = ['bun', 'pony', 'high', 'clip', 'braid', 'half', 'bob', 'bangs', 'pixie', 'twin', 'bun', 'pony'];

/** 院內人員的外觀：同一個位置各院是不同的人；軍醫院少數人穿軍服上班 @param {string} role @param {number} id @param {HospStyle} st */
function hospStaffLook(role, id, st) {
  const n = id * 7 + st.sd * 31 + role.length * 3,
    h = (/** @type {number} */ k) => hsh(n + 1, 200 + k),
    fem = h(1) < (HOSP_FEM[role] || 0.5),
    duty = st.mil && role !== 'guard' && role !== 'or' && role !== 'sn' && role !== 'emt' && h(2) < 0.12;
  return {
    ...civLook(n, { fem, old: 0, teen: 0, hs: fem ? HOSP_HS_F[Math.floor(h(3) * HOSP_HS_F.length)] : ['short', 'part', 'crop', 'mop', 'balding'][Math.floor(h(3) * 4.6)] }), // prettier-ignore
    duty: duty ? CIV_MIL[st.mil] : null,
    // 少數護理師戴花布帽
    hat: role === 'nurse' && h(4) < 0.1,
  };
}

/** 護理師穿哪一款花上衣（多數醫院約三分之二），其餘穿刷手服回傳 null @param {number} id @param {HospStyle} st */
const hospFloral = (id, st) => ((id % 3 !== 1) !== !!st.few ? HOSP_FLORAL[st.fl[id % st.fl.length]] : null);

/**
 * 一位院內人員（面向 +x，原點在身體中心）
 * @param {CanvasRenderingContext2D} g @param {number} r @param {string} role nurse 護理師、doc 醫師（白袍）、scrub 醫師（深藍刷手服）、or 手術室、guard 保全、tech 放射師與行政、porter 傳送員、sn 護理實習生（全白）、emt 救護實習生（淡藍刷手服）
 * @param {number} id 決定花色與髮型 @param {{ step?: number, pose?: string, t?: number, clip?: number, dc?: number, tel?: number, st?: HospStyle }} o dc 為 Doctor Car 背心、st 為醫院的制服
 */
function hospStaffBody(g, r, role, id, o) {
  const st = o.st || HOSP_STYLE_BASE,
    look = hospStaffLook(role, id, st),
    mil = look.duty,
    fl = role === 'nurse' && !mil ? hospFloral(id + st.sd, st) : null;
  if (look.fem) r *= 0.95;
  const top =
    mil && role !== 'doc'
      ? mil.pal[0]
      : fl
        ? fl[0]
        : {
            doc: '#f8fafc',
            or: HOSP_OR_GREEN,
            guard: '#27364f',
            tech: '#7c9ab5',
            sn: '#ffffff',
            emt: '#a9d3f0',
            porter: st.porter,
          }[role] || st.scrub;
  const step = o.step || 0;
  tacPShadow(g, r);
  tacPFeet(g, r, step, role === 'guard' ? '#111827' : '#f1f5f9', null);
  const pose = o.clip ? 'hands' : o.pose || '';
  // 短袖：手臂露膚色；白袍與手術衣是長袖
  const long = role === 'doc' || role === 'or' || role === 'guard' || !!mil;
  tacPArms(g, r, pose, step, long ? top : look.skin, role === 'or' ? '#d8e7ee' : look.skin, 0.32, o.t);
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
      // 白袍敞開，裡面是刷手服
      g.fillStyle = st.scrub;
      g.fillRect(r * 0.25, -r * 0.24, r * 0.7, r * 0.48);
      if (mil) tacPCamo(g, r * 0.25, -r * 0.24, r * 0.7, r * 0.48, mil.pal, r * 0.2);
    } else if (mil) {
      tacPCamo(g, -r, -r * 1.2, r * 2, r * 2.4, mil.pal, r * 0.28);
    } else if (role === 'guard') {
      g.fillStyle = '#facc15';
      g.fillRect(-r * 0.4, -r * 1.2, r * 0.16, r * 2.4);
    }
    if (role === 'sn' || role === 'emt') {
      // 實習生：領口與識別證
      g.fillStyle = role === 'sn' ? '#93c5fd' : '#1d4ed8';
      g.fillRect(r * 0.3, -r * 0.34, r * 0.12, r * 0.68);
      g.fillStyle = '#facc15';
      g.fillRect(r * 0.42, r * 0.3, r * 0.2, r * 0.26);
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
  // 頭：手術帽、保全帽、花布帽或各種髮型；軍服上臂有紅十字臂章
  if (mil && role !== 'doc') civBand(g, r, r * 0.08, -r * 0.92);
  const cap = role === 'or' ? '#2b7a55' : role === 'guard' ? '#0f172a' : look.hat ? HOSP_FLORAL[id % HOSP_FLORAL.length][0] : ''; // prettier-ignore
  civHead(g, r, look, 0);
  if (cap) {
    g.fillStyle = cap;
    g.beginPath();
    g.ellipse(-r * 0.05, 0, r * 0.5, r * 0.52, 0, 0, TAU);
    g.fill();
    if (look.hat)
      for (let i = 0; i < 7; i++) {
        g.fillStyle = HOSP_FLORAL[id % HOSP_FLORAL.length][1 + (i % 2)];
        g.beginPath();
        g.arc(r * (-0.05 + Math.cos(i * 0.9) * 0.3 * (i ? 1 : 0)), r * Math.sin(i * 0.9) * 0.3, r * 0.09, 0, TAU);
        g.fill();
      }
  }
  if (o.tel) {
    // 話筒貼在耳邊
    g.fillStyle = '#111827';
    g.fillRect(-r * 0.1, r * 0.42, r * 0.62, r * 0.24);
  }
  if (role === 'or' || role === 'guard') {
    g.fillStyle = role === 'or' ? '#a7d3e8' : '#1e293b';
    g.beginPath();
    g.ellipse(r * 0.44, 0, r * 0.16, r * 0.32, 0, 0, TAU);
    g.fill();
  }
}

/** 走路的步伐 @param {number} t @param {number} [ph] */
const hospStep = (t, ph = 0) => Math.sin(t * 7 + ph);

/** 救護組員的外觀：與災害現場同一套，跟著全市救護裝備升級 @param {any} G @param {any} u @param {{ x: number, y: number, a: number, clip?: number, aid?: number }} q @param {number} i 第幾位 @param {boolean} mv @param {boolean} push 推著床 */
function hospEmsMan(G, u, q, i, mv, push) {
  G.fig(q.x, q.y, q.a, (/** @type {any} */ g, /** @type {number} */ r, /** @type {number} */ t) => {
    tacManBody(g, r, '#f3c43b', {
      role: 'ems',
      emsR: (u.als || u.mode === 'ALS') && i === 0 ? 'als' : '',
      kit: push || i ? undefined : 0,
      step: mv ? hospStep(t, i * 1.6) : 0,
      pose: q.aid ? 'aid' : q.clip || (push && !i) ? 'hands' : '',
      t,
    });
    if (!q.clip) return;
    g.fillStyle = '#f8fafc';
    g.fillRect(r * 0.75, -r * 0.4, r * 0.62, r * 0.8);
  });
}

/** 換上救助服與救助盔的醫護：與救助隊員同一套畫法，跟著全市救助裝備升級 @param {any} G @param {number} x @param {number} y @param {number} a @param {{ step?: number, pose?: string }} o */
function hospRescMan(G, x, y, a, o) {
  G.fig(x, y, a, (/** @type {any} */ g, /** @type {number} */ r, /** @type {number} */ t) =>
    tacManBody(g, r, '#f3c43b', { role: 'rescue', step: o.step || 0, pose: o.pose || '', t }),
  );
}
