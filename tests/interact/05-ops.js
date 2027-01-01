// 互動回歸測試 19～31：輿情類型擴充、ARR、公務勤務、時刻、報地址、KPI、遠送、議會、追加案類
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { check, createAppSandbox } = require('./harness');

// 19. 新的輿情類型：官方粉專防災宣導、議會、民意、衛生局、經費赤字；Tips & Tricks 數量
const opMoreCheck19 = (() => {
  const s10 = createAppSandbox({ seed: 49 });
  return s10.run(`(() => {
    S.inc = [];
    S.units = [];
    S.hz = S.hz || {};
    S.hz.rel = Object.assign({}, S.hz.rel || {}, { pol: 20 });
    S.doh = Object.assign({}, S.doh || {}, { c: 90 });
    const m0 = S.money;
    S.money = -50;
    const news = new Set(), cm = new Set();
    for (let k = 0; k < 160; k++) {
      S.t = k * 37;
      for (const h of opinionHeadlines()) news.add(h.text);
      for (const c of opinionComments(k)) cm.add(c.user + '|' + c.text);
    }
    S.money = m0;
    const N = [...news], C = [...cm];
    const polOk = N.some((t) => /議員|議會/.test(t));
    const dohOk = N.some((t) => /衛生局/.test(t));
    const moneyOk = N.some((t) => /赤字/.test(t));
    const fanOk = C.some((t) => /^(港都市政府消防局|hcfb[.]official|港都消防小編)[|]【/.test(t));
    const tipsOk = SEC_TIPS.length >= 45;
    return { ok: polOk && dohOk && moneyOk && fanOk && tipsOk, polOk, dohOk, moneyOk, fanOk, tipsOk, nNews: N.length, nCm: C.length };
  })()`);
})();
check('19. 新輿情類型（官方粉專、議會、衛生局、經費）與 Tips & Tricks', opMoreCheck19.ok, opMoreCheck19);

// 20. 再擴充的輿情類型：在地社團、評核成績、上任滿月；Tips & Tricks 數量
const opMoreCheck20 = (() => {
  const s11 = createAppSandbox({ seed: 50 });
  return s11.run(`(() => {
    S.inc = [];
    S.units = [];
    const d0 = S.day, r0 = S.rep;
    S.day = 30;
    S.rep = 10;
    const news = new Set(), cm = new Set();
    for (let k = 0; k < 200; k++) {
      S.t = k * 37;
      for (const h of opinionHeadlines()) news.add(h.text);
      for (const c of opinionComments(k)) cm.add(c.user + '|' + c.text);
    }
    S.day = d0;
    S.rep = r0;
    const N = [...news], C = [...cm];
    const repOk = N.some((t) => /評核成績下滑/.test(t));
    const dayOk = N.some((t) => /上任滿 30 天/.test(t));
    const comOk = C.some((t) => /^(港都在地生活圈|小澳里社區群組|前津區媽媽交流|巷口觀察員)[|]/.test(t));
    const tipsOk = SEC_TIPS.length >= 65;
    return { ok: repOk && dayOk && comOk && tipsOk, repOk, dayOk, comOk, tipsOk, nNews: N.length, nCm: C.length };
  })()`);
})();
check('20. 再擴充輿情類型（在地社團、評核、上任滿月）與 Tips & Tricks', opMoreCheck20.ok, opMoreCheck20);

// 21. 山區案件道路標示不自相矛盾；訓練第一關選到一般義消時教官提示說明不能進入煙熱空間
const mtnVolCheck21 = (() => {
  const s12 = createAppSandbox({ seed: 51 });
  return s12.run(`(() => {
    S.spawn = 999;
    let both = 0, nMtn = 0;
    for (let k = 0; k < 12; k++) {
      spawn({ k: 'mfire', where: (x, y) => zoneOf(x, y) === 'forest' });
      const inc = S.inc[S.inc.length - 1];
      if (!inc || inc.z !== 'forest') continue;
      nMtn++;
      sel = inc.id;
      const h = detailHTML();
      if (/大型車禁入/.test(h) && /大型車可進/.test(h)) both++;
    }
    const brief = TRAIN_LV[0].brief;
    const briefOk = /一般義消/.test(brief) && /有煙、有熱/.test(brief);
    const B = { sq: [{ u: 1, ty: 'pump', cs: '訓中11' }, { u: 2, ty: 'crew', sk: 'vol', cs: '訓中義' }] };
    const t0 = TAC.sq;
    TAC.sq = 2;
    const coach = trainCoach({ train: 1 }, B);
    TAC.sq = t0;
    const coachOk = /不能進入有煙、有熱的空間/.test(coach);
    const tipOk = SEC_TIPS.some((x) => /一般義消/.test(x) && /義消[+]/.test(x));
    return { ok: nMtn > 0 && both === 0 && briefOk && coachOk && tipOk, nMtn, both, briefOk, coachOk, tipOk };
  })()`);
})();
check('21. 山區道路標示一致、訓練第一關說明一般義消不能進入煙熱空間', mtnVolCheck21.ok, mtnVolCheck21);

