// 側欄「待救的人」與「先開指揮站」：把最常要找的資訊排在最前面，點一下就跳到位置或派人過去
'use strict';

/** 正要去或已經在這一格救人的小組 @param {any} B @param {number} f @param {number} c */
const tacFocusBy = (B, f, c) =>
  B.sq.find(
    (/** @type {any} */ q) =>
      !q.down &&
      TAC_TASK[q.task] &&
      q.task !== 'idle' &&
      q.task !== 'exit' &&
      q.task !== 'station' &&
      // 只在旁邊處置、不會把人帶出來：沒被夾住的還要再派人去搬
      !(
        q.task === 'care' &&
        q.cwS &&
        !B.tri &&
        !B.triTagN &&
        q.f === f &&
        q.c === c &&
        !((tacCel(B, f, c).pin || 0) > 0)
      ) &&
      ((q.tf === f && q.tc === c) ||
        (q.f === f && q.c === c) ||
        // 繩索從上面垂降、雲梯停在外面：人不在那一格，但救的是那裡
        (q.task === 'rope' && !!q.rT && q.rT.f === f && q.rT.c === c) ||
        (q.task === 'ladder' && q.lf === f && q.lc === c)),
  );

/**
 * 目前知道位置的待救者：窗邊呼救、已找到、民眾指稱（還沒找到的不洩漏）；被夾住的另外列在「受困者」
 * @param {any} B
 */
function tacFocusList(B) {
  /** @type {Map<string, any>} */
  const M = new Map();
  const add = (/** @type {number} */ f, /** @type {number} */ c, /** @type {string} */ tx, /** @type {number} */ p) => {
    const k = f + ':' + c,
      o = M.get(k);
    if (!o) M.set(k, { f, c, tx, p, n: 1 });
    else if (o.p === p) o.n++;
    else if (p < o.p) Object.assign(o, { tx, p, n: 1 });
  };
  for (const v of B.civs || [])
    if (v.atWin && v.state !== 'rescued' && v.state !== 'dead') add(v.f, v.c, '窗邊呼救，' + tacWhyTag(v), 0);
  for (const x of B.cells) {
    if (x.vic > 0 && !((x.pin || 0) > 0) && (x.call || x.srch >= 1)) {
      add(x.f, x.c, x.call ? '窗邊呼救，' + tacWhyTag(x) : tacVicCond(x.vh)[0], x.call ? 0 : 1);
      const o = M.get(x.f + ':' + x.c);
      if (o.p === (x.call ? 0 : 1)) o.n = Math.max(o.n, x.vic);
    } else if (x.rep && x.srch < 1 && !(x.pin > 0 && x.vic > 0)) {
      const out = x.ledge && x.vic > 0;
      add(x.f, x.c, out ? '懸在外面，隨時可能掉下去' : '民眾說裡面有人', out ? 0 : 2);
    }
  }
  return [...M.values()].sort((a, b) => a.p - b.p || a.f - b.f);
}

/** 化學現場需要的防護等級，還沒辨識前一律當 A 級 @param {any} B */
const tacSuitNeed = (B) => (B.chemK ? ['F', 'C', 'B', 'A'][B.chem.lv] || 'A' : 'A');
/** 這一組的防護衣進得了這一格嗎（沒有化學品就不用管） @param {any} B @param {any} q @param {any} x */
function tacSuitOK(B, q, x) {
  if (!tacCbOn(B) || !((x.cz || 0) > 0.05 || (x.hz || 0) >= 2)) return true;
  const p = (/** @type {string} */ k) => (k === 'F' ? 0 : TAC_PPE[k].p);
  return p(q.ppe || 'F') >= p(tacSuitNeed(B));
}

/** 岸上搆不到、只有救生艇能到的位置 @param {any} B @param {number} f @param {number} c */
function tacBoatOnly(B, f, c) {
  const x = tacCel(B, f, c),
    n = B.L.N[c];
  return !!B.water && (!!x.sub || (!!n.water && tacWAdjShore(B, c) === null && !n.bar && !n.tetra));
}

