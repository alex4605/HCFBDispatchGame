// 現場可以詢問的人：屋主、管理員、樓下的鄰居或目擊者，各站在地圖上的位置；玩家派一組走過去問（各題的回答在 tac-ops-ask.js）
// 誰在場由案件編號的雜湊決定，不耗用模擬亂數；也可能沒有人可以問
'use strict';

/** 屋外的民眾留在現場多久（遊戲秒）；管理員與樓下住戶不受限 */
const TAC_ASK_STAY = 240;
/** 問一題、聽完回答的時間（遊戲秒） */
const TAC_ASK_T = 4;
/** 誰先問：最清楚狀況的在前 @type {Record<string, number>} */
const TAC_ASK_RANK = { look: -1, wit: 0, owner: 1, guard: 2, near: 3 };

/** @param {any} inc @param {any} B @param {any} p */
function tacAskName(inc, B, p) {
  if (p.ty === 'look') return p.nm;
  if (p.ty === 'owner') return '屋主';
  if (p.ty === 'guard') return '管理員';
  if (p.ty === 'near' && p.asm) return '集合點民眾';
  if (p.ty === 'near') return B.by ? '樓下住戶' : '鄰居';
  return tacCivWho(inc);
}
/** @param {any} inc @param {any} B @param {any} p 例：東側門外的屋主 */
function tacAskAt(inc, B, p) {
  const n = tacAskName(inc, B, p);
  if (p.ty === 'look') return tacNm(B, p.f, p.c) + '的' + n;
  if (p.f >= 0) return '一樓管理室的' + n;
  return TAC_SDN[p.side] + '側' + (B.out ? '' : '門外') + '的' + n;
}
/** 這種人答得出哪些題目：鄰居不知道別人家的瓦斯與鑰匙 @param {any} p */
const tacAskTopics = (p) =>
  p.ty === 'look'
    ? ['tell']
    : TAC_ASK.filter((a) => p.ty !== 'near' || (a.k !== 'gas' && a.k !== 'lock')).map((a) => a.k);
/** 還沒問的題目 @param {any} p */
const tacAskLeft = (p) => tacAskTopics(p).filter((k) => !p.asked[k]);
/** 正在問（或正走過去問）這個人的小組 @param {any} B @param {any} p */
const tacAskBy = (B, p) => B.sq.find((/** @type {any} */ q) => q.task === 'ask' && q.askP === p.id && !q.down);

/** 到場時誰在外面 @param {any} inc @param {any} B */
function tacAskInit(inc, B) {
  const R = (/** @type {number} */ i) => hsh(inc.id * 17 + (B.sec ? B.sec.i * 7 : 0), 880 + i),
    side = B.sd[B.arr] && B.sd[B.arr].road ? B.arr : TAC_SIDES.find((s) => B.sd[s].road) || B.arr,
    P = /** @type {any[]} */ ([]),
    add = (/** @type {string} */ ty) =>
      P.push({ id: ty, ty, f: -1, c: 0, side, asked: {}, open: 0, seed: (inc.id * 53 + P.length * 211 + 9) & 0xffff });
  const home = KIND_SET.askOwner.has(inc.k) && !B.sc && !B.sdb && !B.hoax && !tacNoFire(B) && B.of >= B.bf,
    guard = !!(B.by && B.by.gd),
    hr = ((S.t % DAY_LEN) / DAY_LEN) * 24;
  if (home) {
    if (!B.civ.away && (inc.train || R(1) < 0.6)) add('owner');
    // 沒有另外畫出樓下住戶的現場，偶爾有鄰居在外面看
    if (!B.by && R(2) < 0.5) add('near');
  } else if (B.sdb || inc.train) add('wit');
  else if (!(guard && B.psych)) {
    // 半夜的廠房與店面多半沒有人
    const shut = /員工|店員/.test(tacCivWho(inc)) && hr < 6;
    if (R(1) < (shut ? 0.4 : guard ? 0.6 : 0.9)) add('wit');
  }
  B.civ.ppl = P;
}

