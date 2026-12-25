// 戰術指揮：救護組兩人暫時拆開（精神急症以外的所有案件；精神急症見 scenarios/tac-psych-mate.js）
// 一人留在傷患旁邊醫療處置，另一人照顧附近的另一處傷患、到傷患集結處顧等車的人，或帶能走的人出去
// 搬運要兩人到齊，會自動會合；路上有煙熱就各自撤到屋外會合。這裡不用 rng()，傷患移交沿用 tacPatient
'use strict';
/** 走一格的秒數、帶著人走的倍率；最遠走幾格；叫回來之後多久不再自動派；最多等多久（秒） */
const EMT_CELL = 1.8,
  EMT_LEAD = 1.3,
  EMT_FAR = 6,
  EMT_NO = 30;
/** 只有一個人處置時的效果；集結處有一個人照顧時的惡化倍率 */
const EMT_SOLO = 0.7,
  EMT_CCP = 0.6;

/** 小組正帶著的人數，包含拆開的那個人帶著的 @param {any} q */
const tacSqCarry = (q) => (q.carry || 0) + (q.bCarry ? q.bCarry.length : 0) + ((q.mate && q.mate.carry) || 0);
/** 這一處只有一個人在處置 @param {any} x */
const tacCareSolo = (x) => x.careS > S.t;
/** 有人在集結處照顧等車的傷患 @param {any} B */
const tacEmsMateCcp = (B) => B.sq.some((q) => q.mate && q.mate.k === 'ccp' && q.mate.ph === 'work');

/** 這一組能不能拆開：正在傷患旁邊做醫療處置，人數夠，不在 RTF 護衛下 @param {any} B @param {any} q */
function tacEmsMateOk(B, q) {
  return (
    !B.psych && q.ty === 'ems' && q.n >= 2 && !q.down && !q.tri && !q.civv && !q.rtfLock && !q.carry &&
    !(B.rtf && !B.rtf.cleared) && q.task === 'care' && tacIn(q) && q.f === q.tf && q.c === q.tc && !q.mt
  ); // prettier-ignore
}
/** 走到某一格（f 為 -1 表示屋外）的路線，含起點；太遠或要經過不安全的地方回傳 null */
function tacEmsMatePath(B, f0, c0, f, c) {
  if (f0 === f && c0 === c) return [[f0, c0]];
  const p = tacPath(B, f0, c0, f, c, true);
  if (!p.length || p.length > EMT_FAR) return null;
  return p.every((o) => o[0] < 0 || tacEmsSafe(tacCel(B, o[0], o[1]))) ? [[f0, c0]].concat(p) : null;
}
/** 這一格裡能自己走、可以由一個人帶出去的人數 @param {any} x */
const tacEmsMateWalkN = (x) =>
  x.ledge || x.hypo || x.doa || x.rub || !((x.vh === undefined ? 1 : x.vh) >= 0.55)
    ? 0
    : Math.max(0, tacPinFree(x) - (x.bedv || 0) - (x.lbv || 0));

/**
 * 另一個人現在可以做的事：k care 照顧另一處、ccp 到集結處、walk 帶人出去；由急到緩
 * @param {any} B @param {any} q @returns {{ k: string, f: number, c: number, p: any[], n: string }[]}
 */
