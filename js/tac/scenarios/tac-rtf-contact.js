// RTF 警民接觸：停下、確認身分、分流、問話，到外圍集合點才算安全；警力優先順序與全棟廣播
// 誰受輕傷、誰看到嫌犯由固定雜湊決定，不耗用模擬亂數（民眾的逃生與躲藏在 tac-rtf-civ.js）
'use strict';

/** 停下舉手、走到集合點的秒數；確認身分為 2～4 秒 */
const TAC_CT_STOP = 2;
const TAC_CT_OUT = 5;
/** 輕傷能走、說得出嫌犯狀況、聽到全棟廣播就先出來的比例 */
const TAC_CT_HURT = 0.15;
const TAC_CT_TELL = 0.25;
const TAC_CT_BC = 0.6;
/** 有空跟民眾接觸的警組狀態；其他（推進、搜索、對峙、交火）只喊話，不停下來 */
const TAC_CT_FREE = new Set(['cordon', 'intel', 'clear', 'sweep', 'meet', 'aid']);

/** @param {any} cv @param {number} k */
const tacCtH = (cv, k) => hsh(cv.seed * 31 + cv.id * 7, 840 + k);
/** 還在建物裡、能自己行動的民眾 @param {any} cv */
const tacCvIn = (cv) => cv.state !== 'escaped' && cv.state !== 'down' && cv.state !== 'out';
/** 目視得到的嫌犯在這一格或隔壁 @param {any} B @param {any[]} activeT @param {number} f @param {number} c */
const tacCtDanger = (B, activeT, f, c) => activeT.some((t) => !t.hide && tacRtfNear(B, t, f, c));

/** 從這裡走到出口、全程避開熱區的路線 @param {any} B @param {any} R @param {any[]} activeT @param {any} cv @param {any} ex */
function tacCtSafe(B, R, activeT, cv, ex) {
  if (cv.f === ex.f && cv.c === ex.c) return true;
  const p = tacRtfCivPath(B, R, activeT, cv.f, cv.c, ex.f, ex.c);
  return p.length > 0 && !p.some((q) => tacRtfZone(B, q[0], q[1]) === 'hot');
}

/** 民眾頭上的短句 @param {any} R @param {any} B @param {any} o @param {string} txt */
function tacCtMark(R, B, o, txt) {
  // 同一間好幾個人聽到同一句話：只標一次
  if (R.marks.some((/** @type {any} */ m) => m.txt === txt && m.f === o.f && m.c === o.c && m.t > 0)) return;
  const p = tacRtfPos(B, o);
  R.marks.push({ f: o.f, c: o.c, x: p[0], y: p[1], txt, t: 3, maxT: 3 });
}

/** 每步：民眾遇到警察或 RTF @param {any} inc @param {any} B @param {any} R @param {any[]} activeT @param {any} ex @param {number} dt */
function tacRtfContact(inc, B, R, activeT, ex, dt) {
  for (const p of R.pol) if (p.state === 'meet') p.state = 'cordon';
  for (const cv of R.civs) {
    if (!tacCvIn(cv) || cv.state === 'fighting' || cv.gp) continue;
    if (tacCtDanger(B, activeT, cv.f, cv.c)) {
      cv.ct = null;
      if (cv.state === 'contact') cv.state = 'active';
      continue;
    }
    const here = R.pol.filter((/** @type {any} */ p) => p.f === cv.f && p.c === cv.c && !(p.supT > 0));
    if (cv.ct) {
      const p = R.pol.find((/** @type {any} */ x) => x.id === cv.ct.p);
      // 警組半路被叫去支援：剩下的由其他人接手
      if (!p || p.f !== cv.f || p.c !== cv.c) {
        cv.ct = null;
        cv.state = 'active';
        continue;
      }
      if (!R.cleared && TAC_CT_FREE.has(p.state)) p.state = 'meet';
      if ((cv.ct.t -= dt) > 0) continue;
      if (cv.ct.ph === 'stop') cv.ct = { p: p.id, ph: 'check', t: 2 + tacCtH(cv, 1) * 2 };
      else tacCtTriage(inc, B, R, activeT, cv, p, ex);
      continue;
    }
    if (cv.vfd) continue;
    const free = here.find((/** @type {any} */ p) => !p.rtfQ && !p.carry && (TAC_CT_FREE.has(p.state) || (R.prio === 'evac' && p.tier === 'patrol' && p.state === 'advance'))); // prettier-ignore
    if (free) {
      // 鎖著門的人要先聽到警察表明身分
      if (cv.state === 'hiding' && (cv.knock = (cv.knock || 0) + dt) < (cv.lock ? 2.5 : 1)) continue;
      cv.state = 'contact';
      cv.role = 'run';
      cv.lock = 0;
      cv.ct = { p: free.id, ph: 'stop', t: TAC_CT_STOP };
      if (!(R.ctSay > S.t)) {
        R.ctSay = S.t + 12;
        tacCtMark(R, B, free, '警察！手舉起來');
      }
      continue;
    }
    const sq = B.sq.some((/** @type {any} */ q) => tacIn(q) && !q.down && q.f === cv.f && q.c === cv.c);
    if ((here.length || sq) && !(cv.told > S.t)) tacCtShout(B, R, activeT, cv, ex, here[0]);
  }
}