// 22. ARR 適切性：明顯死亡只派一輛救護車、OHCA 建議 ALS＋幫浦、危急主訴不建議 BLS；ARR 可自訂並隨存檔保存；存檔頁說明不存進行中案件
const arrCheck22 = (() => {
  const s13 = createAppSandbox({ seed: 52 });
  return s13.run(`(() => {
    S.spawn = 999;
    const sug = (inc) => {
      sel = inc.id;
      dTab = 'disp';
      const m = /建議<[/]span>([^<]*)</.exec(detailHTML());
      return m ? m[1] : '';
    };
    const only91 = (inc) => inc.need.every((g) => g.c.indexOf('91') >= 0);
    const bad = [];
    let nDead = 0, nOhca = 0, nStroke = 0;
    for (let t = 0; t < 30; t++) {
      for (const k of ['doa', 'doacrime', 'traumaohca', 'stroke']) {
        spawn({ k });
        const inc = S.inc[S.inc.length - 1];
        if (!inc || inc.k !== k) continue;
        const s = sug(inc);
        if (inc.pm.dead || k === 'doa') {
          nDead++;
          if (!only91(inc) || arrText(arrFor(inc)) !== '救護車×1') bad.push(k + ':dead:' + s);
        } else if (k === 'traumaohca') {
          nOhca++;
          if (arrKey(inc) !== '@ohca' || s !== 'OHCA 雙軌') bad.push(k + ':' + s);
        } else if (k === 'stroke') {
          nStroke++;
          if (s === 'BLS 救護' || !arrFor(inc).some((x) => x[0] === '91' && x[2])) bad.push(k + ':' + s);
        }
        S.inc = S.inc.filter((x) => x.id !== inc.id);
      }
    }
    arrEdit('stroke', 'add', '11');
    arrEdit('stroke', 'als', 0);
    const custom = arrCustom('stroke') && /幫浦車×1/.test(arrText(arrGet('stroke')));
    const saved = JSON.stringify(saveSnapshot().s.arr || {}).indexOf('stroke') >= 0;
    arrEdit('stroke', 'reset');
    const reset = !arrCustom('stroke');
    const note = /進行中的案件與在外車輛不會存入/.test(saveHTML());
    const ok = !bad.length && nDead > 0 && nOhca > 0 && nStroke > 0 && custom && saved && reset && note;
    return { ok, bad: bad.slice(0, 8), nDead, nOhca, nStroke, custom, saved, reset, note };
  })()`);
})();
check('22. ARR 適切性（明顯死亡一車、OHCA 雙軌、危急主訴 ALS）、自訂 ARR 存檔、存檔頁說明', arrCheck22.ok, arrCheck22);

