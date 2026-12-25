// CIT 現場的旁人：同層鄰居、街上路人、校園師生、警察機關的洽公民眾；圍觀會讓看得到的當事人更激動，可以請警方或老師勸離
// 誰在場、站在哪裡、做什麼都用固定雜湊決定，不耗用模擬亂數；人數上限不隨螢幕大小改變，手機與電腦的難度相同
'use strict';

/** 看得到的旁人每秒讓情緒上升多少：一般人、拿手機拍的人，以及合計上限 */
const TAC_CROWD_EMO = 0.08;
const TAC_CROWD_FILM = 0.15;
const TAC_CROWD_CAP = 0.4;
/** 街頭看熱鬧的人離當事人的距離（平面格）：最近、最遠；多遠以內看得到 */
const TAC_CROWD_NEAR = 0.6;
const TAC_CROWD_FAR = 1.9;
const TAC_CROWD_SEE = 1.5;
/** 勸離要多久（遊戲秒）：員警在同一層、員警在門外、老師或管理員 */
const TAC_CROWD_T = { pol: 5, polOut: 9, lead: 8 };
/** 第一組到場後多久，AI 與 SOP 才自己請人勸離（先留時間給玩家決定） */
const TAC_CROWD_AI = 15;
/** 知道當事人發生什麼事之後，言語降階的效率 */
const TAC_CROWD_KNOWN = 1.1;

/** 各種場所的旁人：人數範圍、稱呼、拿手機拍的比例 @type {Record<string, {n: number[], nm: string, film: number}>} */
const TAC_CROWD_K = {
  street: { n: [4, 9], nm: '路人', film: 0.35 },
  campus: { n: [4, 7], nm: '學生', film: 0.3 },
  police: { n: [1, 3], nm: '洽公民眾', film: 0 },
  office: { n: [2, 4], nm: '旁人', film: 0.1 },
  home: { n: [1, 4], nm: '鄰居', film: 0.12 },
};

/** 旁人說的話 @type {Record<string, string[]>} */
const TAC_CROWD_SAY = {
  street: ['發生什麼事？', '有人報警了嗎？', '借過一下…', '他剛剛還好好的。', '不要拍人家啦。'],
  campus: ['他還好嗎？', '要不要找老師？', '不要拍啦！', '先不要傳到群組。'],
  police: ['請問還要等多久？', '那邊怎麼了？'],
  office: ['需要幫忙嗎？', '我們先退開一點。'],
  home: ['剛剛聲音好大。', '需要幫忙嗎？', '小聲一點，不要一直看。', '他家人在嗎？'],
  go: ['好，我們先離開。', '走啦，不要看了。', '好好好，我走。'],
  slow: ['我站遠一點也不行喔？'],
  run: ['快走快走！', '危險，退後！'],
  over: ['沒事就好。', '走吧，讓他休息。'],
};

/** 這是哪一種場所 @param {any} B */
function tacCrowdKind(B) {
  const k = B.psych.incKind;
  if (B.out) return 'street';
  if (k === 'campus' || B.T.school) return 'campus';
  if (k === 'polfake' || k === 'polesc') return 'police';
  return B.T.home ? 'home' : 'office';
}

/** 這一格能不能站旁人：街頭只站人行道，不站車道 @param {any} B @param {any} n */
const tacCrowdCellOK = (B, n) => (B.out ? n.ty === 'hall' && !!n.walk : n.ty === 'hall');