/** 忙著追捕的警組或 RTF 經過：喊一聲就走，民眾自己判斷能不能離開 @param {any} B @param {any} R @param {any[]} activeT @param {any} cv @param {any} ex @param {any} p */
function tacCtShout(B, R, activeT, cv, ex, p) {
  cv.told = S.t + 25;
  const safe = tacCtSafe(B, R, activeT, cv, ex);
  if (cv.state === 'hiding') {
    if (!safe || tacRtfZone(B, cv.f, cv.c) === 'hot') {
      tacCtHold(B, R, cv);
      return;
    }
    cv.state = 'active';
    cv.role = 'run';
    cv.lock = 0;
    cv.mt = 0.8;
  }
  if (safe) tacCtMark(R, B, p || cv, '往後走！');
}

/** 請他留在房內鎖門，警方記下位置 @param {any} B @param {any} R @param {any} cv */
function tacCtHold(B, R, cv) {
  cv.role = 'hide';
  cv.state = 'hiding';
  cv.lock = 1;
  cv.known = 1;
  cv.knock = 0;
  tacCtMark(R, B, cv, '先鎖門，不要出來');
}

/** 確認沒有武器後的分流 @param {any} inc @param {any} B @param {any} R @param {any[]} activeT @param {any} cv @param {any} p @param {any} ex */
function tacCtTriage(inc, B, R, activeT, cv, p, ex) {
  cv.ct = null;
  if (activeT.length) tacCtTell(inc, B, R, activeT, cv, p);
  if (!tacCtSafe(B, R, activeT, cv, ex)) {
    const n = B.L.N[cv.c];
    cv.role = 'hide';
    // 在走廊上的先就近進房間（tac-rtf-civ.js），到了再鎖門
    if (n && n.ty === 'room' && !n.court) tacCtHold(B, R, cv);
    else {
      cv.state = 'active';
      cv.lock = cv.known = 1;
      cv.mt = 0;
    }
    return;
  }
  cv.vfd = 1;
  cv.state = 'active';
  cv.mt = 0.3;
  const hurt = tacCtH(cv, 2) < TAC_CT_HURT;
  // 輕傷、或玩家要求優先疏散：陪同走到外面；其他人指方向讓他自己走
  if (!R.cleared && !p.rtfQ && (hurt || R.prio === 'evac') && (cv.f !== ex.f || cv.c !== ex.c)) {
    cv.gp = p.id;
    tacCtMark(R, B, cv, hurt ? '輕傷，陪同撤離' : '跟著我走');
  } else tacCtMark(R, B, cv, '往出口走');
}

