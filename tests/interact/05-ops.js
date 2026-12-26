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
  // 醫療站程式拆成 tac-hist-routes.js 與 tac-hist-medstn.js，兩個一起檢查
  const medSrc = ['tac-hist-routes.js', 'tac-hist-medstn.js']
    .map((f) => fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'tac', f), 'utf8'))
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

// ============================================================
// 測試 29：議會質詢週報（表揚／質詢三選一／逾期／承諾兌現與跳票）、特別預算、評鑑淡化、日常預算縮緊
// ============================================================
const councilCheck29 = (() => {
  const s29 = createAppSandbox({ seed: 11 });
  const stack = s29.elsById.get('toastStack');
  if (stack) stack.replaceChildren();
  const r = s29.run(`(() => {
    pubEnsure();
    const H = hazEnsure();
    const A = SPOT[0].x, hA = kpiHome(A[0], A[1]);
    const fill = (lo, hi, lateEach) => {
      S.kpi = { rec: [], last: null };
      for (let d = lo; d <= hi; d++)
        for (let i = 0; i < 4; i++) S.kpi.rec.push({ d, x: A[0], y: A[1], a: i < lateEach ? 50 : 20, l: i < lateEach ? 1 : 0, c: 0, h: hA });
    };
    // 第 8 天換日：結算第 1～7 天；達成率 50% → 質詢、三個選項
    S.council = null;
    fill(1, 7, 2);
    S.day = 8; S.rep = 100; H.rel.pol = 50;
    councilDaily();
    const C = S.council, R = C.cur;
    const badOk = R && !R.good && R.rate === 50 && R.late === 14 && R.worst && R.worst.si === hA && R.due === 10;
    const html = councilHTML();
    const htmlOk = html.includes('議會週報') && /有質詢待回應/.test(hqMgmtHTML()) && !hqMgmtHTML().includes('data-cwk') && html.includes('data-cwk="st"') && html.includes('data-cwk="rpt"') && html.includes('data-cwk="no"');
    // 承諾增設分隊：議會 +2；期限內成立 → 兌現
    councilAnswer('st');
    const promOk = R.ans === 'st' && H.rel.pol === 52 && C.promise && C.promise.n === S.nst + 1 && C.promise.due === 22;
    const answeredTwice = councilAnswer('no') === false;
    S.nst++;
    S.day = 9;
    const rep9 = S.rep;
    councilDaily();
    const keptOk = !C.promise && H.rel.pol === 55 && S.rep > rep9;
    S.nst--;
    // 下一週：未回應逾期 → 自動低調帶過；承諾跳票
    fill(8, 14, 2);
    S.day = 15; H.rel.pol = 50;
    councilDaily();
    C.promise = { n: S.nst + 1, due: 15, day: 1 };
    S.day = 18; const pub0 = S.pub.v;
    councilDaily();
    const lapseOk = C.cur.ans === 'no' && !C.promise && H.rel.pol === 50 - 4 - 8 && S.pub.v < pub0;
    // 政績報告：評鑑 120 以上才說得動議員
    fill(15, 21, 2);
    S.day = 22; S.rep = 125; H.rel.pol = 50;
    councilDaily();
    const repB = S.rep;
    councilAnswer('rpt');
    const rptOk = S.rep === repB - 5 && H.rel.pol === 52;
    // 達標週報：表揚、特別預算 ×1.25
    fill(22, 28, 0);
    S.day = 29; H.rel.pol = 50;
    councilDaily();
    const goodOk = C.cur.good === 1 && C.cur.ans === 'praise' && H.rel.pol === 52;
    // 特別預算：評鑑不足不能提案；夠了耗用評鑑換經費；冷卻
    S.rep = 120;
    const q0 = spbQuote();
    S.rep = 160;
    const q1 = spbQuote();
    const m0 = S.money;
    const did = spbRequest();
    const spbOk = !q0.ok && /評鑑需達/.test(q0.why) && q1.ok && q1.praise === 1.25 && did && S.money === m0 + q1.amt && S.rep === 135 && !spbQuote().ok && spbQuote().wait === 7 && spbRequest() === false;
    const acctHtml = hqAcctHTML();
    const acctOk = !acctHtml.includes('data-spbud="1"') && cityHallHTML().includes('data-spbud="1"') && acctHtml.includes('特別預算');
    // 評鑑淡化：高於 100 的部分每天淡化 10%
    S.council.cur = null; S.day = 30; S.rep = 200;
    councilDaily();
    const fadeOk = Math.abs(S.rep - 190) < 1e-9;
    S.rep = 80; councilDaily();
    const noFadeLow = S.rep === 80;
    // 日常預算縮緊：評鑑係數上限 1.35、基本額度上限 600；開辦期起點 380、前 20 天每天 +4、第 21 天後每天 +1
    const econOk = econRepFactor(300) === 1.35 && econDailyBudget(400, 100, NST0).base === 600 && econDailyBudget(1, 100, NST0).base === 380 && econDailyBudget(16, 100, NST0).base === 440 && econDailyBudget(41, 100, NST0).base === 480 &&
      // 制度內超勤費市府分擔 40%，局內只付 60%；補休不花錢
      Math.abs(hrOtLocal('full') - hrTotals().staff * hrOtPerDay() * HR_OT_RATE * HR_OT.full.pay * 0.6) < 1e-6 && hrOtLocal('comp') === 0;
    const ok = badOk && htmlOk && promOk && answeredTwice && keptOk && lapseOk && rptOk && goodOk && spbOk && acctOk && fadeOk && noFadeLow && econOk;
    return { ok, badOk, htmlOk, promOk, answeredTwice, keptOk, lapseOk, rptOk, goodOk, spbOk, q1, acctOk, fadeOk, noFadeLow, econOk };
  })()`);
  const cards = stack ? Array.from(stack.children) : [];
  r.toast = cards.some(
    (c) => /warn/.test(c.className) && c.children[0] && /議會質詢週報/.test(c.children[0].textContent),
  );
  r.ok = r.ok && r.toast;
  return r;
})();
check(
  '29. 議會質詢週報（表揚、三選一回應、逾期、承諾兌現／跳票）、特別預算、評鑑淡化、日常預算縮緊',
  councilCheck29.ok,
  councilCheck29,
);

