// 急診大廳：候診、檢傷、急救室、觀察床與護理站，以及床、推床與躺著的病人（右欄急診俯視圖）
'use strict';

/** 躺在這張床的人的編號（決定外觀） @param {{ x: number, y: number }} b */
const hospBedId = (b) => Math.floor(b.x * 7 + b.y * 3);

/** 這張床上的人的編號：知道是哪位病人就用他的編號，走路、躺床與推走時是同一個人 @param {any} b @param {any} on */
const hospBedWho = (b, on) => (on && on.id !== undefined ? on.id : hospBedId(b));

/** 病床（頭朝牆）；有人時躺著病人，旁邊吊點滴 @param {any} G @param {any} b @param {{ c: number, id?: number } | false | undefined} on */
function hospBed(G, b, on) {
  G.R(b.x, b.y, b.w, b.h, '#94a3b8');
  G.R(b.x + 0.12, b.y + 0.12, b.w - 0.24, b.h - 0.24, '#f1f5f9');
  G.R(b.x + 0.3, b.up ? b.y + 0.2 : b.y + b.h - 0.75, b.w - 0.6, 0.55, '#dbe4ee');
  if (!on) return;
  const id = hospBedWho(b, on);
  hospMilKit(G, b, id);
  hospPatient(G, { x: b.x + b.w / 2, y: b.y + b.h / 2, a: b.up ? Math.PI / 2 : -Math.PI / 2 }, !!on.c, id);
  // 點滴架
  const y = b.up ? b.y + 0.35 : b.y + b.h - 0.6;
  G.R(b.x + b.w + 0.08, y, 0.26, 0.26, '#64748b');
  G.R(b.x + b.w + 0.12, y + 0.04, 0.18, 0.18, on.c ? '#fca5a5' : '#e0f2fe');
}

/** 推床或醫院的床（a 為腳的方向） @param {any} G @param {{ x: number, y: number, a: number, pat: any }} s @param {boolean} crit @param {string} [body] 床架顏色 @param {number} [id] 病人的編號 */
function hospCot(G, s, crit, body = '#64748b', id = 0) {
  const g = G.g;
  G.at(s.x, s.y, s.a, 1, () => {
    g.fillStyle = body;
    g.fillRect(-1.05, -0.4, 2.1, 0.8);
    g.fillStyle = s.pat ? '#f8fafc' : '#cbd5e1';
    g.fillRect(-0.95, -0.32, 1.9, 0.64);
  });
  if (s.pat) hospPatient(G, s, crit, id, 1);
}

const HOSP_PT_GOWN = ['#b4cee6', '#cddcc2', '#dfcbdd', '#e4d8b6'];

/**
 * 躺著的病人（a 為腳的方向）：外觀由編號決定；床上的人換了病人服，剛送來的還穿自己的衣服。危急的戴氧氣面罩
 * 到院前心跳停止的敞開上衣、貼去顫貼片；上了長背板或 SKED 的，換到病床上之前都還包著；做心電圖時男性敞開上衣，女性由領口拉線
 * @param {any} G @param {{ x: number, y: number, a: number, ecg?: number }} s @param {boolean} crit @param {number} [id] @param {number} [own] 1 為穿自己的衣服
 */