/** 民眾說出看到的嫌犯：約四分之三正確，說錯會把警方帶到別的樓層 @param {any} inc @param {any} B @param {any} R @param {any[]} activeT @param {any} cv @param {any} p */
function tacCtTell(inc, B, R, activeT, cv, p) {
  if (cv.asked || tacCtH(cv, 3) >= TAC_CT_TELL || R.tellT > S.t) return;
  cv.asked = 1;
  R.tellT = S.t + 20;
  const t = activeT[Math.floor(tacCtH(cv, 4) * activeT.length)],
    sure = tacCtH(cv, 5) < 0.75,
    k = tacCtH(cv, 6);
  let s;
  if (k < 0.6) {
    const up = tacCtH(cv, 7) < 0.5 ? 1 : -1,
      f = sure || B.F < 2 ? t.f : t.f + up >= 0 && t.f + up < B.F ? t.f + up : t.f - up;
    s = '我看到他往' + tacFlr(B, f) + '去了';
    if (!t.seen && t.lkpF !== undefined && t.lkpF !== f) {
      t.lkpF = f;
      t.lkpC = tacCel(B, f, t.c) ? t.c : t.lkpC;
    }
  } else if (k < 0.8)
    s = '他們好像有 ' + Math.max(1, R.threats.length + (sure ? 0 : tacCtH(cv, 7) < 0.5 ? 1 : -1)) + ' 個人';
  else s = '他手上' + (t.knife || t.wpn ? (sure ? '拿著' + (t.wpn || '刀') : '好像有槍') : sure ? '有槍' : '拿著刀');
  if (R.intel < 100) R.intel = Math.min(100, R.intel + 8);
  radio(inc, p.cs, '民眾表示：「' + s + '」，資訊尚待查證。');
}

/** 警組陪同民眾走到出口；回傳 true 表示這一步忙著陪同 @param {any} inc @param {any} B @param {any} R @param {any} p @param {any[]} activeT @param {any} ex @param {number} dt */
function tacRtfGuide(inc, B, R, p, activeT, ex, dt) {
  const L = R.civs.filter((/** @type {any} */ v) => v.gp === p.id && tacCvIn(v));
  if (!L.length) return false;
  if (tacCtDanger(B, activeT, p.f, p.c) || p.rtfQ) {
    for (const v of L) {
      v.gp = 0;
      v.mt = 0;
    }
    return false;
  }
  p.state = 'guide';
  p.tgtF = p.tgtC = -1;
  if (p.f === ex.f && p.c === ex.c) {
    for (const v of L) {
      v.gp = 0;
      v.mt = 0;
    }
    p.state = 'cordon';
    return true;
  }
  p.mt = Math.min(p.mt, 1.5);
  const pt = tacRtfCivPath(B, R, activeT, p.f, p.c, ex.f, ex.c);
  p.mt -= dt;
  if (!pt.length) for (const v of L) v.gp = 0;
  else if (p.mt <= 0) {
    p.f = pt[0][0];
    p.c = pt[0][1];
    p.mt = 1.5;
    for (const v of L) {
      v.f = p.f;
      v.c = p.c;
    }
  }
  return true;
}

/** 優先疏散民眾：員警去接最近的、還沒確認過的民眾；回傳 true 表示這一步忙著接人 @param {any} B @param {any} R @param {any} p @param {any[]} activeT @param {number} dt */
function tacRtfSeek(B, R, p, activeT, dt) {
  if (R.prio !== 'evac' || p.tier !== 'patrol' || tacCtDanger(B, activeT, p.f, p.c)) return false;
  let best = null,
    bd = 99;
  for (const cv of R.civs) {
    if (!tacCvIn(cv) || cv.vfd || cv.gp || cv.lock || tacRtfZone(B, cv.f, cv.c) === 'hot') continue;
    if (R.pol.some((/** @type {any} */ o) => o !== p && o.seek === cv.id)) continue;
    const here = cv.f === p.f && cv.c === p.c,
      pt = here ? [] : tacRtfPolPath(B, p.f, p.c, cv.f, cv.c);
    if (!here && (!pt.length || pt.some((/** @type {any} */ q) => tacRtfZone(B, q[0], q[1]) === 'hot'))) continue;
    if (pt.length < bd) {
      bd = pt.length;
      best = cv;
    }
  }
  p.seek = best ? best.id : 0;
  if (!best) return false;
  p.state = bd ? 'cordon' : 'meet';
  p.tgtF = p.tgtC = -1;
  if (bd) tacRtfWalk(B, p, best.f, best.c, dt);
  return true;
}