// ============================================================
// 測試 30：追加案類（非緊急來電＋派遣員研判、酒醉路倒、高鐵／機場轉報待命、收容人戒護、鋰電池復燃、
//          救溺未尋獲轉岸際搜索＋提早結束議員關切、出勤車禍現場傷者與士氣）
// ============================================================
const newKindsCheck30 = (() => {
  const s30 = createAppSandbox({ seed: 7 });
  const stack = s30.elsById.get('toastStack');
  if (stack) stack.replaceChildren();
  const r = s30.run(`(() => {
    let cPos = null;
    for (const c of SPAWNC) {
      if (!inCity(c[0], c[1])) continue;
      for (const d of DIR) { const ax = c[0] + d[0], ay = c[1] + d[1]; if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; } }
      if (cPos) break;
    }
    const mk = (k) => { const inc = makeInc(k, cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} }); return inc; };
    const ks = ['rant', 'szawake', 'fakesick', 'misdial', 'drunkdown', 'hsrmed', 'apmed', 'inmate', 'scrapfire', 'joss', 'shore', 'ucrash'];
    // 1) 資料完整：病況池對得到主訴、受理紀錄有地址、救護類有主訴
    const poolOk = ks.every((k) => (KIND[k].ccPool || []).every(([im]) => medIdxByImp(im) >= 0));
    const built = ks.map(mk);
    const logOk = built.every((inc) => inc.log.some((e) => e.addrLine));
    const ccOk = built.filter((inc) => KIND[inc.k].cls === '救護').every((inc) => inc.pm.cc !== undefined);
    const wOk = KIND_W.shore === 0 && KIND_W.ucrash === 0 && KIND_W.drunkdown > 0 && POOL.airport[3].includes('apmed');
    // 2) 增聘派遣員協助研判
    S.cc.disp = 2;
    const hinted = mk('rant');
    const hintOk = hinted.log.some((e) => /派遣員協助研判/.test(e.s)) && !!hinted.pm.dispHint;
    // 3) 非緊急來電到場：改為簽署拒送，救護車不後送
    S.inc = [];
    const ns = mk('rant');
    ns.pm.ns = 1;
    const amb = S.units.find((u) => isAmb(u) && u.st === 'idle');
    amb.inc = ns.id; amb.st = 'go'; amb.x = ns.ax; amb.y = ns.ay;
    reindex();
    arrive(amb);
    const noTxOk = ns.pm.noTx === 1 && !ns.phs.includes('到院交接') && ns.nm === KIND.rant.n;
    release(ns, 1);
    const homeOk = amb.st !== 'hosp' && amb.st !== 'give';
    // 4) 回撥查證可確認失智長者無需救護（免派車）
    let cbClose = 0;
    for (let i = 0; i < 12; i++) { const m = mk('misdial'); m.pm.ns = 1; if (nsCallback(m).closePrank) cbClose++; }
    const cbOk = cbClose > 0 && cbClose < 12;
    // 5) 高鐵行控轉報只在高鐵站進線
    S.inc = [];
    const h = lmkSpawn('hsrmed', true);
    const hsrOk = !!(h && /高鐵/.test(h.lm || ''));
    // 6) 救溺未尋獲 → 結案後成立岸際搜索
    S.inc = []; S.xq = [];
    const dr = mk('drown');
    dr.pm.swept = 1;
    caseXClose(dr);
    const queued = S.xq.some((q) => q.k === 'shore');
    S.t += 5;
    caseXStep();
    const sh = S.inc.find((i) => i.k === 'shore');
    const shoreOk = queued && !!sh && sh.log.some((e) => /岸際搜索/.test(e.s));
    // 7) 提早結束岸際搜索：扣評鑑，中等機率議員關切
    const H = hazEnsure();
    let polHit = 0, repOk = true;
    for (let i = 0; i < 10; i++) {
      const q = mk('shore');
      const r0 = S.rep, p0 = H.rel.pol;
      shoreQuit(q);
      if (S.rep !== r0 - 6) repOk = false;
      if (H.rel.pol < p0) polHit++;
    }
    const quitOk = repOk && polHit > 0 && polHit < 10 && !S.inc.some((i) => i.k === 'shore' && i !== sh);
    // 8) 戰術畫面：溺者被沖出下游
    const tB = { vtot: 2 }, tx = { vic: 1, drift: 1 };
    const tw = mk('drown');
    caseXSwept(tw, tB, tx);
    const sweptOk = tw.pm.swept === 1 && tB.vtot === 1 && tx.vic === 0;
    // 9) 鋰電池復燃與出勤車禍傷者
    S.xq = [];
    for (let i = 0; i < 12; i++) { const f = mk('scrapfire'); caseXClose(f); }
    const relOk = S.xq.some((q) => q.k === 'scrapfire') && S.xq.length < 12;
    S.xq = [];
    const m0 = hrEnsure().morale;
    const cu = S.units.find((u) => !isBoat(u.code));
    for (let i = 0; i < 6; i++) caseXCrash(cu, true);
    const crashOk = S.xq.some((q) => q.k === 'ucrash' || q.k === 'rtc') && Math.abs(hrEnsure().morale - (m0 - 6)) < 1e-6;
    const ok = poolOk && logOk && ccOk && wOk && hintOk && noTxOk && homeOk && cbOk && hsrOk && shoreOk && quitOk && sweptOk && relOk && crashOk;
    return { ok, poolOk, logOk, ccOk, wOk, hintOk, noTxOk, homeOk, cbOk, cbClose, hsrOk, shoreOk, quitOk, polHit, sweptOk, relOk, crashOk, m0, m1: hrEnsure().morale, xq: S.xq.map((q) => q.k) };
  })()`);
  const cards = stack ? Array.from(stack.children) : [];
  r.toast = cards.some((c) => c.children[0] && /議員關切/.test(c.children[0].textContent));
  r.ok = r.ok && r.toast;
  return r;
})();
check(
  '30. 追加案類：非緊急來電（派遣員研判、拒送不後送、回撥免派）、高鐵轉報、岸際搜索與議員關切、鋰電池復燃、出勤車禍',
  newKindsCheck30.ok,
  newKindsCheck30,
);