/** 現在問得到的人（最清楚狀況的在前） @param {any} inc @param {any} B @returns {any[]} */
function tacAskList(inc, B) {
  const C = B.civ;
  if (!C || B.done) return [];
  if (!C.ppl) tacAskInit(inc, B);
  const P = C.ppl,
    by = B.by;
  if (by && by.gd) {
    let p = P.find((/** @type {any} */ x) => x.ty === 'guard');
    if (!p) P.push((p = { id: 'guard', ty: 'guard', asked: {}, open: 0, seed: by.gd.seed }));
    // 一樓進煙時管理員會自己走到外面
    const out = by.gd.st === 'out';
    p.f = out ? -1 : B.bf;
    p.c = out ? 0 : by.gd.c;
    p.side = by.side;
  }
  if (by && by.mode === 'fire' && !P.some((/** @type {any} */ x) => x.ty === 'near')) {
    // 第一個走到樓下的大人代表樓下住戶
    const n = by.ppl.find((/** @type {any} */ x) => x.st === 'out' && x.u >= 1 && !x.kid);
    if (n) P.push({ id: 'near', ty: 'near', n: n.id, f: -1, c: 0, side: by.side, asked: {}, open: 0, seed: n.seed });
  }
  // CIT 現場知道當事人狀況的旁人
  const lk = tacCrowdKnow(B);
  let lp = P.find((/** @type {any} */ x) => x.ty === 'look');
  if (lk) {
    if (!lp) P.push((lp = { id: 'look', ty: 'look', asked: {}, open: 1, seed: lk.seed }));
    lp.f = lk.f;
    lp.c = lk.c;
    lp.nm = lk.nm;
    lp.gx = lk.gx;
    lp.gy = lk.gy;
  }
  // 走到集合點的人也問得到
  if (
    !by &&
    B.asm &&
    B.asm.some((/** @type {any} */ x) => x.u >= 1) &&
    !P.some((/** @type {any} */ x) => x.ty === 'near')
  )
    P.push({
      id: 'near',
      ty: 'near',
      asm: 1,
      f: -1,
      c: 0,
      side: tacAsmSide(B),
      asked: {},
      open: 0,
      seed: B.asm[0].seed,
    });
  return P.filter((/** @type {any} */ p) =>
    p.ty === 'look' ? !!lk : p.ty === 'guard' || p.asm || (p.ty === 'near' && by) || S.t < C.until || tacAskBy(B, p),
  ).sort((/** @type {any} */ a, /** @type {any} */ b) => TAC_ASK_RANK[a.ty] - TAC_ASK_RANK[b.ty]);
}
/** 還有沒有人可以問 @param {any} B */
function tacCivOn(B) {
  const inc = S.inc.find((i) => i.tac === B || (i.tacS && i.tacS.includes(B)));
  return !!inc && tacAskList(inc, B).some((p) => tacAskLeft(p).length > 0);
}

/** 這一組能不能去問人（不看對象）；'' 表示可以 @param {any} B @param {any} q */
function tacAskWhy(B, q) {
  if (q.down) return '該組已倒地，等待 RIT 救援';
  if (q.ty === 'ladder' || q.ty === 'robot' || q.ty === 'boat') return '此組不負責詢問民眾';
  if (q.task === 'station') return '駐守站點中，請先撤除站點';
  if (q.rtfLock || q.tri) return '該組正在執行其他任務';
  if (q.carry || q.carryGas) return '正在搬運，請先送到屋外';
  if (q.tmv > 0) return '移車中';
  if (B.sp && B.sp.u === q.u) return '正在送水口加壓，離開會停水';
  return '';
}
/** @param {any} B @param {any} q @param {any} p */
function tacAskCan(B, q, p) {
  const w = tacAskWhy(B, q);
  if (w) return w;
  if (p.f < 0) return ''; // 人在裡面就先走出來再過去問
  return q.f === p.f && q.c === p.c ? '' : tacCan(B, q, 'move', p.f, p.c) || tacRefuse(B, q, 'move', p.f, p.c);
}

