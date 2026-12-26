// 局長到醫院走一趟：聽取回饋、請急診喝飲料、陪等交接的隊員、探視病人（右欄急診俯視圖下方）
// 回饋都由現況與近期救護評鑑推得，讓救護品質有個閉環；只在玩家按下時寫入 S.hvisit，不用模擬亂數
'use strict';

/** 飲料費（萬）、同一間醫院間隔天數、同一天第 n 間的急診默契效果（之後只是心意） */
const HOSP_TEA_COST = 1,
  HOSP_TEA_DAYS = 3,
  HOSP_TEA_SYNC = [1.5, 0.5];
/** 陪隊員等交接的士氣效果（全局每天一次） */
const HOSP_CREW_MOR = 0.4;

/** 評鑑缺失（cz）在醫師口中怎麼講、去哪裡改善 @type {Record<string, [string, string, string]>} */
const HOSP_FB_CZ = {
  late: [
    '到的時候已經拖了一段時間。不是怪路上的人，是附近沒有車可以派。',
    'mgmt:new',
    '災害管理科：到場時間與分隊布點',
  ],
  noAls: ['現場需要高級救護，可是車上沒有 EMT-P，很多處置只能等到我這裡才做。', 'train', '訓練中心：EMT-P 培訓'],
  noCpr: ['送來之前那段時間沒有人壓胸。電話裡多教一句，差很多。', 'cc', '指揮中心：派遣員訓練'],
  gear: ['該用的器材車上沒有，隊員很努力，但巧婦難為無米之炊。', 'ems', '緊急救護科：救護器材'],
  dx: ['現場判讀跟我們最後的診斷不一樣。這很難，可以多開個案討論，我願意來講課。', 'train', '訓練中心：判讀複訓'],
  err: ['用藥有一個地方要檢討。我不想把人嚇跑，只希望下一位病人不會再遇到。', 'ems', '緊急救護科：評鑑與個案追蹤'],
};

/** 局長剛按下互動：站在護理站前，跟院內的人說幾句 @type {{ hi: number, l: string[], p?: any } | null} */
let hospBoss = null;
const HOSP_BOSS_CALL = new WeakMap();
/** 各互動當下的對話，單數句是局長說的 @type {Record<string, string[][]>} */
const HOSP_BOSS_SAY = {
  hear: [
    ['局長？您怎麼自己來了。', '來聽你們說，不要客氣。', '那我就不客氣了，您先坐。'],
    ['要先聽好的還是壞的？', '壞的先講。', '好，那要講久一點。'],
  ],
  tea: [
    ['今天是什麼日子？', '不是什麼日子，辛苦了。', '半糖少冰的先搶先贏！'],
    ['珍奶！有我的嗎？', '大夜的也有留，貼名字了。', '局長下次什麼時候來？'],
  ],
  crew: [
    ['局長好！我們…在等床。', '我知道，我陪你們等。', '那局長要不要順便幫我簽名？'],
    ['報告局長，還要一下子。', '不急，水喝了沒？', '還沒…現在喝。'],
  ],
  pt: [
    ['消防局長來看您喔。', '不用起來，躺著就好。', '那天真的謝謝他們…'],
    ['家屬在外面，要請他進來嗎？', '不打擾太久，兩分鐘就好。', '我女兒說要寫信給你們。'],
  ],
};

function hospVisitState() {
  if (!S.hvisit) S.hvisit = { day: 0, n: 0, crew: 0, hear: {}, tea: {}, pt: {} };
  const V = S.hvisit;
  if (V.day !== S.day) {
    V.day = S.day;
    V.n = 0;
  }
  return V;
}

/** 今天請過這間醫院喝飲料 @param {number} hi */
const hospTeaToday = (hi) => !!S.hvisit && S.hvisit.tea[hi] === S.day;

/** 只讀：這間醫院現在能做哪些互動 @param {number} hi */
function hospVisitInfo(hi) {
  const V = S.hvisit,
    tea = V && V.tea[hi],
    pt = hospVisitPt(hi);
  return {
    heard: !!V && V.hear[hi] === S.day,
    wait: tea == null ? 0 : Math.max(0, tea + HOSP_TEA_DAYS - S.day),
    sync: HOSP_TEA_SYNC[V && V.day === S.day ? V.n : 0] || 0,
    crews: hospvUnits(hi).here.length,
    crewed: !!V && V.crew === S.day,
    pt,
    seen: !!V && V.pt[hi] === S.day,
  };
}

