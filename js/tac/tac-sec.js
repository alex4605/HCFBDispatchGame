// 戰術指揮：分區指揮（大型現場切成多個戰術板）
// 例：列車出軌分「前段車廂（第 1～5 節）」「後段車廂（第 6～10 節）」；複合式恐怖攻擊分「襲擊區」「爆炸區」「毒化區」（tac-terror.js）。每個分區是一個完整的戰術板（inc.tacS），
// inc.tac 永遠指向玩家目前檢視的分區；模擬時輪流把 inc.tac 換成各分區跑一次 tacIncident0。
// 車輛以 u.tsec 編入分區（到場時自動依需求分配），onScene(inc) 在處理某分區時只回傳該分區的車；
// 小組可「轉移分區」（徒步，數十秒後到位）；玩家沒在看的分區由戰術 AI 代理；全部分區完成才結案。
'use strict';
let tacSecCur = -1;
const TAC_SECMV = 25; // 轉移分區步行時間（遊戲秒）
// 目前要過濾的分區：模擬或建板時由 tacSecCur 指定；戰術畫面互動（非模擬步進）時為玩家正在看的分區
function tacSecOf(inc) {
  if (tacSecCur >= 0) return tacSecCur;
  if (!simStepping && typeof TAC !== 'undefined' && TAC.open && TAC.id === inc.id && inc.tac && inc.tac.sec)
    return inc.tac.sec.i;
  return -1;
}
// 分區定義：回傳 [{n 名稱, sh 短名, T 覆寫該分區的情境參數}]
function tacSecDefs(inc, T) {
  if (T.secs === 'rail') {
    const nc = 8 + tacRint(0, 2),
      h = Math.ceil(nc / 2),
      dr = [];
    for (let i = 0; i < nc; i++) dr.push(rng() < 0.45);
    const seg = (a, b) => {
      const d = dr.slice(a - 1, b);
      if (!d.some(Boolean)) d[Math.floor(rng() * d.length)] = true;
      return d;
    };
    inc.pm.cars = nc;
    return [
      { n: '前段車廂（第 1～' + h + ' 節）', sh: '前段', T: { secCars: [1, h], secDr: seg(1, h) } },
      {
        n: '後段車廂（第 ' + (h + 1) + '～' + nc + ' 節）',
        sh: '後段',
        T: { secCars: [h + 1, nc], secDr: seg(h + 1, nc) },
      },
    ];
  }
  if (T.secs === 'terror' && typeof tacTerrorSecDefs === 'function') return tacTerrorSecDefs(inc);
  if (T.secs === 'air') {
    return [
      { n: '機身搶救區（駕駛艙・客艙搜救）', sh: '機身區', T: { secAir: 'cabin' } },
      { n: '油池與疏散區（機翼燃油・草坪檢傷）', sh: '油池疏散區', T: { secAir: 'fuel' } },
    ];
  }
  if (T.secs === 'nightmkt') {
    return [
      { n: '夜市東段（瓦斯起爆核心）', sh: '東段', T: { secSide: 'e' } },
      { n: '夜市西段（攤商延燒與人潮區）', sh: '西段', T: { secSide: 'w' } },
    ];
  }
  if (T.secs === 'dualbld') {
    return [
      { n: '前棟（起火主棟）', sh: '前棟', T: { secBld: 'main' } },
      { n: '後棟（連棟延燒區）', sh: '後棟', T: { secBld: 'adj', gas: 0.45, vic: [1, 2] } },
    ];
  }
  if (T.secs === 'collapse2') {
    return [
      {
        n: '前棟倒塌區（主體瓦礫・支撐搜救）',
        sh: '前棟倒塌',
        T: { secCol: 'front', f: [2, 2], k: [2, 2], b: 0, nofire: 1, sc: 'collapse' },
      },
      {
        n: '後棟倒塌區（樓板擠壓・深層受困）',
        sh: '後棟倒塌',
        T: { secCol: 'rear', f: [2, 2], k: [2, 2], b: 0, nofire: 1, sc: 'collapse' },
      },
    ];
  }
  return [{ n: '現場', sh: '現場', T: {} }];
}
// 分區內尚待處置的人數（受困、隱藏、待後送、搬運中）
function tacSecLeft(B) {
  let n = B.roofV || 0;
  for (const x of B.cells) n += x.vic + x.hid;
  for (const q of B.sq) n += q.carry + (q.bCarry ? q.bCarry.length : 0);
  return n + B.pts.length + (B.tri ? B.tri.walk.length : 0);
}
// 分區火勢與殘火負荷（供分派幫浦／泡沫車與頁籤顯示）
function tacSecFire(B) {
  let h = 0,
    emb = 0;
  for (const x of B.cells) {
    if (x.h >= 0.04) h += x.h;
    if (x.emb) emb++;
  }
  return h + emb * 0.25;
}
function tacSecPin(B) {
  let n = 0;
  for (const x of B.cells) if ((x.pin || x.rub) && x.vic > 0) n += x.vic;
  return n;
}
// 在場的車（不經分區過濾）
const tacSecRaw = (inc) => (S.ix && S.ix.m.get(inc.id)) || [];
// 新到場（或轉移後無分區）的車：依需求與專長編入分區
function tacSecAssign(inc, init, nInit) {
  const Bs = inc.tacS,
    n = nInit || Bs.length;
  let rr = 0;
  for (const u of tacSecRaw(inc)) {
    if (u.st !== 'work' || u.tsec !== undefined) continue;
    if (!init && typeof tacHistHoldIncoming === 'function' && tacHistHoldIncoming(inc)) {
      u.tsec = -1;
      radio(inc, u.cs, '已抵達待命集結區（Staging Area）報到，待總指揮官指派前往分區。');
      continue;
    }
    if (init || !Bs.length) {
      u.tsec = rr++ % n;
      continue;
    }
    // 化災車（A／B 級防護衣）優先編入有毒化洩漏的分區
    if (typeof TAC_PPEK !== 'undefined' && TAC_PPEK[u.code]) {
      const hz = Bs.find((B) => !B.done && B.chem && !B.chem.fuel);
      if (hz) {
        u.tsec = hz.sec.i;
        continue;
      }
    }
    // 機場消防車／泡沫車優先編入有油池火或燃油外洩的分區
    if (u.code === '機' || u.code === '57') {
      const fl = Bs.find(
        (B) =>
          !B.done &&
          (B.cells.some((x) => x.fuel && (x.h >= 0.04 || x.emb)) || (B.chem && B.chem.fuel && B.leak && B.leak.on)),
      );
      if (fl) {
        u.tsec = fl.sec.i;
        continue;
      }
    }
    const amb = u.code === '91' || u.code === '95' || u.code === '99';
    const resc = u.code === '71' || u.code === '搜';
    let best = -1,
      bv = -1;
    for (const B of Bs) {
      if (B.done) continue;
      const sqN = B.sq.filter((q) => !q.vol && !q.epa && !q.sdb && !q.tcert).length;
      const fireW = tacSecFire(B) * 3 + (B.leak && B.leak.on ? 3 : 0);
      const need = amb
        ? B.pts.length * 2 + tacSecLeft(B) + 0.5
        : resc
          ? tacSecPin(B) * 3 + tacSecLeft(B) + fireW * 0.4 + 1
          : fireW + tacSecLeft(B) + 1;
      const v = need / (1 + sqN);
      if (v > bv) {
        bv = v;
        best = B.sec.i;
      }
    }
    u.tsec = best >= 0 ? best : 0;
  }
}
// 完成的分區：人車自動轉往仍在作業的分區（最需要的那一區）
function tacSecAutoMove(inc) {
  const open = inc.tacS.filter((B) => !B.done);
  if (!open.length) return;
  for (const B of inc.tacS) {
    if (!B.done || B.secMoved) continue;
    B.secMoved = 1;
    const score = (b) => tacSecLeft(b) + tacSecFire(b) * 3 + (b.leak && b.leak.on ? 3 : 0);
    const to = open.slice().sort((a, b) => score(b) - score(a))[0];
    let n = 0;
    for (const u of tacSecRaw(inc))
      if (u.tsec === B.sec.i && u.st === 'work') {
        u.tsec = to.sec.i;
        u.tsecT = S.t + TAC_SECMV;
        n++;
      }
    if (n) radio(inc, '受理', '【' + B.sec.sh + '】分區任務完成，' + n + ' 個單位轉往【' + to.sec.sh + '】支援。');
  }
}
// 建立分區：已到場的車先平均編入，再逐一建板
function tacSecInit(inc, T) {
  const defs = tacSecDefs(inc, T);
  inc.tacS = [];
  inc.tacA = 0;
  tacSecAssign(inc, true, defs.length);
  for (let i = 0; i < defs.length; i++) {
    tacSecCur = i;
    try {
      const B = tacBuild(inc, Object.assign({}, T, defs[i].T));
      B.sec = { i, n: defs[i].n, sh: defs[i].sh };
      inc.tacS.push(B);
    } finally {
      tacSecCur = -1;
    }
  }
  const hz = inc.tacS.find((B) => B.chem && !B.chem.fuel);
  if (hz && typeof TAC_PPEK !== 'undefined')
    for (const u of tacSecRaw(inc)) if (u.st === 'work' && TAC_PPEK[u.code]) u.tsec = hz.sec.i;
  const fl = inc.tacS.find((B) => B.cells.some((x) => x.fuel && x.h >= 0.04) || (B.chem && B.chem.fuel && B.leak));
  if (fl)
    for (const u of tacSecRaw(inc)) if (u.st === 'work' && (u.code === '機' || u.code === '57')) u.tsec = fl.sec.i;
  const pn = inc.tacS.slice().sort((a, b) => tacSecPin(b) - tacSecPin(a))[0];
  if (pn && tacSecPin(pn) > 0)
    for (const u of tacSecRaw(inc)) if (u.st === 'work' && (u.code === '71' || u.code === '搜')) u.tsec = pn.sec.i;
  for (const B of inc.tacS) {
    tacSecCur = B.sec.i;
    inc.tac = B;
    try {
      tacSync(inc);
    } finally {
      tacSecCur = -1;
    }
  }
  inc.tac = inc.tacS[0];
  const tot = inc.tacS.reduce((a, B) => a + B.vtot, 0),
    pin = inc.tacS.reduce((a, B) => a + B.cells.reduce((b, x) => b + (x.pin || 0), 0), 0);
  const lead =
    T.secs === 'terror'
      ? '複合式恐怖攻擊，啟動國安層級應變（警力最多 12 組，國防部支援陸戰隊特勤隊），'
      : T.secs === 'air'
        ? '大型客機迫降事故，同步進行機艙破拆搜救、機翼燃油泡沫壓制與草坪大量傷患檢傷，'
        : T.secs === 'nightmkt'
          ? '夜市主街多點瓦斯桶連環氣爆，火勢與人潮橫跨東西兩段街區，'
          : T.secs === 'dualbld'
            ? '大型連棟市場火警，主棟全面燃燒並向相鄰連棟延燒，'
            : T.secs === 'collapse2'
              ? '大型建築倒塌事故（分前棟主體／後棟樓板兩區），瓦礫結構不穩有二次崩塌風險，請先支撐後搜救，'
              : inc.pm.cars
                ? '列車 ' + inc.pm.cars + ' 節車廂出軌，'
                : '';
  radio(
    inc,
    '受理',
    '指揮中心接管現場戰術指揮（分區指揮）：' +
      lead +
      (tot ? '傷患約 ' + tot + ' 名' + (pin ? '、' + pin + ' 名被夾住' : '') + '。' : '') +
      '現場分為' +
      inc.tacS.map((B) => '【' + B.sec.n + '】').join('、') +
      '，各設分區指揮官；在戰術畫面上方切換分區（或按 Tab），小組可「轉移分區」互相支援，沒在看的分區由 AI 分區指揮官代理。',
  );
  for (const B of inc.tacS) {
    const br =
      (B.sc && B.sc.brief) ||
      (B.T && B.T.secBld === 'main'
        ? '主棟攤商區全面燃燒，須儘速入室壓制火源並留意現場瓦斯桶，避免持續烘烤相鄰連棟！'
        : B.T && B.T.secBld === 'adj'
          ? '相鄰連棟受主棟高溫熱輻射影響已開始冒煙起火，請同步滅火、周界防護並疏散受困民眾！'
          : '');
    if (br) radio(inc, '受理', '【' + B.sec.sh + '】' + br);
  }
}
// 每幀：分區分配、完成分區人車轉移、逐區模擬，最後彙整進度與結案
function tacSecStep(inc, dt, first, flow) {
  if (inc.hist && typeof tacHistStep === 'function') tacHistStep(inc, dt);
  tacSecAssign(inc, false);
  tacSecAutoMove(inc);
  const A = inc.tac;
  let lines = 0;
  for (const B of inc.tacS) {
    tacSecCur = B.sec.i;
    inc.tac = B;
    try {
      let f1 = null;
      for (const u of onScene(inc))
        if (onDuty(u)) {
          f1 = u;
          break;
        }
      tacIncident0(inc, dt, f1 || first, flow);
      lines += B.nLines || 0;
    } finally {
      tacSecCur = -1;
    }
  }
  // 連棟火警跨分區延燒傳導：前棟主火場高溫猛烈時，若後棟未射水防護會緩慢受熱升溫
  if (inc.tacS.length === 2 && inc.tacS[0].T && inc.tacS[0].T.secBld === 'main') {
    const b0 = inc.tacS[0],
      b1 = inc.tacS[1];
    if (!b0.done && !b1.done) {
      let h0 = 0;
      for (const x of b0.cells) if (x.h >= 0.04) h0 += x.h;
      const guarded = b1.sq.some((q) => !q.down && (q.task === 'cover' || q.task === 'confine' || q.task === 'attack'));
      if (h0 > 1.6 && !guarded) {
        const tgt = tacCel(b1, b1.of, b1.oc);
        if (tgt && tgt.h < 0.55) {
          tgt.h = Math.min(0.55, tgt.h + dt * 0.01);
          tgt.s = Math.min(0.85, tgt.s + dt * 0.012);
          b1.peak = Math.max(b1.peak || 0, tgt.h);
          if (!b1.secExpW) {
            b1.secExpW = 1;
            radio(inc, '安全官', '【連棟延燒】前棟主火場強烈熱輻射正烘烤後棟外牆，請儘速派組至後棟滅火或防護！');
          }
        }
      }
    }
  }
  inc.tac = A;
  inc.lines = Math.max(1, lines);
  const n = inc.tacS.length,
    trWait =
      inc.train &&
      typeof TRAIN_LV !== 'undefined' &&
      TRAIN_LV[inc.train - 1] &&
      !TRAIN_LV[inc.train - 1].goals.every((g) => g[1](inc, inc.tac)),
    done =
      !trWait &&
      inc.tacS.every((B) => B.done) &&
      !(inc.hist && typeof tacHistTotalMedQueue === 'function' && tacHistTotalMedQueue(inc) > 0);
  const p = inc.tacS.reduce((a, B) => a + (B.done ? 1 : Math.min(0.96, B.p)), 0) / n;
  const w = inc.dur * (done ? 1 : Math.min(0.96, p));
  if (w > inc.work) inc.work = w;
  const np = Math.min(inc.phs.length - 1, Math.floor((inc.work / inc.dur) * inc.phs.length));
  if (np > inc.ph) {
    inc.ph = np;
    radioPhaseSay(inc, first, inc.phs[np]);
  }
  if (done && !inc.secDone) {
    inc.secDone = 1;
    if (inc.hist && !inc.train && typeof tacHistLogRecord === 'function')
      tacHistLogRecord(inc, inc.tacS[0].report0 || tacReport(inc, inc.tacS[0]));
    const r = (k) => inc.tacS.reduce((a, B) => a + (B[k] || 0), 0);
    radio(
      inc,
      '受理',
      '全部分區任務完成：救出 ' +
        r('resc') +
        ' 名、送醫 ' +
        r('tx') +
        ' 名' +
        (r('lost') ? '、罹難 ' + r('lost') + ' 名' : '') +
        '。',
    );
  }
  if (!done) inc.left -= dt * (first ? 0.22 : 1);
}
// 切換檢視的分區
function tacSecSwitch(inc, i) {
  const B = inc.tacS && inc.tacS[i];
  if (!B) return;
  if (inc.hist) inc.hist.view = 'sec';
  if (inc.tacA === i && TAC.B === B) {
    tTopH = tWarnH = tSideH = tBotH = '';
    return;
  }
  inc.tacA = i;
  inc.tac = B;
  B.played = 1;
  TAC.B = B;
  TAC.vf = Math.min(B.F - 1, B.of);
  TAC.sq = null;
  TAC.ms = [];
  TAC.ord = null;
  TAC.guideTgt = null;
  TAC.pin = null;
  TAC.hov = null;
  tTopH = tWarnH = tSideH = tBotH = '';
}
// 轉移分區：選取的小組徒步轉往另一分區（搬運傷患中、義消、外部機關不能轉）
function tacSecMove(inc, B, j) {
  const T = inc.tacS && inc.tacS[j];
  if (!T || T === B) return;
  const ids = TAC.ms.length ? TAC.ms : TAC.sq != null ? [TAC.sq] : [];
  let n = 0,
    why = '';
  for (const id of ids) {
    const q = B.sq.find((x) => x.u === id);
    if (!q) continue;
    if (q.vol || q.epa || q.sdb || q.tcert || q.tri) {
      why = q.cs + ' 不能轉移分區';
      continue;
    }
    if (q.carry || (q.bCarry && q.bCarry.length)) {
      why = q.cs + ' 正在搬運傷患，送到傷患集結處後才能轉移';
      continue;
    }
    const u = S.units.find((x) => x.id === q.u);
    if (!u) continue;
    u.tsec = j;
    u.tsecT = S.t + TAC_SECMV;
    n++;
    radio(
      inc,
      u.cs,
      '收到，由【' +
        B.sec.sh +
        '】徒步轉往【' +
        T.sec.sh +
        '】支援，約 ' +
        Math.round((TAC_SECMV * TAC_RT) / 60) +
        ' 分鐘到位。',
    );
  }
  if (why) msg = why;
  if (n) {
    TAC.sq = null;
    TAC.ms = [];
    TAC.ord = null;
  }
}
// 戰術畫面頂部：分區頁籤（歷史性案件統一含總指揮總覽頁籤；其餘維持多區頁籤）
function tacSecTabsHTML(inc) {
  if (typeof tacIsHistoric === 'function' && typeof tacHistTabsHTML === 'function' && tacIsHistoric(inc, inc.tac)) {
    return tacHistTabsHTML(inc);
  }
  if (!inc.tacS) return '';
  return (
    '<span class="tsecs">' +
    inc.tacS
      .map((B, i) => {
        const left = tacSecLeft(B),
          fire = tacSecFire(B) >= 0.04,
          lk = !!(B.leak && B.leak.on),
          mv = tacSecRaw(inc).filter((u) => u.tsec === i && u.tsecT > S.t).length;
        const st = [];
        if (fire) st.push('🔥');
        if (lk) st.push('☣');
        if (left > 0 || (!fire && !lk)) st.push('待救 ' + left);
        st.push(B.sq.length + ' 組');
        if (mv) st.push('+' + mv + ' 轉移中');
        return (
          '<button data-tsec="' +
          i +
          '" class="' +
          (i === inc.tacA ? 'on' : '') +
          (B.done ? ' done' : '') +
          (B.mayday ? ' alert' : '') +
          '" title="' +
          esc(B.sec.n) +
          '">' +
          esc(B.sec.sh) +
          '<i>' +
          (B.done ? '✓ 完成' : st.join(' · ')) +
          (B.mayday ? ' ⚠' : '') +
          '</i></button>'
        );
      })
      .join('') +
    '</span>'
  );
}
// 底部指令列：轉移分區
function tacSecMoveHTML(inc, B) {
  if (!inc.tacS || (!TAC.ms.length && TAC.sq == null)) return '';
  return (
    '<div class="tgrp">' +
    inc.tacS
      .filter((T) => T !== B)
      .map(
        (T) =>
          '<button data-tsecmv="' +
          T.sec.i +
          '" title="選取的小組徒步轉往' +
          esc(T.sec.n) +
          '（約 ' +
          Math.round((TAC_SECMV * TAC_RT) / 60) +
          ' 分鐘）">🚶 轉移到' +
          esc(T.sec.sh) +
          '</button>',
      )
      .join('') +
    '</div>'
  );
}
// 戰略地圖：分區指揮案件佔多格（沿道路的現場範圍）
function tacSecFoot(inc) {
  const out = [[inc.x, inc.y]],
    seen = new Set([K(inc.x, inc.y)]);
  let cur = [inc.x, inc.y];
  for (let i = 0; i < 3; i++) {
    let nx = null;
    for (const [dx, dy] of DIR) {
      const x = cur[0] + dx,
        y = cur[1] + dy;
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const k = K(x, y);
      if (seen.has(k) || !RD[k]) continue;
      nx = [x, y];
      break;
    }
    if (!nx) break;
    seen.add(K(nx[0], nx[1]));
    out.push(nx);
    cur = nx;
  }
  return out;
}
function tacSecDrawMap(ctx, c) {
  for (const inc of S.inc) {
    if (!inc.foot) continue;
    ctx.save();
    ctx.strokeStyle = 'rgba(226,75,74,.85)';
    ctx.setLineDash([5, 3]);
    ctx.lineWidth = Math.max(1.5, c * 0.08);
    for (const p of inc.foot) ctx.strokeRect(p[0] * c + 1, p[1] * c + 1, c - 2, c - 2);
    ctx.restore();
  }
}
