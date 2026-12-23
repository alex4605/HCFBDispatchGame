// 警察局局本部：地標位置、點選面板、協作默契與演練、警消合辦課程、轉報案件狀態
'use strict';
const { check, createAppSandbox } = require('./harness');

const place = [1, 2, 3, 7, 19, 25].map((seed) => {
  const s = createAppSandbox({ seed });
  return s.run(`(() => {
    const m = polHq();
    if (!m) return { ok: false, why: '沒有放到地圖上' };
    const bad = m.cells.filter(([x, y]) => RD[K(x, y)] || TR[K(x, y)] || SPOT.some((q) => q.p && q.p[0] === x && q.p[1] === y));
    const others = LMK.filter((q) => q !== m).flatMap((q) => q.cells.map((c) => c.join()));
    return { ok: m.w === 2 && m.h === 2 && !bad.length && LMK[LMK.length - 1] === m && !m.cells.some((c) => others.includes(c.join())), p: m.p };
  })()`);
});
check(
  '127. 警察局局本部：各種地圖都放得下，不壓到道路、分隊與其他地標',
  place.every((r) => r.ok),
  place,
);

const panel = createAppSandbox({ seed: 25 }).run(`(() => {
  S.money = 5000;
  sel = POL_HQ_ID; selU = null;
  const h0 = detailHTML();
  const baseOk = /警察局（局本部）/.test(h0) && /警察局聯絡官頭像/.test(h0) && /目前沒有轉報/.test(h0) && /位置由 110 掌握/.test(h0);
  // 默契不同，聯絡官講的話不同
  const says = [10, 45, 60, 90].map((v) => { syncEnsure().pol.v = v; return polHqSay([]); });
  const sayOk = new Set(says).size === 4;
  // 轉報後：已受理 → 已到場，面板不顯示秒數與位置
  const inc = spawnK({ k: 'brawl' });
  inc.pol = POL_ST.none;
  callPol(inc);
  const h1 = polHqHTML();
  inc.pol = POL_ST.here;
  const h2 = polHqHTML();
  const caseOk = /已受理/.test(h1) && !/\\d+ ?秒/.test(h1) && h1.includes('data-sel="' + inc.id + '"') && />已到場</.test(h2);
  // 國道案件歸國道警察，不列在這裡
  inc.k = 'hiway';
  const hwyOk = !polHqHTML().includes('data-sel="' + inc.id + '"');
  // 課堂課程：兩門、一天，開辦後從現員送訓
  const courseOk = POL_CERTS.map((c) => c.id).sort().join() === 'cit,rtf' && POL_CERTS.every((c) => c.days === 1);
  certClick('sel:rtf');
  const det = polHqHTML();
  const detOk = /data-cert="open:rtf"/.test(det) && /聯合救援編組/.test(det);
  const err = certOpen('rtf');
  const openOk = err === '' && /與警察局合辦/.test(msg);
  const n0 = certTotal('rtf');
  certDaily(); S.day++; certDaily();
  const gradOk = certTotal('rtf') > n0;
  const Kd = KIND.lonewolf;
  const linkOk = /data-gopoltc/.test(det);
  return { ok: baseOk && sayOk && caseOk && hwyOk && courseOk && detOk && openOk && gradOk && linkOk && !!Kd.tac, baseOk, says, sayOk, caseOk, hwyOk, courseOk, detOk, err, openOk, gradOk, linkOk };
})()`);
check('128. 警察局面板：聯絡官依默契換口氣、轉報只顯示受理與到場、CIT 與 RTF 概論可開辦送訓', panel.ok, panel);
