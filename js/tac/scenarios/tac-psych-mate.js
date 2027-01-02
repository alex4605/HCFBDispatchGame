// 精神急症場景：救護組兩人暫時拆開。一人陪當事人，另一人問家屬、找鑰匙、照顧受傷的家屬；約束與搬運前自動會合
'use strict';
/** 隊員走動速度（場景格／秒）、帶開家屬與問話要多久、包紮、問鑰匙（秒） */
const PSY_MATE_SPD = 1.1,
  PSY_MATE_T = { fam: 7, cas: 9, door: 10 };
/** 一個人陪著時的安撫效果；情緒高的時候暴力傾向每秒多升多少 */
const PSY_ALONE = 0.85,
  PSY_ALONE_V = 0.2;
/** 問家屬問出來的線索，對應身體評估才看得到的病因 */
const PSY_HIST = {
  hypoglycemia: '他有糖尿病，早上打了胰島素，到現在沒吃東西',
  hypoxia: '他肺本來就不好，這兩天一直喘',
  trauma: '他昨天跌倒撞到頭，之後就怪怪的',
  delirium: '他平常喝很多，前天突然不喝了',
  overdose_med: '他的安眠藥整排都空了',
  asthma_cardiac: '他以前就有氣喘和心臟的毛病',
  dv_injury: '剛才有撞到頭，一直說頭暈',
};
const psyMateId = (q) => 'm' + q.u;
/** 這一組能不能拆開 @param {any} B @param {any} q */
function tacPsychMateOk(B, q) {
  const P = B.psych;
  return (
    P.phase === 'active' && !P.transported && q.ty === 'ems' && q.n >= 2 && !q.down && !q.psychCarry && tacIn(q) &&
    q.f === P.pat.f && (q.c === P.pat.c || !!(P.doorLocked && P.lockAdj && P.lockAdj.includes(q.c)))
  ); // prettier-ignore
}
/** 有沒有一組可以派一個人過去、現在沒有在忙 @param {any} B */
const tacPsychMateFree = (B) => B.sq.find((q) => !q.mate && tacPsychMateOk(B, q)) || null;
/** 陪著當事人的人現在是不是落單（員警在旁邊陪同就不算） @param {any} B @param {any} q */
const tacPsychAlone = (B, q) =>
  !!q.mate && !B.psych.pol.some((p) => p.behavior !== 'escalate' && p.f === q.f && p.c === q.c);