/** 可以探視的病人：送來一段時間、病情較重的優先；沒有恢復心跳的不去打擾 @param {number} hi */
function hospVisitPt(hi) {
  return (
    hospPts(hi)
      .map((/** @type {any} */ x) => x.p)
      .filter((/** @type {any} */ p) => p.d !== 'ohca' && p.d !== 'psy' && S.t - p.t > 10)
      .sort((/** @type {any} */ a, /** @type {any} */ b) => b.c - a.c || b.t - a.t)[0] || null
  );
}

/**
 * 醫院的回饋：交接現況、近七天送來個案的評鑑、床位與轉送，最多三則
 * @param {number} hi @returns {Array<{ who: string, txt: string, tab?: string, go?: string }>}
 */
function hospFeedback(hi) {
  const n = HOSP[hi].n,
    E = hospLoad(hi),
    o = /** @type {Array<{ who: string, txt: string, tab?: string, go?: string }>} */ ([]);
  const rs = ((S.emsEval && S.emsEval.log) || []).filter(
      (r) => r.hosp === n && r.ok && !r.diverted && S.day - r.day <= 7,
    ),
    bad = rs.find((r) => (r.grade === 'def' || r.grade === 'liab' || r.err) && (r.cz || []).some((/** @type {string} */ c) => HOSP_FB_CZ[c])), // prettier-ignore
    good = rs.find((r) => r.rosc || r.grade === 'exc');
  if (bad) {
    const [txt, tab, go] = HOSP_FB_CZ[(bad.cz || []).find((/** @type {string} */ c) => HOSP_FB_CZ[c])];
    o.push({ who: '急診主任', txt: stnAgo(bad.day) + '那位「' + bad.name + '」，' + txt, tab, go });
  }
  if (good)
    o.push({
      who: '主治醫師',
      txt:
        stnAgo(good.day) +
        '那位「' +
        good.name +
        '」' +
        (good.rosc ? '，人送到的時候有心跳。請幫我跟那組隊員說一聲，他們做得很好。' : '處置得很完整，我們接手幾乎沒有空窗。'), // prettier-ignore
    });
  const X = S.emsX;
  if (hospRefToday(n, 'from'))
    o.push({ who: '護理長', txt: '今天有救護車到了又改送，我們也很難受。要是出發前就能看到床位，大家都不用白跑。', tab: 'ems', go: '緊急救護科：醫院量能與分流' }); // prettier-ignore
  else if (E.edPct >= 75 && !(X && X.coord))
    o.push({ who: '護理長', txt: '現在急診占床 ' + E.edPct + '%，擔架常常要等床才能還你們。有人專門協調送哪一家的話，會順很多。', tab: 'ems', go: '緊急救護科：急診分流協調員' }); // prettier-ignore
  const v = syncVal('er');
  if (v < 55)
    o.push({ who: '檢傷護理師', txt: '交班的格式每個分隊都不太一樣，有些要重問一輪。一起演練過幾次就會好。', tab: 'mgmt:sync', go: '災害管理科：各急診聯合演練' }); // prettier-ignore
  else if (v >= 75)
    o.push({ who: '檢傷護理師', txt: '你們的隊員一進門就照順序報，我手還沒寫完就已經講完了。配合得很順。' });
  if (!o.length)
    o.push({
      who: '護理長',
      txt: rs.length
        ? '這星期送來 ' + rs.length + ' 位，交接都算順利。有事我一定會講，沒講就是真的沒事。'
        : '最近比較少送到我們這裡，隊員有點面生了。有空多帶人來認認門。',
    });
  return o.slice(0, 3);
}

/** 執行互動 @param {string} act @param {number} hi */
function hospAct(act, hi) {
  const H = HOSP[hi];
  if (!H || !HOSP_BOSS_SAY[act]) return false;
  const I = hospVisitInfo(hi);
  if (act === 'hear') {
    if (I.heard) return false;
    hospVisitState().hear[hi] = S.day;
    msg = '到' + H.n + '急診坐了一會，聽醫護說了幾件事。';
  } else if (act === 'tea') {
    if (I.wait) return false;
    if (S.money < HOSP_TEA_COST) {
      msg = '經費不足，買不起飲料';
      return false;
    }
    const V = hospVisitState();
    S.money -= HOSP_TEA_COST;
    acctLog('psy', -HOSP_TEA_COST);
    V.tea[hi] = S.day;
    V.n++;
    const g = syncEnsure().er;
    g.v = Math.min(100, Math.round((g.v + I.sync) * 100) / 100);
    g.last = S.day;
    msg = '請' + H.n + '急診喝飲料' + (I.sync ? '，急診默契 +' + I.sync : '') + '（-' + fmtMoney(HOSP_TEA_COST) + '）';
  } else if (act === 'crew') {
    if (!I.crews || I.crewed) return false;
    hospVisitState().crew = S.day;
    hrMoraleEv(HOSP_CREW_MOR, '局長陪隊員等交接');
    msg = '在' + H.n + '陪隊員等交接，聊了幾句。士氣 +' + HOSP_CREW_MOR;
  } else {
    if (!I.pt || I.seen) return false;
    hospVisitState().pt[hi] = S.day;
    msg = '到病床邊看了' + I.pt.cs + ' 送來的病人，沒有帶記者。';
  }
  const T = HOSP_BOSS_SAY[act];
  hospBoss = { hi, l: T[talkHash(act + hi + '|' + S.day) % T.length], p: act === 'pt' && I.pt };
  return true;
}