function hospPatient(G, s, crit, id = 0, own = 0) {
  const g = G.g,
    k = civLook(id + G.st.sd * 13, hospBedLook(G.st, id)),
    n = Math.floor(hsh(id + 1, 95) * 12),
    L = 6.8,
    pt = id ? (S.hospPt || []).find((/** @type {any} */ p) => p.n === id) : null,
    arrest = !!pt && crit && (pt.d === 'ohca' || pt.d === 'rosc'),
    pack = own && pt ? pt.pk : '';
  G.at(s.x, s.y, s.a + Math.PI, 0.15, () => {
    const R = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ c) => { g.fillStyle = c; g.fillRect(x * L, y * L, w * L, h * L); }; // prettier-ignore
    if (pack) tacPackUnder(g, L, pack);
    civLie(g, L, k, {
      lie: !crit && !pack && !s.ecg && n < 3 ? 'side' : 'supine',
      chest: arrest || (s.ecg && !k.fem) ? 1 : 0,
      pale: crit ? 1 : 0,
      br: Math.sin(G.t * (crit ? 3.2 : 1.7) + id) * 0.012,
      // 官兵在床上穿軍綠或深藍的內衣
      gown: own ? undefined : k.mil ? k.mil.tee : HOSP_PT_GOWN[k.sd % HOSP_PT_GOWN.length],
      blanket: pack ? undefined : crit ? '#f3b4ae' : G.st.sheet,
      fold: crit ? -0.16 : [0.02, 0.1, -0.08][n % 3],
      cast: !crit && n === 7 ? 1 : 0,
    });
    if (pack) tacPackOver(g, L, pack, arrest);
    if (arrest) civPads(g, L, k, [-0.1, -0.5]);
    if (crit) {
      if (!arrest) {
        // 監視器的導線由領口拉出來
        g.strokeStyle = '#64748b';
        g.lineWidth = L * 0.025;
        g.beginPath();
        g.moveTo(L * 0.42, -L * 0.08);
        g.quadraticCurveTo(L * 0.3, -L * 0.5, -L * 0.1, -L * 0.5);
        g.stroke();
      }
      g.fillStyle = 'rgba(186,230,253,.92)';
      g.beginPath();
      g.ellipse(L * 0.55, 0, L * 0.1, L * 0.1, 0, 0, TAU);
      g.fill();
      return;
    }
    if (pack) return;
    if (n === 8 || n === 9) R(0.7, -0.17, 0.08, 0.34, '#f8fafc'); // 頭上包紗布
    if (n === 4 || n === 5) R(0.545, -0.16, 0.03, 0.32, '#7dd3fc'); // 鼻導管
    if (n === 10) R(0.02, 0.0, 0.16, 0.1, '#0f172a'); // 拿著手機
    // 手背的點滴貼布
    if (!own && n > 2) R(-0.18, -0.38, 0.08, 0.07, '#fefce8');
  });
}

/** 病床邊的東西：官兵的軍靴與小帽、榮民的帽子與拐杖 @param {any} G @param {any} b @param {number} id */
function hospMilKit(G, b, id) {
  const p = hospBedLook(G.st, id),
    m = CIV_MIL[p.mil];
  if (p.vet) {
    G.R(b.x - 0.24, b.y + 0.7, 0.07, 1.3, '#78350f');
    G.R(b.x - 0.3, b.up ? b.y + 0.3 : b.y + b.h - 0.6, 0.26, 0.26, CIV_VET.cap);
  }
  if (!m) return;
  const y = b.up ? b.y + b.h - 0.55 : b.y + 0.15;
  G.R(b.x - 0.27, y, 0.2, 0.42, '#14110f');
  G.R(b.x - 0.27, b.up ? y - 0.36 : y + 0.52, 0.22, 0.26, m.cap);
}

/** 護理站：左端是簽紀錄表的位置；各院樣式不同 @param {any} G @param {any} Q */
function hospNurseDesk(G, Q) {
  const { x, y, w, h } = Q.st,
    c = G.st.wood,
    k = G.st.desk;
  G.R(x, y, w, h, 'rgba(255,255,255,.28)');
  G.R(x, y, w, 0.7, c);
  if (k !== 'bar') {
    G.R(x, y, 0.7, h, c);
    G.R(x + w - 0.7, y, 0.7, h, c);
  }
  if (k === 'island') G.R(x, y + h - 0.45, w, 0.45, c);
  if (k === 'bar') {
    // 後方藥櫃與病歷架
    G.R(x + 0.4, y + h - 0.5, w - 0.8, 0.5, '#94a3b8');
    for (let i = 0; i < 7; i++) G.R(x + 0.7 + i * 0.76, y + h - 0.42, 0.56, 0.32, ['#e2e8f0', '#fca5a5', '#93c5fd'][i % 3]); // prettier-ignore
  }
  G.R(x + 0.7, y + 0.1, 0.7, 0.5, '#fafaf5');
  for (let i = 0; i < 3; i++) {
    const cx = x + 2.2 + i * 1.7;
    G.R(cx - 0.5, y + 0.1, 1, 0.45, '#1f2937');
    G.R(cx - 0.4, y + 0.16, 0.8, 0.14, '#7dd3fc');
    if (i < 2 || k === 'island') G.staff(cx, y + 1.3, -Math.PI / 2, i > 1 ? 'doc' : 'nurse', i + 4, { pose: 'hands' });
  }
  G.T('護理站', x + w / 2, k === 'u' ? y + h - 0.2 : y - 0.55, 0.9, '#334155');
}