/** 走出建物後到集合點；人到了才算安全 @param {any} inc @param {any} R @param {any} cv @param {number} dt */
function tacCtOut(inc, R, cv, dt) {
  if ((cv.mt -= dt) > 0) return;
  cv.state = 'escaped';
  R.civEscaped = (R.civEscaped || 0) + 1;
  if (!(R.civEscRad > S.t)) {
    R.civEscRad = S.t + 40;
    radio(inc, '外圍警力', '集合點目前 ' + R.civEscaped + ' 名民眾，已確認身分，沒有需要送醫的傷勢。');
  }
}

/** 全棟廣播：請躲藏的人出來 @param {any} inc @param {any} B */
function tacRtfCast(inc, B) {
  const R = B.rtf;
  if (!R || !R.cleared || R.bcT) return;
  R.bcT = S.t;
  radio(inc, '警方指揮', '全棟廣播：現場已經安全，請還在躲藏的民眾打開房門，雙手舉高，往一樓出口集合。');
}
/** 躲著的人聽到廣播願不願意先出來 @param {any} R @param {any} cv */
const tacCtHear = (R, cv) => R.bcT && tacCtH(cv, 8) < TAC_CT_BC && S.t > R.bcT + 3 + tacCtH(cv, 9) * 12;

/** 警力優先順序 @param {any} inc @param {any} B @param {string} v */
function tacRtfPrio(inc, B, v) {
  const R = B.rtf;
  if (!R || R.cleared || (R.prio || 'hunt') === v) return;
  R.prio = v;
  if (v === 'hunt') for (const p of R.pol) p.seek = 0;
  radio(
    inc,
    '警方指揮',
    v === 'evac' ? '收到，員警優先接應、疏散民眾，特勤繼續追捕。' : '收到，各組優先追捕嫌犯，遇到民眾先指引方向。',
  );
}

/** 側欄：警力優先順序、全棟廣播與民眾動態 @param {any} B */
function tacRtfCivHTML(B) {
  const R = B.rtf;
  if (!R.civs || !R.civs.length) return '';
  const n = (/** @type {(c: any) => boolean} */ fn) => R.civs.filter(fn).length,
    L = [
      ['逃離', n((c) => c.state === 'active' && c.role === 'run' && !c.gp)],
      ['警方確認中', n((c) => c.state === 'contact')],
      ['警方陪同', n((c) => c.gp && tacCvIn(c))],
      ['鎖門待命', n((c) => c.state === 'hiding' && c.lock)],
      ['躲藏', n((c) => c.state === 'hiding' && !c.lock)],
      ['反擊', n((c) => c.state === 'fighting')],
      ['集合點', (R.civEscaped || 0) + n((c) => c.state === 'out')],
    ].filter((x) => x[1]);
  let h =
    '<div class="sub" style="color:#a7f3d0;margin-top:2px">民眾動態：' + L.map((x) => x[0] + ' ' + x[1]).join('｜') + '</div>'; // prettier-ignore
  const btn = (/** @type {string} */ v, /** @type {string} */ s, /** @type {string} */ t, /** @type {boolean} */ on) =>
    '<button data-trtf="' + v + '" title="' + t + '"' + (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + s + '</button>'; // prettier-ignore
  if (!R.cleared && R.threats.some((/** @type {any} */ t) => t.state !== 'down')) {
    const e = R.prio === 'evac';
    h +=
      '<div class="row mt"><span>警力優先</span><span class="tbtns">' +
      btn('hunt', '追捕嫌犯', '遇到民眾只喊話指引，不停下來', !e) +
      btn('evac', '疏散民眾', '員警先接應、陪同民眾離開；威脅會比較慢排除', e) +
      '</span></div>';
  } else if (n((c) => c.state === 'hiding'))
    h +=
      '<div class="row mt"><span>躲藏的民眾</span><span>' +
      (R.bcT
        ? '已廣播，等警方清到房間'
        : '<button data-trtf="cast" title="約六成的人會先出來，其他人等警方到門口">全棟廣播</button>') +
      '</span></div>';
  return h;
}