/** 可以派去這一格的指令與小組：先用選取的小組，沒有就找待命中的 @param {any} B @param {number} f @param {number} c */
function tacFocusPick(B, f, c) {
  // 水域：依位置用拋繩、救生艇或上島，選第一個有人能做的
  if (B.water) {
    const ks = tacCel(B, f, c).sub ? ['bsrch'] : ['throw', 'bsrch', 'search'];
    const all = ks.map((k) => tacFocusPickK(B, f, c, k));
    const p = all.find((/** @type {any} */ y) => y.q);
    if (p) return p;
    // 離岸太遠或在水面下，又還沒有救生艇：岸上的小組幫不上忙
    return tacBoatOnly(B, f, c) ? { ...all[0], tag: '等救生艇', why: '岸上搆不到，要靠救生艇「水面搜救」' } : all[0];
  }
  // 懸在外牆：只有雲梯或繩索接得到，被夾住的也一樣
  const x = tacCel(B, f, c);
  if (x.ledge && x.vic > 0) {
    const all = ['ladder', 'rope'].map((k) => tacFocusPickK(B, f, c, k));
    return (
      all.find((/** @type {any} */ y) => y.q) || {
        ...all[1],
        tag: '等雲梯或救助組',
        why: '人懸在外面，要雲梯組「雲梯救援」或救助組「繩索救援」',
      }
    );
  }
  return tacFocusPickK(B, f, c, '');
}

/** 指定指令（空字串＝依現場狀況決定）時派誰 @param {any} B @param {number} f @param {number} c @param {string} want @returns {any} */
function tacFocusPickK(B, f, c, want) {
  const z = B.rtf && !B.rtf.cleared ? tacRtfZone(B, f, c) : '',
    x = tacCel(B, f, c),
    // 被夾住的先穩固（瓦礫先支撐）再破壞；其他人直接搜索救出
    k =
      want ||
      (z === 'warm'
        ? 'rtf'
        : !((x.pin || 0) > 0)
          ? tacFetchOn(x)
            ? 'fetch'
            : 'search'
          : x.rub
            ? x.shore
              ? 'extr'
              : 'shore'
            : x.stab
              ? 'extr'
              : 'stab'),
    can = (/** @type {any} */ q) => !q.tri && !tacCan(B, q, k, f, c) && !tacRefuse(B, q, k, f, c),
    ok = (/** @type {any} */ q) => can(q) && tacSuitOK(B, q, x);
  // 要戴面罩進去的現場不建議救護組進去，留著照顧救出來的人（玩家自己選了就照玩家的）
  const stay = (/** @type {any} */ q) => q.ty === 'ems' && tacNeedSCBA(B);
  if (z === 'hot') return { k, q: null, why: '還在熱區，等警方壓制後才能進去', tag: '熱區，等警方' };
  const sel = tacSelList(B),
    q =
      sel.find(ok) ||
      B.sq.find(
        (/** @type {any} */ x) =>
          (x.task === 'idle' || x.task === 'emsby') &&
          !x.prev &&
          !x.lv &&
          !x.rtfLock &&
          !stay(x) &&
          tacReady(x) &&
          ok(x),
      ) ||
      null;
  // 有人待命卻不能去：把原因講出來（救護組多半本來就不能進去，最後才用他們說明）
  const idle0 = q ? null : tacIdleWho(B),
    idle = idle0 && idle0.ty === 'ems' && stay(idle0) ? null : idle0;
  if (!q && B.sq.some((/** @type {any} */ y) => can(y) && !tacSuitOK(B, y, x)))
    return {
      k,
      q,
      suit: 1,
      tag: '先換防護衣',
      why: '那裡有化學品，防護衣不夠會受傷：先換「' + tacSuitNeed(B) + '級」',
    };
  return {
    k,
    q,
    nm: {
      rtf: '編成 RTF',
      search: '搜索救出',
      fetch: '搬運',
      shore: '架設支撐',
      stab: '穩固車輛',
      extr: '破壞救援',
      throw: '拋繩救援',
      bsrch: '水面搜救',
      ladder: '雲梯救援',
      rope: '繩索救援',
    }[k],
    why: q
      ? ''
      : sel.length
        ? sel[0].cs +
          '：' +
          ((sel[0].tri && '正在當檢傷官') || tacCan(B, sel[0], k, f, c) || '不能執行').replace(/^拒絕：/, '')
        : idle
          ? idle.cs +
            '現在不能去：' +
            tacRStr(tacCan(B, idle, k, f, c) || tacRefuse(B, idle, k, f, c)).replace(/^拒絕：/, '')
          : '沒有待命中的小組：先選一組，或叫支援',
  };
}