/** 留觀床的床邊：小櫃子；有些床有家屬坐著陪 @param {any} G @param {any} b @param {any} on 床上的人 */
function hospObsSide(G, b, on) {
  const y = b.up ? b.y + 0.9 : b.y + 1;
  G.R(b.x + b.w + 0.06, y, 0.34, 0.5, '#c9b18c');
  const n = Math.floor(b.x * 5 + b.y * 3),
    k = on && hospKinAt(b);
  if (!k) return;
  // 官兵住院：陪在旁邊的常是衛勤兵
  const m = hospMedicBy(G.st, hospBedWho(b, on));
  if (m) G.civ(k[0], k[1], Math.PI, n + 40, { mil: m, medic: 1, cap: 0, arms: 'hands' });
  else G.civ(k[0], k[1], Math.PI, n + 40, { crouch: 1, arms: ['lap', 'phone', 'hands'][n % 3], prop: n % 3 === 1 ? 'phone' : '', cap: n % 2 }); // prettier-ignore
}

/** 陪這一床病人的衛勤兵是哪個軍種；沒有回傳空字串 @param {HospStyle} st @param {number} id 病人的編號 */
const hospMedicBy = (st, id) => (hsh(id, 89) < 0.6 ? hospBedLook(st, id).mil : '');

/** 病房門口牆：靠走道那一側留門 @param {any} G @param {number} x @param {number} y @param {number} w @param {number} gap 門寬（靠右） */
const hospDoorWall = (G, x, y, w, gap) => G.R(x, y, w - gap, 0.2, G.st.wall);

/** 清創室：處置床、縫合推車與洗手槽 @param {any} G @param {any} Q */
function hospAuxRoom(G, Q) {
  const { x, w } = Q.aux,
    y = Q.yB;
  G.R(x, y, w, Q.rh, '#e4ebe6');
  G.R(x, y, 0.2, Q.rh, G.st.wall);
  hospDoorWall(G, x, y + Q.rh, w, 1.6);
  G.R(x + 0.5, y + 0.3, 1.6, 0.6, '#94a3b8');
  G.R(x + 0.8, y + 0.4, 0.9, 0.35, '#e0f2fe');
  G.R(x + w - 1.2, y + 0.4, 0.8, 1.3, '#cbd5e1');
  G.R(x + w - 1.1, y + 0.5, 0.6, 0.3, '#f8fafc');
  hospCot(G, { x: x + w * 0.5, y: y + 2.4, a: 0, pat: 0 }, false, '#7fa8bd');
  G.staff(x + w * 0.5, y + 1.4, Math.PI / 2, 'nurse', 9, { pose: 'hands' });
  G.T(Q.psy ? '治療室' : '清創室', x + w / 2, y - 0.55, 0.9, '#475569');
}