// 31. 語言不通報案（三方通譯）、學校集體食物中毒、強風招牌掉落、颱風路樹封路
const newKindsCheck31 = (() => {
  const s31 = createAppSandbox({ seed: 11 });
  return s31.run(`(() => {
    let cPos = null;
    for (const c of SPAWNC) {
      // 一般地區：避開觀光地標附近（那裡外語報案本來就多）
      if (!inCity(c[0], c[1]) || LMK.some((m) => Math.hypot(m.p[0] - c[0], m.p[1] - c[1]) < 9)) continue;
      for (const d of DIR) { const ax = c[0] + d[0], ay = c[1] + d[1]; if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; } }
      if (cPos) break;
    }
    const mk = (k, z) => makeInc(k, cPos.c, cPos.a, z || 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    // 1) 自然出現率：一般地區少、機場多；救護案嚴重度先遮住
    const emsK = Object.keys(KIND).filter((k) => KIND[k].cls === '救護' && !/^(ohca|doa|doacrime|birth)$/.test(k) && !KIND[k].call && !KIND[k].lmkOnly && !KIND[k].stby && !KIND[k].ns && !KIND[k].police);
    let nCity = 0, nAir = 0, first = null;
    for (let i = 0; i < 400; i++) {
      S.inc = [];
      const a = mk(emsK[i % emsK.length]);
      if (a.pm.lang) { nCity++; if (!first) first = a; }
      S.inc = [];
      if (mk(emsK[i % emsK.length], 'airport').pm.lang) nAir++;
    }
    const rateOk = nCity > 2 && nCity < 40 && nAir > nCity;
    // 2) 強制一件越南語救護案：紀錄是外語＋手機定位，護理師無法檢傷
    S.inc = [];
    S.cc.disp = 1;
    S.cc.nurse = 1; S.cc.nurseOn = 1;
    const ci = medIdxByImp('急性冠心症');
    const L1 = mk(emsK[0]);
    L1.pm.cc = ci >= 0 ? ci : L1.pm.cc; L1.pm.lang = { k: 'vi', who: '越南籍移工' }; L1.pm.unk = 1; L1.pm.alsH = 1; L1.pm.als = false; L1.nurseTriage = null;
    L1.log = mkLog(L1.k, KIND[L1.k], L1);
    caseXLog(L1, KIND[L1.k]);
    const logOk = L1.log.some((e) => e.addrLine) && L1.log.some((e) => /Cứu|Làm ơn/.test(e.s)) && L1.log.some((e) => /1955/.test(e.s));
    const triageBlk = evalNurseTriage(L1) === null;
    // 3) 轉接三方通譯：花時間、問出原話、嚴重度解開
    const left0 = L1.left;
    const m = langInterp(L1, false);
    const interpOk = !!m && L1.pm.langOk === 1 && L1.left === Math.max(1, left0 - 15) && L1.log.some((e) => /^（通譯）/.test(e.s)) && L1.pm.unk === 0 && L1.pm.als === true && langInterp(L1, false) === null;
    // 4) 派遣員士氣：倦怠一律轉接；普通會部分英語；高昂會大多數英語、部分日語；其他語言仍要通譯
    S.cc.disp = 1;
    const rate = (k, m) => {
      const L = LANG.find((x) => x.k === k);
      let n = 0;
      for (let i = 0; i < 400; i++) if (langSelf({ id: 5000 + i, t0: 0 }, L, m)) n++;
      return n / 400;
    };
    const R = { enLo: rate('en', 30), jaLo: rate('ja', 30), en: rate('en', 60), ja: rate('ja', 60), enHi: rate('en', 85), jaHi: rate('ja', 85), viHi: rate('vi', 85) };
    const moodOk = !R.enLo && !R.jaLo && R.en > 0.35 && R.en < 0.65 && !R.ja && R.enHi > 0.75 && R.enHi < 1 && R.jaHi > 0.3 && R.jaHi < 0.6 && !R.viHi;
    const self0 = langSelf;
    langSelf = () => true;
    const L2 = mk(emsK[1]);
    L2.pm.lang = { k: 'en', who: '外籍旅客' }; L2.pm.langOk = 0; L2.pm.unk = 1; L2.pm.alsH = 0;
    L2.log = mkLog(L2.k, KIND[L2.k], L2);
    caseXLog(L2, KIND[L2.k]);
    const left2 = L2.left;
    L2.pm.lang = { k: 'ja', who: '日本旅客' }; L2.pm.langOk = 0;
    const enLog = L2.log;
    caseXLog(L2, KIND[L2.k]);
    langSelf = self0;
    const enOk = moodOk && L2.pm.langOk === 1 && L2.left === left2 && enLog.some((e) => /直接以英語問案/.test(e.s)) && L2.log.some((e) => /日本語|消防です/.test(e.s));
    // 5) 沒通譯就到場：比手畫腳，危急者請求 ALS
    S.inc = [];
    const L3 = mk(emsK[0]);
    L3.pm.cc = ci >= 0 ? ci : L3.pm.cc; L3.pm.lang = { k: 'th', who: '泰國籍移工' }; L3.pm.langOk = 0; L3.pm.unk = 1; L3.pm.alsH = 1; L3.pm.als = false; L3.req = null;
    const amb = S.units.find((u) => isAmb(u) && u.st === 'idle' && !u.tp);
    amb.inc = L3.id; amb.st = 'go'; amb.x = L3.ax; amb.y = L3.ay;
    reindex();
    arrive(amb);
    const revOk = L3.pm.langRev === 1 && L3.pm.unk === 0 && !!L3.req && L3.req.als === 1;
    // 6) 學校集體食物中毒：只在學校、到場回報人數與檢傷
    S.inc = [];
    const sf = lmkSpawn('schoolfood', true);
    let sfOk = false;
    if (sf) {
      const a2 = S.units.find((u) => isAmb(u) && u.st === 'idle');
      a2.inc = sf.id; a2.st = 'go'; a2.x = sf.ax; a2.y = sf.ay;
      reindex();
      arrive(a2);
      sfOk = sf.pm.sfN >= 12 && sf.pm.sfN <= 35 && LMK.filter((m) => m.k === 'edu').every((m) => lmkKinds(m).includes('schoolfood'));
    }
    // 7) 強風招牌：拖太久會掉下來，部分砸傷路人
    S.inc = [];
    let hurt = 0, fell = 0;
    for (let i = 0; i < 16; i++) { const g = mk('signfall'); g.left = g.max * 0.5; }
    const ems0 = S.inc.map((g) => g.need.filter((x) => x.k === 'ems').length);
    caseXStep();
    S.inc.forEach((g, i) => { if (g.pm.fell) fell++; if (g.need.filter((x) => x.k === 'ems').length > ems0[i]) hurt++; });
    const signOk = fell === 16 && hurt > 0 && hurt < 16 && SDAY.typhoon.pool.some((p) => p[0] === 'signfall');
    // 8) 路樹倒塌封路：處理完才恢復車速
    S.inc = []; S.blk = {};
    const tr = mk('tree');
    const tks = Object.keys(S.blk).filter((k) => S.blk[k] === tr.id).map(Number);
    const slowOk = tks.length > 0 && cxRoadSlow(tks[0]) === 0.3;
    S.inc = [];
    const clearOk = cxRoadSlow(tks[0]) === 1 && S.blk[tks[0]] === undefined;
    const ok = rateOk && logOk && triageBlk && interpOk && enOk && revOk && sfOk && signOk && slowOk && clearOk;
    return { ok, nCity, nAir, rateOk, logOk, triageBlk, interpOk, enOk, R, revOk, sfOk, sfN: sf && sf.pm.sfN, signOk, fell, hurt, slowOk, clearOk };
  })()`);
})();
check(
  '31. 語言不通報案（三方通譯／英語問案／到場比手畫腳）、學校集體食物中毒、強風招牌掉落、颱風路樹封路',
  newKindsCheck31.ok,
  newKindsCheck31,
);
