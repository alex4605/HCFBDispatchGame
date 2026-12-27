// 警察、海巡自主輕搜救：默契夠高時，到場的員警、岸巡隊員與巡防艇會自己分區找人，指揮官可以請他們待命或繼續
// 只做不必破壞、不靠專業裝備的部分：步道、林地、岸際。溪溝、斷崖、被壓住的人與水下搜索仍由消防處理
// 狀態在 B.ps：hold 請他們待命、ask 指揮官開口請過、T 各組。找到線索的機率用雜湊，不呼叫 rng()
'use strict';

const TAC_PS_AG = {
  pol: { n: '警方', cs: '警方搜索組', col: '#93c5fd' },
  cga: { n: '海巡', cs: '岸巡搜索組', col: '#fdba74' },
};
const TAC_PS_LAND = new Set(['trail', 'woods', 'hut', 'ridge']); // 走得到、不必繩索的地形
const TAC_PS_T = { cell: 3.2, sea: 5, look: 15, shore: 8, throw: 9, ring: 6, pick: 14 }; // 各動作秒數
const TAC_PS_FIND = 0.5; // 走過一遍就找到人的機率；其餘多半只找到線索
const TAC_PS_CLUE = 0.85;

/** 現場適不適合 @param {any} B */
const tacPsScene = (B) => !!(B.sar || (B.water && B.water.mode !== 'flood'));
/** 這一格現在有沒有警察或海巡在找，消防就不必重複派人 @param {any} B @param {number} c */
const tacPsAt = (B, c) =>
  !!B.ps && B.ps.T.some((/** @type {any} */ p) => p.kd === 'foot' && p.st !== 'back' && p.tc === c);
/** 離岸最遠那一排水域：巡防艇吃水深，只在這裡走 @param {any} B @returns {number[]} */
function tacPsOuter(B) {
  if (!B.water || B.water.var === 'river') return [];
  const os = B.water.roadSide === 'n' ? 's' : 'n';
  return B.L.N.filter((n) => n.water && !n.tetra && !n.bar && n.edge.includes(os))
    .sort((a, b) => a.gx - b.gx)
    .map((n) => n.c);
}
/** 徒步的人走得到的地方 @param {any} B @param {number} c */
function tacPsWalk(B, c) {
  if (B.water) return tacWCanLand(B, c);
  const n = B.L.N[c];
  return !!n && (!!n.lane || TAC_PS_LAND.has(n.kind));
}
/** 消防小組正在或正要去這一格 @param {any} B @param {number} c */
const tacPsCrew = (B, c) =>
  B.sq.some(
    (/** @type {any} */ q) =>
      !q.down &&
      (((q.task === 'throw' || q.task === 'trv') && q.wTgt === c) || (q.tf === 0 && q.tc === c && q.task !== 'exit')),
  );
/** 目前要不要出動 @param {any} inc @param {any} B @param {string} ag */
function tacPsWant(inc, B, ag) {
  if (!psHere(inc, ag) || B.ps.hold[ag] || (ag === 'cga' && !B.water)) return false;
  const m = psMode(inc, ag);
  return m === 2 || (m === 1 && !!B.ps.ask[ag]);
}
/** 新的一組，從場外走進來 @param {any} B @param {string} ag @param {string} kd @param {number} i */
function tacPsNew(B, ag, kd, i) {
  const cs = kd === 'boat' ? '海巡巡防艇' : TAC_PS_AG[ag].cs + (i ? '二' : '');
  return {
    id: ag + kd + i,
    ag,
    kd,
    cs,
    n: 2,
    c: -1,
    nc: -1,
    tc: -1,
    mv: 0,
    st: 'idle',
    wk: 0,
    vx: -1,
    pk: null,
    vh: 0,
  };
}
/** 出動 @param {any} inc @param {any} B @param {string} ag */
function tacPsGo(inc, B, ag) {
  const T = B.ps.T,
    n = ag === 'pol' && syncVal('pol') >= PS_TWO ? 2 : 1;
  for (let i = 0; i < n; i++) T.push(tacPsNew(B, ag, 'foot', i));
  if (ag === 'cga' && tacPsOuter(B).length) T.push(tacPsNew(B, ag, 'boat', 0));
  const by = B.ps.ask[ag] ? '收到，' : '';
  radio(
    inc,
    TAC_PS_AG[ag].n,
    by +
      (ag === 'cga'
        ? '岸巡隊員沿岸邊找人，巡防艇在外側來回看，近岸跟水下請消防負責。'
        : B.water
          ? '員警沿岸邊幫忙看人、問目擊民眾，下水的部分請消防負責。'
          : '員警從步道跟林地開始幫忙找，溪溝和斷崖請消防負責。'),
  );
  tacEvt(inc, B, 'milestone', TAC_PS_AG[ag].n + '協助輕搜救');
}
/** 請他們待命，或繼續幫忙 @param {any} inc @param {any} B @param {string} ag */
function tacPsTog(inc, B, ag) {
  const P = B.ps;
  if (!P || !TAC_PS_AG[ag] || !psHere(inc, ag) || !psMode(inc, ag)) return;
  if (tacPsWant(inc, B, ag)) {
    P.hold[ag] = 1;
    P.ask[ag] = 0;
    radio(inc, '現場', '請' + TAC_PS_AG[ag].n + '搜索人員先退回外圍待命。');
  } else {
    P.hold[ag] = 0;
    P.ask[ag] = 1;
    radio(inc, '現場', '請' + TAC_PS_AG[ag].n + '協助搜索。');
  }
}

