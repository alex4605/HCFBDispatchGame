// 民眾人數接近真實比例：住戶依戶數與時段、KTV 等場所有自己的民眾、RTF 可行動民眾；受困人數與難度不受影響，畫面用小圖
'use strict';
const { check, createAppSandbox } = require('./harness');

const fire = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, open = (k, t) => {
    S.t = t; S.inc.length = 0;
    let inc = null;
    for (let i = 0; i < 80 && !(inc && inc.k === k); i++) { S.inc.length = 0; inc = spawn({ k }); }
    inc.rev = 1; tacInit(inc); return inc;
  };
  for (const [k, t] of [['hifire', 195], ['ktvfire', 195], ['hotelfire', 195], ['cramfire', 195], ['officefire', 60], ['skyscraper', 195]]) {
    let n = 0, hi = 0, bad = '';
    for (let i = 0; i < 6; i++) {
      const inc = open(k, t), B = inc.tac, P = tacByPlace(inc), v = B.vtot, r = RNG_ST;
      if (!B.by) { bad = '沒有民眾'; continue; }
      n += B.by.ppl.length; hi = Math.max(hi, B.by.ppl.length);
      if (B.by.ppl.length > P.max || B.by.nm !== P.nm) bad = '人數或稱呼不對';
      if (P.rm && (B.by.gd || B.by.ppl.some((p) => !P.rm.includes(tacK(B, p.hf, p.hc))))) bad = '站錯房間';
      if (B.by.ppl.some((p) => tacCel(B, p.hf, p.hc).vic)) bad = '和受困者同一間';
      if (B.ktv) B.ktv.on = 1;
      for (let j = 0; j < 300; j++) tacByStep(inc, B, 0.1);
      if (B.ktv && B.by.ppl.some((p) => p.deaf && p.st === 'down' && !p.told)) bad = '音樂還開著就知道失火';
      if (B.vtot !== v || RNG_ST !== r) bad = '動到受困人數或模擬亂數';
    }
    o[k] = [Math.round(n / 6), hi, bad];
  }
  // 白天在家的人比晚上少
  const sum = (t) => { let n = 0; for (let i = 0; i < 8; i++) n += open('hifire', t).tac.by.ppl.length; return n; };
  o.day = sum(60) < sum(195);
  return o;
})()`);
check(
  '459. 住宅、超高層、KTV、旅館、補習班、辦公大樓的民眾人數依場所與時段，不影響受困人數與亂數',
  fire.hifire[0] > 30 && fire.day && Object.values(fire).every((v) => v === true || (v[0] >= 12 && !v[2])),
  fire,
);

const rtf = createAppSandbox({ seed: 3 }).run(`(() => {
  const o = { n: [], out: 0, same: 0, tag: 0, max: 0 };
  document.getElementById('tacSide').offsetWidth = 300; // 測試環境沒有排版，給側欄寬度才算得出畫布大小
  for (const s of [1, 2, 3]) {
    quickStart('rtf', s);
    const inc = S.inc.find((i) => i.id === QT.inc), B = inc.tac;
    o.n.push(B.rtf.civs.length);
    for (let i = 0; i < 200; i++) step(0.05);
    for (const c of B.rtf.civs) {
      const n = B.L.N[c.c], p = tacCvSpot(B, c.c, c.slotX, c.slotY);
      if (p[0] < n.gx || p[0] > n.gx + n.gw || p[1] < n.gy || p[1] > n.gy + n.gh) o.out++;
    }
    const r0 = RNG_ST;
    for (let f = 0; f < B.F; f++) { TAC.vf = f; drawTac(); }
    if (RNG_ST !== r0) o.same++;
    o.max = Math.max(o.max, CIV_SPR.size);
  }
  // 存的小圖有上限，最久沒用的先丟
  for (let i = 0; i < CIV_SPR_MAX + 50; i++) civSprite('t' + i, 4, () => ({ seed: i }));
  o.cap = CIV_SPR.size === CIV_SPR_MAX && !CIV_SPR.has('t0/7');
  return o;
})()`);
check(
  '460. RTF 可行動民眾 30～50 人，都站在房間裡，畫面不動模擬亂數；小圖有上限',
  rtf.n.every((n) => n >= 30 && n <= 50) && !rtf.out && !rtf.same && rtf.max > 0 && rtf.cap,
  rtf,
);

const spot = createAppSandbox({ seed: 2 }).run(`(() => {
  document.getElementById('tacSide').offsetWidth = 300;
  quickStart('apt', 2);
  const B = TAC.B, o = { on: 0, full: 0, near: 9 }, d0 = tacDrawByOut;
  let G = null;
  tacDrawByOut = (g, b, q, t) => { G = q; return d0(g, b, q, t); };
  drawTac();
  const r = tacPR(G.t), L = [];
  for (let i = 1; i <= 90; i++) { const q = tacBySpot(G, B, i); if (q[3]) o.full++; else L.push(q); }
  o.on = L.length;
  for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) o.near = Math.min(o.near, Math.hypot(L[i][0] - L[j][0], L[i][1] - L[j][1]) / r);
  return o;
})()`);
check('461. 樓下的人不會疊在一起，站不下的只算人數', spot.on >= 4 && spot.full > 0 && spot.near > 1.2, spot);
