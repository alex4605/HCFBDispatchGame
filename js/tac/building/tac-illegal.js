// 違停：停在建物周邊道路上的民車會佔掉車位、擋住雲梯車的支撐腳，或堵住巷口；可以廣播找車主、請警方拖吊或派人推開
// 位置由地點雜湊決定（不用 rng()），記在 B.ill；越往鄉間越多。走道路畫布的現場（tacRsOn）有自己的車流，不放違停
'use strict';

/**
 * 一台違停：s 哪一側；o 離正面中央幾公尺；m 1 為堵在巷口；st 0 還在、1 已移走；gt 移走的時刻；dec 1 為只是街景；keep 移走前就停好的車（不重排）
 * @typedef {{ id: number, s: 'n' | 'e' | 's' | 'w', k: string, len: number, wid: number, o: number, m: number, h: number, st: number,
 *   dec: number, gt: number, call: number, no: number, tow: number, tt: number, keep: number[] }} TacIll
 */

/** 遊戲秒：首車到場多久後回報、廣播後多久有結果、警方拖吊一台、推開機車與汽車；機率：車主會來（市區、鄉間多加） */
const TAC_ILL_T = { rep: 6, call: 12, tow: 36, scoot: 7, car: 24, own: 0.45, ownR: 0.2 };
/** 巷口被堵時仍進得去的小車 */
const TAC_ILL_SMALL = /^(16|41|43|91|99|警)$/;
/** 車種：[代碼, 車長, 車寬, 累積機率] @type {Array<[string, number, number, number]>} */
const TAC_ILLEGAL = [
  ['scoot', 2.6, 1.9, 0.25],
  ['car', 4.5, 1.75, 0.6],
  ['suv', 4.6, 1.85, 0.72],
  ['van', 4.9, 1.8, 0.82],
  ['truck', 4.9, 1.75, 1],
];
/** @type {Record<string, string>} */
const TAC_ILL_NM = { scoot: '一排機車', car: '自小客車', suv: '休旅車', van: '廂型車', truck: '小貨車' };

/** 開場：決定哪裡有違停（道路、消防栓、停車模型都排好之後） @param {any} inc @param {any} B */
function tacIllInit(inc, B) {
  B.ill = [];
  const T = B.T || {};
  if (inc.train || inc.hist || B.ship || B.sec || B.rtf || T.rtf || B.fenced || airYard(B)) return;
  if (T.yard === 'hwy' || inc.k === 'rtc' || tacRsOn(B)) return;
  // 沒有火也沒有化學品的案件用不到雲梯車與水線：車照畫，只當作街景
  const dec = tacNoFire(B) && !B.chem ? 1 : 0,
    k = tacRural(B, inc),
    mpu = tacMPU(inc, B),
    seed = (K(inc.x, inc.y) % 9973) + inc.id * 7 + 3;
  for (const s of TAC_SIDES) {
    const d = B.sd[s],
      v = d.road ? tacRoadLook(B, s) : null;
    if (!v || v.hwy || v.quay || v.site || d.road === 5 || d.road === 6) continue;
    const W = (s === 'n' || s === 's' ? B.L.GW : B.L.GH) * mpu,
      mouth = d.road === 1,
      n = mouth ? 1 : 3;
    for (let i = 0; i < n; i++) {
      const h = (/** @type {number} */ j) => hsh(seed + s.charCodeAt(0) * 11 + i * 5, j + 110);
      if (h(1) >= (mouth ? 0.4 + 0.15 * k : 0.04 + 0.12 * k)) continue;
      const t = TAC_ILLEGAL.find((q) => h(2) < q[3]) || TAC_ILLEGAL[1];
      B.ill.push({
        id: B.ill.length + 1,
        s,
        k: t[0],
        len: t[1],
        wid: t[2],
        o: mouth ? W / 2 + 4 : Math.round(((i + 0.3 + h(3) * 0.4) / n - 0.5) * W * 10) / 10,
        m: mouth ? 1 : 0,
        h: h(4),
        dec,
        st: 0,
        gt: 0,
        call: 0,
        no: 0,
        tow: 0,
        tt: 0,
        keep: [],
      });
    }
  }
}