/** 往目標走一步；到了回傳 true。目標 -1 是場外 @param {any} B @param {any} p @param {number} dt */
function tacPsMove(B, p, dt) {
  // 走到一半改變目標：先走完這一格再轉向
  if (p.mv <= 0) {
    if (p.c === p.tc) return true;
    p.nc = tacPsNext(B, p);
  }
  p.mv += dt / (p.kd === 'boat' ? TAC_PS_T.sea : TAC_PS_T.cell);
  if (p.mv < 1) return false;
  p.mv = 0;
  p.c = p.nc;
  return p.c === p.tc;
}
/** 下一格 @param {any} B @param {any} p @returns {number} */
function tacPsNext(B, p) {
  if (p.kd === 'boat') {
    const O = tacPsOuter(B),
      i = O.indexOf(p.c);
    // 從海面一側進出，沿著最外排移動
    if (i < 0) return O[0];
    if (p.tc < 0) return i ? O[i - 1] : -1;
    return O[i + Math.sign(O.indexOf(p.tc) - i)];
  }
  const ok = (/** @type {number} */ _f, /** @type {number} */ c) => tacPsWalk(B, c),
    E = B.ents.filter((/** @type {any} */ e) => tacPsWalk(B, e.c)),
    len = (/** @type {number} */ a, /** @type {number} */ b) =>
      a === b ? 1 : tacWatRtfPath(B, 0, a, 0, b, ok).length + 1 || 99;
  if (!E.length) return p.tc;
  if (p.c < 0) return E.reduce((m, e) => (len(e.c, p.tc) < len(m.c, p.tc) ? e : m)).c;
  if (p.tc < 0) {
    if (E.some((e) => e.c === p.c)) return -1;
    const e = E.reduce((m, x) => (len(p.c, x.c) < len(p.c, m.c) ? x : m));
    return (tacWatRtfPath(B, 0, p.c, 0, e.c, ok)[0] || [0, -1])[1];
  }
  return (tacWatRtfPath(B, 0, p.c, 0, p.tc, ok)[0] || [0, p.tc])[1];
}
/** 換一件事做 @param {any} p @param {string} st @param {number} tc @param {number} [vx] */
function tacPsTo(p, st, tc, vx) {
  p.st = st;
  p.wk = 0;
  p.vx = vx === undefined ? -1 : vx;
  p.tc = tc;
}
/** 離目前位置最近的一格 @param {any} B @param {any} p @param {number[]} L */
function tacPsNear(B, p, L) {
  const at = B.L.N[p.c < 0 ? B.ents[0].c : p.c],
    d = (/** @type {number} */ c) => Math.hypot(B.L.N[c].gx - at.gx, B.L.N[c].gy - at.gy);
  return L.length ? L.reduce((a, b) => (d(b) < d(a) ? b : a)) : -1;
}

