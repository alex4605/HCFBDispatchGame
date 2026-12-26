// 戰術指揮：水線與水壓分配、單案戰術步進、外部火源與義消編組
'use strict';
// 水線分配：依下令先後，最多 lineCap 條（進水量＋水箱緩衝、出水口數；與戰略層自動佈線共用），爆管時少 1 線
function tacCap(inc) {
  if (!waterOK(inc)) return 0;
  return Math.max(0, wspLineCap(inc) - (inc.burst > 0 ? 1 : 0));
}
// 消防栓那側沒有幫浦車佔水：只能用車上水箱（水箱剩不多時只剩一線，用完就沒水）
function tacCapAll(inc, B) {
  let L = tacCap(inc);
  // 建物防護：水庫車接力供水，至少可出 2 線
  if (B.wui) return Math.max(L, Math.min(2, B.sq.filter((q) => q.ty === 'pump').length));
  if (!tacHydOK(inc, B)) {
    const tp = tankPool(inc);
    L = Math.min(L, tp[0] > tp[1] * 0.15 ? 1 : 0);
  }
  return L;
}
// ── 手持水線（實體水帶）──
// 水線拉出去就留在現場、接在車上出水口，直到有人接手或收回：
// q.hl＝小組手上有水線；換成非射水任務就放下（B.dl：地上的水線，瞄子關閉，仍佔一個出水口）；
// 改派射水任務而手上沒水線時，依距離挑最快的方式取得：接手地上的水線、從別組水線加分水器分支、接連結送水管、回車拿水帶
const tacOvhLine = (B, q) =>
  q.task === 'overhaul' && q.tf >= 0 && (!q.vol || q.sk === 'volp' || B.out) && tacOvhWet(B, tacCel(B, q.tf, q.tc));
/** 這個任務要不要手持水線 */
const tacHandLine = (B, q) =>
  q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'ems' && (!!TAC_HAND[q.task] || tacHsr(q) || tacOvhLine(B, q));
// 放下手上的水線（在室內才留在地上；屋外就收在車旁）
function tacHoseDrop(inc, B, q) {
  q.hl = 0;
  q.hf = null;
  if (q.f < 0) return;
  const ln = q.lu ? { u: q.lu, src: q.src, ent: q.lent } : tacLineTo(B, q, q.f, q.c);
  if (!ln) return;
  B.dl = B.dl || [];
  B.dl.push({
    id: (B.dlN = (B.dlN || 0) + 1),
    live: 1,
    f: q.f,
    c: q.c,
    lu: ln.u,
    src: ln.src,
    ent: ln.ent,
    cs: q.cs,
    t: S.t,
  });
  // 關閉出水口的空水帶只留最近幾條在畫面上
  const dead = B.dl.filter((d) => !d.live && !d.rq);
  if (dead.length > 4) B.dl = B.dl.filter((d) => d.live || dead.indexOf(d) >= dead.length - 4);
  radio(inc, q.cs, '放下水線、關閉瞄子，水線留在' + tacNm(B, q.f, q.c) + '。');
}
// 地上的水線有人在收或正要去接手
const tacDlBusy = (B, q, d) =>
  !!d.rq || B.sq.some((x) => x !== q && ((x.rl && x.rl.id === d.id) || (x.hf && x.hf.k === 'dl' && x.hf.id === d.id)));