/** 還沒移走的違停 @param {any} B @returns {TacIll[]} */
const tacIllOn = (B) => (tacRsOn(B) ? [] : (B.ill || []).filter((/** @type {TacIll} */ c) => !c.st && !c.dec));
/** 這一側的巷口被堵住 @param {any} B @param {string} s */
const tacIllMouth = (B, s) => tacIllOn(B).some((c) => c.m && c.s === s);
/** 巷口被堵，這台車只能停在巷口外 @param {any} B @param {string} s @param {string} code */
const tacIllOut = (B, s, code) => !TAC_ILL_SMALL.test(code) && tacIllMouth(B, s);
/** 雲梯車在這一側放不下支撐腳的原因 @param {any} B @param {string} s */
const tacIllLad = (B, s) =>
  tacIllOn(B).some((c) => !c.m && c.s === s)
    ? '該側路邊有違停，雲梯車的支撐腳放不下；先在「概況」把車移走，或改架別側'
    : '';
/** 停車模型：違停佔掉的路段。移走前就停好的車不重排，空出來的位置留給之後到的車 @param {any} B @param {string} s @param {number} uid @param {number} a @param {number} b */
const tacIllHit = (B, s, uid, a, b) =>
  (B.ill || []).some(
    (/** @type {TacIll} */ c) =>
      c.s === s && !c.m && (!c.st || c.keep.includes(uid)) && a < c.o + c.len / 2 + 1 && b > c.o - c.len / 2 - 1,
  );

/** 說法 @param {TacIll} c */
const tacIllNm = (c) => TAC_SDN[c.s] + '側' + (c.m ? '巷口的' : '路邊的') + TAC_ILL_NM[c.k];

/** 車移走了 @param {any} inc @param {any} B @param {TacIll} c @param {string} cs @param {string} how */
function tacIllGone(inc, B, c, cs, how) {
  c.st = 1;
  c.gt = S.t;
  c.keep = c.m ? [] : Object.keys((B.park && B.park.slots) || {}).map(Number);
  radio(inc, cs, how + (c.m ? '，巷口通了，大一點的車可以開進去。' : '，' + TAC_SDN[c.s] + '側路邊空出來了。'));
  for (const q of B.sq) if (q.task === 'push' && q.ill === c.id) tacIllEnd(q);
  B.parkT = 0;
}
/** 推完或不用推了 @param {any} q */
function tacIllEnd(q) {
  q.task = 'idle';
  q.wk = 0;
  q.ws = null;
  q.ill = 0;
  if (!q.illPc) q.pc = 0;
}

/** 廣播找車主：還沒廣播過的一次喊完 @param {any} inc @param {any} B */
function tacIllCall(inc, B) {
  const L = tacIllOn(B).filter((c) => !c.call);
  if (!L.length) return false;
  for (const c of L) c.call = S.t;
  radio(inc, '現場指揮官', '廣播找車主：' + L.map(tacIllNm).join('、') + '，請車主立刻移車！');
  return true;
}
/** 請警方拖吊：警察到了才開始，一台一台來，巷口優先 @param {any} inc @param {any} B */
function tacIllTow(inc, B) {
  const L = tacIllOn(B).filter((c) => !c.tow);
  if (!L.length) return false;
  for (const c of L) c.tow = 1;
  radio(inc, '現場指揮官', '請警方拖吊' + L.map(tacIllNm).join('、') + '。');
  if (inc.pol === POL_ST.none) callPol(inc, wspNext(inc));
  return true;
}