/** 山區、林地：找下一件事 @param {any} inc @param {any} B @param {any} p */
function tacPsPickLand(inc, B, p) {
  const free = (/** @type {any} */ x) =>
    x.ty === 'room' &&
    tacPsWalk(B, x.c) &&
    !x.ledge &&
    !tacPsCrew(B, x.c) &&
    !B.ps.T.some((/** @type {any} */ o) => o !== p && o.tc === x.c && o.st !== 'back');
  const seen = tacPsNear(B, p, B.cells.filter((/** @type {any} */ x) => x.vic > 0 && (x.rep || x.sl) && free(x)).map((/** @type {any} */ x) => x.c)); // prettier-ignore
  if (seen >= 0) return tacPsTo(p, 'help', seen);
  const c = tacPsNear(B, p, B.cells.filter((/** @type {any} */ x) => x.sl < 1 && free(x)).map((/** @type {any} */ x) => x.c)); // prettier-ignore
  if (c >= 0) return tacPsTo(p, 'look', c);
  if (!B.ps.end && !B.cells.some((/** @type {any} */ x) => x.sl < 1 && x.ty === 'room' && tacPsWalk(B, x.c))) {
    B.ps.end = 1;
    radio(inc, p.cs, '步道和林地都走過一遍了，剩下的地形我們下不去，在步道口接人。');
  }
}
/** 走過一遍：找到人、找到線索，或什麼都沒有 @param {any} inc @param {any} B @param {any} p @param {any} x */
function tacPsLooked(inc, B, p, x) {
  tacPrim(B, x, 0);
  const nm = tacNm(B, 0, x.c);
  if (x.hid > 0) {
    const r = hsh(inc.id * 31 + x.c, 921);
    if (r < TAC_PS_FIND) {
      x.vic += x.hid;
      x.hid = 0;
    } else if (r < TAC_PS_CLUE && !x.rep) {
      x.rep = 1;
      radio(inc, p.cs, nm + '撿到隨身物品，人應該就在附近，請消防帶器材過來細找。');
      tacEvt(inc, B, 'milestone', p.cs + '在' + nm + '發現線索');
    }
  }
  if (x.vic > 0) {
    x.rep = 1;
    radio(inc, p.cs, nm + '找到 ' + x.vic + ' 名！');
    tacEvt(inc, B, 'victim', p.cs + '在' + nm + '找到 ' + x.vic + ' 名');
    tacPsTo(p, 'help', x.c);
  } else tacPsTo(p, 'idle', p.c);
}
/** 陪在民眾旁邊：走得動就帶出去，走不動或失溫就保暖、等消防 @param {any} inc @param {any} B @param {any} p @param {any} x @param {number} dt */
function tacPsHelp(inc, B, p, x, dt) {
  if (!(x.vic > 0)) return tacPsTo(p, 'idle', p.c);
  if (!x.hypo && tacVicAmbulatory(x)) {
    p.pk = tacVicTake(x, 1, 0);
    x.vic--;
    p.vh = x.vh;
    radio(inc, p.cs, tacNm(B, 0, x.c) + '這位走得動，我們陪他走出去。');
    return tacPsTo(p, 'esc', -1);
  }
  if (!p.wk) radio(inc, p.cs, tacNm(B, 0, x.c) + '這位不適合自己走，我們先保暖陪著，請消防帶擔架過來。');
  p.wk += dt;
  if (x.hypo) x.vh = Math.min(0.95, x.vh + dt * 0.0012); // 蓋毯子只能減緩失溫，復溫還是要救護
}

