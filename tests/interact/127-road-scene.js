// 道路現場單一畫布：車禍與火燒車的救援和交通畫在同一張道路畫布上，不切換畫面
'use strict';
const { check, createAppSandbox } = require('./harness');

for (const [k, zone, n] of [
  ['hiway', 'hiway', 4],
  ['truckfire', 'hiway', 4],
  ['rtc', '', 2],
  ['buscrash', '', 2],
  ['carfire', '', 4],
  ['busfire', '', 2],
  ['garbtruck', '', 2],
  ['tanker', '', 2],
]) {
  const r = createAppSandbox({ seed: 5 }).run(`(() => {
    S.spawn = S.dspawn = 9e9;
    document.getElementById('tacSide').offsetWidth = 300;
    const bad = [], fail = (c, t) => c || bad.push(t);
    let far = 0, sides = 0;
    for (let s = 1; s <= ${n}; s++) {
      QUICK.zz = { n: 'x', d: '', tip: '', li: [], k: '${k}', nm: '', lv: 2, dlg: () => null,
        where: (x, y) => ('${zone}' ? zoneOf(x, y) === '${zone}' : quickHome(x, y)) };
      quickStart('zz', s);
      for (let i = 0; i < 700; i++) step(0.05);
      const inc = S.inc.find((i) => i.id === QT.inc), B = inc && inc.tac;
      if (!B) { bad.push(s + ' 沒有開場'); continue; }
      TAC.rv = null; TAC.road = false;
      const r0 = RNG_ST, rd = B.traf.rd;
      fail(tacRoadOn(inc), s + ' 一開場就在道路畫布');
      drawTac();
      fail(!tacRsFar(), s + ' 一開始看得到人員');
      const G = tacGeo(B), R = tacRoadGeo(rd, B.traf.up, tW, tH);
      // 事故車的格子和畫在道路上的事故車在同一個地方
      for (const w of rd.wv) {
        const c = G.ctr(w.c), m = tacRdWreckBase(B, w);
        fail(Math.abs(c[0] - R.sx(m.x)) < 1 && Math.abs(c[1] - R.ly(w.l)) < R.lw * 0.1, s + ' 事故車與格子對不上');
      }
      // 路肩的格子在路肩，不會跑進車道
      for (const x of B.L.N) {
        if (!x.shd) continue;
        const y = G.ctr(x.c)[1];
        fail(y < R.ly(0) - R.lw / 2 + 1 || y > R.ly(rd.ln - 1) + R.lw / 2 - 1, s + ' 路肩的格子在車道上');
      }
      fail(TAC.hits.every((h) => [h.x, h.y, h.w, h.h].every(Number.isFinite)), s + ' 座標不是數字');
      fail(TAC.hits.some((h) => h.t === 'cell') && TAC.hits.some((h) => h.t === 'sq'), s + ' 點不到格子或小組');
      fail(!!TAC.rdHits.find((h) => h.t === 'btn' && h.id === 'far') && !TAC.rdHits.find((h) => h.id === 'exit'), s + ' 按鈕');
      // 站點與集結處不壓到我方車輛
      const P = tacRsSpots(B), us = tacRdUnits(inc).filter((u) => rd.pos[u.id]);
      for (const k in P)
        for (const u of us) {
          const p = rd.pos[u.id];
          fail(p.ln !== P[k].ln || Math.abs(p.x - P[k].x) > tacRdLen(u) / 2 + 3, s + ' ' + k + ' 壓到車');
        }
      tacRsLook(inc, true); drawTac();
      if (tacRsFar() && TAC.hits.some((h) => h.t === 'sq')) far++;
      fail(RNG_ST === r0, s + ' 畫面用掉了模擬亂數');
      tacRsLook(inc, false); drawTac();
      // 小組從自己車停的那一頭進出
      const q = B.sq.find((o) => rd.pos[o.u] && !(o.tmv > 0) && Math.abs(rd.pos[o.u].x) > 3 && !(B.hyd && o.ty === 'pump'));
      if (q) {
        tacRsSides(B);
        const up = B.traf.up;
        sides += q.tside === (rd.pos[q.u].x > 0 ? up : up === 'w' ? 'e' : 'w') ? 1 : 0;
        // 點車先選小組；拖曳換到下游
        const h = TAC.rdHits.find((o) => o.t === 'veh' && o.id === q.u), e = { button: 0 };
        TAC.sq = null; TAC.ms = []; TAC.ord = null;
        const p0 = { ...rd.pos[q.u] }, x = h.x + h.w / 2, y = h.y + h.h / 2, hs = TAC.hits;
        TAC.hits = hs.filter((o) => o.t !== 'sq' || o.veh); // 只測車身，不管站在旁邊的人
        fail(tacRoadPtr('down', inc, x, y, e) && tacRoadPtr('up', inc, x, y, e), s + ' 點車沒有反應');
        fail(TAC.sq === q.u && rd.pos[q.u].a === p0.a, s + ' 點車沒有選到小組');
        tacRoadPtr('down', inc, x, y, e);
        tacRoadPtr('move', inc, x - 400, y, e);
        tacRoadPtr('up', inc, x - 400, y, e);
        fail(rd.pos[q.u].man === 1 && rd.pos[q.u].x !== p0.x, s + ' 拖曳沒有換位置');
        // 空白處交給一般現場的點選與平移，右鍵一律是下令
        fail(!tacRoadPtr('down', inc, x, y, { button: 2 }), s + ' 右鍵被道路畫布吃掉');
        fail(!tacRoadPtr('down', inc, tW / 2, tH - 60, e), s + ' 空白處被道路畫布吃掉');
        TAC.hits = hs;
      }
    }
    return { bad: [...new Set(bad)], far, sides };
  })()`);
  check(`472. 道路現場單一畫布（${k}）：格子對得上車道、遠近都點得到小組、拖曳車輛、不動模擬亂數`, !r.bad.length && r.far === n && r.sides > 0, r); // prettier-ignore
}

