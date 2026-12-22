// 複合災害：特殊日的多波連鎖版本，規模隨分隊數解鎖（25／35／45 隊）
// 一場複合災害共用同一份應變措施、停休命令與結算，依序經過數波；波與波之間有短暫空檔可補啟措施
// 後一波會混入前一波的餘波案件；受災分隊在該波期間整備較慢。各波沿用 sday.js 的定義，不另外要求裁示
// 特殊日的災害進線量也在這裡依分隊數放大（背景進線在特殊日固定為開局頻率）
'use strict';
// 只在複合災害中出現的一波：強震後工業區管線與儲槽受損
SDAY.indus = {
  n: '工業區連鎖災害',
  ic: '🏭',
  sub: 1,
  lv: ['工業區管線受損', '石化工業區連鎖災害'],
  lead: [0, 0],
  dur: [130, 170],
  iv: [15, 10],
  warn: ['', ''],
  pool: [
    ['chemfire', 1.2, 'i'],
    ['nh3leak', 1, 'i'],
    ['gas', 3],
    ['mfire', 3],
    ['burn', 1.5, 'i'],
    ['co', 1.5],
    ['asthma', 1.5],
    ['majorind', 0.5, 'i', 1],
    ['gasblast', 0.4, 'i', 1],
  ],
};
/** nst：解鎖分隊數；st：各波 [種類, 等級]；say：進入該波時的說明 */
const SDAY_COMP = {
  storm: {
    n: '颱風水患複合災害',
    ic: '🌀',
    nst: 25,
    st: [
      ['typhoon', 1],
      ['rain', 1],
      ['outage', 0],
    ],
    say: [
      '強烈颱風登陸，路樹與招牌掉落案件湧入',
      '颱風引進西南氣流，低窪地區開始淹水，沿河分隊進出受阻',
      '變電所泡水跳脫，淹水未退又遇停電',
    ],
  },
  quake: {
    n: '強震連鎖災害',
    ic: '🫨',
    nst: 35,
    st: [
      ['quake', 1],
      ['indus', 1],
      ['quake', 0],
    ],
    say: [
      '規模 6.8，本市震度 6 強，部分分隊廳舍受損',
      '工業區管線破裂起火，化災與火警同時發生',
      '規模 5.6 餘震，受損建物再度傳出災情',
    ],
  },
  heat: {
    n: '焚風大火與土石流',
    ic: '🔥',
    nst: 45,
    st: [
      ['wildfire', 1],
      ['outage', 1],
      ['rain', 1],
    ],
    say: [
      '焚風助長山林大火，山區主火場爆發',
      '輸電線路遭大火燒斷，全市大範圍停電',
      '豪雨澆熄山火，焚燒過的山坡開始土石滑動',
    ],
  },
};
const SDAY_COMP_GAP = 45; // 兩波之間的空檔（秒）
const SDAY_COMP_P = 0.45; // 規模足夠後，隨機特殊日為複合災害的機率
const SDAY_COMP_MIX = 0.25; // 後面幾波混入前一波案件的比例
const SDAY_SCALE = 0.4; // 分隊數每增加一倍，災害進線量增加的比例
const SDAY_HIT_S = 14; // 受災分隊多出的整備秒數
const SDAY_EOC_JOB = 0.6; // 應變中心開設時，派遣席佔席時間倍率

const SDAY_LOSS = 0.6; // 一場災害中逾時扣分的上限（占災前評鑑），重創但不會一場就失去指揮權

/** 逾時扣分：真實災害進行或收尾期間累計有上限 @param {Incident} inc */
function sdayPen(inc) {
  const s = S.sday,
    cur = s && (s.cur || s.wrap);
  if (!cur || cur.k === 'resilience' || !cur.st || !(cur.st.rep0 > 0)) return inc.pen;
  const p = Math.max(0, Math.min(inc.pen, cur.st.rep0 * SDAY_LOSS - (cur.st.loss || 0)));
  cur.st.loss = (cur.st.loss || 0) + p;
  return Math.round(p * 10) / 10;
}

/** 災害進線量倍率：開局 1，51 隊約 2 @returns {number} */
function sdayScale() {
  const gen = Math.max(SPAWN_BASE_ST, (S.nst | 0) - SPAWN_PORT_N);
  return 1 + (gen / SPAWN_BASE_ST - 1) * SDAY_SCALE;
}

/** 目前規模解鎖的複合災害 */
function sdayCompOpen() {
  return Object.keys(SDAY_COMP).filter((k) => (S.nst | 0) >= SDAY_COMP[k].nst);
}

/** 事件名稱與圖示（複合災害用整場的名稱） */
function sdayEvName(ev) {
  return ev.comp && SDAY_COMP[ev.comp] ? SDAY_COMP[ev.comp].n : sdayName(ev.k, ev.lv);
}
function sdayEvIc(ev) {
  return ev.comp && SDAY_COMP[ev.comp] ? SDAY_COMP[ev.comp].ic : SDAY[ev.k].ic;
}

/** 下一波（沒有則 null） */
function sdayCompNext(ev) {
  const C = ev && ev.comp && SDAY_COMP[ev.comp];
  return (C && C.st[(ev.ci | 0) + 1]) || null;
}