/** 可以站的位置，離當事人近的在前；彼此與門口都留出空間 @param {any} B @param {(a: number, b: number) => number} H @param {number} max */
function tacCrowdSpots(B, H, max) {
  const p = B.psych.pat,
    /** @type {any[]} */ C = [],
    /** @type {any[]} */ L = [];
  for (const n of B.L.N) {
    if (!tacCrowdCellOK(B, n)) continue;
    const near = n.nb.includes(p.c) ? 0 : 1,
      m = 0.12,
      doors = B.out ? [] : n.nb.map((/** @type {number} */ o) => tacByDoor(B, n.c, o));
    for (let i = 0; i < 16; i++) {
      const x = n.gx + m + (n.gw - 2 * m) * H(n.c * 20 + i, 41),
        y = n.gy + m + (n.gh - 2 * m) * H(n.c * 20 + i, 42),
        d = Math.hypot(x - p.vgx, y - p.vgy);
      if (B.out ? d < TAC_CROWD_NEAR || d > TAC_CROWD_FAR : d < 0.4) continue;
      if (doors.some((/** @type {number[]} */ q) => Math.hypot(q[0] - x, q[1] - y) < 0.24)) continue;
      C.push({ c: n.c, x, y, o: d + (B.out ? 0 : near * 0.7) });
    }
  }
  C.sort((a, b) => a.o - b.o);
  for (const q of C) {
    if (L.length >= max) break;
    if (L.some((s) => Math.hypot(s.x - q.x, s.y - q.y) < 0.3)) continue;
    // 走廊狹窄：同一段最多站三個人，留路給救護
    if (!B.out && L.filter((s) => s.c === q.c).length >= 3) continue;
    L.push(q);
  }
  return L;
}

/** 旁人從哪裡來：街頭從人行道另一頭，建物內從樓梯間 @param {any} B @param {number} c @param {number} h */
function tacCrowdFrom(B, c, h) {
  const p = B.psych.pat,
    way = (/** @type {any} */ n) => tacPath(B, p.f, c, p.f, n.c, true),
    A = B.L.N.filter(
      (/** @type {any} */ n) =>
        n.c !== p.c && (B.out ? tacCrowdCellOK(B, n) && n.c !== c : n.ty === 'stair') && way(n).length,
    ),
    // 街上的人沿著人行道走，不穿越車道
    W = B.out ? A.filter((/** @type {any} */ n) => way(n).every((q) => B.L.N[q[1]].walk)) : A,
    L = W.length ? W : A;
  if (!L.length) return c;
  if (!B.out) return L[Math.floor(h * L.length)].c;
  L.sort((/** @type {any} */ a, /** @type {any} */ b) => {
    const d = (/** @type {any} */ n) => Math.hypot(n.gx + n.gw / 2 - p.vgx, n.gy + n.gh / 2 - p.vgy);
    return d(b) - d(a);
  });
  return L[Math.floor(h * Math.min(3, L.length))].c;
}

/** 決定這個現場有哪些旁人（第一步推演時呼叫一次；訓練關卡沒有旁人） @param {any} inc @param {any} B */
function tacCrowdInit(inc, B) {
  const P = B.psych,
    k = tacCrowdKind(B),
    K = TAC_CROWD_K[k],
    H = (/** @type {number} */ a, /** @type {number} */ b) => hsh(inc.id * 37 + a, 900 + b),
    hr = ((S.t % DAY_LEN) / DAY_LEN) * 24,
    wx = sirenWx();
  P.crowd = { k, ppl: /** @type {any[]} */ ([]), t: 0, sayT: 6, act: /** @type {any} */ (null), moved: 0, know: 0 };
  if (P.isTrain7 || inc.train || P.pat.f < 0 || !tacCel(B, P.pat.f, P.pat.c)) return;
  // 深夜人少；下雨時街上人少
  let n = K.n[0] + Math.floor(H(1, 1) * (K.n[1] - K.n[0] + 1));
  if (hr < 6 || hr >= 23) n = Math.round(n * 0.4);
  if (wx && B.out) n = Math.round(n * (1 - 0.6 * wx.rain));
  const sp = tacCrowdSpots(B, H, n);
  sp.forEach((s, i) => {
    const from = B.L.N[tacCrowdFrom(B, s.c, H(i, 2))],
      lead = k === 'campus' && i === sp.length - 1 && n > 1;
    P.crowd.ppl.push({
      id: i,
      nm: lead ? '老師' : k === 'police' && i === 0 ? '值班同仁' : K.nm,
      lead: lead ? 1 : 0,
      film: !lead && !(k === 'police' && i === 0) && H(i, 3) < K.film ? 1 : 0,
      know: !lead && (k === 'home' ? i === 0 : H(i, 4) < 0.3) ? 1 : 0,
      f: P.pat.f,
      c: from.c,
      gx: from.gx + from.gw * (0.3 + 0.4 * H(i, 5)),
      gy: from.gy + from.gh * (0.3 + 0.4 * H(i, 6)),
      a: 0,
      to: { c: s.c, x: s.x, y: s.y },
      // 先後走過來；不是住家的現場，救護到場時約一半的人已經在看
      st: 'wait',
      d: 3 + H(i, 7) * (k === 'street' ? 40 : 25) + i * 1.5,
      wp: [],
      wt: 0,
      kid: 0,
      old: !lead && k !== 'campus' && H(i, 8) < 0.2 ? 1 : 0,
      seed: (inc.id * 89 + i * 157 + 31) & 0xffff,
      say: '',
      sayT: 0,
    });
  });
  if (k !== 'home')
    for (const p of P.crowd.ppl)
      if (H(p.id, 9) < 0.5) Object.assign(p, { st: 'look', c: p.to.c, gx: p.to.x, gy: p.to.y });
  // 至少有人知道狀況的比例約一半，只留第一位，不必逐一詢問
  let kn = 0;
  for (const p of P.crowd.ppl) {
    if (p.know && kn++) p.know = 0;
    if (p.know) p.d = 1 + p.d * 0.2;
  }
}