// 舊存檔的街道案件（沒有 rd.st）照舊是兩個畫面；新的案件都是單一畫布
const st = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = S.dspawn = 9e9;
  const out = [];
  for (let s = 1; s <= 3; s++) {
    QUICK.zz = { n: 'x', d: '', tip: '', li: [], k: 'drunk', nm: '', lv: 1, dlg: () => null, where: quickHome };
    quickStart('zz', s);
    const inc = S.inc.find((i) => i.id === QT.inc), B = inc && inc.tac;
    TAC.road = false;
    if (!B || !B.traf || !B.traf.rd) continue;
    const one = tacRoadOn(inc) && !!tacGeo(B).rs;
    delete B.traf.rd.st;
    out.push(one && !tacRoadOn(inc) && !tacGeo(B).rs);
  }
  return out;
})()`);
check('473. 街道案件是單一畫布，舊存檔維持現場與道路配置兩個畫面', st.length > 0 && st.every(Boolean), st);

// 街道火燒車：格子排在對的那一排、停車不壓到車列、對向封閉、幫浦車拖到消防栓那一頭就是佔水
{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {
    S.spawn = S.dspawn = 9e9;
    document.getElementById('tacSide').offsetWidth = 300;
    const bad = [], fail = (c, t) => c || bad.push(t), seen = {};
    for (const [k, s] of [['carfire', 17], ['carfire', 24], ['carfire', 2], ['carfire', 8], ['tanker', 2], ['tanker', 5], ['busfire', 2], ['garbtruck', 1]]) {
      QUICK.zz = { n: 'x', d: '', tip: '', li: [], k, nm: '', lv: 2, dlg: () => null, where: quickHome };
      quickStart('zz', s);
      for (let i = 0; i < 400; i++) step(0.05);
      const inc = S.inc.find((i) => i.id === QT.inc), B = inc.tac, rd = B.traf.rd, t = k + s + ' ';
      if (!rd || !rd.st) { bad.push(t + '不是單一畫布'); continue; }
      seen[rd.st + (rd.fl ? 'f' : '')] = 1;
      TAC.rv = null;
      drawTac();
      const G = tacGeo(B), R = G.rs, o = B.L.N[B.oc], big = o.vid !== undefined;
      fail(Math.abs(G.ctr(B.oc)[1] - R.ly(big ? 0 : -1)) < 1, t + '起火的車不在該在的車道');
      // 每一格都有高度，格子之間不重疊
      const rs = B.L.N.map((n) => G.r(n.c));
      fail(rs.every((a) => a[2] > 1 && a[3] > 1), t + '格子沒有高度');
      fail(!rs.some((a, i) => rs.some((b, j) => j > i && Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > 1)), t + '格子重疊');
      for (const n of B.L.N) if (n.walled) fail(G.ctr(n.c)[1] < R.top || G.ctr(n.c)[1] > R.bot, t + '店面跑到路上');
      if (rd.opp) fail(rd.oc === 1 && tacRdClosed(rd, rd.ln), t + '對向沒有封閉');
      // 停好的車不壓到車列，也不互相壓到
      const us = tacRdUnits(inc).filter((u) => rd.pos[u.id] && !rd.pos[u.id].man);
      fail(us.length > 2, t + '沒有車');
      us.forEach((u, i) => {
        const p = rd.pos[u.id], h = tacRdLen(u) / 2;
        fail(!tacRdObst(B).some((b) => b.ln === p.ln && Math.abs(b.x - p.x) < b.h + h - 0.2), t + u.cs + ' 壓到車列');
        fail(!us.some((v, j) => j > i && rd.pos[v.id].ln === p.ln && Math.abs(rd.pos[v.id].x - p.x) < h + tacRdLen(v) / 2), t + u.cs + ' 互相壓到');
      });
      // 幫浦車停在自己進出的那一頭；拖到另一頭就跟著換
      const q = B.sq.find((q) => q.ty === 'pump' && !q.tmv && rd.pos[q.u]), up = B.traf.up, dn = up === 'w' ? 'e' : 'w';
      if (!q) continue;
      fail(rd.pos[q.u].x > 0 === (q.tside === up), t + '幫浦車停錯頭');
      const to = q.tside === up ? dn : up, can = !tacCanSide(B, q, to);
      tacRoadPlace(inc, B, findUnit(q.u), (to === up ? 1 : -1) * (rd.Z + 30), 0);
      tacRsSides(B);
      fail(!can || q.tside === to || q.tmv > 0, t + '拖過去沒有換邊');
      // 再下令移車：拖過的位置不再算數，車會自己開過去
      for (let i = 0; i < 20 && q.tmv > 0; i++) step(1);
      const bk = q.tside === up ? dn : up;
      if (q.f < 0 && !tacCanSide(B, q, bk) && tacTruck(inc, B, q, bk, 1)) {
        tacRoadStep(inc, B);
        fail(!rd.pos[q.u] || rd.pos[q.u].x > 0 === (bk === up), t + '下令移車後位置沒有跟著換');
      }
      // 存檔讀回來還是同一張畫布
      fail(JSON.parse(JSON.stringify(rd)).st === rd.st, t + '存檔');
    }
    return { bad: [...new Set(bad)], seen: Object.keys(seen).sort().join() };
  })()`);
  check('486. 街道火燒車：格子與車道對齊、自動停車不重疊、對向封閉、幫浦車換邊', !r.bad.length && /3/.test(r.seen) && /2/.test(r.seen), r); // prettier-ignore
}