/** 下令去問 id 這個人（tacOrder 的 'ask'） @param {any} inc @param {any} B @param {any} q @param {string} id @param {any} quiet */
function tacAskOrder(inc, B, q, id, quiet) {
  const p = tacAskList(inc, B).find((x) => x.id === id),
    o = p && tacAskBy(B, p),
    why = !p
      ? '對方已經離開現場'
      : !tacAskLeft(p).length
        ? tacAskName(inc, B, p) + '知道的都問過了'
        : o && o !== q
          ? o.cs + ' 已經在問' + tacAskName(inc, B, p)
          : tacAskCan(B, q, p);
  if (why) {
    if (!quiet) tacNo(inc, q, why);
    return false;
  }
  if (q.task !== 'ask') q.askPc = q.pc ? 1 : 0;
  q.prev = null;
  q.wk = 0;
  q.ext = 0;
  q.dcd = 0;
  q.dto = null;
  tacDPClear(q);
  q.task = 'ask';
  q.askP = id;
  q.askK = '';
  tacAskAim(B, q, p);
  if (!quiet) radio(inc, q.cs, '收到，去問' + tacAskAt(inc, B, p) + '。');
  return true;
}
/** 目的地：室內走到對方那一間，屋外走到那一側 @param {any} B @param {any} q @param {any} p */
function tacAskAim(B, q, p) {
  q.tf = p.f;
  q.tc = p.f < 0 ? 0 : p.c;
  q.ws = p.f < 0 ? p.side : null;
  q.ent = p.f >= 0 && q.f < 0 ? tacBestEnt(B, q.side, p.f, p.c, false, q) : null;
}
/** 問完或問不成：回待命，原本歸 SOP 的組交回 SOP @param {any} q */
function tacAskEnd(q) {
  q.task = 'idle';
  q.wk = 0;
  q.ws = null;
  q.askP = q.askK = '';
  if (!q.askPc) q.pc = 0;
}
/** 面對面詢問：每題約 4 秒，指定的題目先問，問完自動待命 @param {any} inc @param {any} B @param {any} q @param {number} dt */
function tacAskWork(inc, B, q, dt) {
  const p = tacAskList(inc, B).find((x) => x.id === q.askP);
  if (!p) {
    radio(inc, q.cs, '對方已經離開現場，問不到人。');
    tacAskEnd(q);
    return;
  }
  // 管理員從管理室走到外面（或相反）：跟過去
  if (p.f !== q.f || (p.f >= 0 && p.c !== q.c) || (p.f < 0 && p.side !== q.side)) {
    if (q.tf !== p.f || (p.f >= 0 && q.tc !== p.c)) tacAskAim(B, q, p);
    else if (q.f >= 0) {
      radio(inc, q.cs, '走不到' + tacAskAt(inc, B, p) + '那裡。');
      tacAskEnd(q);
    }
    return;
  }
  tacCivOpen(inc, B, p, q.cs);
  q.wk += dt;
  if (q.wk < TAC_ASK_T) return;
  q.wk = 0;
  const L = tacAskLeft(p),
    k = q.askK && L.includes(q.askK) ? q.askK : L[0];
  q.askK = '';
  if (k) tacAsk(inc, B, p, k, q.cs);
  if (L.length > 1) return;
  radio(inc, q.cs, '問完' + tacAskName(inc, B, p) + '了，請先退到警戒線外；說得出位置的已標在平面圖上。');
  tacAskEnd(q);
}
/** 每步：對話泡泡倒數 @param {any} inc @param {any} B @param {number} dt */
function tacAskPeopleStep(inc, B, dt) {
  if (B.done || !B.civ) return;
  if (!B.civ.ppl) tacAskInit(inc, B);
  for (const p of B.civ.ppl) if (p.sayT > 0) p.sayT -= dt;
}
/** AI 指揮：到場就把最清楚狀況的人問一輪；只有鄰居時才問鄰居 @param {any} inc @param {any} B */
function tacAskAuto(inc, B) {
  const L = tacAskList(inc, B),
    main = L.filter((p) => p.ty !== 'near');
  for (const p of main.length ? main : L) for (const k of tacAskLeft(p)) tacAsk(inc, B, p, k, '現場指揮官');
}
/** 詢問進度 @param {any} B @param {any} q */
function tacAskProg(B, q) {
  const p = B.civ && B.civ.ppl && B.civ.ppl.find((/** @type {any} */ x) => x.id === q.askP);
  if (!p || q.wkS > 0 || (q.f < 0 && q.side !== p.side)) return null;
  const n = tacAskTopics(p).length;
  return { p: tacP01((n - tacAskLeft(p).length + (q.wk || 0) / TAC_ASK_T) / n), l: '詢問', col: '#f0dc8c' };
}