/** 右欄：局長走訪 @param {number} hi */
function hospActHTML(hi) {
  const I = hospVisitInfo(hi);
  const b = (/** @type {string} */ act, /** @type {string} */ l, /** @type {boolean} */ dis, /** @type {string} */ s) =>
    '<button data-hospact="' +
    act +
    ':' +
    hi +
    '"' +
    (dis ? ' disabled' : '') +
    '>' +
    l +
    '</button><span class="sub">' +
    s +
    '</span>';
  let h = '<div class="hd mt">局長走訪</div><div class="stn-act">';
  if (!I.heard) h += b('hear', '👂 聽取回饋', false, '醫師、護理師怎麼看我們送來的病人。每天一次，不花錢。');
  else
    for (const f of hospFeedback(hi))
      h +=
        '<div class="stn-find"><b>💬 ' +
        f.who +
        '</b> ' +
        esc(f.txt) +
        (f.tab ? '<button class="trfold" data-hqtab="' + f.tab + '">' + esc(f.go || '') + ' →</button>' : '') +
        '</div>';
  h += b(
    'tea',
    '🧋 請急診喝飲料 ' + fmtMoney(HOSP_TEA_COST),
    I.wait > 0 || S.money < HOSP_TEA_COST,
    hospTeaToday(hi)
      ? '今天請過了，護理站還有兩杯。'
      : I.wait
        ? '這間 ' + I.wait + ' 天後才能再請。'
        : I.sync
          ? '急診默契 +' + I.sync + '，交接快一點點。每間 ' + HOSP_TEA_DAYS + ' 天一次。'
          : '今天已經請過兩間，這間只是心意，不加默契。',
  );
  if (I.crews && !I.crewed)
    h += b('crew', '🤝 陪隊員等交接', false, '院內有 ' + I.crews + ' 組人在交接。士氣 +' + HOSP_CREW_MOR + '，每天一次。'); // prettier-ignore
  if (I.pt && !I.seen) h += b('pt', '💐 探視病人', false, esc(I.pt.cs) + ' 送來的那位。純粹關心，不影響數值。');
  else if (I.seen) h += '<div class="sub">💐 今天探視過病人了。</div>';
  return h + '</div>';
}

/** 護理站桌上的飲料，與站在護理站前的局長；回傳說話中的泡泡 @param {any} G @param {any} L @param {any} Q @param {number} hi @param {number} t */
function hospBossDraw(G, L, Q, hi, t) {
  const st = Q.st;
  if (hospTeaToday(hi))
    for (let i = 0; i < 4; i++) {
      G.R(st.x + 3.05 + i * 0.36, st.y + 0.12, 0.27, 0.42, ['#c98d5a', '#e9c9a0', '#8fbf8a', '#c98d5a'][i]);
      G.R(st.x + 3.15 + i * 0.36, st.y - 0.06, 0.07, 0.24, '#dc2626');
    }
  if (!hospBoss || hospBoss.hi !== hi) return null;
  const b = hospCallNow(hospBoss, t, hospBoss.l, HOSP_BOSS_CALL);
  if (!b) return ((hospBoss = null), null);
  // 探視病人時站到床尾，護理師在旁邊；其他互動站在護理站前
  const v = hospBoss.p && hospPts(hi).find((/** @type {any} */ q) => q.p === (hospBoss && hospBoss.p)),
    bed = v && hospBedAt(v.p, v.loc, Q),
    at = bed ? hospWayBed(bed, L)[0] : [st.x + 6, Q.rows[0].ay + 0.25],
    who = bed ? [at[0] + 1.2, at[1]] : [st.x + 3.9, st.y + 1.3];
  G.man(at[0], at[1], bed && bed.up === 0 ? Math.PI / 2 : -Math.PI / 2, '#1e2a44', '#9aa3ad');
  if (bed) G.staff(who[0], who[1], Math.PI, 'nurse', hi, {});
  const q = b.i === 1 ? at : b.i && bed ? [bed.x + bed.w / 2, bed.y + bed.h / 2] : who;
  return { x: G.X(q[0]), y: G.Y(q[1]), s: b.s, a: b.a };
}