/** 這一組能不能去推車；'' 表示可以 @param {any} B @param {any} q @param {TacIll} c */
function tacIllCan(B, q, c) {
  if (c.k === 'truck') return '小貨車太重，推不動，請車主或警方處理';
  if (q.ty === 'ems' || q.ty === 'med' || q.tcert || q.vol) return '此組不負責推車';
  return tacAskWhy(B, q).replace('詢問民眾', '推車');
}
/** 派誰去推：先用選取的小組，沒有就找待命中最近的 @param {any} B @param {TacIll} c */
function tacIllPick(B, c) {
  const ok = (/** @type {any} */ q) => !tacIn(q) && !tacIllCan(B, q, c),
    far = (/** @type {any} */ q) => tacWalk(q.side, c.s) + (tacReady(q) ? 0 : 20);
  return (
    tacSelList(B).find(ok) ||
    B.sq
      .filter((/** @type {any} */ q) => q.task === 'idle' && !q.prev && !q.sdb && ok(q))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => far(a) - far(b))[0]
  );
}
/** 派一組去推 @param {any} inc @param {any} B @param {TacIll} c */
function tacIllPush(inc, B, c) {
  const on = B.sq.find((/** @type {any} */ q) => q.task === 'push' && q.ill === c.id);
  if (on) {
    msg = on.cs + ' 已經在推' + tacIllNm(c);
    return false;
  }
  const q = tacIllPick(B, c);
  if (!q) {
    msg =
      c.k === 'truck' ? '小貨車太重，推不動，請車主或警方處理' : '屋外沒有空著的幫浦組或救助組可以推車，先讓一組待命';
    return false;
  }
  if (q.task !== 'push') q.illPc = q.pc ? 1 : 0;
  q.prev = null;
  q.wk = 0;
  q.ext = 0;
  q.dcd = 0;
  q.dto = null;
  tacDPClear(q);
  q.task = 'push';
  q.ill = c.id;
  q.tf = -1;
  q.tc = 0;
  q.ws = c.s;
  q.ent = null;
  radio(inc, q.cs, '收到，去推開' + tacIllNm(c) + '。');
  return true;
}
/** 推一台要多久 @param {TacIll} c */
const tacIllDur = (c) => (c.k === 'scoot' ? TAC_ILL_T.scoot : TAC_ILL_T.car);
/** 小組推車中（已經走到那一側） @param {any} inc @param {any} B @param {any} q @param {number} dt */
function tacIllWork(inc, B, q, dt) {
  const c = tacIllOn(B).find((x) => x.id === q.ill);
  if (!c) return tacIllEnd(q);
  if (!tacReady(q)) return;
  q.wk += dt;
  if (q.wk >= tacIllDur(c)) tacIllGone(inc, B, c, q.cs, tacIllNm(c) + '推開了');
}
/** 推車進度 @param {any} B @param {any} q */
function tacIllProg(B, q) {
  const c = tacIllOn(B).find((x) => x.id === q.ill);
  return c && !(q.wkS > 0) && q.side === c.s ? { p: tacP01(q.wk / tacIllDur(c)), l: '推車', col: '#e9a13b' } : null;
}

/** 對現場的影響，給無線電與側欄用 @param {any} B @param {TacIll} c */
const tacIllFx = (B, c) =>
  c.m ? '一般消防車只能停在巷口外，要多接水帶；小型幫浦車進得去' : '少一個車位，雲梯車在這一側架不起來';

/** 每步：首車回報、車主有沒有來、警方拖吊 @param {any} inc @param {any} B @param {number} dt */
function tacIllStep(inc, B, dt) {
  const L = tacIllOn(B);
  if (!L.length || B.done) return;
  if (!B.sq.length) return;
  if (!B.illT) {
    B.illT = S.t;
    return;
  }
  if (!B.illR && S.t - B.illT >= TAC_ILL_T.rep) {
    B.illR = 1;
    radio(inc, B.sq[0].cs, '現場有違停：' + L.map((c) => tacIllNm(c) + '（' + tacIllFx(B, c) + '）').join('、') + '。');
  }
  for (const c of L) {
    if (!c.call || c.no || S.t - c.call < TAC_ILL_T.call) continue;
    if (c.h < TAC_ILL_T.own + TAC_ILL_T.ownR * tacRural(B, inc))
      tacIllGone(inc, B, c, '現場指揮官', '車主把' + tacIllNm(c) + '開走了'); // prettier-ignore
    else {
      c.no = 1;
      radio(inc, '現場指揮官', tacIllNm(c) + '喊不到車主，要請警方拖吊' + (c.k === 'truck' ? '。' : '或派人推開。'));
    }
  }
  if (inc.pol !== POL_ST.here) return;
  const t = L.filter((c) => c.tow && !c.st).sort((a, b) => b.m - a.m || a.id - b.id)[0];
  if (!t) return;
  t.tt += dt;
  if (t.tt >= TAC_ILL_T.tow) tacIllGone(inc, B, t, '警方', tacIllNm(t) + '拖走了');
}
/** SOP 與 AI 指揮：回報後先廣播，喊不到人再請警方拖吊 @param {any} inc @param {any} B */
function tacIllAuto(inc, B) {
  if (!B.illR) return;
  const L = tacIllOn(B);
  if (L.some((c) => !c.call)) tacIllCall(inc, B);
  else if (L.some((c) => c.no && !c.tow)) tacIllTow(inc, B);
}
