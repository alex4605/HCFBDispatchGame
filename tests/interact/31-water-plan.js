// 互動回歸測試 40～42：供水計畫（中繼、水源管理、大口徑供水帶與自來水公司）
'use strict';

const { check, createAppSandbox } = require('./harness');

// 40) 供水計畫：戰略與戰術共用 inc.wsp；中繼台數、供水管線流量、管網分流與 lineCap 依 A3 水力公式
const wspCheck40 = (() => {
  const s40 = createAppSandbox({ seed: 40 });
  return s40.run(`(() => {
    const oldRoles = (inc, pumps) => {
      const near = (l) => l.slice().sort((a, b) => Math.hypot(a.x - inc.x, a.y - inc.y) - Math.hypot(b.x - inc.x, b.y - inc.y));
      if (inc.tender || inc.shuttle) return { sup: [], atk: near(pumps) };
      const n = 1 + inc.relay;
      return { sup: pumps.slice(0, n), atk: near(pumps.length > n ? pumps.slice(n) : pumps) };
    };
    // A3 中繼台數：雙線 65 mm、每台幫浦車克服 9 kgf/cm²；與原本「每 6 格一台」只差在 13 格（原本 2 台、現在 1 台）
    const relayTbl = [], diff = [];
    for (let d = 0; d <= 18; d++) {
      const r = wspRelayNeed(wspM(d)), old = Math.max(0, Math.ceil(d / 6) - 1);
      relayTbl.push(r);
      if (r !== old) diff.push(d);
    }
    const relayOk = diff.length === 1 && diff[0] === 13 && relayTbl[6] === 0 && relayTbl[7] === 1 && relayTbl[14] === 2;
    // 供水管線流量上限：越長越少、多一台中繼就回升
    const capOk =
      wspChainCap(70, 1) > wspChainCap(140, 1) &&
      wspChainCap(140, 1) > wspChainCap(245, 1) &&
      wspChainCap(245, 2) > wspChainCap(245, 1) &&
      wspChainCap(10, 1) * LPS > 0;
    const wk = Object.keys(KIND).filter((k) => KIND[k].w);
    const kinds = {};
    let n = 0, bad = [], farN = 0;
    for (let i = 0; i < 400; i++) {
      spawn({ k: wk[i % wk.length] });
      const inc = S.inc[S.inc.length - 1];
      if (!inc || !KIND[inc.k].w) continue;
      n++;
      const w = inc.wsp;
      if (!w) { bad.push(['nowsp', inc.k]); continue; }
      const sk = w.src[0].kind;
      kinds[sk] = (kinds[sk] || 0) + 1;
      // 遠距消防栓需要中繼
      if (/^hyd/.test(sk) && w.src[0].d >= 7) {
        farN++;
        if (w.chains[0].relayN < 1) bad.push(['far', inc.k, w.src[0].d]);
      }
      if (i % 3 === 0) inc.hooked = 1;
      const pumps = S.units.slice(0, 1 + (i % 5));
      const a = oldRoles(inc, pumps), b = waterRoles(inc, pumps);
      const same = (x, y) => x.length === y.length && x.every((u, j) => u === y[j]);
      if (!same(a.sup, b.sup) || !same(a.atk, b.atk)) bad.push(['roles', inc.k]);
      if (tenderOn(inc) !== !!(inc.tender && !inc.shuttle)) bad.push(['tender', inc.k]);
      if (wspChain(inc).n !== (inc.shuttle || inc.tender ? 0 : 1 + inc.relay)) bad.push(['n', inc.k]);
      if (b.sup.length && wspChain(inc).hook !== b.sup[0].id) bad.push(['hook', inc.k]);
      // 主水源水量不超過栓量，也不超過管線上限
      const s0 = w.src[0];
      if (/^hyd/.test(sk) && wspSupply(inc, wspChain(inc).n) > Math.min(s0.q, wspChainCap(s0.m, wspChain(inc).n)) + 1e-9)
        bad.push(['supply', inc.k]);
    }
    // 中繼不足時 lineCap 下降：同一個遠距案件，鏈上少一台幫浦車，供水與可帶線數都變少
    const far = S.inc.find((x) => x.wsp && /^hyd/.test(x.wsp.src[0].kind) && x.wsp.chains[0].relayN >= 1 && x.wsp.src[0].q >= 480);
    let lcOk = false, lc = null;
    if (far) {
      far.hooked = 1;
      // 只留這一件：前面連開幾百件會共用同一管網，分流後兩者都變成下限，看不出中繼的差別
      const all = S.inc;
      S.inc = [far];
      const full = wspSupply(far, wspChain(far).n), short = wspSupply(far, 1);
      S.inc = all;
      const capL = (v) => Math.max(1, Math.floor(v / LPS));
      lc = [Math.round(full), Math.round(short)];
      lcOk = short < full && capL(short) <= capL(full);
    }
    // 同管網共用：同一支栓每案算 1（數值與原本相同），同管網其他栓每案算 0.5
    const mk = (x, y, hx, hy) => {
      const o = { id: 990000 + x * 100 + y, k: 'house', x, y, hy: [hx, hy], hd: 2, hin: 600, relay: 0, hooked: 1 };
      o.wsp = wspBuild(o);
      return o;
    };
    const keepInc = S.inc;
    const A = mk(10, 10, 9, 9), Bs = mk(11, 10, 9, 9), Cm = mk(12, 12, 10, 10), Dx = mk(40, 40, 41, 41);
    S.inc = [A, Bs];
    const shSame = hydShare(A);
    S.inc = [A, Cm];
    const shMain = hydShare(A);
    S.inc = [A, Dx];
    const shNone = hydShare(A);
    S.inc = keepInc;
    const shareOk = Math.abs(shSame - 0.5) < 1e-9 && Math.abs(shMain - 1 / 1.5) < 1e-9 && shNone === 1;
    // 舊存檔沒有 wsp：讀取時自動補建，內容相同；改欄位時依簽章重建
    const inc0 = S.inc.find((x) => KIND[x.k].w && x.wsp);
    const keep = JSON.stringify(inc0.wsp.src);
    delete inc0.wsp;
    const rebuilt = JSON.stringify(wspOf(inc0).src) === keep;
    const r0 = wspChain(inc0).relayN, was = inc0.relay;
    inc0.relay = (inc0.relay || 0) + 1;
    const resig = inc0.tender || inc0.draft ? true : wspChain(inc0).relayN === r0 + 1;
    inc0.relay = was;
    const ok = n > 100 && !bad.length && relayOk && capOk && farN > 5 && lcOk && shareOk && rebuilt && resig && Object.keys(kinds).length >= 3;
    return { ok, n, kinds, farN, relayTbl, diff, capOk, lc, shSame, shMain, shNone, bad: bad.slice(0, 5), rebuilt, resig };
  })()`);
})();
check(
  '40. 供水計畫：A3 中繼台數、管線越長供水越少、中繼不足時可帶線數下降、同管網分流，戰略與戰術共用，舊存檔自動補建',
  wspCheck40.ok,
  wspCheck40,
);