/** 走到同一層的某一點 @param {any} B @param {any} p @param {number} c @param {number} x @param {number} y */
function tacCrowdGo(B, p, c, x, y) {
  if (p.c === c) {
    p.wp = [{ f: p.f, c, x, y }];
    return true;
  }
  const w = tacByRoute(B, p, p.f, c);
  if (!w) return false;
  w[w.length - 1].x = x;
  w[w.length - 1].y = y;
  p.wp = w;
  return true;
}

/** 看不看得到當事人：同一層、門開著；街頭以距離計 @param {any} B @param {any} p */
function tacCrowdSees(B, p) {
  const P = B.psych,
    a = P.pat;
  if (p.st !== 'look' || a.f !== p.f || a.carried || P.doorLocked) return false;
  if (B.out) return Math.hypot(p.gx - a.vgx, p.gy - a.vgy) < TAC_CROWD_SEE;
  return a.c === p.c || (B.L.N[a.c].nb.includes(p.c) && !tacShut(B, a.f, a.c, p.c));
}
/** 看得到當事人的旁人 @param {any} B @returns {any[]} */
const tacCrowdSeen = (B) =>
  B.psych && B.psych.crowd ? B.psych.crowd.ppl.filter((/** @type {any} */ p) => tacCrowdSees(B, p)) : [];

/** 圍觀讓情緒每秒上升多少（老師與值班同仁不算圍觀） @param {any} B */
function tacCrowdEmo(B) {
  let s = 0;
  for (const p of tacCrowdSeen(B)) if (!p.lead && p.nm !== '值班同仁') s += p.film ? TAC_CROWD_FILM : TAC_CROWD_EMO;
  return Math.min(TAC_CROWD_CAP, s);
}

/** 旁人說一句話；同時間只有一個人說話 @param {any} C @param {any} p @param {string} k @param {number} n */
function tacCrowdTalk(C, p, k, n) {
  for (const o of C.ppl) o.sayT = 0;
  const L = TAC_CROWD_SAY[k];
  p.say = L[Math.floor(hsh(p.seed + n, 63) * L.length)];
  p.sayT = 3.5;
}