/** 派一個人過去 @param {any} B @param {any} q @param {string} k fam／cas／door @param {any} f 家屬 */
function tacPsychMateGo(B, q, k, f) {
  const [x, y] = tacPsychCellPt(B, q.f, q.c);
  q.mate = { k, id: f.id, vgx: x + 0.3, vgy: y + 0.2, ph: 'go', t: 0 };
  if (k === 'fam' && f.type !== 'soothe') f.heldBy = psyMateId(q);
}
/** 叫回來 @param {any} B @param {any} q */
function tacPsychMateBack(B, q) {
  if (!q.mate || q.mate.ph === 'back') return;
  q.mate.ph = 'back';
  for (const f of B.psych.fams) if (f.heldBy === psyMateId(q)) f.heldBy = null;
}
/** 沒有人指派時照 SOP：先照顧受傷的人，再帶開正在刺激當事人的家屬，然後問鑰匙、問病史 @param {any} B @param {any} q */
function tacPsychMateSop(B, q) {
  const P = B.psych,
    here = P.fams.filter((f) => !f.boarded && f.type !== 'perpetrator' && f.heldBy == null && f.f === q.f);
  const hurt = here.find((f) => f.hurt === 1);
  if (hurt) return tacPsychMateGo(B, q, 'cas', hurt);
  const bad = here.find((f) => tacPsychBadFam(B, f));
  if (bad) return tacPsychMateGo(B, q, 'fam', bad);
  if (P.doorLocked) {
    if (here.length && P.key === undefined) tacPsychMateGo(B, q, 'door', here[0]);
  } else if (here.length && !P.hist && !P.assessed) tacPsychMateGo(B, q, 'fam', here[0]);
}
/** 每幀：移動、做事、會合 @param {any} inc @param {any} B @param {number} dt */
function tacPsychMateStep(inc, B, dt) {
  const P = B.psych;
  if (P.hurt0 === undefined) tacPsychMateHurt(inc, P);
  for (const q of B.sq) {
    const m = q.mate;
    if (!m) {
      const busy = q.task === 'deesc' || q.task === 'assess';
      if (busy && !(q.mateNo > S.t) && tacPsychMateOk(B, q) && !B.sq.some((o) => o.mate)) tacPsychMateSop(B, q);
      continue;
    }
    if (!tacPsychMateOk(B, q) || q.task === 'restrain') tacPsychMateBack(B, q);
    const f = P.fams.find((x) => x.id === m.id);
    if (m.ph !== 'back' && (!f || f.boarded)) tacPsychMateBack(B, q);
    const to = m.ph === 'back' ? tacPsychCellPt(B, q.f, q.c) : [f.vgx + 0.28, f.vgy + 0.1],
      d = Math.hypot(to[0] - m.vgx, to[1] - m.vgy),
      s = PSY_MATE_SPD * dt;
    if (d > 0.05) {
      m.ang = Math.atan2(to[1] - m.vgy, to[0] - m.vgx);
      m.vgx += ((to[0] - m.vgx) * Math.min(s, d)) / d;
      m.vgy += ((to[1] - m.vgy) * Math.min(s, d)) / d;
    }
    if (m.ph === 'back') {
      if (d <= 0.35) q.mate = null;
    } else if (m.ph === 'go') {
      if (d > 0.35) continue;
      m.ph = 'work';
      if (m.k === 'fam') tacPsychMateLead(B, f);
    } else if ((m.t += dt) >= PSY_MATE_T[m.k] && !m.done) tacPsychMateDone(inc, B, q, f);
  }
}
/** 把刺激當事人的家屬帶到隔壁，問話時不讓他回去 @param {any} B @param {any} f */
function tacPsychMateLead(B, f) {
  const P = B.psych;
  if (f.type === 'soothe' || tacPsychSameOrAdj(B, f, P.pat) !== 2) return;
  const c = ((B.L.N[P.pat.c] && B.L.N[P.pat.c].nb) || []).find((x) => B.L.N[x] && B.L.N[x].ty !== 'stair');
  if (c !== undefined) f.c = c;
}
/** 事情做完：回報，陪著激動的家屬就留在原地看著他 @param {any} inc @param {any} B @param {any} q @param {any} f */
function tacPsychMateDone(inc, B, q, f) {
  const P = B.psych,
    m = q.mate;
  m.done = 1;
  if (m.k === 'cas') {
    f.hurt = 2;
    radio(inc, q.cs, f.nm + '的手被割傷，已經包紮好了，不用另外叫車。');
  } else if (m.k === 'door') tacPsychMateKey(inc, B, q, f);
  else if (!P.hist) {
    P.hist = 1;
    radio(
      inc,
      q.cs,
      '問過' + f.nm + '，說' + ((P.organic && PSY_HIST[P.organic.id]) || '以前也發作過，藥最近沒有按時吃') + '。',
    );
  }
  if (m.k !== 'fam' || f.type === 'soothe') tacPsychMateBack(B, q);
}
/** 問備用鑰匙；有沒有由案件決定，不是每家都有 */
function tacPsychMateKey(inc, B, q, f) {
  const P = B.psych;
  P.key = hsh(K(inc.x, inc.y), 91) < 0.5 ? 1 : 0;
  radio(inc, q.cs, P.key ? f.nm + '找到備用鑰匙了。' : f.nm + '說這間房沒有備用鑰匙。');
}
/** 手上有鑰匙：屋裡沒回應就直接開，有人在裡面就等他緩下來 @param {any} inc @param {any} B */
function tacPsychMateOpen(inc, B) {
  const P = B.psych;
  if (!P.key || !P.doorLocked || (!P.unresponsive && P.emo > 62)) return;
  P.doorLocked = 0;
  for (const k of P.lockKeys || []) {
    B.lk.delete(k);
    B.cd.delete(k);
  }
  radio(inc, '現場回報', P.unresponsive ? '用鑰匙開門了，人倒在裡面，沒有反應！' : '用鑰匙開門了，他沒有反抗。');
  tacEvt(inc, B, 'milestone', '用備用鑰匙開門');
}
/** 當事人拿刀的現場，家屬可能已經受了傷 @param {any} inc @param {any} P */
function tacPsychMateHurt(inc, P) {
  P.hurt0 = 1;
  const f = P.fams.find((x) => x.type !== 'perpetrator');
  if (f && tacPsychWpn(P).blade && hsh(K(inc.x, inc.y), 92) < 0.4) f.hurt = 1;
}