// 41) 供水計畫（水源管理）：候選水源、改接、加中繼、水源狀況、水源組長與供水鏈卡片
const wspCheck41 = (() => {
  const s41 = createAppSandbox({ seed: 41 });
  return s41.run(`(() => {
    const wk = Object.keys(KIND).filter((k) => KIND[k].w && KIND[k].fire);
    let inc = null;
    for (let i = 0; i < 300 && !inc; i++) {
      spawn({ k: wk[i % wk.length] });
      const o = S.inc[S.inc.length - 1];
      if (o && o.wsp && /^hyd/.test(o.wsp.src[0].kind) && wspAlts(o).filter((a) => wspNeedRelay(a) <= 2).length >= 3) inc = o;
      else S.inc.pop();
    }
    if (!inc) return { ok: false, why: 'noinc' };
    // 現場作業中的幫浦車 4 輛（測試直接放進現場索引）
    const pumps = S.units.filter((u) => CODE[u.code].cap && u.code !== '61').slice(0, 4);
    for (const u of pumps) { u.st = 'work'; u.inc = inc.id; }
    S.ix = S.ix || { m: new Map(), bySt: new Map(), idle: [] };
    S.ix.m.set(inc.id, pumps);
    inc.hooked = 1;
    inc.lines = 3;
    // 候選水源：確定性（兩次結果相同）、依距離排序、主水源仍是 src[0]
    const alts = wspAlts(inc), again = JSON.stringify(wspAlts(inc).map((s) => s.at));
    const altOk = alts.length >= 3 && again === JSON.stringify(alts.map((s) => s.at)) &&
      alts.slice(1).filter((s) => /^hyd/.test(s.kind)).every((s, i, a) => i === 0 || a[i - 1].d <= s.d);
    // 水源狀況：無水時主水源斷水
    const s0 = wspSrc(inc);
    s0.flt = 'dry';
    const dryOk = wspSupply(inc) === 0 && wspDown(inc);
    // 沒人管（none）只建議不改接；水源組長（off）改接到可用的候選
    const sel0 = inc.wsp.sel || 0;
    wspManage(inc, 30, 'none');
    const noneOk = (inc.wsp.sel || 0) === sel0;
    inc.wsp.badT = 0;
    wspManage(inc, 6, 'off');
    const offOk = (inc.wsp.sel || 0) !== sel0 && inc.wsp.ivN >= 1 && !inc.hooked;
    // 玩家手動改接後 auto 關閉，水源組長只建議
    const tgt = alts.find((s) => s !== wspSrc(inc) && s.flt !== 'dry' && wspNeedRelay(s) <= 2);
    const why = tgt ? wspSwitch(inc, tgt.id, 'player') : 'none';
    const manOk = why === '' && inc.wsp.auto === false && wspChain(inc).n === 1 + wspNeedRelay(tgt);
    // 交回自動
    wspClick(inc, 'a');
    const autoOk = inc.wsp.auto === true;
    // 加中繼：長管線時管線上限提高
    const far = alts.find((s) => /^hyd/.test(s.kind) && s.m >= 140 && s.flt !== 'dry');
    let relayOk = 'skip';
    if (far) {
      wspSwitch(inc, far.id, 'player');
      inc.hooked = 1;
      const before = wspSupply(inc), n0 = wspChain(inc).n, r = wspAddRelay(inc, 'player');
      relayOk = r === '' && wspChain(inc).n === n0 + 1 && wspSupply(inc) >= before;
    }
    // 供水線爆管：斷水並累計斷水秒數
    inc.wsp.burst = 5;
    const out0 = inc.wsp.out || 0;
    wspStep(inc, 1, pumps[0]);
    const burstOk = wspSupply(inc) === 0 && inc.wsp.out > out0;
    inc.wsp.burst = 0;
    // 確定性亂數：同一案件同一序號值相同
    const rndOk = wspRnd(inc, 7) === wspRnd(inc, 7) && wspRnd(inc, 7) !== wspRnd(inc, 8);
    // 卡片：顯示鏈與 L/min、kgf/cm²，有改接按鈕
    const html = wspCardHTML(inc, 3 * LPS, wspLineCap(inc));
    const cardOk = /佔水/.test(html) && /L\\/min/.test(html) && /kgf\\/cm²/.test(html) && /data-wsp="s\\d"/.test(html);
    const tacHtml = wspCardHTML(inc, 3 * LPS, 2, true);
    const tacOk = /data-twsp=/.test(tacHtml);
    const ok = altOk && dryOk && noneOk && offOk && manOk && autoOk && relayOk !== false && burstOk && rndOk && cardOk && tacOk;
    return { ok, n: alts.length, altOk, dryOk, noneOk, offOk, manOk, why, autoOk, relayOk, burstOk, rndOk, cardOk, tacOk };
  })()`);
})();
check(
  '41. 供水計畫（水源管理）：候選水源、水源故障斷水、水源組長自動改接（沒人管只建議）、手動改接與交回自動、加中繼、爆管斷水計時、供水鏈卡片',
  wspCheck41.ok,
  wspCheck41,
);

