// 林野火：場區後處理、任務、戰術 AI 與民宅延燒
'use strict';

// 河堤：臨河那側改為水域（不能停車、沒有入口）
function tacYardPost(inc, B, T) {
  if (T.wui) {
    // 建物防護：道路在聚落那側，林地那側不能停車，兩側是產業道路（大型車禁入）
    const fo = B.L.N.filter((n) => n.kind === 'forest');
    // 林地那側：林地區塊重心相對場區中心的方向；道路在對側，另兩側是產業道路
    const cx = fo.reduce((a, n) => a + n.gx + n.gw / 2, 0) / fo.length - B.L.GW / 2,
      cy = fo.reduce((a, n) => a + n.gy + n.gh / 2, 0) / fo.length - B.L.GH / 2;
    const fs = tacDirOf(cx, cy),
      rs = { n: 's', s: 'n', e: 'w', w: 'e' }[fs];
    B.sd = {};
    B.sd[rs] = { road: 2, big: true, nm: '道路' };
    B.sd[fs] = { road: 0, big: false, nm: '林地' };
    for (const s of TAC_SIDES) if (!B.sd[s]) B.sd[s] = { road: 5, big: false, nm: '產業道路' };
    B.arr = rs;
    B.exp = {};
    B.ents = TAC_SIDES.filter((s) => B.sd[s].road && B.L.ent[s] !== undefined).map((s) => ({ side: s, c: B.L.ent[s] }));
    B.fside = fs;
    if (!wspSrc(inc).at || !wspHooks(inc)) B.hyd = null;
    else B.hyd = tacHydMk(inc, rs);
    return;
  }
  if (!T.river) return;
  const rv = B.L.N.filter((n) => n.riv);
  if (!rv.length) return;
  const top = rv.reduce((a, n) => a + n.gy + n.gh / 2, 0) / rv.length < B.L.GH / 2,
    rs = top ? 'n' : 's';
  B.sd[rs] = { road: 0, big: false, nm: '水域' };
  B.riv = rs;
  B.ents = B.ents.filter((e) => e.side !== rs);
  if (B.arr === rs) {
    B.arr = B.ents.length ? B.ents[0].side : tacOpp(rs, 'n') ? 'n' : 's';
  }
  if (!B.ents.length) {
    if (!B.sd[B.arr].road) B.sd[B.arr] = { road: 2, big: true, nm: '道路' };
    B.ents = [{ side: B.arr, c: B.L.ent[B.arr] }];
  }
  if (B.hyd && B.hyd.side === rs) B.hyd.side = B.arr;
}
// 野火小組：撲打（打火拍、背負式水袋）、開設防火線
function tacWildCan(B, q, k, c) {
  if (k !== 'beat' && k !== 'brk') return '';
  if (!B.wild) return '只有野火現場使用';
  if (q.ty === 'ladder' || q.ty === 'robot') return '此組無法執行';
  const n = B.L.N[c];
  if (!n || n.ty !== 'room' || n.walled) return '請點選草地';
  if (k === 'brk' && tacCel(B, 0, c).h > 0.05) return '已在燃燒，無法開設防火線';
  return '';
}
function tacWildTask(inc, B, q, k, cl, dt, cmd) {
  if (k === 'beat') {
    if (cl.h < 0.02) {
      const nx = tacNear(
        B,
        0,
        q.c,
        (x) => x.gr && x.h > 0.02 && x.h < 0.6 && !B.sq.some((y) => y !== q && y.task === 'beat' && y.tc === x.c),
      );
      if (nx !== null) {
        q.tc = nx;
        return;
      }
      q.task = 'idle';
      radio(inc, q.cs, '附近火線已撲滅。');
      return;
    }
    if (cl.h > 0.6) {
      q.hp -= dt * 0.02;
      if (!q.btW) {
        q.btW = 1;
        radio(inc, q.cs, tacNm(B, 0, q.c) + '火勢太猛，無法撲打，後撤！');
      }
      q.task = 'idle';
      return;
    }
    q.btW = 0;
    const pw = 0.04 * (q.n / 3) * cmd;
    cl.h = Math.max(0, cl.h - dt * pw * tacTeamF(inc, B, q, 'beat', tacTeamKey('beat', q.f, q.c), pw, dt));
    if (cl.h < 0.02) {
      cl.h = 0;
      cl.dw = 1;
    }
    return;
  }
  if (k === 'brk') {
    if (cl.h > 0.1) {
      q.task = 'idle';
      radio(inc, q.cs, '火已燒到' + tacNm(B, 0, q.c) + '，停止開設防火線撤離。');
      return;
    }
    if (tacTeamWk(inc, B, q, 'brk', tacTeamKey('brk', q.f, q.c), dt, q.ty === 'resc' ? 15 : 25, dt)) {
      cl.fu = 0;
      cl.brk = 1;
      q.task = 'idle';
      radio(inc, q.cs, tacNm(B, 0, q.c) + '防火線開設完成。');
      tacEvt(inc, B, 'milestone', '開設防火線：' + tacNm(B, 0, q.c));
    }
  }
}
// 野火 AI：撲打低矮火勢、在火頭下風處開設防火線、鐵皮屋周界防護
function tacWildAI(inc, B, free, take, spare) {
  // 周界防護的建物已無威脅（周邊沒有火、外圍山火已過）：收線，讓水線給攻擊組
  for (const q of B.sq) {
    if (q.task !== 'guard' || q.tf < 0) continue;
    const n = B.L.N[q.tc];
    if (!n.walled) continue;
    if (
      !n.nb.concat(n.wl).some((o) => tacCel(B, 0, o).h > 0.05) &&
      tacCel(B, 0, q.tc).h < 0.05 &&
      (!B.wui || B.wh < 0.1)
    ) {
      q.task = 'idle';
      radio(inc, q.cs, tacNm(B, 0, q.tc) + '周邊已無火勢，收線待命。');
    }
  }
  const fr = B.cells.filter((x) => x.gr && x.h > 0.05);
  // 沒有水線可用的幫浦組也會拿打火拍撲打
  for (const q of free.slice()) {
    if ((q.ty === 'pump' && (spare > 0 || q.line)) || q.ty === 'ladder' || q.ty === 'robot' || q.epa) continue;
    // 防火線開在火頭下風「隔一區」：太近會來不及完成
    const hot = new Set(fr.map((x) => x.c)),
      near = new Set();
    for (const x of fr) for (const o of B.L.N[x.c].nb) if (tacWF(B, x.c, o) > 1.2) near.add(o);
    const ah =
      fr.length >= 2
        ? B.cells.find(
            (y) =>
              y.gr &&
              y.fu > 0 &&
              y.h < 0.02 &&
              !y.brk &&
              !hot.has(y.c) &&
              !near.has(y.c) &&
              !B.L.N[y.c].nb.some((o) => hot.has(o)) &&
              B.L.N[y.c].nb.some((o) => near.has(o) && tacWF(B, o, y.c) > 1.1) &&
              !B.sq.some((z) => z.task === 'brk' && z.tc === y.c),
          )
        : null;
    if (ah && tacOrder(inc, q, 'brk', 0, ah.c, 1)) {
      take(q);
      continue;
    }
    const sm = fr
      .filter((x) => x.h < 0.5 && !B.sq.some((y) => y !== q && y.task === 'beat' && y.tc === x.c))
      .sort((a, b) => a.h - b.h)[0];
    if (sm && tacOrder(inc, q, 'beat', 0, sm.c, 1)) {
      take(q);
      continue;
    }
  }
  const sh = B.L.N.filter(
    (n) =>
      (n.kind === 'shack' || n.kind === 'home') &&
      !B.sq.some((q) => q.task === 'guard' && q.tc === n.c) &&
      tacCel(B, 0, n.c).h < 0.3 &&
      (n.nb.concat(n.wl).some((o) => tacCel(B, 0, o).h > 0.2) || (B.wui && B.wh > 0.3 && n.kind === 'home')),
  ).sort(
    (a, b) =>
      +(b.kind === 'home') - +(a.kind === 'home') || (tacCel(B, 0, b.c).pre || 0) - (tacCel(B, 0, a.c).pre || 0),
  )[0]; // 民宅優先、外牆預熱高的先守
  if (sh && spare > 0 && !(B.shT > S.t)) {
    const p = free.find((q) => q.ty === 'pump' && !q.line);
    if (p && tacOrder(inc, p, 'guard', 0, sh.c, 1)) {
      take(p);
      B.shT = S.t + (B.wui ? 8 : 30);
      radio(inc, p.cs, tacNm(B, 0, sh.c) + '周界防護，阻止火勢延燒建物。');
    }
  }
}
// 建物防護：外圍山火（作戰圖上受保護民宅周邊的火格）持續烤林地邊緣、飛火；民宅燒毀回饋作戰圖；山火過境且場內撲滅後結束
function tacWuiStep(inc, B, dt, first) {
  const W = inc.wf;
  if (!W) {
    inc.tac = null;
    return;
  }
  if (inc.train && W.trainWave) {
    for (const [fk, fc] of W.F.entries()) {
      fc.h = Math.max(0, fc.h - dt * 0.015);
      if (fc.h <= 0.01) W.F.delete(fk);
    }
  }
  const x = (B.wk / N) | 0,
    y = B.wk % N;
  let heat = 0;
  for (const v of WF_D8.concat([
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ])) {
    const c = W.F.get(K(x + v[0], y + v[1]));
    if (c) heat = Math.max(heat, c.h * (Math.abs(v[0]) + Math.abs(v[1]) > 2 ? 0.6 : 1));
  }
  B.wh = heat;
  B.whMax = Math.max(B.whMax || 0, heat);
  {
    let sh = 0;
    for (const c of B.cells) sh += c.h;
    B.peak = Math.max(B.peak || 0, sh);
  }
  if (heat > 0.15)
    for (const c of B.cells) {
      const n = B.L.N[c.c];
      if (c.fu <= 0) continue;
      if (n.kind === 'forest' && rng() < dt * 0.06 * heat) c.h = Math.max(c.h, 0.2 + heat * 0.5);
      else if (n.ty === 'room' && n.kind !== 'forest' && !n.walled && rng() < dt * 0.004 * heat * B.wind.v)
        c.h = Math.max(c.h, 0.12);
    } // 飛火（建物有牆，不直接被飛火引燃）
  for (const c of B.cells) {
    const n = B.L.N[c.c];
    if (n.kind === 'home' && c.h > 0.6 && !c.lostF) {
      c.lostF = 1;
      B.homeLost = (B.homeLost || 0) + 1;
      if (!inc.train) {
        repLose(2, '山火延燒民宅', inc);
        radio(inc, '受理', tacNm(B, 0, c.c) + '遭山火延燒（評鑑 -2）。');
        tacEvt(inc, B, 'danger', tacNm(B, 0, c.c) + '燒毀', 1);
      } else {
        radio(inc, '安全官', tacNm(B, 0, c.c) + '遭山火延燒！');
      }
    }
  }
  // 林地殘火交回山火作戰圖處理，只看聚落與防禦空間
  const out = !B.cells.some((c) => (c.h >= 0.04 || c.emb) && B.L.N[c.c].kind !== 'forest');
  let left = 0;
  for (const c of B.cells) left += c.vic + c.hid;
  for (const q of B.sq) left += q.carry;
  const evac = B.pts.length + onScene(inc).filter((u) => (u.load || 0) > 0).length;
  if (heat < 0.05 && out && !left && !evac) {
    if (inc.train) {
      B.wuiPass = 1;
      return;
    }
    B.doneT += dt;
    if (B.doneT >= 3) {
      const hs = B.cells.filter((c) => B.L.N[c.c].kind === 'home'),
        sv = hs.filter((c) => !c.lostF).length;
      radio(
        inc,
        first ? first.cs : '現場',
        '建物防護完成：保住民宅 ' + sv + ' / ' + hs.length + ' 棟' + (B.resc ? '，救出 ' + B.resc + ' 名' : '') + '。',
      );
      W.prot.delete(B.wk);
      (W.wd || (W.wd = new Set())).add(B.wk);
      if (B.homeLost) W.hit.add(B.wk);
      W.svH = (W.svH || 0) + sv;
      W.lsH = (W.lsH || 0) + hs.length - sv;
      if (B.played && sv && B.whMax > 0.3) {
        const g = repGain(sv * 0.8, '建物防護成功', inc);
        radio(inc, '受理', '建物防護成果：評鑑 +' + g.toFixed(1) + '。');
      }
      // 建物防護結案報告：財損以保住的民宅比例計
      {
        const r = tacReport(inc, B);
        r.nm = '建物防護（' + ((B.wk / N) | 0) + ',' + (B.wk % N) + '）· ' + r.nm;
        r.sc.loss = hs.length ? (sv / hs.length) * 100 : 100;
        r.na = r.na.filter((x) => x !== 'loss');
        const gr = tacGrade(r.sc, r.na, r.lost, r.lodd);
        r.avg = Math.round(gr.avg);
        r.grade = gr.grade;
        r.cap = gr.cap;
        r.sum = r.sum
          .filter((x) => x[0] !== '燒毀')
          .concat([
            ['保住民宅', sv + ' / ' + hs.length + ' 棟'],
            ['外圍山火最強', Math.round((B.whMax || 0) * 100) + '%'],
          ]);
        if (B.homeLost)
          r.notes = r.notes
            .filter((x) => x !== '無明顯缺失')
            .concat(['民宅燒毀 ' + B.homeLost + ' 棟：山火逼近前應先對外牆周界防護']);
        B.report = r;
        W.lastRep = r;
        if (B.played) tacShowRep(r);
      }
      B.done = 1;
      B.burnt = B.homeLost || 0;
      inc.tac = null;
      // 還有其他受威脅的民宅：依序轉往下一處（指揮官在看就直接切換畫面）
      const nx = wfWuiTodo(W);
      if (nx.length && B.played && W.F.size) {
        if (W.pri === nx[0]) W.pri = null;
        tacInit(inc);
        const N2 = inc.tac;
        N2.played = 1;
        radio(
          inc,
          '受理',
          '轉往下一處受威脅民宅（' +
            ((N2.wk / N) | 0) +
            ',' +
            (N2.wk % N) +
            '），火從' +
            TAC_SDN[N2.fside] +
            '側來，還有 ' +
            (nx.length - 1) +
            ' 處待防護。',
        );
        if (TAC.open && TAC.id === inc.id) {
          TAC.B = N2;
          if (TAC.here) TAC.here.clear(); // 車要開到下一戶
          TAC.vf = 0;
          TAC.sq = null;
          TAC.ms = [];
          TAC.ord = null;
          tTopH = tSideH = tBotH = '';
        }
      }
    }
  } else B.doneT = 0;
}
// 作戰圖上仍待防護的民宅（受威脅、未燒毀、未完成防護）
// 受威脅民宅的處理順序：指揮官指定優先的排最前，其餘依周邊火勢由急到緩
function wfHeatAt(W, k) {
  if (!W || !W.F) return 0;
  const x = (k / N) | 0,
    y = k % N;
  let h = 0;
  for (const v of WF_D8.concat([
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ])) {
    const c = W.F.get(K(x + v[0], y + v[1]));
    if (c) h = Math.max(h, c.h * (Math.abs(v[0]) + Math.abs(v[1]) > 2 ? 0.6 : 1));
  }
  return h;
}
// 只列仍受火勢威脅的（周邊火格還在燒）；山火已過境的民宅不需再防護
const wfWuiTodo = (W) =>
  (W && W.thr ? [...W.thr] : [])
    .filter(
      (k) => !(W.hit && W.hit.has(k)) && !(W.wd && W.wd.has(k)) && !(W.prot && W.prot.has(k)) && wfHeatAt(W, k) > 0.05,
    )
    .sort((a, b) => +(b === W.pri) - +(a === W.pri) || wfHeatAt(W, b) - wfHeatAt(W, a));
