// 現場每一位民眾是誰：年齡、衣著、輔具、有沒有抱著嬰兒。由案件與一開始所在的位置決定，用固定雜湊，不耗用模擬亂數
// 同一個人從房間、窗邊、被引導或上擔架，到走出去站在集合點，看起來都是同一位；只影響畫面與文字，不影響能不能自己走
'use strict';

/** 房間用途對應的場所；沒列的是 other @type {Record<string, string>} */
const TAC_WHO_AT = {
  ...Object.fromEntries('bed living kitchen bath home shack shrine'.split(' ').map((k) => [k, 'home'])),
  ...Object.fromEntries('machine rack store ware dock mech plastic paper metal ewaste drum cylz tank motoshop mach debris'.split(' ').map((k) => [k, 'work'])), // prettier-ignore
  ...Object.fromEntries('office meet yoff pantry dutyrm'.split(' ').map((k) => [k, 'office'])),
  ...Object.fromEntries('shelf shop mart food stall'.split(' ').map((k) => [k, 'mall'])),
  guestrm: 'guest',
  ward: 'ward',
  care: 'care',
  act: 'care',
  bunk: 'dorm',
  ktv: 'ktv',
  mainhall: 'temple',
  sidehall: 'temple',
  cramrm: 'cram',
};
/** 各場所的人：帶著嬰兒、小朋友、青少年、長者的比例，其餘是青壯年與中年 @type {Record<string, number[]>} */
const TAC_WHO_AGE = {
  home: [0.07, 0.16, 0.08, 0.22],
  guest: [0.06, 0.14, 0.05, 0.14],
  ward: [0, 0.08, 0.04, 0.42],
  care: [0, 0, 0, 0.95],
  work: [0, 0, 0, 0.06],
  office: [0, 0, 0, 0.05],
  mall: [0.07, 0.12, 0.1, 0.15],
  dorm: [0, 0, 0.12, 0],
  ktv: [0, 0, 0.15, 0.04],
  temple: [0.03, 0.06, 0.04, 0.45],
  cram: [0, 0.4, 0.5, 0],
  other: [0.04, 0.08, 0.1, 0.18],
};
/** 有床可以躺的空間 */
const tacWhoBed = (/** @type {string} */ k) => TAC_VP_BED.has(k);

/** 衣著：場所與時段常見的打扮，剩下的穿自己的便服 @param {string} at @param {string} k 房間用途 @param {{ kid: number, old: number, fem: number }} p @param {number} r 0～1 @param {boolean} night */
function tacWhoWear(at, k, p, r, night) {
  if (at === 'ward') return r < 0.85 ? 'gown' : p.old || p.kid || r < 0.94 ? '' : 'nurse';
  if (at === 'care') return r < 0.45 ? 'pj' : '';
  if (at === 'guest') return night ? (r < 0.4 && !p.kid ? 'robe' : r < 0.8 ? 'pj' : '') : r < 0.15 ? 'robe' : '';
  if (at === 'home' || at === 'dorm') {
    if (k === 'kitchen' && !p.kid && !night && r > 0.6) return 'apron';
    if (!p.fem && !p.kid && r < (p.old ? 0.35 : 0.15)) return 'tank';
    return night && r < 0.85 ? 'pj' : '';
  }
  if (p.kid) return '';
  if (at === 'work') return r < 0.75 ? 'work' : '';
  if (at === 'office') return r < 0.5 ? 'suit' : '';
  if (at === 'mall') {
    if (k !== 'food' && k !== 'stall') return p.old || r > 0.2 ? '' : 'clerk';
    return p.old || r > 0.22 ? '' : r < 0.08 ? 'cook' : 'apron';
  }
  if (at === 'temple') return r < 0.22 ? 'volun' : '';
  // 路過的人：外送員、剛運動完的人
  if (at === 'other' && !p.old) return r < 0.05 ? 'rider' : r < 0.12 ? 'sport' : '';
  return '';
}

/**
 * 依編號、場所與狀況決定一位民眾（回傳值可直接當 civLook／tacCivFig／tacVicDraw 的選項）
 * @param {number} id 整數編號 @param {string} k 房間用途 @param {{ why?: string, bed?: number, night?: boolean, uni?: any, fit?: number }} [o] fit 1 為走得動的人
 */