// 到地上水線的接手點：沿水帶前進，在還能進去的最後一格（瞄子在高溫區時就把水線拉回來；入口就太熱則在門口）
// 回傳 { f, c, door?, ent, id, cs, n 水帶經過的格數 }
function tacDlPick(B, q, d) {
  const hot = (f, c) => tacHx(B, tacCel(B, f, c)) > tacHotLim(q);
  const e = d.ent || (q.f < 0 ? tacBestEnt(B, q.side, d.f, d.c, false, q) : null);
  const pts =
    q.f >= 0
      ? tacPath(B, q.f, q.c, d.f, d.c, { noLad: true })
      : e
        ? [[tacEF(B, e), e.c]].concat(tacPath(B, tacEF(B, e), e.c, d.f, d.c, { noLad: true }))
        : [[d.f, d.c]];
  const n = e ? tacPath(B, tacEF(B, e), e.c, d.f, d.c, { noLad: true }).length + 1 : pts.length;
  let last = q.f >= 0 ? [q.f, q.c] : null;
  for (const p of pts) {
    if (p[0] < 0 || hot(p[0], p[1])) break;
    last = p;
  }
  return last
    ? { f: last[0], c: last[1], id: d.id, cs: d.cs, ent: q.f < 0 ? e : null, n }
    : { f: -1, c: 0, door: 1, id: d.id, cs: d.cs, ent: null, n };
}
// 取得水線的方式：{ k: 'dl' 接手地上水線 | 'br' 分水器分支 | 'sp' 連結送水管 | 'veh' 回車拿水帶, f, c, id, cs, t 作業秒數 }
const TAC_HF_T = { dl: 0.5, br: 1, sp: 0.8 };
function tacHosePlan(B, q) {
  const dist = (f, c) => {
    if (q.f < 0) return 3 + Math.max(0, f - B.bf) * 2.6;
    if (q.f === f && q.c === c) return 0;
    const p = tacPath(B, q.f, q.c, f, c, { noLad: true });
    return p.length ? p.length : 99;
  };
  let best = null;
  const cand = (o, cost) => {
    if (!best || cost < best.cost) best = Object.assign(o, { cost });
  };
  // 地上的水線：沿水帶前進，在還能進去的最後一格接手（瞄子在高溫區時就把水線拉回來；入口就太熱則在門口接手）
  const hot = (f, c) => tacHx(B, tacCel(B, f, c)) > tacHotLim(q);
  for (const d of B.dl || []) {
    if (!d.live || d.rq || B.sq.some((x) => x.rl && x.rl.id === d.id)) continue;
    const p = tacDlPick(B, q, d);
    cand(Object.assign(p, { k: 'dl' }), (p.door ? 1 : dist(p.f, p.c)) + TAC_HF_T.dl);
  }
  if (q.f >= 0) {
    for (const x of B.sq) {
      if (x === q || !x.line || x.f !== q.f || !x.hoseTrail) continue;
      for (const n of x.hoseTrail)
        if (n[0] === q.f && !hot(n[0], n[1]))
          cand({ k: 'br', f: n[0], c: n[1], cs: x.cs }, dist(n[0], n[1]) + TAC_HF_T.br + 1);
    }
    if (B.sp && B.sp.on && q.f > B.bf) {
      const sc = tacNearStair(B, q.f, q.c);
      cand({ k: 'sp', f: q.f, c: sc }, dist(q.f, sc) + TAC_HF_T.sp);
    }
    // 回車拿水帶：走出建物、拿水帶、再拉回來
    cand({ k: 'veh' }, q.f * 2.6 + 6 + tacKitDur(B, q));
  } else if (!best || best.cost > 6 + tacKitDur(B, q)) best = { k: 'veh', cost: 0 };
  return best;
}
const TAC_HF_N = {
  dl: (h) => '接手' + (h.cs ? h.cs + '留下的' : '地上的') + '水線',
  br: (h) => '從' + h.cs + '的水線加分水器分支',
  sp: () => '接連結送水管',
  veh: () => '回車拿水帶',
};
// 取得水線：回傳 true 表示本幀在作業中（不移動）
function tacHoseGet(inc, B, q, inside, dt) {
  const hf = q.hf;
  if (hf && hf.k === 'dl' && !(B.dl || []).some((d) => d.id === hf.id && d.live)) q.hf = null;
  if (hf && hf.k === 'br' && !B.sq.some((x) => x.cs === hf.cs && x.line && x.f === hf.f)) q.hf = null;
  if (!q.hf) {
    q.hf = tacHosePlan(B, q);
    q.hfT = 0;
    q.kitT = 0;
    if (q.hf && q.hf.ent) q.ent = q.hf.ent;
    if (q.hf && (q.f >= 0 || q.hf.k !== 'veh') && !(q.hfSay > S.t)) {
      q.hfSay = S.t + 10;
      radio(inc, q.cs, TAC_HF_N[q.hf.k](q.hf) + '。');
    }
  }
  const h = q.hf;
  if (!h) return false;
  if (h.k === 'veh') {
    if (inside) return false; // 先走出建物（tacHoseNext）
    q.kitT = (q.kitT || 0) + dt;
    if (q.kitT < tacKitDur(B, q)) {
      q.nf = q.f;
      q.nc = q.c;
      q.mt = 0;
      return true;
    }
    q.kitT = 0;
    q.hl = 1;
    q.hf = null;
    q.hoseTrail = null;
    return false;
  }
  if (h.door ? q.f >= 0 : q.f !== h.f || q.c !== h.c) return false;
  q.hfT = (q.hfT || 0) + dt;
  q.nf = q.f;
  q.nc = q.c;
  q.mt = 0;
  if (q.hfT < TAC_HF_T[h.k]) return true;
  if (h.k === 'dl') B.dl = B.dl.filter((d) => d.id !== h.id);
  q.hl = 1;
  q.hf = null;
  q.hfT = 0;
  q.hoseTrail = q.f >= 0 ? [[q.f, q.c]] : null;
  radio(
    inc,
    q.cs,
    h.k === 'dl'
      ? h.door
        ? '裡面溫度太高，在入口把水線拉回來接手。'
        : '沿水帶前進，已接手水線。'
      : h.k === 'br'
        ? '分水器分支完成，水線就位。'
        : '已接上連結送水管。',
  );
  return true;
}
// 取水線途中的下一步（tacNext 用）：undefined＝不介入
function tacHoseNext(B, q) {
  const h = q.hf;
  if (!h || q.hl) return undefined;
  if (h.k === 'veh' || h.door) return q.f >= 0 ? tacPath(B, q.f, q.c, -1, 0)[0] || null : h.door ? null : undefined;
  if (q.f === h.f && q.c === h.c) return null;
  if (q.f < 0) {
    if (!q.ent) q.ent = tacBestEnt(B, q.side, h.f, h.c, false, q);
    return q.ent ? [tacEF(B, q.ent), q.ent.c] : null;
  }
  return tacPath(B, q.f, q.c, h.f, h.c, { noLad: true })[0] || null;
}
// 每幀：換成不需要水線的任務或倒地就放下；地上的水線若供水車已開走就斷開
function tacHoseKeep(inc, B) {
  for (const q of B.sq) {
    // 短暫換任務（例如射水與殘火處理之間切換）不必放下：非射水任務持續 3 秒以上才放下
    const keep = tacHandLine(B, q);
    if (keep || !q.hl) q.hlOff = 0;
    else if (!q.hlOff) q.hlOff = S.t;
    if (q.hl && (q.down || q.gone || (!keep && S.t - q.hlOff >= 3))) {
      q.hlOff = 0;
      tacHoseDrop(inc, B, q);
    }
    if (!q.hl && q.hf && !tacHandLine(B, q)) q.hf = null;
    if (q.rl) tacReelKeep(inc, B, q);
  }
  if (B.dl && B.dl.length)
    B.dl = B.dl.filter((d) => d.rq || d.src === 'sp' || B.sq.some((x) => x.u === d.lu && !x.tmv && !x.down));
}
// ── 收回水線（task 'reel'）──
// q.rl：{ id 水線, ph 0 前往接手點｜1 關瞄子洩壓｜2 沿水帶拖出｜3 屋外捲收上車, t 作業秒數, door 在門口拉, n 水帶格數 }
const TAC_RL_T = 0.8;
const tacRlStow = (r) => 0.5 + 0.12 * (r.n || 3);
/** 可以收的地上水線（優先還接著出水口的），由近到遠 */
function tacReelPick(B, q) {
  const ds = (B.dl || []).filter((d) => !tacDlBusy(B, q, d));
  if (!ds.length) return null;
  const cost = (d) =>
    (d.live ? 0 : 40) + (q.f >= 0 ? tacPath(B, q.f, q.c, d.f, d.c, { noLad: true }).length || 99 : 3 + d.f);
  return ds.sort((a, b) => cost(a) - cost(b))[0];
}
function tacReelCan(B, q) {
  if (q.ty === 'robot' || q.ty === 'ladder' || q.ty === 'ems' || q.ty === 'boat' || q.ty === 'med')
    return '此組不負責水帶佈線與收線';
  if (q.task === 'station') return '駐守' + tacStnDef(q.stn).n + '，請先撤除站點';
  if (q.hl) return '';
  if (q.air < 0.3) return '空氣瓶不足，需先撤出換瓶';
  return tacReelPick(B, q) ? '' : '現場沒有放下的水線';
}
function tacReelOrder(inc, B, q, quiet) {
  const why = tacReelCan(B, q) || tacRefuse(B, q, 'reel');
  if (why) {
    if (!quiet) tacNo(inc, q, why);
    return false;
  }
  q.prev = null;
  q.wk = 0;
  q.hf = null;
  q.hlOff = 0;
  if (q.hl) {
    // 收回自己手上的水線：關瞄子、洩壓，沿水帶拖出
    q.hl = 0;
    if (q.f < 0) {
      q.task = 'idle';
      q.tf = -1;
      q.tc = 0;
      radio(inc, q.cs, '收到，水帶捲收上車。');
      return true;
    }
    const ln = q.lu ? { u: q.lu, src: q.src, ent: q.lent } : tacLineTo(B, q, q.f, q.c);
    B.dl = B.dl || [];
    const d = {
      id: (B.dlN = (B.dlN || 0) + 1),
      live: 0,
      rq: q.u,
      f: q.f,
      c: q.c,
      lu: ln ? ln.u : q.u,
      src: ln ? ln.src : 'pump',
      ent: ln ? ln.ent : null,
      cs: q.cs,
      t: S.t,
    };
    B.dl.push(d);
    q.task = 'reel';
    q.tf = -1;
    q.tc = 0;
    q.rl = { id: d.id, ph: 2, t: 0, n: q.hoseTrail ? q.hoseTrail.length : 3 };
    if (!quiet) radio(inc, q.cs, '收到，關閉瞄子，沿水帶收回水線撤出。');
    return true;
  }
  const d = tacReelPick(B, q),
    p = tacDlPick(B, q, d);
  q.task = 'reel';
  q.rl = { id: d.id, ph: 0, t: 0, door: p.door ? 1 : 0, n: p.n };
  q.tf = p.door ? -1 : p.f;
  q.tc = p.door ? 0 : p.c;
  q.ent = p.ent || (q.f < 0 && !p.door ? tacBestEnt(B, q.side, p.f, p.c, false, q) : null);
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，收回' + d.cs + '放下的水線（' + tacNm(B, d.f, d.c) + '）' + (p.door ? '，裡面溫度高，在入口拉出。' : '。'),
    );
  return true;
}
// 每幀：拖出中的水帶跟著小組走；換了任務就放下
function tacReelKeep(inc, B, q) {
  const r = q.rl,
    d = (B.dl || []).find((x) => x.id === r.id);
  if (q.task !== 'reel' || q.down || q.gone) {
    if (d && d.rq === q.u) d.rq = 0;
    q.rl = null;
    return;
  }
  if (r.ph === 2 && d) {
    if (q.f >= 0) {
      d.f = q.f;
      d.c = q.c;
    } else {
      B.dl = B.dl.filter((x) => x !== d);
      r.ph = 3;
      r.t = 0;
    }
  }
}
// tacNext：屋外在門口拉水帶或捲收時不移動
const tacReelNext = (B, q) => (q.task === 'reel' && q.rl && q.f < 0 && (q.rl.door || q.rl.ph >= 2) ? null : undefined);
// 到達接手點後的作業（屋內外共用）
function tacReelWork(inc, B, q, dt) {
  const r = q.rl;
  q.nf = q.f;
  q.nc = q.c;
  if (!r) {
    q.task = tacIn(q) ? 'exit' : 'idle';
    q.tf = -1;
    q.tc = 0;
    return;
  }
  const d = (B.dl || []).find((x) => x.id === r.id);
  if (r.ph <= 1 && !d) {
    radio(inc, q.cs, '水線已經不在了，收線取消。');
    q.rl = null;
    q.task = tacIn(q) ? 'exit' : 'idle';
    q.tf = -1;
    q.tc = 0;
    return;
  }
  if (r.ph === 0) {
    if (r.door ? q.f >= 0 : q.f !== q.tf || q.c !== q.tc) return;
    r.ph = 1;
    r.t = 0;
  }
  if (r.ph === 1) {
    r.t += dt;
    // 在門口拉：要把整條水帶拖出來，比較久
    if (r.t < TAC_RL_T + (r.door ? 0.15 * (r.n || 3) : 0)) return;
    d.live = 0;
    if (r.door) {
      B.dl = B.dl.filter((x) => x !== d);
      r.ph = 3;
      r.t = 0;
      radio(inc, q.cs, '關閉出水口洩壓，已由入口把水線拉出。');
      return;
    }
    d.rq = q.u;
    r.ph = 2;
    r.t = 0;
    q.tf = -1;
    q.tc = 0;
    radio(inc, q.cs, '關閉瞄子、洩壓，沿水帶收回水線撤出。');
    return;
  }
  if (r.ph === 2) {
    // 拖出途中由 tacReelKeep 處理；到了屋外才進下一步
    if (q.f >= 0) return;
    r.ph = 3;
    r.t = 0;
  }
  r.t += dt;
  if (r.t < tacRlStow(r)) return;
  radio(inc, q.cs, '水線收回完成，水帶捲收上車，出水口空出。');
  q.rl = null;
  q.task = 'idle';
  q.tf = -1;
  q.tc = 0;
}
// 帶線搜索：初期搜索時手上帶著水線（較慢，但有水線掩護、可以邊搜邊射水降溫）
const tacHsr = (q) => q.task === 'search' && !!q.hsr && !q.carry;
/** 過渡射水暫停中，只持線警戒 @param {any} q */
const tacStandby = (q) => (q.task === 'trans' && q.tHold ? 1 : 0);
function tacLines(inc, B, dt) {
  B.wye = wyeOn(inc) ? 1 : 0;
  const L = tacCapAll(inc, B);
  if (B.hyd && !tacHydOK(inc, B) && !B.hydW && B.sq.some((q) => q.ty === 'pump')) {
    B.hydW = 1;
    radio(
      inc,
      '受理',
      tacHydN(B) +
        '在' +
        TAC_SDN[B.hyd.side] +
        '側，該側沒有幫浦車' +
        (B.hyd.draft ? '吸水' : '佔水') +
        '，目前只能用車上水箱，請移車過去。',
    );
  }
  if (tacHydOK(inc, B)) B.hydW = 0;
  const want = B.sq
    .filter(
      (q) =>
        (TAC_WET[q.task] ||
          tacHsr(q) ||
          (q.task === 'overhaul' &&
            q.tf >= 0 &&
            q.ty !== 'robot' &&
            (!q.vol || q.sk === 'volp' || B.out) &&
            tacOvhWet(B, tacCel(B, q.tf, q.tc)))) &&
        !q.down,
    )
    // 出水口不夠時，暫停射水、只在窗外警戒的線讓給要打火的小組
    .sort((a, b) => tacStandby(a) - tacStandby(b) || a.lt - b.lt);
  for (const q of B.sq) {
    q.line = 0;
    if (q.burst > 0) q.burst -= dt;
  }
  tacHoseKeep(inc, B);
  // 地上的水線仍接在出水口上，各佔一線
  let n = (B.dl || []).filter((d) => d.live).length,
    spN = 0;
  for (const q of want) {
    if (tacHandLine(B, q) && !q.hl) {
      q.pf = 0;
      q.src = null;
      continue;
    }
    // 出水口都被地上的水線佔住：機關員關閉最早放下那條的出水口，改供手上有水線的小組（那條水帶就成了空水帶）
    if (n >= L && q.hl && tacHandLine(B, q)) {
      const d = (B.dl || []).find((x) => x.live);
      if (d) {
        d.live = 0;
        n--;
        radio(inc, '機關員', '關閉' + d.cs + '放下水線的出水口，改供' + q.cs + '。');
      }
    }
    if (n >= L) break;
    if (TAC_WET_HEAVY[q.task] && n + 2 > L) continue; // 砲塔要兩線的水量，不夠就先等，手持水線照出
    if (q.task === 'sky') {
      if (q.tmv || q.tside !== q.ws) continue;
      q.src = 'pump';
      q.len = 0;
      q.pf = 1;
      q.lu = q.u;
      q.lent = null;
      q.line = 1;
      n += 2;
      q.pfR = [['車頂砲塔直接由車上幫浦出水', 0]];
      continue;
    }
    if (q.task === 'trans') {
      if (q.side !== q.ws) continue;
      const p = q.vol
        ? B.sq.find((x) => x.u === q.lu && x.ty === 'pump' && !x.tmv && !x.down) || tacVolPump(B, q.ws)
        : q;
      if (!p || p.tmv || p.down) {
        q.pf = 0;
        q.src = null;
        continue;
      }
      q.src = 'pump';
      q.len = tacOutLen(p.tside, q.ws) + 1 + (p.xh || 0);
      q.pf = q.vol ? Math.max(0.55, 0.95 - 0.03 * Math.max(0, q.len - 3)) : 0.95;
      q.lu = p.u;
      q.lent = null;
      q.line = 1;
      n++;
      q.pfR = [
        [
          (q.vol ? '自 ' + p.cs + ' 拉 ' : '') + '2.5 吋線 ' + q.len + ' 條 −' + Math.round((1 - q.pf) * 100) + '%',
          q.pf - 1,
        ],
      ];
      continue;
    }
    if (q.task === 'cover') {
      if (q.vol) {
        if (q.ws && q.side !== q.ws) continue;
        const p =
          B.sq.find((x) => x.u === q.lu && x.ty === 'pump' && !x.tmv && !x.down) || tacVolPump(B, q.ws, q.cside);
        if (!p) {
          q.pf = 0;
          q.src = null;
          continue;
        }
        q.src = 'pump';
        q.len = tacOutLen(p.tside, q.ws || q.side) + 2 + (p.xh || 0);
        q.pf = Math.max(0.55, 0.9 - 0.03 * Math.max(0, q.len - 4));
        q.lu = p.u;
        q.lent = null;
        q.line = 1;
        n++;
        q.pfR = [['自 ' + p.cs + ' 拉 2.5 吋線 ' + q.len + ' 條 −' + Math.round((1 - q.pf) * 100) + '%', q.pf - 1]];
        continue;
      }
      if (q.tmv) continue;
      q.src = 'pump';
      q.len = 4;
      q.pf = 0.9;
      q.lu = q.u;
      q.lent = null;
      q.line = 1;
      n++;
      q.pfR = [['2.5 吋線 4 條 −10%', -0.1]];
      continue;
    }
    if (q.ty === 'ladder') {
      // 雲梯射水由同側幫浦車供水，沒有則壓力不足
      if (q.lside === undefined) continue;
      const pp = B.sq.some((x) => x.ty === 'pump' && x.tside === q.tside && !x.tmv);
      q.src = 'pump';
      q.len = 3;
      q.pf = pp ? 0.9 : 0.5;
      q.line = 1;
      n++;
      q.pfR = pp ? [['雲梯立管與高度 −10%', -0.1]] : [['同側沒有幫浦車送水，只靠雲梯車自身 −50%', -0.5]];
      continue;
    }
    // 水線跟著小組：以目前位置計算；還在屋外時以目標計算
    const f = q.f >= 0 ? q.f : q.tf,
      c = q.f >= 0 ? q.c : q.tc;
    if (f < 0) continue;
    const ln = tacLineTo(B, q, f, c);
    if (!ln || (ln.src === 'sp' && spN >= TAC_SPMAX)) {
      q.pf = 0;
      q.src = null;
      continue;
    }
    if (ln.src === 'sp') spN++;
    q.line = 1;
    n += TAC_WET_HEAVY[q.task] ? 2 : 1;
    q.src = ln.src;
    q.len = ln.len;
    q.pf = ln.pf;
    q.lent = ln.ent;
    q.lu = ln.u;
    q.pfR = tacPfWhy(B, ln, f);
    // 經過高溫空間的水帶可能燒破
    if (ln.src === 'pump' && q.f >= 0 && !q.burst) {
      const path = tacPath(B, tacEF(B, ln.ent), ln.ent.c, q.f, q.c);
      if (path.some((p) => tacCel(B, p[0], p[1]).h > 0.7) && rng() < dt * 0.025) {
        q.burst = 8;
        radio(inc, q.cs, '水帶遭高溫燒破，出水中斷，更換水帶中。');
      }
    }
    if (q.burst > 0) {
      q.pf = 0;
      q.pfR = [['水帶燒破，更換中', -1]];
    }
  }
  wyeMark(B);
  tacFlowShare(inc, B);
  if (n > 0 && !tacWaterSfxSeen.has(B) && TAC.open && TAC.id === inc.id) {
    tacWaterSfxSeen.add(B);
    sfxWater();
  }
  inc.lines = Math.max(1, n); // 用水量依實際出水線數與瞄子開度計算
  B.nOpen = n > 0 ? wagDuty(B, n) * n : 0;
  inc.duty = B.nOpen / Math.max(1, n);
  return L;
}
const tacWaterSfxSeen = new WeakSet();
// 流量分享：需求超過供水能力時，同一來源的各線一起掉壓（以一般 1.5 吋攻擊線為 1）
// 需求：車頂砲塔 2、雲梯射水 1.6、2.5 吋線（過渡射水、周界防護）1.3
// 幫浦能力：小型幫浦車 1.4、一般幫浦車 2.4、泡沫車 3、機場／特化消防車 4；只用車上水箱時 ×0.85；連結送水管 2.4
// 消防栓：可供線數由供水計畫決定（栓級、分流、供水管線長度與中繼，見 tacHydCap），佔水的幾輛車共用（超過就一起掉壓）；
// TAC_HYDCAP 只在沒有供水計畫的特殊場景當預設值
const TAC_FLOWD = { overhaul: 0.5, sky: 2, master: 1.6, trans: 1.3, cover: 1.3, guard: 1.3 },
  TAC_PCAP = { 16: 1.4, 11: 2.4, 57: 3, 機: 4 },
  TAC_HYDCAP = 4;