/** 急救室（精神專科為保護室）：左側留給救護推床，右牆是落地式超音波、電擊器急救車、監視器與呼吸器 @param {any} G @param {any} Q @param {Map<any, { c: number, id?: number } | false>} occ @param {number} t */
function hospResus(G, Q, occ, t) {
  const y = Q.yB,
    n = Q.psy ? '保護室' : '急救室';
  Q.resus.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
    const x = b.x - 1.3,
      on = !!occ.get(b);
    G.R(x, y, Q.rw, Q.rh, Q.psy ? '#e6dff0' : '#f3dcd9');
    G.R(x, y, 0.2, Q.rh, G.st.wall);
    G.R(x + 3.4, y, Q.rw - 3.4, 0.2, G.st.wall);
    G.R(x, y + Q.rh, Q.rw, 0.2, G.st.wall);
    G.T(n, x + Q.rw / 2 + 0.2, y - 0.55, 0.9, '#a03a33');
    if (Q.psy) {
      // 保護室：軟墊牆、固定床，沒有會傷人的東西，門邊有觀察窗
      G.R(x + 0.2, y + Q.rh - 0.35, Q.rw - 0.2, 0.35, '#cfc3e0');
      G.R(x + Q.rw - 0.35, y + 0.2, 0.35, Q.rh - 0.2, '#cfc3e0');
      G.R(x + 3.8, y - 0.02, 1, 0.24, '#bae6fd');
      hospBed(G, b, occ.get(b));
      if (on) G.staff(x + 3.9, y + 1, Math.PI * 0.75, 'nurse', i + 3, { clip: 1 });
      return;
    }
    // 床正上方的手術燈光圈
    if (on) G.R(b.x - 0.2, b.y - 0.1, b.w + 0.4, b.h + 0.2, 'rgba(254,249,195,.55)');
    hospBed(G, b, occ.get(b));
    // 還沒恢復心跳的：醫護在床邊接手壓胸，輪流換手
    const who = occ.get(b),
      pt = who && who.c ? (S.hospPt || []).find((/** @type {any} */ p) => p.n === who.id) : null;
    if (pt && pt.d === 'ohca') G.staff(b.x - 0.35, b.y + b.h * (b.up ? 0.42 : 0.58), 0, Math.floor(t / 20) % 2 ? 'nurse' : 'scrub', i + 5, { pose: 'aid' }); // prettier-ignore
    hospEcho(G, x + 4.35, y + 0.4, on, t);
    hospDefib(G, x + 4.35, y + 1.6, on, t);
    hospMonitor(G, x + 4.5, y + 2.75, on, t, 1);
    hospVent(G, x + 4.4, y + 3.7, on, t);
    // 牆上氧氣與抽吸
    G.R(x + 1.5, y + Q.rh - 0.28, 1.4, 0.2, '#94a3b8');
    G.R(x + 1.7, y + Q.rh - 0.32, 0.22, 0.28, '#22c55e');
    G.R(x + 2.3, y + Q.rh - 0.32, 0.22, 0.28, '#facc15');
    if (!on) return;
    // 急救中：床的兩側都有人
    const sway = Math.sin(t * 5 + i) * 0.08;
    G.staff(x + 3.6, y + 2 + sway, Math.PI, 'scrub', i + 2, { pose: 'aid' });
    G.staff(x + 3.6, y + 3.3, Math.PI, 'doc', i + 5, {});
    G.staff(x + 0.8, y + 2.8 - sway, 0, 'nurse', i * 3 + 3, { pose: 'hands' });
  });
}

/** 各分區的地色與字色，依分區編號（0 內科、1 外科、2 起留觀） */
const HOSP_ZONE_COL = [['#2b5c8a', 'rgba(43,92,138,.07)'], ['#9a5b1f', 'rgba(200,120,40,.10)'], ['#2f7a5b', 'rgba(47,122,91,.12)'], ['#7a4a9a', 'rgba(122,74,154,.10)']]; // prettier-ignore