/** 全部的人離開：k 為 go 被勸離、run 逃開、over 事情結束 @param {any} C @param {string} k */
function tacCrowdLeave(C, k) {
  const L = C.ppl.filter((/** @type {any} */ p) => p.st !== 'gone' && !p.bye);
  L.forEach((/** @type {any} */ p, /** @type {number} */ i) => {
    p.bye = k;
    // 有人會多看幾眼才走；老師最後走
    const slow = k === 'go' && !p.lead && hsh(p.seed, 65) < 0.18;
    p.d =
      k === 'run'
        ? i * 0.15
        : 0.5 + i * (k === 'go' ? 0.9 : 2.2) + (slow ? 7 : 0) + (k === 'go' && p.know && !C.know ? 25 : 0);
    p.slow = slow ? 1 : 0;
  });
  const t = L.find((/** @type {any} */ p) => p.st === 'look' && p.slow) || L.find((/** @type {any} */ p) => p.st === 'look'); // prettier-ignore
  if (t) tacCrowdTalk(C, t, t.slow ? 'slow' : k, 7);
}

/** 一個旁人的行動 @param {any} B @param {any} C @param {any} p @param {number} dt */
function tacCrowdPerson(B, C, p, dt) {
  if (p.sayT > 0) p.sayT -= dt;
  if (p.st === 'gone') return;
  p.d -= dt;
  if (p.bye && p.st !== 'leave') {
    if (p.st === 'wait') {
      p.st = 'gone';
      return;
    }
    if (p.d > 0 && p.bye !== 'run') return;
    const n = B.L.N[tacCrowdFrom(B, p.c, hsh(p.seed, 66))];
    p.st = tacCrowdGo(B, p, n.c, n.gx + n.gw * 0.5, n.gy + n.gh * 0.5) ? 'leave' : 'gone';
    return;
  }
  if (p.st === 'wait') {
    if (p.d > 0) return;
    p.st = tacCrowdGo(B, p, p.to.c, p.to.x, p.to.y) ? 'come' : 'gone';
    return;
  }
  if (!p.wp.length) return;
  const r = tacByWalk(B, p, dt, TAC_BY_V * (p.old ? 0.6 : 1) * (p.bye === 'run' ? 2 : 1));
  if (!r) return;
  p.wp = [];
  p.st = p.st === 'leave' || r < 0 ? 'gone' : 'look';
}

/** 誰能勸離：pol 沒有牽制家屬的員警、lead 老師或管理員 @param {any} B @returns {{pol: any, lead: string}} */
function tacCrowdWho(B) {
  const P = B.psych,
    C = P.crowd,
    free = P.pol.filter((/** @type {any} */ p) => p.holdFam == null && !p.boarded && !p.accompanying);
  // 會大聲喝斥的員警放最後；同一層的先
  free.sort(
    (/** @type {any} */ a, /** @type {any} */ b) =>
      (a.behavior === 'escalate' ? 1 : 0) - (b.behavior === 'escalate' ? 1 : 0) ||
      (a.f === P.pat.f ? 0 : 1) - (b.f === P.pat.f ? 0 : 1),
  );
  const t = C.ppl.find((/** @type {any} */ p) => p.lead && p.st === 'look' && !p.bye),
    duty = C.ppl.find((/** @type {any} */ p) => p.nm === '值班同仁' && p.st === 'look' && !p.bye),
    gd = B.by && B.by.gd && B.by.gd.st !== 'out';
  return { pol: free[0] || null, lead: t ? '老師' : duty ? '值班同仁' : gd ? '管理員' : '' };
}
/** 還沒被勸離、已經在看的一般旁人 @param {any} C */
const tacCrowdLook = (C) =>
  C.ppl.filter((/** @type {any} */ p) => !p.bye && (p.st === 'look' || p.st === 'come') && !p.lead && p.nm !== '值班同仁'); // prettier-ignore