// 42) 供水計畫（進階）：大口徑供水帶、雙鏈、大轉小、自來水公司協作
const wspCheck42 = (() => {
  const s42 = createAppSandbox({ seed: 42 });
  return s42.run(`(() => {
    // 水力：LDH 摩擦小，長距離少中繼、管線上限高
    const ldhF = wspRelayNeed(500, 0, 'ldh') < wspRelayNeed(500) && wspChainCap(300, 1, 0, 'ldh') > wspChainCap(300, 1, 0) &&
      VEH_ITEMS.watertank_kit.tiers.fast.ldh === 1 && !VEH_ITEMS.watertank_kit.tiers.std.ldh;
    const wk = Object.keys(KIND).filter((k) => KIND[k].w && KIND[k].fire);
    let inc = null;
    for (let i = 0; i < 300 && !inc; i++) {
      spawn({ k: wk[i % wk.length] });
      const o = S.inc[S.inc.length - 1];
      if (o && o.wsp && /^hyd/.test(o.wsp.src[0].kind) && wspAlts(o).filter((s) => /^hyd/.test(s.kind)).length >= 3) inc = o;
      else S.inc.pop();
    }
    if (!inc) return { ok: false, why: 'noinc' };
    const pumps = S.units.filter((u) => CODE[u.code].cap && u.code !== '61').slice(0, 7);
    for (const u of pumps) { u.st = 'work'; u.inc = inc.id; u.vstats = null; }
    S.ix = S.ix || { m: new Map(), bySt: new Map(), idle: [] };
    S.ix.m.set(inc.id, pumps);
    inc.hooked = 1;
    inc.lines = 3;
    for (const s of inc.wsp.src) { s.chk = 1; delete s.flt; }
    // 帶 LDH 的車到場：約 45 秒後改鋪大口徑供水帶
    const sup0 = wspSupply(inc);
    pumps[pumps.length - 1].vstats = { ldh: 1 };
    for (let t = 0; t < 50; t++) wspStepLdhTwin(inc, 1, pumps[0]);
    const ldhOk = wspChain(inc).hose === 'ldh' && wspSupply(inc) >= sup0;
    // 雙鏈：另一支栓，自己的佔水時間，出水後兩鏈相加
    const supA = wspSupply(inc), why2 = wspClick(inc, 'd'), c2 = inc.wsp.chains[1];
    const openOk = why2 === '' && !!c2 && !c2.on && wspSupply(inc) === supA && c2.src !== (inc.wsp.sel || 0);
    for (let t = 0; t < 70 && c2 && !c2.on; t++) wspStepLdhTwin(inc, 1, pumps[0]);
    const s2 = c2 ? inc.wsp.src[c2.src] : null;
    const dualOk = !!c2 && c2.on === 1 && (s2.flt === 'dry' || wspSupply(inc) > supA) && wspRoles(inc, pumps).sup2.length >= 1;
    const html2 = wspCardHTML(inc, 3 * LPS, wspLineCap(inc));
    const card2 = /data-wsp="x"/.test(html2) && /送水|佔水中/.test(html2) && /大口徑供水帶/.test(html2);
    // 改接不能選第二條鏈的水源；收回第二條鏈
    const blk = wspSwitch(inc, c2.src, 'player') !== '';
    wspClick(inc, 'x');
    const closeOk = blk && inc.wsp.chains.length === 1 && wspSupply(inc) === supA;
    // 大轉小：用水 ×1.2，可帶線數不會變多（水量換算）
    const cap0 = wspLineCap(inc);
    wspClick(inc, 'w');
    const wyeOk = inc.wsp.wye === 1 && wspWyeW(inc) === 1.2 && wspLineCap(inc) <= cap0 && /改回 65 mm/.test(wspCardHTML(inc, 3 * LPS, 3));
    wspClick(inc, 'w');
    const wyeOff = !inc.wsp.wye && wspWyeW(inc) === 1;
    // 自來水公司：壓力不足的栓恢復、水量提高、協作默契累積
    const s0 = wspSrc(inc);
    s0.flt = 'low';
    const lowSup = wspSupply(inc), sv0 = syncEnsure().wat.ds.length, r = wspClick(inc, 'u');
    const reqOk = r === '' && inc.wsp.wat === 1 && inc.wsp.watT > 60;
    for (let t = 0; t < 600 && inc.wsp.wat === 1; t++) wspStepLdhTwin(inc, 1, pumps[0]);
    const watOk = inc.wsp.wat === 2 && !s0.flt && wspSupply(inc) > lowSup && syncEnsure().wat.ds.length > sv0 && /自來水公司已加壓/.test(wspCardHTML(inc, 3 * LPS, 3));
    // 水源組長：主鏈斷水、進水不夠時自動加開第二條鏈
    inc.wsp.auto = true;
    inc.wsp.burst = 99;
    inc.wsp.p3T = 0;
    inc.lines = 4;
    wspOffTune(inc, inc.wsp);
    const offOk = !!inc.wsp.chains[1] && inc.wsp.ivN >= 1;
    inc.wsp.burst = 0;
    const ok = ldhF && ldhOk && openOk && dualOk && card2 && closeOk && wyeOk && wyeOff && reqOk && watOk && offOk;
    return { ok, ldhF, ldhOk, hose: wspChain(inc).hose, openOk, why2, dualOk, card2, closeOk, wyeOk, wyeOff, reqOk, watOk, offOk };
  })()`);
})();
check(
  '42. 供水計畫（進階）：LDH 改鋪提高管線上限、加開與收回第二條供水鏈、大轉小用水倍率、自來水公司加壓修復與協作默契、水源組長自動開第二條鏈',
  wspCheck42.ok,
  wspCheck42,
);