function tacWhoAt(id, k, o = {}) {
  const H = (/** @type {number} */ n) => hsh(id, 860 + n),
    seed = Math.floor(H(0) * 65000) + 1;
  // 學校：依年級穿制服或體育服
  if (o.uni) return { seed, uni: o.uni, aid: o.why === 'leg' ? 'crutch' : '' };
  const at = TAC_WHO_AT[k] || 'other',
    leg = o.why === 'leg',
    A = TAC_WHO_AGE[at],
    fem = H(1) < (at === 'work' ? 0.25 : 0.5) ? 1 : 0;
  // 新生兒躺在嬰兒床，推整台床出來
  if (o.bed && at === 'ward' && H(2) < 0.15) return { seed, kid: 1, old: 0, teen: 0, crib: 1, aid: '' };
  let r = H(3);
  const lim = (/** @type {number} */ v) => (r < v ? true : ((r -= v), false)),
    // 平常就行動不便的多半是長者
    old = leg || o.bed ? r < Math.max(at === 'work' || at === 'office' ? 0.1 : 0.65, A[3]) : false,
    baby = !leg && !o.bed && lim(A[0]),
    kid = !leg && !o.bed && !baby && lim(A[1]),
    teen = !old && !baby && !kid && lim(leg || o.bed ? 0.08 : A[2]),
    aged = old || (!leg && !o.bed && !baby && !kid && !teen && lim(A[3])),
    p = { kid: kid ? 1 : 0, old: aged ? 1 : 0, fem: baby ? (H(4) < 0.7 ? 1 : 0) : fem };
  let aid = '';
  if (leg) {
    const a = H(5);
    aid = a < 0.45 ? 'chair' : a < 0.65 ? (aged ? 'walker' : 'crutch') : a < 0.8 ? 'crutch' : tacWhoBed(k) ? 'rest' : 'chair'; // prettier-ignore
  }
  return { seed, ...p, teen: teen ? 1 : 0, baby: baby ? 1 : 0, aid, wear: tacWhoWear(at, k, p, H(6), !!o.night) }; // prettier-ignore
}

/** 案件發生在晚上（21 點到清晨 7 點） @param {any} inc */
function tacWhoNight(inc) {
  const h = gameMinOfDay(inc.t0) / 60;
  return h >= 21 || h < 7;
}

/**
 * 現場的一位民眾；p 是他一開始的位置 [樓層, 空間, 第幾位, 為什麼走不了, 是否臥床]
 * @param {any} B @param {any[]} p
 * @returns {any}
 */
function tacWho(B, p) {
  const [f, c, k, why, bed] = p,
    inc = S.inc.find((i) => i.tac === B) || { id: 0, k: B.k },
    id = inc.id * 31 + f * 97 + c * 7 + k * 1009,
    n = B.L.N[c],
    kind = f >= 0 && f < B.F && n ? tacK(B, f, c) : f >= B.F ? tacWhoMain(B) : '';
  // 兒童受困車內、孩子爬到陽台外：一定是幼童
  if (inc.k === 'kidcar' || B.kid) return { seed: (id % 65000) + 1, kid: 1, tod: 1, old: 0, teen: 0, aid: '' };
  return tacWhoAt(id, kind, { why, bed, night: tacWhoNight(inc), uni: B.T && B.T.uni });
}
/** 這棟建物主要的房間用途 @param {any} B */
function tacWhoMain(B) {
  const n = B.L.N.find((/** @type {any} */ m) => m.ty === 'room' && !m.court && !m.small);
  return n ? tacK(B, Math.max(B.bf, B.F - 1), n.c) : '';
}

/** 房間裡第 i 位受困者的位置代號：原本就在的人排前面，被暫時安置在這裡的人排後面 @param {any} x @param {number} i @returns {any[]} */
function tacVicKey(x, i) {
  const px = x.pk || [],
    nb = Math.max(0, x.vic - px.length);
  if (i >= nb) return px[i - nb + Math.max(0, px.length - x.vic)];
  // 走不了的是最前面那一位（熟睡的整間都是）；他被帶走之後，後面的人往前遞補但還是同一個人
  const k = (x.v0 || 0) + i,
    bd = x.bedv || 0;
  return [x.f, x.c, k, i < bd ? '' : tacAsleep(x) || (i === bd && !x.vgone) ? x.why || '' : '', i < bd ? 1 : 0];
}
/** 從房間帶走 n 位（在扣掉人數之前呼叫）；front 為從最前面帶（走不動、臥床的人） @param {any} x @param {number} n @param {any} front @returns {any[]} */
function tacVicTake(x, n, front) {
  const out = [];
  let left = x.vic;
  for (let i = 0; i < n && left > 0; i++, left--) {
    const v = { f: x.f, c: x.c, vic: left, pk: x.pk, v0: x.v0, why: x.why, vgone: x.vgone, bedv: i ? 0 : x.bedv };
    out.push(tacVicKey(v, front ? 0 : left - 1));
    const own = left > (x.pk ? x.pk.length : 0);
    if (front && own) {
      x.v0 = (x.v0 || 0) + 1;
      if (x.why && !v.bedv && !tacAsleep(x)) x.vgone = 1;
    } else if (x.pk && x.pk.length) front ? x.pk.shift() : x.pk.pop();
  }
  return out;
}
/** 把帶著的人放回房間（人數由呼叫端加） @param {any} x @param {any} q */
function tacVicPut(x, q) {
  if (q.pk && q.pk.length) x.pk = (x.pk || []).concat(q.pk);
  q.pk = null;
}
/** 小組帶著的第 i 位；沒有記錄來處時用小組編號決定 @param {any} B @param {any} q @param {number} i */
const tacCarryWho = (B, q, i) => tacWho(B, (q.pk && q.pk[i]) || [-1, 0, tacUidN(q.u) + i, '', 0]);