/** 人就在眼前、卻還在做次級搜索的小組：可以改成先搬運 @param {any} B @param {number} f @param {number} c */
const tacFocusS2 = (B, f, c) =>
  tacFetchOn(tacCel(B, f, c)) &&
  !B.sq.some((/** @type {any} */ q) => q.task === 'search' && q.tf === f && q.tc === c) &&
  B.sq.find((/** @type {any} */ q) => q.task === 'search2' && q.f === f && q.c === c && !tacCan(B, q, 'fetch', f, c));

/** 派人去待救者的位置 @param {any} inc @param {any} B @param {number} f @param {number} c */
function tacFocusSend(inc, B, f, c) {
  const s2 = tacFocusS2(B, f, c);
  if (s2) {
    if (tacOrder(inc, s2, 'fetch', f, c)) msg = s2.cs + ' 先把' + tacNm(B, f, c) + '的人帶出來';
    return;
  }
  const P = tacFocusPick(B, f, c);
  if (!P.q) {
    msg = P.why;
    return;
  }
  if (tacOrder(inc, P.q, P.k, f, c)) msg = P.q.cs + ' 去 ' + tacNm(B, f, c) + P.nm;
}

/** 把畫面切到那個位置：換樓層、鏡頭移過去，並閃一下外框 @param {any} inc @param {any} B @param {number} f @param {number} c */
function tacFocusSee(inc, B, f, c) {
  tacFloor(B, f - (TAC.vf || 0));
  TAC.see = { f, c, t: performance.now() };
  if (isMob()) TAC.mPane = '';
  if (tacRsOn(B)) tacRsSee(inc, c);
  else tacCamFit(inc);
}

/** 平面圖上閃動的外框（約 3 秒） @param {CanvasRenderingContext2D} g @param {any} G @param {number} vf */
function tacFocusDraw(g, G, vf) {
  const s = TAC.see;
  if (!s || s.f !== vf) return;
  const a = (performance.now() - s.t) / 3000;
  if (a >= 1) {
    TAC.see = null;
    return;
  }
  const r = G.r(s.c);
  if (!r) return;
  g.save();
  g.globalAlpha = Math.min(1, (1 - a) * 2) * (0.75 + 0.25 * Math.cos(a * 18));
  g.strokeStyle = '#fbbf24';
  g.lineWidth = 4;
  g.strokeRect(r[0] - 3, r[1] - 3, r[2] + 6, r[3] + 6);
  g.restore();
}

/**
 * 一列待救者：左邊點了看位置，右邊派人或顯示誰去了
 * @param {any} B @param {number} f @param {number} c @param {string} nm @param {string} sub 說明（HTML）
 */
