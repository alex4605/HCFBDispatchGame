// 車內畫面的下車：到場時推空床下車、到院時推病人下車。駕駛與副駕駛各由自己那一側開門，後門打開後推床由車尾拉出去
// 只讀車輛狀態；到院的時間跟著急診門口的下車動畫走（hosp-alight.js），到場跟著 scene-alight.js
'use strict';

/** 到場下車 @type {AmbcStep[]} */
const AMBC_OUT = [{ k: 'out', n: '到場下車', w: 1 }];
/** 下車過程中推床開始動、完全離開車廂的進度 */
const AMBC_SLIDE = [0.34, 0.82];

/** 正在演下車 @param {AmbcState} s */
const ambcLeaving = (s) => s.k === 'off' || s.k === 'out';

/** 推床往車尾移了幾公尺 @param {AmbcState} s */
const ambcSlide = (s) => (ambcLeaving(s) ? 3.1 * gateEase(hosp01((s.p - AMBC_SLIDE[0]) / (AMBC_SLIDE[1] - AMBC_SLIDE[0]))) : 0); // prettier-ignore

/** 到院後下車做到幾成：車停好到推床離開車尾 @param {any} u */
function ambcOffP(u) {
  const { el, t0 } = hospStage(u);
  return hosp01(el / (t0.off + hospAlightT(t0) + 1.2));
}

/** 到場下車做到幾成；演完是 1 @param {any} u */
const ambcOutP = (u) => hosp01((S.t - (u.at || 0)) / SC_ALIGHT.go);

/** 到場後、還沒查明前的車廂：先下車，之後推床在現場 @param {any} inc @param {any} u @returns {AmbcState} */
function ambcOutState(inc, u) {
  const p = ambcOutP(u),
    s = ambcGoState(inc, u);
  return p < 1
    ? { ...s, steps: AMBC_OUT, k: 'out', p, drive: false }
    : { ...s, steps: [], k: 'wait', i: -1, p: 0, drive: false };
}

/** 下車時車上的人 @param {any} P @param {AmbcState} s @param {number} t */
function ambcOffCrew(P, s, t) {
  const dx = ambcSlide(s),
    step = Math.sin(t * 8),
    emsR = s.als ? 'als' : '',
    /** 前座：開門、往外踏出去；at 為座位、d 往哪一側 */
    front = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ d, /** @type {number} */ t0, /** @type {(x: number, y: number, a: number, mv: boolean) => void} */ fn) => {
      const q = (s.p - t0) / 0.2;
      if (q >= 1) return;
      const k = gateEase(hosp01(q));
      // 打開的車門
      if (q > 0) P.R(x - 0.2, d > 0 ? 2.07 : 0.0, 0.5, 0.07, '#cbd5e1', 0.02);
      fn(x, y + d * k * 0.95, q > 0.1 ? (d * Math.PI) / 2 : Math.PI, q > 0.1);
    }; // prettier-ignore
  const ems = (/** @type {any} */ o) => (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {boolean} */ mv) => P.man(x, y, a, { t, step: mv ? step : 0, ...o }); // prettier-ignore
  // 駕駛先下車，繞到車尾開門、拉推床
  front(0.74, 1.55, 1, 0.02, ems({}));
  if (s.kin && !s.kin.back) front(0.76, 0.63, -1, 0.12, (x, y, a, mv) => ambcKinMan(P, s, x, y, a, mv ? step : 0, t));
  else if (s.k === 'out') front(0.76, 0.63, -1, 0.08, ems({ emsR: s.als && !s.back ? 'als' : '' }));
  const gone = s.p >= AMBC_SLIDE[1],
    foot = AMBC_BED.x + AMBC_BED.w + 0.3 + dx,
    mv = dx > 0.02 && !gone ? step : 0;
  if (gone) return;
  if (s.p > 0.22) P.man(Math.min(4.42, foot + 0.1) + Math.max(0, foot - 4.3), 1.32, Math.PI, { t, pose: 'hands', step: mv }); // prettier-ignore
  // 後座的人：壓胸的跟著推床走，其餘在頭側往外推
  const press = s.ty === 'ohca' && !s.lucas,
    care = s.k === 'off' ? Math.max(1, s.men) : s.back;
  if (care < 1) return;
  const side = [AMBC_BED.x + (press ? 0.68 : 0.95) + dx, press ? 0.96 + Math.max(0, Math.sin(t * 11.5)) * 0.025 : 0.72],
    head = [1.33 + dx, 1.32];
  if (press) P.man(side[0], side[1], Math.PI / 2, { t, emsR, pose: 'aid' });
  else P.man(head[0], head[1], 0, { t, emsR, pose: 'hands', step: mv });
  if (care > 1) P.man(...(press ? [head[0], head[1], 0] : [side[0], side[1], dx > 0.02 ? 0 : Math.PI / 2]), { t, pose: 'hands', step: mv }); // prettier-ignore
  // 後座的親友與員警跟在推床後面
  const ride = [AMBC_SEAT[2][0] + Math.max(0, dx - 1.7), AMBC_SEAT[2][1]],
    a = dx > 1.7 ? 0 : Math.PI / 2;
  if (s.cop) ambcCopMan(P, ride[0], ride[1], a, dx > 1.7 ? step : 0);
  else if (s.kin && s.kin.back) ambcKinMan(P, s, ride[0], ride[1], a, dx > 1.7 ? step : 0, t);
}

/** 監視電擊器跟著病人下車，放在推床腳端；回傳導線接頭 @param {AmbcState} s @returns {[number, number]} */
const ambcMonOff = (s) => [AMBC_BED.x + 1.62 + ambcSlide(s), AMBC_BED.y + 0.14];

/** 推床上帶著走的東西：監視電擊器與攜行氧氣；到場時是急救包 @param {any} P @param {AmbcState} s */
function ambcOffGear(P, s) {
  const x = AMBC_BED.x + ambcSlide(s),
    y = AMBC_BED.y;
  if (s.k === 'out') {
    P.R(x + 0.5, y + 0.1, 0.5, 0.38, '#dc2626', 0.04);
    P.R(x + 0.56, y + 0.26, 0.38, 0.05, '#fef08a');
    P.T('急救包', x + 0.75, y + 0.19, 7, '#fff');
  }
  P.R(x + 1.55, y + 0.1, 0.34, 0.26, s.fit.mon === 'portable' ? '#334155' : '#b45309', 0.03);
  P.R(x + 1.58, y + 0.13, 0.2, 0.14, '#07130d');
  P.R(x + 1.5, y + 0.41, 0.4, 0.1, '#16a34a', 0.05);
}