// 23. 增聘派遣員自動指派公務勤務（不需開戰術畫面）；指定車種無待命時以相近車種代替
const dutyCheck23 = (() => {
  const s14 = createAppSandbox({ seed: 53 });
  return s14.run(`(() => {
    S.spawn = 999;
    S.dspawn = 999;
    S.inc = [];
    S.duties = [];
    S.cc.disp = 1;
    S.cc.dispOn = 1;
    for (let k = 0; k < 4 && !S.duties.length; k++) spawnDuty();
    const dd = S.duties[0];
    if (!dd) return { ok: false, why: 'no duty' };
    dd.code = '11';
    let t = 0;
    while (!dd.unit && t < 40) {
      step(0.5);
      t += 0.5;
    }
    const autoOk = !!dd.unit && dd.left > 0;
    // 沒有小型幫浦車待命時，公務改派幫浦車代替
    S.duties = [];
    spawnDuty();
    const d2 = S.duties[0];
    d2.code = '16';
    for (const u of S.units) if (u.code === '16' && u.st === 'idle') u.st = 'oos';
    const c = dutyCands(d2);
    const altOk = c.length > 0 && c[0].code === '11';
    // 暫停自動派遣時不代派
    S.duties = [];
    spawnDuty();
    const d3 = S.duties[0];
    S.cc.dispOn = 0;
    for (let k = 0; k < 40; k++) step(0.5);
    const pauseOk = !d3.unit;
    return { ok: autoOk && altOk && pauseOk, autoOk, t, altOk, pauseOk };
  })()`);
})();
check('23. 增聘派遣員自動指派公務勤務、相近車種代替、暫停時不代派', dutyCheck23.ok, dutyCheck23);

// 24. 管理暫停只在管理頁面真的看得到時生效（手機切分頁、開戰術畫面、關閉車庫都恢復時間）；歷史案件同一救護車只畫一個
const mgmtCheck24 = (() => {
  const s15 = createAppSandbox({ seed: 57 });
  return s15.run(`(() => {
    paused = false;
    mgmtRun = false;
    sel = HQ_ID;
    hqTab = 'sec';
    const heldHq = mgmtHeld();
    const wOrig = window.innerWidth;
    window.innerWidth = 400;
    mobTab = 'map';
    const mobMap = !mgmtHeld();
    mobTab = 'hq';
    const mobHq = mgmtHeld();
    window.innerWidth = wOrig;
    TAC.open = true;
    const tacOk = !mgmtHeld();
    TAC.open = false;
    sel = null;
    garageOn = true;
    const garHeld = mgmtHeld();
    garageClose();
    const garOk = !mgmtHeld();
    const t0 = S.t;
    for (let k = 0; k < 4; k++) step(0.5);
    const runs = S.t > t0;
    const ok = heldHq && mobMap && mobHq && tacOk && garHeld && garOk && runs;
    return { ok, heldHq, mobMap, mobHq, tacOk, garHeld, garOk, runs };
  })()`);
})();
// 歷史案件街道動畫：每次推入救護車角色前都先移除同一車的舊角色（避免前一趟離場動畫未跑完時同呼號出現兩次）
{
  // 醫療站程式拆成 tac-hist-routes.js 與 tac-hist-medstn*.js，一起檢查
  const medSrc = ['tac-hist-routes.js', 'tac-hist-medstn.js', 'tac-hist-medstn-step.js']
    .map((f) => fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'tac', 'hist', f), 'utf8'))
    .join('\n');
  const pushes = medSrc.split('H.routes.ambActors.push(').length - 1;
  const deduped = (
    medSrc.match(
      /ambActors = H\.routes\.ambActors\.filter\(\(a\) => a\.uid !== u\.id\);\s*H\.routes\.ambActors\.push\(/g,
    ) || []
  ).length;
  mgmtCheck24.ambPush = pushes;
  mgmtCheck24.ambDedupe = deduped;
  mgmtCheck24.ok = mgmtCheck24.ok && pushes > 0 && deduped === pushes;
}
check(
  '24. 離開管理頁面（手機切分頁、戰術畫面、關閉車庫）即恢復時間；歷史案件同車不重複顯示',
  mgmtCheck24.ok,
  mgmtCheck24,
);