/** 請人勸離旁人；k 為 pol 或 lead @param {any} inc @param {any} B @param {string} k @param {boolean} [quiet] */
function tacCrowdClear(inc, B, k, quiet) {
  const P = B.psych,
    C = P && P.crowd;
  if (!C || C.act || P.phase !== 'active' || !tacCrowdLook(C).length) return false;
  const w = tacCrowdWho(B);
  if (k === 'pol' ? !w.pol : !w.lead) {
    if (!quiet) msg = k === 'pol' ? '沒有空得出手的員警' : '現場沒有人能帶他們離開';
    return false;
  }
  const p = k === 'pol' ? w.pol : null,
    nm = p ? p.cs : w.lead;
  C.act = { k, id: p ? p.id : -1, nm, t: p ? (p.f === P.pat.f ? TAC_CROWD_T.pol : TAC_CROWD_T.polOut) : TAC_CROWD_T.lead }; // prettier-ignore
  C.act.t0 = C.act.t;
  radio(inc, C.crew ? '現場指揮官' : '指揮中心', '請' + nm + '把旁邊的人帶開，不要圍觀、不要拍攝。');
  return true;
}

/** 勸離進行中 @param {any} inc @param {any} B @param {any} C @param {number} dt */
function tacCrowdAct(inc, B, C, dt) {
  const P = B.psych,
    A = C.act;
  A.t -= dt;
  const p = A.k === 'pol' ? P.pol.find((/** @type {any} */ x) => x.id === A.id) : null;
  // 員警中途被叫去牽制家屬：先停下來
  if (A.k === 'pol' && (!p || p.holdFam != null)) {
    C.act = null;
    return;
  }
  if (A.t > 0) return;
  C.act = null;
  C.moved = 1;
  tacCrowdLeave(C, 'go');
  const loud = p && p.behavior === 'escalate' && !P.doorLocked && tacPsychSameOrAdj(B, p, P.pat) > 0;
  if (loud) {
    // 大聲喝斥旁人，當事人也聽得到
    P.emo = Math.min(100, P.emo + 5);
    radio(inc, A.nm, '看什麼看！通通給我離開！');
    radio(inc, '現場警告', '員警喝斥旁人的聲音太大，' + P.prof.patLbl + '跟著緊張起來。');
  } else
    radio(inc, A.nm, A.k === 'pol' ? '麻煩大家往外移，給他一點空間，也請不要拍攝。' : '大家跟我走，這裡交給專業人員。');
}

/** 每步推演 @param {any} inc @param {any} B @param {number} dt */
function tacCrowdStep(inc, B, dt) {
  const P = B.psych;
  if (!P.crowd) tacCrowdInit(inc, B);
  const C = P.crowd;
  if (!C.ppl.length) return;
  C.t += dt;
  if (B.sq.some((/** @type {any} */ q) => !q.down)) C.crew = (C.crew || 0) + dt;
  // 失控時旁人自己跑開；開始送醫或結束後慢慢散去
  if (!C.end && P.phase !== 'active') {
    C.end = 1;
    C.act = null;
    tacCrowdLeave(C, P.phase === 'rtf' ? 'run' : 'over');
  } else if (!C.end && (P.transported || P.pat.carried || P.pat.state === 'walking')) {
    C.end = 1;
    C.act = null;
    tacCrowdLeave(C, 'over');
  }
  if (C.act) tacCrowdAct(inc, B, C, dt);
  for (const p of C.ppl) tacCrowdPerson(B, C, p, dt);
  C.sayT -= dt;
  if (C.sayT <= 0) {
    C.sayT = 8;
    const L = C.ppl.filter((/** @type {any} */ p) => p.st === 'look' && !p.bye && !p.lead);
    if (L.length) tacCrowdTalk(C, L[Math.floor(hsh(inc.id + Math.floor(C.t), 83) * L.length)], C.k, Math.floor(C.t));
  }
}

/** AI 指揮與 SOP：圍觀的人夠多、當事人還沒平靜時就請人勸離 @param {any} inc @param {any} B */
function tacCrowdAI(inc, B) {
  const P = B.psych,
    C = P.crowd;
  if (!C || C.act || !(C.crew > TAC_CROWD_AI) || P.emo <= 45 || tacCrowdSeen(B).filter((p) => !p.lead).length < 2)
    return;
  const w = tacCrowdWho(B);
  if (w.lead) tacCrowdClear(inc, B, 'lead', true);
  else if (w.pol && !(w.pol.behavior === 'escalate' && w.pol.f === P.pat.f)) tacCrowdClear(inc, B, 'pol', true);
}