/** 應變措施是否適用：複合災害只要目前或後面任一波用得到就能啟動 */
function sdayPrepFits(P, ev) {
  if (!P.ev) return true;
  const C = ev.comp && SDAY_COMP[ev.comp];
  if (!C) return P.ev.includes(ev.k);
  return C.st.slice(ev.ci | 0).some((x) => P.ev.includes(x[0]));
}

/** 這一波的受災分隊：地震隨機 2～4 隊，颱風與豪雨為臨水的分隊 */
function sdayCompHit(cur) {
  const pool = [];
  const D = cur.k === 'typhoon' || cur.k === 'rain' ? sdayFloodMap() : null;
  if (!D && cur.k !== 'quake') return [];
  for (let i = 0; i < S.nst; i++) if (!D || D[K(SPOT[i].p[0], SPOT[i].p[1])] <= 4) pool.push(i);
  const n = 2 + Math.floor(rng() * 3),
    out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

/** 受災分隊的車多出的整備秒數 */
function sdayHitTurn(u) {
  const cur = S.sday && S.sday.cur;
  return cur && cur.hit && !u.ma && cur.hit.includes(u.si) ? SDAY_HIT_S : 0;
}

/** 進入一波：受災分隊、說明 */
function sdayCompEnter(cur) {
  const C = SDAY_COMP[cur.comp];
  cur.hit = sdayCompHit(cur);
  // 豪雨澆在前一波的山火上
  if (cur.k === 'rain') for (const ic of S.inc) if (ic.sd === cur.id && ic.wf) ic.wf.rain = 1;
  msg =
    C.ic +
    ' ' +
    C.n +
    ' 第 ' +
    (cur.ci + 1) +
    ' / ' +
    C.st.length +
    ' 波：' +
    C.say[cur.ci] +
    (cur.hit.length ? '。受災分隊（出勤較慢）：' + cur.hit.map((i) => SPOT[i].n).join('、') : '');
  if (typeof uiToast === 'function') uiToast(C.n, C.say[cur.ci], 'warn', 6000);
}

/** 一波結束：還有下一波就進入空檔；回傳 true 表示整場尚未結束 */
function sdayCompStep(cur) {
  const nx = sdayCompNext(cur);
  if (!nx) return false;
  if (!cur.gap) {
    cur.gap = S.t + SDAY_COMP_GAP;
    cur.hit = [];
    SDS = new Float32Array(N * N).fill(1);
    SDIMG = null;
    msg =
      SDAY_COMP[cur.comp].ic +
      ' 第 ' +
      (cur.ci + 1) +
      ' 波趨緩，約 ' +
      SDAY_COMP_GAP +
      ' 秒後進入下一波：' +
      sdayName(nx[0], nx[1]) +
      '。可趁空檔補啟應變措施';
    return true;
  }
  if (S.t < cur.gap) return true;
  cur.gap = 0;
  cur.ci++;
  cur.pk = cur.k;
  cur.k = nx[0];
  cur.lv = nx[1];
  cur.t0 = S.t;
  cur.t1 = S.t + SDAY[cur.k].dur[cur.lv] * (cur.k === 'outage' && cur.prep.power ? 0.65 : 1);
  cur.sp = 4;
  sdayStage(cur);
  return true;
}

/** 讀檔：進行中的案件不保存，複合災害從下一波接續（沒有下一波就結束） */
function sdayCompResume(cur) {
  const nx = sdayCompNext(cur);
  if (!nx) return null;
  return {
    k: nx[0],
    lv: nx[1],
    at: S.t + SDAY_COMP_GAP,
    ann: cur.ann,
    man: cur.man,
    hide: false,
    prep: cur.prep || {},
    comp: cur.comp,
    ci: cur.ci + 1,
    pk: cur.k,
  };
}

/** 整場結算後的民意與議會反應 */
function sdayCompAfter(cur, grade) {
  if (cur.man) return;
  const d = { A: 6, B: 2, C: -4, D: -8 }[grade] || 0;
  if (typeof pubAdd === 'function') pubAdd(d, d > 0 ? '複合災害應變得當' : '複合災害應變不力');
  if (typeof polAdd === 'function') polAdd(d / 2);
}

/** 災害管理科：複合災害演練按鈕 */
function sdayCompHQ(lock) {
  let h =
    '<div class="shopg">複合災害 <span class="sub">（多波接續，應變措施整場有效；規模到了也會隨機發生）</span></div><div class="buy hqbuy">';
  for (const k in SDAY_COMP) {
    const C = SDAY_COMP[k],
      no = S.nst < C.nst;
    h +=
      '<button data-sdgo="' +
      k +
      ':c"' +
      (lock || no || S.day < 20 ? ' disabled' : '') +
      '><b>' +
      C.ic +
      ' ' +
      C.n +
      '</b><br><span class="sub">' +
      (no
        ? C.nst + ' 隊後解鎖（目前 ' + S.nst + ' 隊）'
        : S.day < 20
          ? '第 20 日後開放'
          : C.st.map((x) => sdayName(x[0], x[1])).join(' → ')) +
      '</span></button>';
  }
  return h + '</div>';
}