// 25. 時刻一致：民力出勤的「目前小時」與頂欄時鐘一致；跨午夜時鐘正常歸零、現場經過時間不回捲；滿 1 小時改 h:mm:ss
const clockCheck25 = (() => {
  const s16 = createAppSandbox({ seed: 61 });
  return s16.run(`(() => {
    const hrs = [];
    let hourOk = true;
    for (const t of [0, 45, 90, 180, 269, 271, 300, 359, 361]) {
      S.t = t;
      const h = civHourNow();
      hrs.push(gameClock() + '=' + h);
      if (h !== +gameClock().slice(0, 2)) hourOk = false;
    }
    S.t = 269.9;
    const before = gameClock();
    S.t = 270.1;
    const after = gameClock();
    const wrapOk = before === '23:59' && after === '00:00';
    const B = { ti: 260 };
    S.t = 280;
    const e1 = (S.t - B.ti) * TAC_RT;
    S.t = 290;
    const e2 = (S.t - B.ti) * TAC_RT;
    const monoOk = e2 > e1;
    const fmtOk = tacFmt(1830) === '30:30' && tacFmt(7830) === '2:10:30' && tacFmt(3600) === '1:00:00';
    const ok = hourOk && wrapOk && monoOk && fmtOk;
    return { ok, hourOk, wrapOk, before, after, monoOk, fmtOk, hrs: hrs.join(' ') };
  })()`);
})();
check('25. 時刻一致（民力時段與頂欄時鐘）、跨午夜不回捲、長時間現場以 h:mm:ss 顯示', clockCheck25.ok, clockCheck25);

// 26. 報地址方式比例：電桿／電箱／路燈編號以戶外案件為主，室內案件多半報門牌
const addrCheck26 = (() => {
  const s17 = createAppSandbox({ seed: 7 });
  return s17.run(`(() => {
    let n = 0, odd = 0, inN = 0, inOdd = 0, outN = 0, outOdd = 0;
    for (let i = 0; i < 1500; i++) {
      S.inc = [];
      spawn();
      for (const inc of S.inc) {
        n++;
        const o = inc.addrKind === 'pole' || inc.addrKind === 'lamp';
        if (o) odd++;
        const d = KIND[inc.k] || {};
        const out = !!d.road || !!d.wild || KIND_SET.outdoor.has(inc.k);
        if (out) { outN++; if (o) outOdd++; } else { inN++; if (o) inOdd++; }
      }
    }
    const rate = odd / n, inRate = inOdd / Math.max(1, inN), outRate = outOdd / Math.max(1, outN);
    const ok = n > 1000 && rate < 0.1 && inRate < 0.06 && outRate > inRate * 2;
    return { ok, n, rate: +rate.toFixed(3), inRate: +inRate.toFixed(3), outRate: +outRate.toFixed(3) };
  })()`);
})();
check('26. 報地址方式：電桿／路燈編號不過度常見、以戶外案件為主', addrCheck26.ok, addrCheck26);

// 27. 到場時間 KPI：跨區支援判定、每日結算影響評鑑與議會、議員質詢通知；成立分隊前效益預覽
const kpiCheck27 = (() => {
  const s18 = createAppSandbox({ seed: 7 });
  const stack = s18.elsById.get('toastStack');
  if (stack) stack.replaceChildren();
  const r = s18.run(`(() => {
    S.kpi = { rec: [], last: null };
    S.day = 3;
    // 跨區支援判定：案件在 A 分隊旁，首車來自 B 分隊
    const A = SPOT[0].x, bSi = 1;
    const inc = { k: 'ems', x: A[0], y: A[1], t0: 10, tArr: 0 };
    kpiOnArrive({ si: bSi }, inc);
    inc.tArr = inc.t0 + KPI_T + 5;
    kpiRecord(inc);
    const r0 = S.kpi.rec[0];
    const crossOk = r0.c === 1 && r0.l === 1 && r0.h === kpiHome(A[0], A[1]) && r0.h !== bSi;
    // 前一天（第 2 天）大量逾時 → 扣評鑑與議會關係並點名最差轄區
    S.kpi.rec = [];
    for (let i = 0; i < 8; i++) S.kpi.rec.push({ d: 2, x: A[0], y: A[1], a: i < 6 ? 40 : 10, l: i < 6 ? 1 : 0, c: i < 3 ? 1 : 0, h: kpiHome(A[0], A[1]) });
    const rep0 = S.rep, pol0 = hazEnsure().rel.pol;
    kpiDaily();
    const L = S.kpi.last;
    const badOk = S.rep < rep0 && S.hz.rel.pol === pol0 && L.rate === 25 && L.worst && L.worst.si === kpiHome(A[0], A[1]);
    // 達成率高 → 加分
    S.day = 4;
    for (let i = 0; i < 8; i++) S.kpi.rec.push({ d: 3, x: A[0], y: A[1], a: 12, l: 0, c: 0, h: 0 });
    const rep1 = S.rep;
    kpiDaily();
    const goodOk = S.rep > rep1 && S.kpi.last.dRep > 0;
    // 件數太少不結算
    S.day = 5;
    const rep2 = S.rep;
    kpiDaily();
    const skipOk = S.kpi.last.skip === 1 && S.rep === rep2;
    // 成立分隊預覽：落在下一個分隊附近的案件會被算進新轄區
    const N = SPOT[S.nst].x;
    for (let i = 0; i < 3; i++) S.kpi.rec.unshift({ d: 5, x: N[0], y: N[1], a: 35, l: 1, c: 1, h: 0 });
    const P = kpiNewStationPreview();
    const prevOk = P && P.n === SPOT[S.nst].n && P.cases >= 3 && P.late >= 3 && P.budget > 0 && P.cost > 0 && (P.net <= 0 || P.payback > 0);
    // 效益預覽在選好地點之後才出現
    newStPick(SPOT[S.nst].n, true);
    const html = hqMgmtHTML();
    const htmlOk = html.includes('到場時間 KPI') && html.includes('預估每日淨收支') && html.includes('近 7 天新轄區案件');
    const ok = crossOk && badOk && goodOk && skipOk && prevOk && htmlOk;
    return { ok, crossOk, badOk, goodOk, skipOk, prevOk, htmlOk, P };
  })()`);
  const cards = stack ? Array.from(stack.children) : [];
  // 議員質詢是每週週報，每日結算不跳質詢卡片
  r.noDailyToast = !cards.some((c) => c.children[0] && /議員質詢/.test(c.children[0].textContent));
  r.ok = r.ok && r.noDailyToast;
  return r;
})();
check('27. 到場時間 KPI（跨區判定、每日結算只動評鑑）與成立分隊效益預覽', kpiCheck27.ok, kpiCheck27);