/** 另一個人現在可以做的事：code 給 tacPsychMatePick，急的在前 @param {any} B @returns {{ code: string, e: string, n: string, f: number, c: number }[]} */
function tacPsychMateJobs(B) {
  const P = B.psych,
    q = P && P.phase === 'active' && !B.sq.some((x) => x.mate) && tacPsychMateFree(B);
  if (!q) return [];
  const L = P.fams.filter((x) => !x.boarded && x.type !== 'perpetrator' && x.heldBy == null && x.f === q.f),
    at = (x) => ({ f: x.f, c: x.c }),
    out = L.filter((x) => x.hurt === 1).map((x) => ({ code: 'c' + x.id, e: '🩹', n: '幫' + x.nm + '包紮', ...at(x) }));
  if (P.doorLocked && P.key === undefined && L[0])
    out.push({ code: 'd' + L[0].id, e: '🔑', n: '向' + L[0].nm + '問備用鑰匙', ...at(L[0]) });
  for (const x of L)
    if (x.hurt !== 1)
      out.push(
        tacPsychBadFam(B, x)
          ? { code: 'f' + x.id, e: '🚪', n: '把' + x.nm + '帶開安撫', ...at(x) }
          : { code: 'f' + x.id, e: '💬', n: '問' + x.nm + '病史', ...at(x) },
      );
  return out;
}
/** 拆開的那個人在做什麼 @param {any} B @param {any} q */
function tacPsychMateSay(B, q) {
  const m = q.mate,
    f = B.psych.fams.find((x) => x.id === m.id),
    nm = f ? f.nm : '家屬';
  if (m.ph === 'back') return '正在回來會合';
  return (m.ph === 'go' ? '走過去' : '正在') + { fam: (m.done ? '看著' : '問') + nm, cas: '幫' + nm + '包紮', door: '向' + nm + '問鑰匙' }[m.k]; // prettier-ignore
}
/** 分頭作業的按鈕（tac-duo.js） @param {any} B @param {string} code */
function tacPsychMatePick(B, code) {
  const P = B.psych;
  if (code === 'b') {
    for (const q of B.sq)
      if (q.mate) {
        tacPsychMateBack(B, q);
        q.mateNo = S.t + 30;
      }
    msg = '已叫回來會合';
    return;
  }
  const q = tacPsychMateFree(B),
    f = P.fams.find((x) => String(x.id) === code.slice(1));
  const to = { f: 'fam', c: 'cas', d: 'door' }[code[0]];
  if (!q || !f || !to) return;
  tacPsychMateGo(B, q, to, f);
  msg = q.cs + ' 一人留在當事人旁邊，一人過去找' + f.nm;
}
/** 拆開行動的那個人在畫面上的位置 @param {any} G @param {any} q */
function tacPsychMateAt(G, q) {
  const [x, y] = tacGxy(G, q.mate.vgx, q.mate.vgy);
  return { x, y, a: q.mate.ang || 0 };
}