/** 知道狀況、還在現場的旁人（可以派小組去問）；被勸離時會多等一下 @param {any} B */
const tacCrowdKnow = (B) =>
  B.psych && B.psych.crowd && B.psych.phase === 'active' && B.psych.crowd.ppl.find((/** @type {any} */ p) => p.know && p.st === 'look' && (!p.bye || p.bye === 'go')); // prettier-ignore

/** 旁人知道的事：問到之後言語降階比較順利 @param {any} B */
function tacCrowdTell(B) {
  const P = B.psych,
    dv = ['他們最近常常吵架，今天特別大聲。', '她之前有來敲我家的門，說很害怕。'],
    L = {
      street: [
        '他剛剛在講電話，講到一半就哭了。',
        '他說錢包被偷，沒有人理他。',
        '他常在這附近，平常人很好，今天沒看到他弟弟。',
      ],
      campus: ['他今天收到成績就沒講話了。', '他跟很要好的朋友吵架，群組裡都在講。', '他說不想讓爸媽知道。'],
      police: ['他等很久了，說有人在跟蹤他。', '他一直說想打電話給姊姊。'],
      office: ['他早上就說身體不舒服。', '他最近常常一個人坐在那邊。'],
      home: [
        '他最近常常整晚沒睡，走來走去。',
        '他媽媽上個月過世，後來就很少出門。',
        '他很喜歡那隻狗，提到狗會比較平靜。',
      ],
    }[/** @type {'street'} */ (P.crowd.k)];
  P.crowd.know = 1;
  if (P.dvMode) return dv[P.crowd.ppl[0].seed % 2];
  return L[Math.floor(hsh(P.pat.c + P.crowd.ppl[0].seed, 67) * L.length)];
}

/** 側欄：旁人人數、影響與勸離按鈕 @param {any} B */
function tacCrowdHTML(B) {
  const P = B.psych,
    C = P.crowd;
  if (!C || !C.ppl.length || P.transported || P.phase !== 'active') return '';
  const L = tacCrowdLook(C),
    seen = tacCrowdSeen(B).filter((p) => !p.lead && p.nm !== '值班同仁'),
    film = seen.filter((p) => p.film).length,
    w = tacCrowdWho(B);
  if (!L.length && !C.moved && !C.act) return '';
  let h =
    '<div class="row"><span>👥 圍觀旁人</span><span>' +
    (L.length
      ? L.length + ' 人' + (seen.length ? ' · <b style="color:var(--amb)">' + seen.length + ' 人看得到' + (film ? '，' + film + ' 人在拍' : '') + '</b>' : ' · <span class="sub">看不到當事人</span>') // prettier-ignore
      : '<b style="color:var(--grn)">已散開</b>') +
    '</span></div>';
  if (C.know) h += '<div class="sub" style="margin:0 0 3px">已問到誘因，言語降階比較順利</div>';
  if (C.act) return h + '<div class="sub" style="margin:0 0 3px">' + esc(C.act.nm) + ' 勸離中…</div>';
  if (!L.length) return h;
  const loud = w.pol && w.pol.behavior === 'escalate' && tacPsychSameOrAdj(B, w.pol, P.pat) > 0,
    b = (/** @type {string} */ k, /** @type {string} */ s, /** @type {string} */ t) =>
      '<button data-tcrowd="' + k + '" title="' + esc(t) + '">' + esc(s) + '</button>';
  const bs =
    (w.lead ? b('lead', '請' + w.lead + '帶開', '約 ' + TAC_CROWD_T.lead + ' 秒，不需要員警') : '') +
    (w.pol ? b('pol', '👮 請員警勸離', w.pol.cs + (loud ? '會大聲喝斥，當事人可能更激動' : '會請大家往外移')) : '');
  return h + (bs ? '<div class="tbtns">' + bs + '</div>' : '<div class="sub">還沒有員警或老師可以勸離</div>');
}
