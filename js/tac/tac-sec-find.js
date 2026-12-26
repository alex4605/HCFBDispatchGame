// 大型現場的第二處現場：到場時只看得到第一處，人員在現場繞過一圈後才回報還有別處；
// 看過現場、評估過規模，指揮官才能宣告歷史性案件（宣告的效果在 tac-hist-phase.js）
'use strict';
const SEC_FIND_T = 18, // 現場有人作業多久後發現下一處（遊戲秒，約現場 3 分鐘）
  HIST_LOOK_T = 15; // 單一現場的大型事故：處置多久後看得出規模

/** 分區 i 是否已經發現（宣告後全部已知） */
const tacSecKnown = (inc, i) => !!inc.hist || inc.secFound === undefined || i < inc.secFound;
/** 目前已知的分區 */
const tacSecKnownBs = (inc) => (inc.tacS || []).filter((B, i) => tacSecKnown(inc, i));
const tacSecKnownN = (inc) => tacSecKnownBs(inc).length;

/** 發現下一處現場：回報、出現分區頁籤；玩家不在場時由現場自行分一半人車過去 */
function tacSecFind(inc, quiet) {
  const B = inc.tacS[inc.secFound];
  if (!B) return;
  inc.secFound++;
  inc.secT = 0;
  if (quiet) return;
  const watch = TAC.open && TAC.id === inc.id,
    left = tacSecLeft(B),
    u = tacSecRaw(inc).find((x) => x.st === 'work');
  radio(
    inc,
    u ? u.cs : '現場',
    '繞到另一側查看，回報：還有另一處現場【' + B.sec.n + '】' + (left ? '，估計 ' + left + ' 人待救！' : '！'),
  );
  if (B.sc && B.sc.brief) radio(inc, '受理', B.sc.brief);
  tacPaceCue(inc, 'sec' + inc.secFound, '發現另一處現場');
  if (watch) msg = '🔎 發現另一處現場【' + B.sec.sh + '】：可以從上方頁籤切過去看';
  else tacSecSplit(inc, true);
  tTopH = tSideH = tBotH = '';
}

/** 每幀：累計現場查看時間 */
function tacSecScout(inc, dt, first) {
  if (inc.hist || !first) return;
  if (!inc.tacS) {
    if (tacIsHistoric(inc, inc.tac)) inc.lookT = Math.min(HIST_LOOK_T, (inc.lookT || 0) + dt);
    return;
  }
  if (inc.secFound === undefined || inc.secFound >= inc.tacS.length) return;
  inc.secT = (inc.secT || 0) + dt;
  if (inc.secT >= SEC_FIND_T || tacSecKnownBs(inc).every((B) => B.done)) tacSecFind(inc);
}

/** 分一半人車到人最少的已知現場（正在搬運、裝載傷患或擔任指揮站的留下） */
function tacSecSplit(inc, silent) {
  const open = tacSecKnownBs(inc).filter((B) => !B.done);
  if (open.length < 2) return 0;
  const has = (B) => tacSecRaw(inc).filter((u) => u.st === 'work' && u.tsec === B.sec.i),
    by = open.sort((a, b) => has(b).length - has(a).length),
    from = by[0],
    to = by[by.length - 1];
  const us = has(from).sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : a.id - b.id));
  let n = 0;
  us.forEach((u, i) => {
    if (i % 2 === 0 || tacHistCanRecall(inc, u)) return;
    u.tsec = to.sec.i;
    u.tsecT = S.t + TAC_SECMV;
    n++;
  });
  if (n) radio(inc, '指揮官', n + ' 個單位由【' + from.sec.sh + '】轉往【' + to.sec.sh + '】。');
  if (!silent) msg = n ? '已分 ' + n + ' 個單位前往【' + to.sec.sh + '】' : '目前沒有可以抽調的單位';
  tTopH = tSideH = tBotH = '';
  return n;
}

/** 某一區還有火或還有人、卻沒有任何幫浦車（含正在過去的）時，從幫浦車最多的一區分一半過去；回傳調了幾輛 @param {Incident} inc */
function tacSecLendPump(inc) {
  const open = tacSecKnownBs(inc).filter((B) => !B.done);
  if (open.length < 2) return 0;
  const isP = (/** @type {any} */ u) => /^(11|12|16|17|57|機)$/.test(u.code),
    has = (/** @type {any} */ B) => tacSecRaw(inc).filter((u) => u.st === 'work' && isP(u) && u.tsec === B.sec.i);
  let n = 0;
  for (const to of open) {
    if (has(to).length) continue;
    const from = open.reduce((a, b) => (has(b).length > has(a).length ? b : a)),
      L = has(from).filter((u) => !tacHistCanRecall(inc, u)),
      k = Math.min(L.length, Math.floor(has(from).length / 2));
    if (!k) continue;
    for (const u of L.slice(-k)) {
      u.tsec = to.sec.i;
      u.tsecT = S.t + TAC_SECMV;
    }
    n += k;
    radio(inc, '指揮官', '【' + to.sec.sh + '】還沒有水線，從【' + from.sec.sh + '】調 ' + k + ' 輛幫浦車過去。');
  }
  return n;
}

/** 宣告門檻：規模要真的撐得起總指揮體系（待救＋救出＋罹難 5 人以上，或不只一處現場） */
const HIST_MIN_VIC = 5;
/** 現在這件案子的規模（已知各分區的待救與罹難人數） @param {Incident} inc */
function tacHistScale(inc) {
  const Bs = inc.tacS ? tacSecKnownBs(inc) : [inc.tac];
  return Bs.reduce((a, B) => a + (B ? (B.vtot || 0) + (B.lost || 0) + (B.resc || 0) : 0), 0);
}
/** 看過現場，規模也夠大，可以宣告了嗎（只有 2 名傷患的氣爆不算歷史性案件） */
const tacHistReady = (inc) =>
  tacHistCan(inc) &&
  (inc.tacS ? tacSecKnownN(inc) > 1 : (inc.lookT || 0) >= HIST_LOOK_T && tacHistScale(inc) >= HIST_MIN_VIC);

/** 右側卡片：發現另一處現場、宣告歷史性案件 */
function tacHistOfferHTML(inc) {
  if (inc.hist) return '';
  const Bs = tacSecKnownBs(inc),
    vic = (inc.tacS ? Bs : [inc.tac]).reduce((a, B) => a + (B.vtot || 0), 0),
    empty = Bs.length > 1 && Bs.find((B) => !B.done && !tacSecRaw(inc).some((u) => u.tsec === B.sec.i));
  let h = '';
  if (empty)
    h +=
      '<div class="th-next urg"><div class="th-next-hd">🔎 還有另一處現場</div><b>' +
      esc(empty.sec.n) +
      '</b><span>那邊目前沒有人。之後到場的車會依需要分配，也可以現在就分人過去。</span>' +
      '<button data-thsplit="1">🚶 分一半人車過去</button></div>';
  if (tacHistReady(inc))
    h +=
      '<div class="th-next"><div class="th-next-hd">📣 事故規模</div><b>' +
      (Bs.length > 1 ? Bs.length + ' 處現場、' : '') +
      '傷患約 ' +
      vic +
      ' 名</b><span>宣告歷史性案件後，市府、警察局和志工會進駐；上方會多出「總指揮總覽」，可以在周邊開設集結區、醫療站等站點。你正在指揮的現場維持由你指揮。</span>' +
      '<button data-thlv="1" class="th-btn-take">📣 宣告歷史性案件</button></div>';
  return h;
}