// 邊坡崩塌、路面坍陷、街道氣爆、變電箱、電線掉落、路樹倒塌：同一張道路畫布
{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {
    S.spawn = S.dspawn = 9e9;
    document.getElementById('tacSide').offsetWidth = 300;
    const bad = [], fail = (c, t) => c || bad.push(t), seen = {};
    const run = (k, s, txt) => {
      QUICK.zz = { n: 'x', d: '', tip: '', li: [], k, nm: '', lv: 2, dlg: () => (txt ? [[txt, txt, 50]] : null),
        where: (x, y) => (k === 'slide' ? zoneOf(x, y) === 'forest' : quickHome(x, y)) };
      quickStart('zz', s);
      for (let i = 0; i < 400; i++) step(0.05);
      const inc = S.inc.find((i) => i.id === QT.inc), B = inc && inc.tac, rd = B && B.traf && B.traf.rd, t = k + s + ' ';
      if (!rd || !rd.st) return bad.push(t + '不是單一畫布');
      seen[rd.st + (rd.fl ? 'f' : '')] = 1;
      TAC.rv = null;
      const r0 = RNG_ST;
      B.slA = S.t;
      for (const far of [true, false]) { tacRsLook(inc, far); drawTac(); }
      fail(RNG_ST === r0, t + '畫面用掉了模擬亂數');
      fail(tacRoadOn(inc) && rd.oc === 1, t + '沒有雙向封閉');
      fail(B.ents.every((e) => e.side === 'e' || e.side === 'w'), t + '出入口不在道路兩頭');
      const G = tacGeo(B), R = G.rs, rs = B.L.N.map((n) => G.r(n.c));
      fail(rs.every((a) => a.every(Number.isFinite) && a[2] > 1 && a[3] > 1), t + '格子沒有高度');
      fail(!rs.some((a, i) => rs.some((b, j) => j > i && Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > 1)), t + '格子重疊');
      if (rd.st > 3) {
        // 受困的地方在本向車道，邊坡與民宅在路的上方
        for (const n of B.L.N) {
          const y = G.ctr(n.c)[1];
          if (n.vid !== undefined) fail(Math.abs(y - R.ly(0)) < 1, t + '土石不在車道上');
          if (rd.st === 4 && (n.kind === 'home' || (n.kind === 'slope' && n.vid === undefined))) fail(y < R.top, t + '邊坡不在上方');
        }
        fail(!!tacRoadTpl(B, 'one', 1) && rd.tpl === 'full', t + '路都斷了還能只封一個車道');
      }
      const us = tacRdUnits(inc).filter((u) => rd.pos[u.id] && !rd.pos[u.id].man);
      fail(us.length > 2, t + '沒有車');
      for (const u of us) {
        const p = rd.pos[u.id], h = tacRdLen(u) / 2;
        fail(!tacRdObst(B).some((b) => b.ln === p.ln && Math.abs(b.x - p.x) < b.h + h - 0.2), t + u.cs + ' 停在土石、坑洞或倒樹上');
      }
      return B;
    };
    for (const s of [1, 2, 3, 4]) run('slide', s);
    for (const k of ['sinkhole', 'powerline', 'elec', 'tree']) for (const s of [1, 2]) run(k, s);
    run('gasblast', 2, '街道路面整個炸開');
    return { bad: [...new Set(bad)], seen: Object.keys(seen).sort().join() };
  })()`);
  check('691. 邊坡崩塌、路面坍陷、電線、變電箱、路樹：單一道路畫布、土石切斷整條路、車不停在上面', !r.bad.length && /4f/.test(r.seen) && /5/.test(r.seen), r); // prettier-ignore
}

// 街道上的酒醉、精神危機、鬥毆、路中人孔、吊臂倒向道路、隧道：同一張道路畫布，點開時車已在車位上
{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {
    S.spawn = S.dspawn = 9e9;
    document.getElementById('tacSide').offsetWidth = 300;
    const bad = [], fail = (c, t) => c || bad.push(t), seen = {};
    for (const [k, s] of [['drunk', 1], ['drunk', 2], ['psych', 1], ['polinj', 2], ['armedfight', 5], ['sewer', 2], ['sewer', 4], ['confined', 1], ['crane', 5], ['tunnel', 1], ['tunnel', 3], ['tunnel', 5]]) {
      QUICK.zz = { n: 'x', d: '', tip: '', li: [], k, nm: '', lv: 2, dlg: () => null, where: quickHome };
      quickStart('zz', s);
      for (let i = 0; i < 350; i++) step(0.05);
      const inc = S.inc.find((i) => i.id === QT.inc), B = inc && inc.tac, rd = B && B.traf && B.traf.rd, t = k + s + ' ';
      if (!rd || !rd.st) { bad.push(t + '不是單一畫布'); continue; }
      seen[rd.st + (rd.ps ? 'p' : '') + (rd.fl ? 'f' : '')] = 1;
      fail(tacRoadOn(inc) && tacRdAllClosed(rd) && (!rd.opp || rd.oc === 1), t + '沒有全線封閉');
      fail(B.ents.every((e) => e.side === 'e' || e.side === 'w'), t + '出入口不在道路兩頭');
      // 剛點開：第一次畫的車輛位置就是車位，之後不會動
      const r0 = RNG_ST, at = () => {
        const G = tacGeo(B), o = {};
        for (const u in TAC.tp) if (Array.isArray(TAC.tp[u])) o[u] = TAC.tp[u].slice(0, 2);
        if (B.rtf) for (const p of B.rtf.pol) if (p.pkx !== undefined) o['p' + p.id] = [p.pkx, p.pky];
        if (B.psych) tacPsychStreetLayout(G, B, B.psych).forEach((c, i) => (o['c' + i] = [c.cx, c.cy]));
        return o;
      };
      tacRsLook(inc, true); drawTac();
      TAC.rv = null; TAC.vis = {}; TAC.tp = {}; TAC.tv = {};
      if (B.rtf) for (const p of B.rtf.pol) p.pkx = undefined;
      drawTac();
      const a = at();
      for (let i = 0; i < 8; i++) drawTac();
      const z = at();
      for (const u in z) fail(a[u] && Math.hypot(a[u][0] - z[u][0], a[u][1] - z[u][1]) < 1, t + u + ' 點開後又滑進來');
      fail(RNG_ST === r0, t + '畫面用掉了模擬亂數');
      const G = tacGeo(B), R = G.rs, rs = B.L.N.map((n) => G.r(n.c));
      fail(rs.every((a) => a.every(Number.isFinite) && a[2] > 1 && a[3] > 1), t + '格子沒有高度');
      fail(!rs.some((a, i) => rs.some((b, j) => j > i && Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > 1)), t + '格子重疊');
      for (const n of B.L.N) {
        const y = G.ctr(n.c)[1];
        if (n.pipe) fail(y > R.bot, t + '地下管道不在路面下方');
        if (n.hole) fail(Math.abs(y - R.ly(0)) < 1, t + '人孔不在車道上');
        if (n.safe) fail(y < R.top, t + '避難坑道不在上方');
        if (n.tube) fail(y > R.top && y < R.bot, t + '主隧道沒有接上道路');
      }
      const us = tacRdUnits(inc).filter((u) => rd.pos[u.id] && !rd.pos[u.id].man);
      fail(us.length > 0, t + '沒有車');
      const cops = rd.ps ? tacRsPolSlots(B, 6) : [];
      for (const u of us) {
        const p = rd.pos[u.id], h = tacRdLen(u) / 2;
        fail(!tacRdObst(B).some((b) => b.ln === p.ln && Math.abs(b.x - p.x) < b.h + h - 0.2), t + u.cs + ' 停在人孔、吊車或隧道裡');
        fail(!cops.some((c) => c.ln === p.ln && Math.abs(c.x - p.x) < 2.4 + h), t + u.cs + ' 和警車疊在一起');
      }
    }
    return { bad: [...new Set(bad)], seen: Object.keys(seen).sort().join() };
  })()`);
  check('692. 酒醉、精神危機、鬥毆、路中人孔、吊臂倒向道路、隧道：單一道路畫布，點開時車輛不重新滑入', !r.bad.length && /p/.test(r.seen) && /6/.test(r.seen) && /7/.test(r.seen) && /8/.test(r.seen), r); // prettier-ignore
}