function tacFlowShare(inc, B) {
  const by = {};
  B.fsh = {};
  for (const q of B.sq) {
    if (!q.line || q.down) continue;
    let k = q.src === 'sp' ? 'sp' : q.lu;
    if (q.ty === 'ladder') {
      const p = B.sq.find((x) => x.ty === 'pump' && x.tside === q.tside && !x.tmv);
      if (!p) continue;
      k = p.u;
    }
    if (k === undefined || k === null) continue;
    (by[k] = by[k] || []).push(q);
  }
  const dem = (q) =>
    q.task === 'trans' && q.tHold
      ? 0.1
      : (TAC_FLOWD[q.ty === 'ladder' ? 'master' : q.task] || 1) * (q.wyP ? WYE_USE / 2 : 1);
  // 消防栓那一側佔水的車共用消防栓水量
  // 還沒接好、還沒出水時不算接消防栓，照樣用車上水箱
  const hcap = tacHydCap(inc, B),
    hydP = B.hyd && hcap > 0 ? B.sq.filter((x) => x.ty === 'pump' && x.tside === B.hyd.side && !x.tmv) : [],
    hydD =
      hydP.reduce((a, p) => a + (by[p.u] || []).reduce((b, q) => b + dem(q), 0), 0) +
      (by.sp && B.sp && hydP.some((p) => p.u === B.sp.u) ? by.sp.reduce((b, q) => b + dem(q), 0) : 0);
  const hf = hydD > hcap ? Math.pow(hcap / hydD, 0.7) : 1;
  if (hf < 0.85 && !(B.fshHW > S.t)) {
    B.fshHW = S.t + 120;
    radio(
      inc,
      '水源組',
      tacHydN(B) +
        '同時供 ' +
        hydD.toFixed(1) +
        ' 線的水量，超過' +
        (B.hyd.draft ? '吸水' : '消防栓') +
        '能力，各線水壓下降！請減少線數或另找水源。',
    );
  }
  for (const k in by) {
    const qs = by[k],
      D = qs.reduce((a, q) => a + dem(q), 0);
    const p = B.sq.find((x) => String(x.u) === k),
      onH = k === 'sp' ? B.sp && hydP.some((x) => x.u === B.sp.u) : p && hydP.includes(p);
    const pCap = (TAC_PCAP[p && p.code] || 2.2) * (p && p.vcfg ? p.vcfg.pumpMult || 1 : 1);
    const cap =
        (k === 'sp' ? 2.4 : pCap * (onH || (!B.hyd && !wspHooks(inc)) ? 1 : 0.85)) +
        (tacRelayOK(B, k === 'sp' ? 'sp' : p && p.u) ? 0.8 : 0),
      f = (D > cap ? Math.pow(cap / D, 0.7) : 1) * (onH ? hf : 1);
    B.fsh[k] = { D, cap, f, n: qs.length };
    const fp = D > cap ? Math.pow(cap / D, 0.7) : 1;
    for (const q of qs) {
      q.pf *= f;
      q.fs = f;
      if (!q.pfR) q.pfR = [];
      if (fp < 0.99)
        q.pfR.push([
          (k === 'sp' ? '連結送水管' : p ? p.cs : '本車') +
            '同時供 ' +
            qs.length +
            ' 線（需求 ' +
            D.toFixed(1) +
            '／能力 ' +
            cap.toFixed(1) +
            '）−' +
            Math.round((1 - fp) * 100) +
            '%',
          fp - 1,
        ]);
      if (onH && hf < 0.99)
        q.pfR.push([
          tacHydN(B) + '過載（同時供 ' + hydD.toFixed(1) + ' 線）−' + Math.round((1 - hf) * 100) + '%',
          hf - 1,
        ]);
      if (k !== 'sp' && !onH && B.hyd && p) q.pfR.push(['未接' + tacHydN(B) + '，用車上水箱（幫浦能力打 85 折）', 0]);
      if (k !== 'sp' && tacRelayOK(B, p && p.u)) q.pfR.push(['中繼車加壓', 0]);
    }
    if (D > cap && f < 0.85 && p && !(B.fshW && B.fshW[k] > S.t)) {
      (B.fshW = B.fshW || {})[k] = S.t + 90;
      radio(
        inc,
        p.cs,
        '本車同時供 ' +
          qs.length +
          ' 線（需求 ' +
          D.toFixed(1) +
          '、能力 ' +
          cap.toFixed(1) +
          '），超過幫浦能力，各線水壓下降！',
      );
    }
  }
  for (const q of B.sq) if (!q.line) q.fs = 1;
}