function tacEmsMateJobs(B, q) {
  if (!tacEmsMateOk(B, q)) return [];
  /** @type {any[]} */
  const care = [],
    walk = [],
    out = tacEmsMatePath(B, q.f, q.c, -1, 0);
  for (const x of B.cells) {
    if (!(x.vic > 0) || x.f !== q.f || !tacEmsSafe(x) || !(B.out || tacTriKnown(x))) continue;
    const here = x.c === q.c;
    if (!here && tacCared(x)) continue;
    const p = tacEmsMatePath(B, q.f, q.c, x.f, x.c);
    if (!p || (!here && (tacCan(B, q, 'care', x.f, x.c) || tacRefuse(B, q, 'care', x.f, x.c)))) continue;
    const vh = x.vh === undefined ? 0.75 : x.vh,
      nm = tacNm(B, x.f, x.c);
    if (!here && (x.pin > 0 || vh < 0.8))
      care.push({ k: 'care', f: x.f, c: x.c, p, n: '一人照顧' + nm, v: vh + p.length * 0.03 });
    if (tacEmsMateWalkN(x) && tacEmsMatePath(B, x.f, x.c, -1, 0))
      walk.push({ k: 'walk', f: x.f, c: x.c, p, n: '一人帶' + nm + '能走的人出去', v: p.length });
  }
  const by = (/** @type {any} */ a, /** @type {any} */ b) => a.v - b.v;
  const ccp = out && !B.st.treat && B.pts.some((p) => p.sev !== 'green') && !tacEmsMateCcp(B);
  return care
    .sort(by)
    .concat(ccp ? [{ k: 'ccp', f: -1, c: 0, p: out, n: '一人到集結處顧傷患' }] : [])
    .concat(walk.sort(by));
}
/** 派一個人過去 @param {any} inc @param {any} q @param {any} j */
function tacEmsMateGo(inc, q, j) {
  q.mate = { k: j.k, f: j.f, c: j.c, p: j.p, i: 0, mt: 0, ph: 'go', carry: 0 };
  radio(inc, q.cs, '兩人先分開，一人留在這裡處置，' + j.n + '。');
}
/**
 * 同一處有好幾個人、其中有人能走：不必兩人都陪他出去，一人帶他走、一人留下處置其他人。
 * 能走的都帶完後，兩人再一起搬剩下的 @param {any} inc @param {any} B @param {any} q @param {any} x @returns {boolean} 有沒有拆開
 */