/** 這一位待救民眾是誰（位置代號，行動不便的帶著原因） @param {any} cv @returns {any[]} */
function tacCivKey(cv) {
  const p = cv.pk || [cv.f, cv.c, 60, '', 0];
  return [p[0], p[1], p[2], cv.why === 'leg' ? 'leg' : p[3], p[4]];
}
/** 這一位待救民眾 @param {any} B @param {any} cv */
const tacCivPerson = (B, cv) => tacWho(B, tacCivKey(cv));

/** 帶著的第一位的外觀，直接當 civLook 的兩個參數 @param {any} B @param {any[] | null | undefined} pk @returns {[number, any]} */
function tacPkLook(B, pk) {
  const w = pk && pk[0] ? tacWho(B, pk[0]) : { seed: 7 };
  return [w.seed, w];
}

/** 住戶、樓下集合的人與旁人：從屋裡走出來的還是原本那一位；其他人依住家、時段決定 @param {any} B @param {any} p */
function tacByWho(B, p) {
  if (p.pk) return { ...tacWho(B, p.pk), aid: '' };
  const inc = S.inc.find((i) => i.tac === B),
    H = (/** @type {number} */ n) => hsh(p.seed, 880 + n),
    fem = H(1) < 0.5 ? 1 : 0,
    home = p.hh >= 0,
    at = home ? TAC_WHO_AT[tacK(B, p.hf, p.hc)] || 'home' : 'other';
  return {
    fem,
    // 住戶裡偶爾有人抱著嬰兒
    baby: home && at === 'home' && !p.kid && !p.old && H(2) < 0.08 ? 1 : 0,
    wear: tacWhoWear(at, '', { kid: p.kid, old: p.old, fem }, H(3), !!inc && tacWhoNight(inc)),
  };
}

/** 特別的樣子在畫面標示與通報裡怎麼說；一般人回傳空字串 @param {any} w */
const tacWhoTag = (w) =>
  w.crib ? '新生兒' : w.baby ? '抱著嬰兒' : w.aid === 'chair' ? '坐輪椅' : w.aid === 'walker' ? '用助行器' : w.aid === 'crutch' ? '腳打石膏' : w.aid === 'rest' ? '臥床休養' : w.tod ? '幼童' : w.kid ? '小朋友' : ''; // prettier-ignore

/**
 * 受困者在房間裡的姿勢：臥床與熟睡的在床上、坐輪椅的坐著、受傷與昏迷的倒地、有煙出不去的壓低身體掩住口鼻
 * @param {any} B @param {any} x @param {any[]} p tacVicKey 的結果 @param {any} w tacWho 的結果 @returns {any}
 */
function tacVicPose(B, x, p, w) {
  const bd = tacWhoBed(tacK(B, x.f, x.c));
  if (w.crib) return { pose: 'crib' };
  if (p[4]) return { pose: 'bed' };
  if (w.aid === 'chair' && (x.vh === undefined || x.vh >= 0.35)) return { pose: 'sit', chair: 1, arms: 'lap' };
  if (!B.se || x.pin || x.rub || (x.vh !== undefined && x.vh < 0.5)) return { pose: 'lie' };
  if (p[3] === 'sleep') return bd ? { pose: 'bed' } : { pose: 'lie', still: 1 };
  if (w.aid === 'rest') return { pose: 'bed' };
  if (w.aid === 'walker') return { pose: 'stand', arms: 'walker' };
  if (w.aid === 'crutch') return { pose: 'sit', arms: 'lap' };
  if (p[3] === 'song') return { pose: 'stand', arms: 'phone' };
  if (p[3] === 'hurt' || p[3] === 'block') return { pose: 'lie' };
  // 留下來陪家人的蹲在旁邊；其他人有煙就蹲低掩住口鼻，還沒有煙就站著揮手
  if (x.comp) return { pose: 'crouch', arms: 'hands' };
  if (x.s > 0.15) return w.seed % 3 ? { pose: 'crouch', arms: 'cover' } : { pose: 'lie' };
  return { pose: 'stand', wave: 1 };
}

/** 救護案件擔架上的病人：從報案內容看得出是小朋友、長者的就照報案內容 @param {any} inc @param {number} seed */
function tacEmsWho(inc, seed) {
  if (!inc) return { seed };
  const t = tacTxt(inc),
    kid = KIND_SET.childPatient.has(inc.k) && inc.k !== 'birth';
  if (kid) return { seed, kid: 1, tod: inc.k === 'kidfever' || inc.k === 'kidcar' ? 1 : 0, old: 0, teen: 0 };
  if (inc.k === 'birth') return { seed, fem: 1, old: 0, teen: 0 };
  if (/阿嬤|老太太|老婦/.test(t)) return { seed, old: 1, fem: 1 };
  if (/阿公|老先生|老伯/.test(t)) return { seed, old: 1, fem: 0 };
  return { seed };
}