/** 岸際：看得到又丟得到的人先處理，其餘沿岸走一遍 @param {any} inc @param {any} B @param {any} p */
function tacPsPickShore(inc, B, p) {
  const W = B.water,
    mine = (/** @type {number} */ c) => B.ps.T.some((/** @type {any} */ o) => o !== p && o.vx === c);
  const v = B.cells.find((/** @type {any} */ x) => {
    const n = B.L.N[x.c];
    return (
      x.vic > 0 && !x.sub && n.water && !n.bar && !n.tetra && !(p.ag === 'pol' && x.buoy) &&
      tacWAdjShore(B, x.c) !== null && !tacPsCrew(B, x.c) && !mine(x.c)
    ); // prettier-ignore
  });
  if (v) return tacPsTo(p, 'throw', tacWAdjShore(B, v.c), v.c);
  const S0 = B.L.N.filter((/** @type {any} */ n) => n.ty === 'room' && n.shore && !n.farbank).map((/** @type {any} */ n) => n.c),
    seen = (W.psSeen = W.psSeen || []),
    left = S0.filter((/** @type {number} */ c) => !seen.includes(c) && !B.ps.T.some((/** @type {any} */ o) => o !== p && o.tc === c)); // prettier-ignore
  if (left.length) return tacPsTo(p, 'shore', tacPsNear(B, p, left));
  if (!W.wit && seen.length >= S0.length) {
    W.wit = 1;
    if (B.cells.some((/** @type {any} */ x) => x.sub)) {
      radio(inc, p.cs, '問到目擊民眾了，下水位置跟「最後看到」對得起來，救生艇可以從那裡縮小範圍找。');
      tacEvt(inc, B, 'milestone', '目擊民眾確認落水位置');
    }
  }
  // 走完了就在岸邊來回看著水面
  const o = S0.filter((/** @type {number} */ c) => c !== p.c);
  if (o.length) tacPsTo(p, 'shore', o[Math.floor(hsh(Math.floor(S.t), 922) * o.length)]);
}
/** 岸邊拋繩：海巡會把人拉上來，警方只丟救生圈讓他抓著 @param {any} inc @param {any} B @param {any} p @param {number} dt */
function tacPsThrow(inc, B, p, dt) {
  const x = tacCel(B, 0, p.vx);
  if (!x || !(x.vic > 0) || x.sub || tacWAdjShore(B, x.c) !== p.c) return tacPsTo(p, 'idle', p.c);
  p.wk += dt / (p.ag === 'cga' ? TAC_PS_T.throw : TAC_PS_T.ring);
  if (p.wk < 1) return;
  if (p.ag === 'pol') {
    x.buoy = 1;
    radio(inc, p.cs, tacNm(B, 0, x.c) + '那位抓到救生圈了，暫時不會漂走，請消防來拉。');
    tacEvt(inc, B, 'milestone', '員警拋救生圈穩住落水者');
    return tacPsTo(p, 'idle', p.c);
  }
  p.pk = tacVicTake(x, 1, 1);
  x.vic--;
  p.vh = x.vh;
  radio(inc, p.cs, '拋繩拉上來 1 名，送過去交給救護。');
  tacPsTo(p, 'esc', -1);
}
/** 巡防艇：在外側來回看，看到漂流的人就靠過去撈 @param {any} inc @param {any} B @param {any} p @param {number} dt */
function tacPsBoat(inc, B, p, dt) {
  const O = tacPsOuter(B),
    ok = (/** @type {any} */ x) => x.vic > 0 && !x.sub && O.includes(x.c) && !B.sq.some((/** @type {any} */ q) => q.task === 'bsrch' && q.f === 0 && q.c === x.c && !q.down); // prettier-ignore
  if (p.st !== 'pick' || !ok(tacCel(B, 0, p.vx))) {
    const v = B.cells.find(ok);
    if (v) {
      tacPsTo(p, 'pick', v.c, v.c);
      radio(inc, p.cs, '看到' + tacNm(B, 0, v.c) + '有人，我們靠過去接。');
    } else if (p.st !== 'sweep') tacPsTo(p, 'sweep', O[O.length - 1]);
  }
  if (!tacPsMove(B, p, dt)) return;
  if (p.st === 'sweep') return tacPsTo(p, 'sweep', p.c === O[0] ? O[O.length - 1] : O[0]);
  p.wk += dt / TAC_PS_T.pick;
  if (p.wk < 1) return;
  const x = tacCel(B, 0, p.vx);
  x.vic--;
  radio(inc, p.cs, '撈起 1 名，送回岸邊交給救護。');
  tacPatient(inc, B, x.vh, '海巡');
  tacPsTo(p, 'idle', p.c);
}