function tacEmsMateSplit(inc, B, q, x) {
  if (q.ty !== 'ems' || B.psych || q.mateNo > S.t || !(x.vic > 1)) return false;
  const k = q.task;
  q.task = 'care';
  const j = tacEmsMateJobs(B, q).find((o) => o.k === 'walk' && o.c === q.c);
  if (!j) {
    q.task = k;
    return false;
  }
  q.mateSr = 1;
  tacEmsMateGo(inc, q, j);
  return true;
}
/** 叫回來：沿原路走回去 @param {any} q */
function tacEmsMateBack(q) {
  const m = q.mate;
  if (!m || m.ph === 'back' || m.ph === 'exit') return;
  if (m.carry) return; // 帶著人就先送出去
  if (m.i < m.p.length - 1 && m.mt > 0) {
    // 走到一半：直接從兩格中間折返
    m.i++;
    m.mt = Math.max(0, EMT_CELL - m.mt);
  }
  m.ph = 'back';
}
/** 回不去或整組要撤：自己走到屋外，和另一人在外面會合 @param {any} B @param {any} q */
function tacEmsMateExit(B, q) {
  const m = q.mate,
    a = m.p[m.i];
  if (m.ph === 'exit') return;
  m.ph = 'exit';
  m.mt = 0;
  m.p = a[0] < 0 ? [a] : [a].concat(tacPath(B, a[0], a[1], -1, 0, true));
  m.i = 0;
}
/** 帶著的人送到屋外：移交集結處 @param {any} inc @param {any} B @param {any} q */
function tacEmsMateDrop(inc, B, q) {
  const m = q.mate;
  if (!m.carry) return;
  m.carry = 0;
  tacPatient(inc, B, m.cvh, q.cs, m.cvc, { walk: 1 });
}
/** 沿路線走；走到底回傳 true @param {any} m @param {number} dir @param {number} dt */
function tacEmsMateWalk(m, dir, dt) {
  const end = dir > 0 ? m.p.length - 1 : 0;
  if (m.i === end) return true;
  m.mt += dt / (m.carry ? EMT_LEAD : 1);
  if (m.mt < EMT_CELL) return false;
  m.mt = 0;
  m.i += dir;
  return m.i === end;
}
/** 到點之後做事；做完回傳 true @param {any} inc @param {any} B @param {any} q */
function tacEmsMateWork(inc, B, q) {
  const m = q.mate;
  if (m.k === 'ccp') return !B.pts.length || !!B.st.treat;
  const x = tacCel(B, m.f, m.c);
  if (m.k === 'care') {
    // 別組來接手就回去
    if (!(x.vic > 0) || B.sq.some((y) => y !== q && y.task === 'care' && y.f === x.f && y.c === x.c && !y.down))
      return true;
    x.careT = x.careS = S.t + 1.5;
    x.careM = 0;
    return false;
  }
  const out = tacEmsMateWalkN(x) && tacEmsMatePath(B, x.f, x.c, -1, 0);
  if (!out) return true;
  x.vic--;
  m.carry = 1;
  m.cvh = x.vh === undefined ? 0.8 : x.vh;
  m.cvc = x.vcz || 0;
  m.p = m.p.concat(out.slice(1));
  m.ph = 'lead';
  return false;
}
/** 每幀：派人、移動、做事、會合 @param {any} inc @param {any} B @param {number} dt */
function tacEmsMateStep(inc, B, dt) {
  if (B.psych) return;
  B.emtT = (B.emtT || 0) - dt;
  const scan = B.emtT <= 0;
  if (scan) B.emtT = 1; // 要算路線，每秒檢查一次就好
  for (const q of B.sq) {
    const m = q.mate;
    if (!m) {
      if (q.mateSr && q.task !== 'care') q.mateSr = 0;
      if (!scan || q.ty !== 'ems' || (q.mateNo > S.t && !q.mateSr)) continue;
      const j = q.mateNo > S.t ? null : tacEmsMateJobs(B, q).find((o) => !q.mateSr || (o.k === 'walk' && o.c === q.c));
      if (j) tacEmsMateGo(inc, q, j);
      else if (q.mateSr) {
        q.mateSr = 0;
        q.task = 'search';
      }
      continue;
    }
    if (q.n < 3 && tacIn(q) && q.task === 'care') tacCel(B, q.f, q.c).careS = S.t + 1.5;
    if (q.down || q.task === 'exit' || !tacIn(q)) tacEmsMateExit(B, q);
    else if (q.task !== 'care' || q.f !== q.tf || q.c !== q.tc) tacEmsMateBack(q);
    const at = m.p[m.i],
      nx = m.p[m.i + (m.ph === 'back' ? -1 : 1)],
      bad = (/** @type {any} */ o) => !!o && o[0] >= 0 && !tacEmsSafe(tacCel(B, o[0], o[1]));
    if (m.ph !== 'exit' && (bad(at) || (m.ph !== 'work' && bad(nx)))) {
      if (m.ph === 'go' && !bad(at)) tacEmsMateBack(q);
      else {
        tacEmsMateExit(B, q);
        radio(inc, q.cs, '路上有煙熱，兩人各自撤到屋外會合。');
        if (q.task !== 'exit' && !q.down) tacOrderKeep(inc, q);
      }
    }
    if (m.ph === 'go') {
      if (tacEmsMateWalk(m, 1, dt)) m.ph = 'work';
    } else if (m.ph === 'work') {
      if (tacEmsMateWork(inc, B, q)) tacEmsMateBack(q);
    } else if (m.ph === 'lead') {
      if (tacEmsMateWalk(m, 1, dt)) {
        tacEmsMateDrop(inc, B, q);
        tacEmsMateBack(q);
      }
    } else if (m.ph === 'back') {
      if (tacEmsMateWalk(m, -1, dt)) q.mate = null;
    } else if (tacEmsMateWalk(m, 1, dt)) {
      tacEmsMateDrop(inc, B, q);
      if (!tacIn(q)) q.mate = null;
    }
  }
}
/** 整組改為撤出，不改變是玩家還是 SOP 在指揮 @param {any} inc @param {any} q */
function tacOrderKeep(inc, q) {
  const pc = q.pc;
  tacOrder(inc, q, 'exit', -1, 0, 1);
  q.pc = pc;
}
/** 要搬運、移動或改做別的事：先等另一個人回來（撤出不等）。精神急症的拆組有自己的會合規則（tac-psych-mate.js，用 vgx 記位置），不在這裡等 @param {any} q */
const tacEmsMateHold = (q) =>
  !!q.mate && q.mate.vgx === undefined && !q.down && q.mate.ph !== 'exit' && tacIn(q) && !/^(care|exit)$/.test(q.task);