/** 各排病床、隔簾、走道與分區標示；沒有床的位置停推車 @param {any} G @param {any} L @param {any} Q @param {Map<any, { c: number, id?: number } | false>} occ */
function hospBeds(G, L, Q, occ) {
  const x0 = L.hall.x;
  Q.rows.forEach((/** @type {any} */ v) => {
    G.R(x0, v.ay - 0.9, L.iw, 1.8, G.st.aisle);
    if (v.up) G.R(x0, v.y - 0.35, L.iw, 0.2, G.st.wall);
  });
  // 地板全鋪完才寫分區名稱，免得被對面那排的走道蓋掉
  Q.rows.forEach((/** @type {any} */ v, /** @type {number} */ r) => {
    // 第一排被護理站隔開：標示放在床比較多的那一側，不跟護理站的字疊在一起
    const side = G.st.st >= 3;
    const row = Q.beds.filter((/** @type {any} */ b) => b.y === v.y && (r || b.x < Q.st.x === side));
    for (const v2 of Q.zones) {
      const col = HOSP_ZONE_COL[v2.z],
        bs = row.filter((/** @type {any} */ b) => b.z === v2.z);
      if (!bs.length) continue;
      // 兩排共用一條走道時，標示分別靠近自己那一排
      G.T(v2.n, (bs[0].x + bs[bs.length - 1].x) / 2 + 0.75, v.ay + (r ? (v.up ? -0.55 : 0.55) : 0), 0.9, col[0]);
    }
  });
  for (const b of Q.beds) {
    G.R(b.x - 0.36, b.y - 0.15, 2.33, b.h + 0.3, HOSP_ZONE_COL[b.z][1]);
    G.R(b.x - 0.42, b.y, 0.12, b.h, G.st.cur);
    hospBed(G, b, occ.get(b));
    if (b.z > 1) hospObsSide(G, b, occ.get(b));
  }
  Q.carts.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
    const k = i % 3;
    G.R(b.x + 0.3, b.y + 0.5, 0.95, 1.4, ['#94a3b8', '#b45309', '#64748b'][k]);
    for (let j = 0; j < 3; j++) G.R(b.x + 0.4, b.y + 0.6 + j * 0.42, 0.75, 0.3, ['#f8fafc', '#fde68a', '#bae6fd'][k]);
  });
}

/** 急診：候診、檢傷、急救室、病床與護理站 @param {any} G @param {any} L @param {any} E @param {any} Q @param {Map<any, { c: number, id?: number } | false>} occ 各床是誰 @param {number} t */
function hospHall(G, L, E, Q, occ, t) {
  const h = L.hall,
    { wall, floor, aisle } = G.st;
  G.R(h.x - 0.35, h.y - 0.35, h.w + 0.7, h.h + 0.7, wall);
  G.R(h.x, h.y, h.w, h.h, floor);
  G.R(h.x, L.walk - 1, h.w, 2, aisle);
  G.R(L.ex - 0.8, L.walk - 1, 1.65, h.y + h.h - L.walk + 1, aisle);
  hospLift(G, L);
  hospHallDeco(G, L, Q);
  // 自動門（精神專科是鐵門，見 hospPsyGate）
  if (!Q.psy) G.R(L.door - 1.6, h.y - 0.4, 3.2, 0.5, '#7dd3fc');
  // 候診區（精神專科的門禁比較寬，少一排椅子）
  const nc = Q.psy ? 2 : 3;
  for (let i = 0; i < nc * 3; i++) {
    const x = h.x + 3.2 + (i % nc),
      y = h.y + 0.5 + Math.floor(i / nc) * 1.4;
    G.R(x, y, 0.72, 0.7, G.st.seat);
    if (hsh(i * 7 + E.edBeds, 17) < E.edPct / 110) {
      const n = i * 5 + E.idx * 11,
        q = Math.floor(hsh(n, 96) * 8);
      G.civ(x + 0.36, y + 0.4, Math.PI / 2, n, { crouch: 1, kid: q === 7, sick: ['mask', 'sling', 'head'][q] || '', arms: ['lap', 'lap', 'headhold', 'belly', 'phone', 'phone', 'lap', 'lap'][q], prop: q === 4 || q === 5 ? 'phone' : '' }); // prettier-ignore
    }
  }
  // 檢傷站
  const dk = Q.desk;
  G.R(dk.x, dk.y, 2.4, 0.9, '#e9a13b');
  G.R(dk.x + 0.6, dk.y + 0.2, 0.7, 0.45, '#1f2937');
  G.staff(dk.x + 1.2, dk.y - 0.6, Math.PI / 2, 'nurse', E.edBeds, { pose: 'hands' });
  // 檢傷用的生理監視器與心電圖機
  hospMonitor(G, dk.x - 0.75, dk.y - 0.05, true, t, 0);
  if (!Q.psy) hospEcgCart(G, dk.x - 0.85, dk.y + 1.15);
  G.T('檢傷', dk.x + 1.2, dk.y - 1.45, 0.9, '#8a5a12');
  hospResus(G, Q, occ, t);
  if (Q.aux) hospAuxRoom(G, Q);
  hospBeds(G, L, Q, occ);
  hospNurseDesk(G, Q);
}