function tacFocusRow(B, f, c, nm, sub) {
  const at = f + ':' + c,
    by = tacFocusBy(B, f, c),
    s2 = tacFocusS2(B, f, c),
    P = by ? null : tacFocusPick(B, f, c);
  return (
    '<div class="tfoc"><button class="see" data-tsee="' +
    at +
    '" title="在平面圖上看這個位置"><b>📍 ' +
    esc(nm) +
    '</b><span>' +
    sub +
    '</span></button>' +
    (s2
      ? '<button class="go" data-tsend="' +
        at +
        '" title="' +
        esc(s2.cs) +
        '正在複查這裡，改成先把看得到的人帶出來">' +
        esc(s2.cs) +
        ' 先搬運</button>'
      : by
        ? '<span class="by">' + esc(by.cs) + (by.f === f && by.c === c ? ' 已到' : ' 前往') + '</span>'
        : P && P.q
          ? '<button class="go" data-tsend="' +
            at +
            '" title="派 ' +
            esc(P.q.cs) +
            '：' +
            P.nm +
            '">' +
            (P.q.task === 'idle' || P.q.task === 'emsby' ? '派 ' : '改派 ') +
            esc(P.q.cs) +
            '</button>'
          : '<button class="by no" data-tsend="' +
            at +
            '" title="' +
            esc((P && P.why) || '') +
            '">' +
            ((P && P.tag) || '還沒有人去') +
            '<small>看原因</small></button>') +
    '</div>'
  );
}

/** 側欄：待救的人 @param {any} inc @param {any} B */
function tacFocusHTML(inc, B) {
  if (B.done || B.psych) return '';
  const L = tacFocusList(B);
  if (!L.length) return '';
  const rows = L.slice(0, 6).map((o) =>
    tacFocusRow(B, o.f, o.c, tacNm(B, o.f, o.c) + (o.n > 1 ? ' · ' + o.n + ' 人' : ''), esc(o.tx)),
  );
  return (
    '<div class="hd mt">待救的人</div>' +
    rows.join('') +
    (L.length > 6
      ? '<div class="sub">另外還有 ' + (L.length - 6) + ' 處，' + (B.out ? '平面圖上有標示' : '看左側樓層列') + '</div>'
      : '')
  );
}

/**
 * 側欄：指揮站與人員管制板還沒好時，直接給按鈕 @param {any} inc @param {any} B @param {boolean} noAcc 需要管制板但還沒有
 */
function tacIcpHTML(inc, B, noAcc) {
  if (B.done || (B.st.icp && !noAcc)) return '';
  if (!B.st.icp) {
    const why = tacStnPick(inc, B, 'icp', true).why,
      go = why ? tacReinfUnits(inc).go.find((u) => u.code === '41' || u.code === '指') : null;
    // 兩三組就處理得完、沒有火的小案件不需要指揮站，不要一直請玩家叫指揮車
    if (why && !go && tacNoFire(B) && B.sq.length <= 3 && !B.chem) return '';
    return (
      '<div class="note ticp"><span>還沒有指揮站：看不到幕僚建議' +
      (noAcc ? '，也沒有人員管制板可看各組氣量' : '') +
      '。</span>' +
      (!why
        ? '<button data-tstn="icp">🚩 開設指揮站</button>'
        : go
          ? '<small>' + esc(go.cs) + ' 在路上，到了就能開</small>'
          : incNoAutoDisp(inc) || inc.train || onScene(inc).some((u) => u.code === '41' || u.code === '指')
            ? '<small>' + esc(why) + '</small>'
            : '<button data-treq="cmd">叫指揮車來開站</button>') +
      '</div>'
    );
  }
  return (
    '<div class="note ticp"><span>' +
    (B.role.safety
      ? '安全官正在設置人員管制板，約 ' + tacRS(10) + '內看得到各組氣量。'
      : '沒有人員管制板，看不到各組氣量。') +
    '</span>' +
    (B.role.safety ? '' : '<button data-trole="safety">🦺 指派安全官</button>') +
    '</div>'
  );
}

/** 這一案發生什麼事：指揮中心接報的說明，先放第一句，要看全文再展開 @param {any} B */
function tacBriefHTML(B) {
  const t = !B.psych && !B.done ? B.intro || (B.sc && B.sc.brief) || '' : '';
  if (!t) return '';
  const i = t.search(/[。！]/),
    s = i > 0 ? t.slice(0, i + 1) : t,
    more = s.length < t.length;
  return (
    '<div class="hd mt">發生什麼事</div><div class="tbrief">' +
    esc(TAC.brief ? t : s) +
    (more ? ' <button data-tbrief="1">' + (TAC.brief ? '收合' : '看處置重點') + '</button>' : '') +
    '</div>'
  );
}