// ===== 派人：地圖上點人、側欄按鈕 =====
/** 派誰去問：先用選取的小組，沒有就找最近、待命中的 @param {any} inc @param {any} B @param {any} p */
function tacAskPick(inc, B, p) {
  const sel = tacSelList(B).find((q) => !tacAskCan(B, q, p));
  if (sel) return sel;
  const far = (/** @type {any} */ q) =>
    (tacIn(q) ? (p.f >= 0 ? 0 : 99) : tacWalk(q.side, p.side)) + (tacReady(q) ? 0 : 20);
  return B.sq
    .filter(
      (/** @type {any} */ q) =>
        (q.task === 'idle' || q.task === 'emsby') && !q.prev && !q.sdb && !q.tcert && !tacAskCan(B, q, p),
    )
    .sort((/** @type {any} */ a, /** @type {any} */ b) => far(a) - far(b))[0];
}
/** 去問 id 這個人；k 為先問的題目 @param {any} inc @param {any} B @param {string} id @param {string} [k] */
function tacAskGo(inc, B, id, k) {
  const p = tacAskList(inc, B).find((x) => x.id === id);
  if (!p) {
    msg = '對方已經離開現場';
    return false;
  }
  const t = k && TAC_ASK_ANS[k] ? k : '',
    on = tacAskBy(B, p);
  if (on) {
    if (t) on.askK = t;
    msg = on.cs + (t ? '：下一題先問「' + tacAskQ(B, t) + '」' : ' 已經在問' + tacAskName(inc, B, p));
    return true;
  }
  const sel = tacSelList(B),
    q = tacAskPick(inc, B, p);
  if (!q) {
    msg = sel.length
      ? '沒有待命中的小組可以派去問（' +
        sel[0].cs +
        (tacIn(sel[0]) ? '在現場裡面作業' : '：' + tacAskCan(B, sel[0], p).replace(/^拒絕：/, '')) +
        '）'
      : '沒有待命中的小組，請先選一組再派去詢問';
    return false;
  }
  if (!tacOrder(inc, q, 'ask', p.f, p.c, false, null, id)) return false;
  q.askK = t;
  msg = q.cs + ' 去問' + tacAskAt(inc, B, p);
  return true;
}
/** 題目的短名稱（按鈕用） @param {any} B @param {string} k */
function tacAskShort(B, k) {
  const nf = tacNoFire(B);
  return (
    {
      tell: '他怎麼了',
      who: nf && B.out ? '傷患人數' : '還有誰在裡面',
      fire: nf ? '事發位置' : '起火點',
      gas: nf ? '危險物' : '瓦斯危險物',
      lock: B.out ? '周邊障礙' : '門鎖鑰匙',
      layout: B.out ? '進出動線' : '樓層樓梯',
    }[k] || k
  );
}
/** 點地圖上的人開的選單 @param {any} B @param {any[]} qs @param {string} id */
function tacAskMenuHTML(B, qs, id) {
  const inc = findInc(TAC.id),
    p = inc && tacAskList(inc, B).find((x) => x.id === id);
  if (!inc || !p) return '<div class="tmn-no">對方已經離開現場</div>';
  const on = tacAskBy(B, p),
    q = on || tacAskPick(inc, B, p),
    L = tacAskLeft(p),
    item = (/** @type {string} */ k, /** @type {string} */ n, /** @type {string} */ x, /** @type {string} */ cls) =>
      '<button role="menuitem" data-tmenu="' + k + '"' + cls + '><i class="emo">💬</i><span>' + n + '</span>' + (x ? '<small>' + x + '</small>' : '') + '</button>'; // prettier-ignore
  const h =
    '<div class="tmn-t"><b>' + esc(tacAskAt(inc, B, p)) + '</b><span>' + (q ? esc(q.cs) : '未選小組') + '</span></div>';
  if (!L.length) return h + '<div class="tmn-no">知道的都問過了</div>';
  if (!q)
    return (
      h +
      '<div class="tmn-no">' +
      esc(qs.length ? tacAskCan(B, qs[0], p).replace(/^拒絕：/, '') : '沒有待命中的小組，請先選一組再點他') +
      '</div>'
    );
  return (
    h +
    (on ? '' : item('all', '派 ' + esc(q.cs) + ' 去問', qs.includes(q) ? '' : '最近待命', ' class="def"')) +
    L.map((k) => item(k, '先問' + tacAskShort(B, k), '', '')).join('')
  );
}
/** 概況分頁：現場可以詢問的人與對談紀錄 @param {any} inc @param {any} B */
function tacAskHTML(inc, B) {
  if (!B.civ) return '';
  const P = tacAskList(inc, B),
    log = B.civ.log || [];
  if (!P.length && !log.length)
    return S.t < B.civ.until && !B.done
      ? '<div class="hd mt">現場民眾</div><div class="sub">現場沒有可以詢問的人，' +
          (B.ship ? '船上' : '屋內') +
          '狀況要靠小組自己確認。</div>'
      : '';
  let h = '<div class="hd mt">現場民眾</div>';
  for (const p of P) {
    const on = tacAskBy(B, p),
      L = tacAskLeft(p);
    h +=
      '<div class="askp"><div class="row"><span>' +
      esc(tacAskAt(inc, B, p)) +
      '</span>' +
      (!L.length
        ? '<span class="sub">問完了</span>'
        : on
          ? '<span class="sub">' + esc(on.cs) + ' ' + (tacAskProg(B, on) ? '詢問中' : '前往中') + '</span>'
          : '<button data-tciv="' + p.id + ':">派一組去問</button>') +
      '</div><div class="askq">' +
      tacAskTopics(p)
        .map(
          (k) =>
          p.asked[k]
            ? '<span>✓ ' + tacAskShort(B, k) + '</span>'
            : '<button data-tciv="' + p.id + ':' + k + '" title="' + esc('先問：' + tacAskQ(B, k)) + '">' + tacAskShort(B, k) + '</button>', // prettier-ignore
        )
        .join('') +
      '</div></div>';
  }
  if (log.length)
    h +=
      '<div class="civlog">' +
      log
        .slice()
        .reverse()
        .map(
          (/** @type {any} */ l) =>
            '<div class="' + (l.w === '民' ? 'cm' : 'cf') + '"><b>' + esc(l.n || '') + '</b>' + esc(l.s) + '</div>',
        )
        .join('') +
      '</div>';
  return h;
}