/** 徒步的一組 @param {any} inc @param {any} B @param {any} p @param {number} dt */
function tacPsFoot(inc, B, p, dt) {
  // 走到一半目標沒了或消防先到：換下一件事
  if (p.st === 'help' && !(tacCel(B, 0, p.tc).vic > 0)) tacPsTo(p, 'idle', p.c);
  if (p.st === 'throw' && !(tacCel(B, 0, p.vx).vic > 0)) tacPsTo(p, 'idle', p.c);
  if (p.st === 'idle') B.water ? tacPsPickShore(inc, B, p) : tacPsPickLand(inc, B, p);
  if (!tacPsMove(B, p, dt) || p.st === 'idle') return;
  if (p.st === 'esc') {
    tacPatient(inc, B, p.vh, p.cs, 0, B.water ? undefined : { walk: 1 });
    p.pk = null;
    tacPsTo(p, 'idle', p.c);
  } else if (p.st === 'throw') tacPsThrow(inc, B, p, dt);
  else if (p.st === 'help') tacPsHelp(inc, B, p, tacCel(B, 0, p.c), dt);
  else {
    p.wk += dt / (p.st === 'shore' ? TAC_PS_T.shore : TAC_PS_T.look);
    if (p.wk < 1) return;
    if (p.st === 'look') return tacPsLooked(inc, B, p, tacCel(B, 0, p.c));
    if (!B.water.psSeen.includes(p.c)) B.water.psSeen.push(p.c);
    tacPsTo(p, 'idle', p.c);
  }
}
/** 每幀 @param {any} inc @param {any} B @param {number} dt */
function tacPsStep(inc, B, dt) {
  if (!tacPsScene(B) || !psFits(inc, B.sar ? 'pol' : 'cga') && !psFits(inc, 'pol')) return; // prettier-ignore
  const P = (B.ps = B.ps || { hold: { pol: 0, cga: 0 }, ask: { pol: 0, cga: 0 }, T: [], end: 0 });
  for (const ag of ['pol', 'cga']) {
    const want = tacPsWant(inc, B, ag),
      T = P.T.filter((/** @type {any} */ p) => p.ag === ag);
    if (want && !T.length) tacPsGo(inc, B, ag);
    // 帶著人的先把人送出去再撤；改變主意又請他們幫忙，退到一半就掉頭
    for (const p of T)
      if (!want && p.st !== 'esc' && p.st !== 'back') tacPsTo(p, 'back', -1);
      else if (want && p.st === 'back') tacPsTo(p, 'idle', p.c);
  }
  if (B.water) for (const x of B.cells) if (x.buoy && !(x.vic > 0)) x.buoy = 0;
  for (const p of P.T)
    if (p.st === 'back') tacPsMove(B, p, dt);
    else if (p.kd === 'boat') tacPsBoat(inc, B, p, dt);
    else tacPsFoot(inc, B, p, dt);
  P.T = P.T.filter((/** @type {any} */ p) => p.st !== 'back' || p.c !== -1);
}

/** 正在做什麼 @param {any} B @param {any} p */
function tacPsDoing(B, p) {
  const at = p.tc >= 0 ? tacNm(B, 0, p.tc) : '';
  if (p.st === 'pick') return '在' + at + '接落水者';
  if (p.kd === 'boat') return p.st === 'back' ? '離開中' : '在外側來回搜索';
  return (
    {
      look: '在' + at + '找人',
      help: '陪在' + at + '的民眾旁邊',
      shore: '沿岸查看' + at,
      throw: p.ag === 'cga' ? '在' + at + '拋繩救人' : '在' + at + '拋救生圈',
      esc: '帶 1 名民眾出來',
      back: '退回外圍',
    }[p.st] || '看著現場，隨時接人'
  );
}
/** 側欄：各單位在做什麼，與待命／協助按鈕 @param {any} inc @param {any} B */
function tacPsHTML(inc, B) {
  if (!B.ps) return '';
  let h = '';
  for (const ag of ['pol', 'cga']) {
    if (!psHere(inc, ag) || !psFits(inc, ag) || (ag === 'cga' && !B.water)) continue;
    const A = TAC_PS_AG[ag],
      m = psMode(inc, ag),
      on = tacPsWant(inc, B, ag);
    h +=
      '<div class="row"><span>' +
      A.n +
      '協助搜索</span><span>' +
      (m
        ? '<button data-tps="' +
          ag +
          '" aria-pressed="' +
          on +
          '">' +
          (on ? '請他們先待命' : '請他們幫忙找') +
          '</button>'
        : '<span class="sub">默契 ' + PS_ASK + ' 以上才會幫忙找（目前 ' + Math.round(syncVal(ag)) + '）</span>') +
      '</span></div>';
    for (const p of B.ps.T)
      if (p.ag === ag) h += '<div class="sub" style="color:' + A.col + '">' + p.cs + '：' + tacPsDoing(B, p) + '</div>';
  }
  return h;
}

registerTacScenario({
  id: 'partner',
  priority: 40,
  step: tacPsStep,
  readyDone: (B) => !B.ps || !B.ps.T.some((/** @type {any} */ p) => p.st === 'esc'),
  structHTML: tacPsHTML,
  overlay: tacPsOverlay,
});