/** 兩個人各在做什麼 @param {any} B @param {any} q */
function tacEmsMateSay(B, q) {
  const m = q.mate;
  if (!m) return '兩人都在傷患旁邊';
  if (m.ph === 'exit') return '兩人各自撤到屋外會合';
  if (m.ph === 'back') return '一人正在回來會合';
  return (
    '一人留守，一人' +
    { care: '照顧' + tacNm(B, m.f, m.c), ccp: '在集結處顧傷患', walk: m.carry ? '帶人走出去' : '去帶能走的人' }[m.k]
  );
}
/** 右欄：每一組救護的兩個人各在做什麼，要不要改派 @param {any} B */
function tacEmsMateHTML(B) {
  if (B.psych) return '';
  let h = '';
  for (const q of B.sq) {
    if (q.ty !== 'ems') continue;
    const js = q.mate ? [] : tacEmsMateJobs(B, q);
    if (!q.mate && !js.length) continue;
    const btn = (/** @type {string} */ code, /** @type {string} */ t) =>
      '<button data-tmate="' +
      esc(q.u + '|' + code) +
      '" style="padding:2px 6px;font-size:11px">' +
      esc(t) +
      '</button>';
    const b = q.mate
      ? /^(go|work)$/.test(q.mate.ph)
        ? btn('b', '叫回來')
        : ''
      : js.slice(0, 3).map((j) => btn(j.k + ',' + j.f + ',' + j.c, j.n)).join(''); // prettier-ignore
    h +=
      '<div class="row"><span><b>' + esc(q.cs) + '</b>　' + esc(tacEmsMateSay(B, q)) + '</span></div>' +
      (b ? '<div style="display:flex;gap:4px;flex-wrap:wrap;margin:2px 0 4px">' + b + '</div>' : ''); // prettier-ignore
  }
  return h && '<div class="hd mt">救護組分工</div><div class="twater">' + h + '</div>';
}
/** 右欄按鈕 @param {any} inc @param {any} B @param {string} v */
function tacEmsMatePick(inc, B, v) {
  const [u, code] = v.split('|'),
    q = B.sq.find((/** @type {any} */ x) => String(x.u) === u);
  if (!q) return;
  if (code === 'b') {
    tacEmsMateBack(q);
    q.mateNo = S.t + EMT_NO;
    msg = q.cs + ' 已叫回來會合';
    return;
  }
  const j = tacEmsMateJobs(B, q).find((x) => x.k + ',' + x.f + ',' + x.c === code);
  if (!j || q.mate) return;
  tacEmsMateGo(inc, q, j);
  msg = q.cs + ' ' + j.n;
}

/** 拆開行動的那個人：不論另一人在不在這層樓都畫 @param {any} X @param {any} q */
function tacEmsMateDraw(X, q) {
  const { g, B, G, vf, T, fr, gsD } = X,
    m = q.mate;
  if (!m || !m.p || q.down) return;
  const at = (/** @type {any} */ o) => {
    if (!o) return null;
    if (o[0] < 0) return tacSqPos(B, G, { ...q, f: -1, c: 0, mt: 0, task: 'idle', tf: -1 }, 1);
    if (o[0] !== vf) return null;
    const p = G.ctr(o[1]);
    return [p[0] + G.t * 0.22, p[1] + G.t * 0.12];
  };
  const a = at(m.p[m.i]),
    b = m.mt > 0 ? at(m.p[m.i + (m.ph === 'back' ? -1 : 1)]) : null,
    k = m.mt / EMT_CELL,
    p0 = a && b ? [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] : a || b;
  if (!p0) {
    delete TAC.vis['mate' + q.u];
    return;
  }
  const v = tacSquadGlide(G, { u: 'mate' + q.u }, p0, X.fdt),
    p = [v.x, v.y],
    ang = v.a,
    gait = m.mt > 0 || v.sp > 6 ? Math.sin(T * 11) : 0;
  if (m.carry)
    tacVicDraw(g, p[0] - Math.cos(ang) * fr * 1.9, p[1] - Math.sin(ang) * fr * 1.9, fr, ang, {
      pose: 'stand',
      walk: gait,
      seed: tacUidN(q.u) + 9,
      uni: B.T && B.T.uni,
      T,
    });
  tacMan(g, p[0], p[1], fr, '#f3c43b', ang, {
    step: gait,
    role: 'ems',
    hiRisk: X.hiRisk,
    armor: X.armKind,
    stab: !!(gsD && gsD.ems.stabVest),
    kit: 0,
    t: T,
    pose: m.ph === 'work' ? 'assess' : '',
  });
}