// ============================================================
// 測試 28：家屬要求遠送（分隊作風、議員關心、貼文串聯）、回程加油、血汙報停清消、KPI 影響民意、分隊補助款
// ============================================================
const farCheck28 = (() => {
  const s28 = createAppSandbox({ seed: 9 });
  const stack = s28.elsById.get('toastStack');
  if (stack) stack.replaceChildren();
  const r = s28.run(`(() => {
    const R0 = globalThis.rng;
    const seq = (a) => { let i = 0; globalThis.rng = () => (i < a.length ? a[i++] : 0.5); };
    const amb = (si) => S.units.find((u) => u.si === si && isAmb(u) && !u.vol && !u.ma);
    const easy = SPOT.findIndex((p, i) => i < S.nst && farStAccept(i) > 0.5 && amb(i));
    const hard = SPOT.findIndex((p, i) => i < S.nst && farStAccept(i) < 0.5 && amb(i));
    S.emsFar = [];
    // 好說話的分隊＋議員服務處出面：同意遠送、改走較遠醫院、議會關係加分
    const u1 = amb(easy);
    pubEnsure();
    const pol0 = hazEnsure().rel.pol;
    const inc1 = { id: 99901, k: 'ems', pm: {}, fl: {}, addr: '測試路1號', log: [], t0: 0 };
    u1.hTo = undefined; u1.hcrit = 0;
    seq([0, 0, 0, 0, 0]);
    const yes = emsFarReq(u1, inc1);
    const nearH = hospFor(Math.round(u1.x), Math.round(u1.y), inc1).h;
    const acceptOk = yes && u1.hTo != null && HOSP[u1.hTo] !== nearH && toHosp(u1).h === HOSP[u1.hTo] && hazEnsure().rel.pol > pol0;
    // 同一案不再問第二次
    seq([0, 0, 0, 0, 0]);
    const onceOk = emsFarReq(amb(hard), inc1) === false;
    // 照規定的分隊：拒絕遠送，議員關心扣議會關係與民意
    const u2 = amb(hard);
    u2.hTo = undefined; u2.hcrit = 0;
    const inc2 = { id: 99902, k: 'ems', pm: {}, fl: {}, addr: '測試路2號', log: [], t0: 0 };
    const pol1 = hazEnsure().rel.pol, pub1 = S.pub.v;
    seq([0, 0, 0, 0.95, 0]);
    const no = emsFarReq(u2, inc2);
    const refuseOk = no === false && u2.hTo == null && hazEnsure().rel.pol < pol1 && S.pub.v < pub1;
    // 危急個案不會提出遠送
    const inc3 = { id: 99903, k: 'ems', pm: { als: 1 }, fl: {}, log: [], t0: 0 };
    seq([0, 0, 0, 0, 0]);
    const critOk = emsFarReq(amb(easy), inc3) === false && S.emsFar.length === 2;
    // 貼文與新聞串聯
    const st = opAnalyzeState();
    let thank = 0, blame = 0;
    for (let slot = 0; slot < 400; slot++) {
      const c = opPlayerComment(st, [], slot, new Set());
      if (c && /遠送|救護員|送/.test(c.text) && /感謝|謝謝/.test(c.text)) thank++;
      if (c && /沒同理心|不肯|不願意|態度很硬/.test(c.text)) blame++;
    }
    let news = 0;
    for (let slot = 0; slot < 40; slot++) {
      const n = opPlayerNews(st, [], slot);
      if (n && /遠送|拒送/.test(n.text)) news++;
    }
    const postOk = thank > 0 && blame > 0 && news > 0;
    // 血汙案件：送醫前標記，回隊報停清消
    const u3 = amb(easy);
    seq([0]);
    emsGoreMark(u3, { k: 'majortrauma', pm: {} });
    const marked = u3.gore === 1;
    seq([0]);
    const oosOk = unitGoreOos(u3) && u3.st === 'oos' && u3.oosReason === '清消' && u3.oosT > 0 && !u3.gore;
    seq([0]);
    emsGoreMark(u3, { k: 'ems', pm: {} });
    const goreOk = marked && oosOk && !u3.gore;
    // 回程加油：延後出發、每天最多一次
    const u4 = S.units.find((u) => u.code === '11');
    u4.st = 'back'; u4.turn = 0; u4.fuelD = undefined;
    seq([0, 0, 0]);
    unitBackFuel(u4, null);
    const t1 = u4.turn;
    u4.turn = 0;
    seq([0, 0, 0]);
    unitBackFuel(u4, null);
    const fuelOk = t1 >= 8 && u4.fuelD === S.day && u4.turn === 0 && /加油/.test(msg);
    globalThis.rng = R0;
    // KPI 結算影響民意
    S.kpi = { rec: [], last: null };
    S.day = 3;
    const A = SPOT[0].x;
    for (let i = 0; i < 8; i++) S.kpi.rec.push({ d: 2, x: A[0], y: A[1], a: 40, l: 1, c: 0, h: 0 });
    S.pub.v = 60;
    const polK = hazEnsure().rel.pol, repK = S.rep;
    kpiDaily();
    // 每日達成率只動評鑑，不動民意與議會關係（質詢改為週報）
    const dailyOk = S.pub.v === 60 && S.rep < repK && hazEnsure().rel.pol === polK;
    // 個案首車太晚到才當下扣民意；準時不加分
    const t0 = S.t;
    kpiOnArrive({ si: 0 }, { id: 99910, k: 'ems', pm: {}, t0: t0 - 20 });
    const onTimeOk = S.pub.v === 60;
    kpiOnArrive({ si: 0 }, { id: 99911, k: 'ems', pm: {}, t0: t0 - 70 });
    const kpiPubOk = dailyOk && onTimeOk && S.pub.v < 60 && (S.pub.why['到場太慢'] || 0) < 0;
    // 分隊補助款
    const bonusOk = ECON.stBonus >= 75 && ECON.capPerSt >= ECON.stBonus;
    const ok = acceptOk && onceOk && refuseOk && critOk && postOk && goreOk && fuelOk && kpiPubOk && bonusOk;
    return { ok, acceptOk, onceOk, refuseOk, critOk, postOk, thank, blame, news, goreOk, fuelOk, kpiPubOk, bonusOk, easy, hard };
  })()`);
  const cards = stack ? Array.from(stack.children) : [];
  r.toast = cards.some((c) => c.children[0] && /議員關心/.test(c.children[0].textContent));
  r.ok = r.ok && r.toast;
  return r;
})();
check(
  '28. 家屬要求遠送、議員關心與貼文、回程加油、血汙報停清消、KPI 只動評鑑／太晚到扣民意、分隊補助款',
  farCheck28.ok,
  farCheck28,
);
