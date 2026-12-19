// 戰術指揮：水線與水壓分配、單案戰術步進、外部火源與義消編組
'use strict';
// 水線分配：依下令先後，最多 lineCap 條（A3：進水量＋水箱緩衝、出水口數；與戰略層自動佈線共用），爆管時少 1 線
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
function tacLines(inc, B, dt) {
  // 大轉小（供水計畫）：屋外段改 65 mm 幹線到分水器，攻擊線的屋外水帶損失減半
  B.wye = inc.wsp && inc.wsp.wye ? 1 : 0;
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
    .sort((a, b) => a.lt - b.lt);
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
    if (n >= L || (TAC_WET2[q.task] && n + 2 > L)) break;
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
    n += TAC_WET2[q.task] ? 2 : 1;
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
  tacFlowShare(inc, B);
  if (
    n > 0 &&
    !tacWaterSfxSeen.has(B) &&
    typeof TAC !== 'undefined' &&
    TAC.open &&
    TAC.id === inc.id &&
    typeof sfxWater === 'function'
  ) {
    tacWaterSfxSeen.add(B);
    sfxWater();
  }
  inc.lines = Math.max(1, n); // 用水量依實際出水線數計算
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
  const dem = (q) => (q.task === 'trans' && q.tHold ? 0.1 : TAC_FLOWD[q.ty === 'ladder' ? 'master' : q.task] || 1);
  // 消防栓那一側佔水的車共用消防栓水量
  const hydP = B.hyd ? B.sq.filter((x) => x.ty === 'pump' && x.tside === B.hyd.side && !x.tmv) : [],
    hydD =
      hydP.reduce((a, p) => a + (by[p.u] || []).reduce((b, q) => b + dem(q), 0), 0) +
      (by.sp && B.sp && hydP.some((p) => p.u === B.sp.u) ? by.sp.reduce((b, q) => b + dem(q), 0) : 0);
  const hcap = tacHydCap(inc, B),
    hf = hydD > hcap ? Math.pow(hcap / hydD, 0.7) : 1;
  B.fshH = { D: hydD, f: hf, cap: hcap };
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
// 洩漏還在（坑道持續產生的氣體不算）；可燃或有毒氣體還沒通風排除
const tacLeakOn = (B) => !!(B.leak && B.leak.on && !B.leak.np);
const tacVapLeft = (B) =>
  !!(B.chem && B.chem.vap && B.cells.some((x) => (x.cz || 0) > 0.1)) ||
  !!(B.chk && (tacCel(B, B.chk.f, B.chk.c).sl < 1 || !B.chk.pol));
// 由 stepIncident 呼叫：有戰術現場的案件改由戰術模擬推進，不走抽象進度
function tacIncident(inc, dt, first, flow) {
  tacAIRun = 1;
  try {
    if (inc.tacS) tacSecStep(inc, dt, first, flow);
    else {
      if (inc.hist && typeof tacHistStep === 'function') tacHistStep(inc, dt);
      const prevHid = typeof tacHistBoardId !== 'undefined' ? tacHistBoardId : null;
      if (inc.hist && typeof tacHistBoardId !== 'undefined') tacHistBoardId = inc.id;
      try {
        tacIncident0(inc, dt, first, flow);
      } finally {
        if (typeof tacHistBoardId !== 'undefined') tacHistBoardId = prevHid;
      }
    }
  } finally {
    tacAIRun = 0;
  }
}
function tacIncident0(inc, dt, first, flow) {
  const B = inc.tac,
    sec = B.sec;
  // 分區指揮：案件層級的事（現場請求倒數、進度彙整）只做一次，由 tacSecStep 處理彙整
  if (inc.req && (!sec || sec.i === 0)) {
    inc.reqT -= dt;
    if (inc.reqT <= 0) answer(inc, false, true);
  }
  tacSync(inc);
  tacParkStep(inc, B, dt);
  tacCivStep(inc, B);
  const eff = waterOK(inc) ? flow : 0;
  tacLines(inc, B, dt);
  B.nLines = inc.lines;
  for (const x of B.cells) x.wet = 0;
  for (const q of B.sq) tacSquad(inc, B, q, dt, eff);
  B.sq = B.sq.filter((q) => !q.gone);
  tacFire(inc, B, dt);
  if (typeof tacRoofStep === 'function') tacRoofStep(inc, B, dt);
  tacChemStep(inc, B, dt);
  tacScStep(inc, B, dt);
  tacSysStep(inc, B, dt);
  tacBvStep(inc, B, dt);
  tacTrafStep(inc, B, dt);
  tacVicMove(inc, B, dt);
  if (typeof pubTacStep === 'function') pubTacStep(inc, B, dt);
  if (typeof tacMobCivStep === 'function') tacMobCivStep(inc, B, dt);
  tacRelayStep(inc, B);
  tacSdbStep(inc, B);
  if (typeof tacTcertStep === 'function') tacTcertStep(inc, B, dt);
  tacLayStep(inc, B, dt);
  tacStaff(inc, B, dt);
  tacYardStep(inc, B, dt);
  tacExpo(inc, B, dt);
  tacGas(inc, B);
  tacStruct(inc, B, dt);
  tacElevStep(inc, B, dt);
  if (B.sq.some((q) => q.line && q.pf > 0 && !(q.burst > 0) && q.task !== 'cover') && B.tWater === undefined) {
    B.tWater = S.t - B.t0;
    tacOnce(inc, B, 'water', '首線出水');
  }
  // AI 指揮時，到場就把現場民眾問一輪
  const ply =
    typeof tacHistIsPlayerCmd === 'function'
      ? tacHistIsPlayerCmd(inc, B)
      : TAC.open && TAC.id === inc.id && (!sec || inc.tacS[inc.tacA] === B);
  if (!ply && tacCivOn(B)) for (const a of TAC_ASK) tacAsk(inc, B, a.k);
  tacStnStep(inc, B, dt);
  tacEMS(inc, B, dt);
  tacTriStep(inc, B, dt);
  // 屋頂避難者：頂樓樓梯間的煙會讓他們慢慢惡化
  if (B.roofV > 0) {
    let ts = 0;
    for (const n of B.L.N) if (n.ty === 'stair') ts = Math.max(ts, tacCel(B, B.F - 1, n.c).s);
    B.roofH -= dt * (ts * 0.004 + 0.0004);
    if (B.roofH <= 0) {
      B.lost += B.roofV;
      S.rep -= 3 * B.roofV;
      radio(inc, '受理', '屋頂避難民眾 ' + B.roofV + ' 名罹難（評鑑 -' + 3 * B.roofV + '）。');
      B.roofV = 0;
    }
  }
  if (ply) {
    tacSopStep(inc, B, dt);
    tacDecStep(inc, B, dt);
  }
  tacAI(inc, B, dt, ply ? tacPlayMods(inc, B) : { safety: 1, water: 1, search: 1, ems: 1, attack: 1, stn: 1 });
  if (B.wui) {
    tacWuiStep(inc, B, dt, first);
    return;
  }
  // 進度：控火 60%、受困者處置 40%；火全滅、餘燼都處理完、受困者都已處置與後送後 3 秒結案
  let sumH = 0,
    out = true;
  for (const x of B.cells) {
    sumH += x.h;
    if (x.h >= 0.04) out = false;
  }
  const rfs = typeof tacRoofSumH === 'function' ? tacRoofSumH(B) : { sumH: 0, out: true, emb: false };
  sumH += rfs.sumH;
  if (!rfs.out) out = false;
  if (B.ext && B.ext.h > 0) {
    sumH += B.ext.h;
    out = false;
  }
  if (B.rf && B.rf.h > 0 && !rfs.sumH) {
    sumH += B.rf.h;
    out = false;
  }
  B.peak = Math.max(B.peak, sumH);
  if (B.peak > 0 && sumH < B.peak * 0.25 && B.tCtrl === undefined && B.tWater !== undefined) {
    B.tCtrl = S.t - B.t0;
    tacOnce(inc, B, 'ctrl', '火勢控制（剩不到四分之一）');
  }
  if (B.peak > 0 && out && !B.once?.out) tacOnce(inc, B, 'out', '火勢撲滅');
  let left = B.roofV + (typeof tacMobCivLeft === 'function' ? tacMobCivLeft(B) : 0);
  for (const x of B.cells) left += x.vic + x.hid;
  for (const q of B.sq) left += q.carry + (q.bCarry ? q.bCarry.length : 0);
  if (B.tri) left += B.tri.walk.length;
  const vd = B.vtot ? (B.vtot - left) / B.vtot : 1;
  const p6 = tacScProg(B);
  B.p = p6 !== null ? p6 : 0.6 * (1 - sumH / Math.max(0.001, B.peak)) + 0.4 * vd;
  if (B.hoax) {
    const hs = B.cells.filter((x) => x.f === B.hint && x.ty === 'room');
    const ck = hs.filter((x) => x.sl >= 1).length;
    B.p = ck / Math.max(1, hs.length);
    if (ck < hs.length) out = false;
  }
  // 結案條件：火全滅、受困者都已處置、傷患都已後送（或不治）；歷史性案件納入總覽醫療站該區傷患
  const hSecIdx = inc.hist && typeof tacHistIdxOf === 'function' ? tacHistIdxOf(inc, B) : -1;
  const hMedQ = inc.hist && inc.hist.med ? inc.hist.med.queue.filter((p) => p.secIdx === hSecIdx).length : 0;
  const hLoading =
    inc.hist && typeof tacSecRaw === 'function'
      ? tacSecRaw(inc).filter((u) => u.load > 0 && u.carryP && u.carryP.some((p) => p.secIdx === hSecIdx)).length
      : 0;
  const evac = B.pts.length + hMedQ + hLoading + onScene(inc).filter((u) => u.load > 0).length;
  // 主要目標達成（火已撲滅、受困者與現場傷患都已處置、沒有洩漏）：可交給轄區分隊善後
  B.hOK =
    !B.hoax &&
    !B.wui &&
    B.peak > 0 &&
    out &&
    !left &&
    !B.pts.length &&
    !hMedQ &&
    !tacLeakOn(B) &&
    !tacVapLeft(B) &&
    tacScReadyDone(B);
  const trWait =
    inc.train &&
    !inc.tacS &&
    typeof TRAIN_LV !== 'undefined' &&
    TRAIN_LV[inc.train - 1] &&
    !TRAIN_LV[inc.train - 1].goals.every((g) => g[1](inc, B));
  if (
    !trWait &&
    out &&
    !left &&
    !evac &&
    !B.cells.some((x) => x.emb) &&
    !rfs.emb &&
    !(tacCbOn(B) && B.sq.some((q) => q.cont && q.task !== 'station')) &&
    !tacLeakOn(B) &&
    !tacVapLeft(B) &&
    tacScReadyDone(B)
  ) {
    B.doneT += dt;
    if (B.doneT >= 3 && !B.done) {
      B.done = 1;
      B.burnt = B.cells.filter((x) => x.ty === 'room' && x.fu < 0.3).length;
      const half = B.burnt > B.R * B.F * 0.5;
      if (half && !inc.train) {
        S.rep -= 5;
        if (S.rep <= 0) {
          S.rep = 0;
          S.over = true;
        }
      }
      if (B.hoax)
        radio(
          inc,
          first ? first.cs : '現場',
          inc.k === 'smokerep'
            ? tacFlr(B, B.hint) +
                ' 各戶查證完畢，確認為停電期間備用發電機排煙，查無火光與延燒危險，已協助移至通風處並衛教說明。'
            : tacFlr(B, B.hint) +
                ' 各戶查證完畢，查無火煙與傷患，' +
                (inc.pm.mal ? '研判為惡作劇謊報，建議轉報 110 究辦。' : '研判為善意誤報。'),
        );
      else
        radio(
          inc,
          first ? first.cs : '現場',
          (sec ? '【' + sec.sh + '】' : '') +
            (half
              ? '建物大部分燒毀，火勢因燃料耗盡熄滅（評鑑 -5）'
              : B.sc && (!B.peak || B.out)
                ? tacScDone(B)
                : '火勢完全撲滅、殘火處理完成') +
            '，救出 ' +
            B.resc +
            ' 名、送醫 ' +
            B.tx +
            ' 名' +
            (B.noTx ? '、安全疏散免送醫 ' + B.noTx + ' 名' : '') +
            (B.lost ? '、罹難 ' + B.lost + ' 名' : '') +
            (B.burnt ? '，燒毀 ' + B.burnt + ' 室' : '') +
            '。',
        );
      if (B.st.media) repGain(B.st.media.auto ? 1 : 2);
      // 遺體暫置處加分：多分區案件每案只計一次
      if (B.st.morgue && !inc.morgueRep) {
        inc.morgueRep = 1;
        const clash =
          inc.hist && inc.hist.zones && inc.hist.zones.media && inc.hist.zones.media === inc.hist.zones.morgue;
        if (!clash) repGain(1);
      }
      // 親自指揮的戰術案件：為唯一專案獎金來源（依結案等級、案件等級與親自指揮比例核發，萬元計）
      const pf = tacPlayF(B),
        gd = B.played && !inc.train && pf > 0 ? (B.report0 = tacReport(inc, B)).grade : '',
        rg = ({ S: 7, A: 5, B: 2.5, C: 1 }[gd] || 0) * pf * (sec ? 1 / inc.tacS.length : 1);
      if (inc.hist && !sec && !inc.train && typeof tacHistLogRecord === 'function')
        tacHistLogRecord(inc, B.report0 || tacReport(inc, B));
      B.pf = pf;
      if (rg) {
        const g = repGain(rg),
          bn = Math.round(
            { S: 160, A: 110, B: 60, C: 25 }[gd] *
              (1 + (KIND[inc.k].lv || 0) * 0.3) *
              pf *
              (sec ? 1 / inc.tacS.length : 1),
          );
        S.money += bn;
        acctLog('bonus', bn);
        S.score += bn * 3;
        B.bonus = bn;
        radio(
          inc,
          '受理',
          '戰術指揮成果（' +
            gd +
            ' 級，親自指揮 ' +
            Object.keys(B.pcU || {}).length +
            ' 組，獎勵 ' +
            Math.round(pf * 100) +
            '%）：評鑑 +' +
            g.toFixed(1) +
            '、指揮專案獎金 ' +
            fmtMoney(bn) +
            '。',
        );
      } else if (B.played && !inc.train && !pf)
        radio(inc, '受理', '本案由 SOP 自動處置，未親自下令，不計戰術指揮獎勵。');
      if (!B.paid && !inc.train) {
        B.paid = 1;
        S.score += (B.tx + (B.noTx || 0)) * 50 + (B.lodd ? 0 : 60);
      }
      tacEvt(inc, B, 'milestone', '結案');
      B.report = tacReport(inc, B);
      if (!sec) inc._tacRep = B.report;
      if (B.played) tacShowRep(B.report);
    }
  } else B.doneT = 0;
  if (sec) return;
  const w = inc.dur * (B.done ? 1 : Math.min(0.96, B.p));
  if (w > inc.work) inc.work = w;
  const np = Math.min(inc.phs.length - 1, Math.floor((inc.work / inc.dur) * inc.phs.length));
  if (np > inc.ph) {
    inc.ph = np;
    radioPhaseSay(inc, first, inc.phs[np]);
  }
  if (!B.done) inc.left -= dt * (first ? 0.22 : 1);
}
// 外部火源：外牆室外機、屋頂光電板、氣爆後持續供氣的瓦斯管線
function tacExtFire(inc, B, dt) {
  const E = B.ext;
  if (E && E.h > 0) {
    const x = tacCel(B, E.f, E.c);
    // 入室攻擊組在起火戶內，可從陽台／窗口直接射水
    for (const q of B.sq)
      if (q.task === 'attack' && q.line && q.pf > 0 && q.f === E.f && q.c === E.c && !q.down) {
        E.h = Math.max(0, E.h - dt * 0.05 * q.pf);
        if (E.h <= 0) radio(inc, q.cs, '由窗口射水，外牆室外機火勢已撲滅。');
      }
    E.fu = (E.fu === undefined ? 1 : E.fu) - dt * 0.003 * E.h;
    if (E.h > 0) {
      E.h = E.fu <= 0 ? Math.max(0, E.h - dt * 0.02) : Math.min(1, E.h + dt * 0.002);
      if (E.h > 0.4 && !x.v) {
        x.v = 1;
        radio(inc, '安全官', tacNm(B, E.f, E.c) + '窗戶受熱破裂，室外機火勢燒進室內！');
      }
      if (x.fu > 0) x.h = Math.min(1, Math.max(x.h, 0.02) + dt * 0.005 * E.h);
      if (E.f + 1 < B.F) {
        const up = tacCel(B, E.f + 1, E.c);
        if (up.fu > 0 && E.h > 0.3) up.h = Math.min(1, Math.max(up.h, 0.01) + dt * 0.003 * (E.h - 0.3));
      }
    }
  }
  const R = B.rf;
  if (R && R.h > 0 && !B.rfCells) {
    R.fu = (R.fu === undefined ? 1 : R.fu) - dt * 0.0012 * R.h;
    R.h = R.fu <= 0 ? Math.max(0, R.h - dt * 0.01) : Math.min(1, R.h + dt * 0.0015 * (inc.pow >= 2 ? 0.5 : 1));
    // 頂樓入室小組帶水線上屋頂射水（無獨立屋頂分區時的相容邏輯）
    for (const q of B.sq)
      if (q.task === 'attack' && q.line && q.pf > 0 && q.f === B.F - 1 && !q.down)
        R.h = Math.max(0, R.h - dt * 0.012 * q.pf * (inc.pow >= 2 ? 1 : 0.3));
    for (const x of B.cells)
      if (x.f === B.F - 1 && x.ty === 'room' && x.c % 2 === 0 && x.fu > 0 && R.h > 0.3)
        x.h = Math.min(1, Math.max(x.h, 0.01) + dt * 0.002 * (R.h - 0.3));
  }
  const G = B.gasL;
  if (G && G.t > 0) {
    G.t -= dt;
    const x = tacCel(B, B.bf, G.c);
    if (G.t <= 0) radio(inc, '受理', '欣高瓦斯已關閉管線總閥，起火點失去氣源。');
    else if (x.fu > 0) x.h = Math.max(x.h, 0.32);
  }
}

// ===== 義消（雙板塊四維參數＋專責分科合併動員） =====
// 依災害所在之都市／鄉間板塊參數（專業度、資訊度、年齡結構、總隊關係度與專責分科等級）決定集結速度、組數與兵力組合：
// - 一般義消（vol）：外圍水線、無煙空間初搜與後勤
// - 火場搶救義消+（volp）：可拉水線入室攻堅、門控、深搜（鄉間因長期與缺人正職併肩，起步占比顯著較高）
// - 山域／水域搜救義消（vol_resc）：山林野火、水域、倒塌與救助場支援開防火線與破壞搜救
// - 資通／後勤義消（vol_log）：進駐指揮站不佔小組卡，提供 +1 ICS 幕僚（上限 +2）、復原區加速與無線電中繼加成
// （註：鳳凰救護義消改採隨 91／95 救護車第三人協勤，自動升級 3 人 ALS 編組與 Scoop & Run，不另生徒步小組卡）
function tacVolPlan(inc, B) {
  if (B.volQ) return;
  B.volQ = [];
  if (inc.train) {
    if (inc.train >= 1 && inc.train <= 4) B.volQ.push({ t: S.t + 8, cs: '訓中義', sk: 'vol', ty: 'crew', n: 3 });
    return;
  }
  const kd = KIND[inc.k];
  if (!kd) return;
  const isFire = /火警/.test(kd.cls) && !B.out && !B.wui;
  const isWildOrWater = !!(B.wild || B.wui || B.water);
  const isResc = /救助/.test(kd.cls) || isWildOrWater;
  const isEmsScn = !!(typeof tacEmsKind === 'function' && tacEmsKind(inc.k));
  const bigFire =
    isFire && ((inc.pm && inc.pm.lvl >= 2) || B.F >= 4 || B.L.N.filter((n) => n.ty === 'room').length * B.F >= 20);
  const bigScene = bigFire || isWildOrWater || (isResc && inc.pm && (inc.pm.lvl >= 2 || inc.pm.trap > 0)) || isEmsScn;
  if (!bigScene) return;

  const hasCiv = typeof civMetrics === 'function' && typeof civSectorOfInc === 'function';
  const secKey = hasCiv ? civSectorOfInc(inc) : 'urban';
  const m = hasCiv ? civMetrics(secKey) : null;
  const civ = hasCiv ? civEnsure() : null;
  const crossBonus = civ && secKey === 'rural' && (civ.crossSupportUntil || 0) >= S.day ? 12 : 0;

  const isMajor = bigFire || isWildOrWater || (inc.pm && (inc.pm.lvl >= 2 || inc.pm.trap >= 3)) || inc.k === 'mci';

  // 集結動員機率：重大案件出勤意願明顯提高，但仍受日間正職上班（daytimeMul）制約，無法脫鉤
  const baseCallP = m ? Math.min(0.95, m.callProb + (isMajor ? 0.18 : 0)) : isMajor ? 0.45 : 0.3;
  const callProb = m ? Math.min(0.92, baseCallP * m.daytimeMul) : baseCallP;
  const initHit = rng() <= callProb;
  const canAfterWork = !!(isMajor && m && m.isDay);
  if (!initHit && !canAfterWork) return;

  // 呼號嚴格對應同板塊（優先選已開站分隊；若該板塊開站數不足 2 站，再補入同板塊未開站鄉鎮義消呼號）
  const sameSec = (s) =>
    s && s.p && !/^特|^機場|^港務|^局本部/.test(s.n) && (!hasCiv || civSectorOfStation(s.n) === secKey);
  const estSt = SPOT.slice(0, S.nst)
    .filter(sameSec)
    .map((s) => /** @type {[number,string]} */ ([Math.hypot(s.p[0] - inc.x, s.p[1] - inc.y), s.n]))
    .sort((a, b) => a[0] - b[0]);
  let stPool = estSt.slice(0, 5);
  if (stPool.length < 2) {
    const unbuilt = SPOT.slice(S.nst)
      .filter(sameSec)
      .map((s) => /** @type {[number,string]} */ ([Math.hypot(s.p[0] - inc.x, s.p[1] - inc.y), s.n]))
      .sort((a, b) => a[0] - b[0]);
    stPool = stPool.concat(unbuilt.slice(0, Math.max(0, 4 - stPool.length)));
  }
  const st = stPool.map((x) => x[1]);
  if (!st.length) return;

  const etaMin = m ? m.etaMin : 60;
  const etaMax = m ? m.etaMax : 240;
  const rollEta = (fastMul, afterWork) => {
    const raw = Math.round((etaMin + rng() * Math.max(15, etaMax - etaMin)) * (fastMul || 1));
    return S.t + Math.max(afterWork ? 135 : 25, raw);
  };
  const pickSt = () => st[Math.min(st.length - 1, Math.floor(rng() * rng() * st.length))];

  const used = new Set();
  const pushVol = (sk, ty, suffix, nMin, nMax, fastMul, afterWork) => {
    const base = pickSt();
    let cs = base + suffix;
    if (used.has(cs)) {
      const alt = st.find((x) => !used.has(x + suffix));
      if (!alt) return false;
      cs = alt + suffix;
    }
    used.add(cs);
    const n = nMin + (nMax > nMin && rng() < 0.45 ? 1 : 0);
    B.volQ.push({
      t: rollEta(fastMul, afterWork),
      cs,
      sk,
      ty,
      n,
      sec: secKey,
      civMask: sk === 'volp' && m && m.maskEquipped ? 1 : 0,
      afterWork: afterWork ? 1 : 0,
    });
    return true;
  };

  const volpP = m ? Math.min(0.88, (m.volpRate + crossBonus) / 100) : 0.45;
  const rescLv = m && m.specs ? m.specs.resc || 0 : 0;
  const logLv = m && m.specs ? m.specs.log || 0 : 0;
  let logQueued = 0;

  if (initHit) {
    // 1) 建築／中大型火警：依該板塊 volpRate 決定義消／義消+ 比例與組數
    if (bigFire) {
      const infoScale = m ? (m.info >= 70 ? 3 : m.info >= 48 ? 2 : 1) : 2;
      const nG = Math.max(1, Math.min(3, Math.round((1 + rng() * infoScale) * (m ? m.daytimeMul : 1))));
      for (let i = 0; i < nG; i++) {
        const isP = rng() < volpP;
        pushVol(isP ? 'volp' : 'vol', 'crew', isP ? '義+' : '義', 3, 4, 1, 0);
      }
    }

    // 2) 山域／水域／倒塌／重大救助：山域水域搜救義消（vol_resc）
    if (isResc && rescLv > 0 && rng() < (rescLv >= 2 ? 0.85 : 0.58)) {
      pushVol('vol_resc', 'resc', '搜義', 3, 4, 0.95, 0);
      if (rescLv >= 2 && (isWildOrWater || (inc.pm && inc.pm.lvl >= 2)) && rng() < 0.5) {
        pushVol('vol_resc', 'resc', '搜義', 3, 3, 1.1, 0);
      }
    }

    // 3) 中大型災害 ICS 幕僚支援：資通後勤義消（vol_log，不產戰術小組卡，直接提供 ICS 幕僚＋復原／中繼加成）
    if (logLv > 0 && (bigFire || isWildOrWater || isEmsScn) && rng() < (logLv >= 2 ? 0.85 : 0.58)) {
      if (pushVol('vol_log', 'crew', '資通', 2, 3, 0.75, 0)) logQueued++;
      if (logLv >= 2 && (bigFire || isWildOrWater) && rng() < 0.45) {
        if (pushVol('vol_log', 'crew', '資通', 2, 2, 0.95, 0)) logQueued++;
      }
    }
  }

  // 4) 重大案件日間「下班趕赴」延後波次：白天上班當下無法脫鉤全到，但熱血在職義消會於下班／請假後陸續趕赴接力
  if (canAfterWork) {
    const afterWorkP = Math.min(0.88, m.callProb + 0.24);
    if (rng() < afterWorkP) {
      const awMul = 1.65 + rng() * 0.4;
      if (bigFire) {
        const awN = !initHit ? (rng() < 0.55 ? 2 : 1) : 1;
        for (let i = 0; i < awN; i++) {
          const isP = rng() < volpP;
          pushVol(isP ? 'volp' : 'vol', 'crew', isP ? '義+' : '義', 3, 4, awMul + i * 0.25, 1);
        }
      } else if (isResc && rescLv > 0) {
        pushVol('vol_resc', 'resc', '搜義', 3, 4, awMul, 1);
      }
      if (
        logLv > 0 &&
        logQueued < 2 &&
        (bigFire || isWildOrWater || isEmsScn) &&
        rng() < (logQueued === 0 ? 0.65 : 0.35)
      ) {
        pushVol('vol_log', 'crew', '資通', 2, 3, awMul * 0.9, 1);
      }
    }
  }
}

function tacVolSync(inc, B) {
  tacVolPlan(inc, B);
  for (const v of B.volQ) {
    if (v.on || S.t < v.t) continue;
    v.on = 1;
    // 資通／後勤義消直接進駐指揮幕僚（+1 ICS 幕僚名額、復原加速、無線電中繼），不產單位小組卡
    if (v.sk === 'vol_log') {
      B.volLog = (B.volLog || 0) + 1;
      if (!B.volLogNames) B.volLogNames = [];
      B.volLogNames.push(v.cs);
      radio(
        inc,
        v.cs,
        (v.afterWork ? '剛下班趕赴指揮站！' : '') +
          '資通／後勤義消 ' +
          v.n +
          ' 名進駐指揮幕僚編制（ICS 幕僚名額 +' +
          Math.min(2, B.volLog) +
          '、復原照護加速與無線電中繼）。',
      );
      tacEvt(inc, B, 'milestone', v.cs + (v.afterWork ? ' 下班趕赴幕僚（ICS +1）' : ' 進駐幕僚（ICS +1）'));
      continue;
    }
    const ty = v.ty || (v.sk === 'vol_resc' ? 'resc' : 'crew');
    B.sq.push({
      u: 'vol:' + v.cs,
      vol: 1,
      sk: v.sk,
      civMask: v.civMask || 0,
      civSec: v.sec || 'urban',
      cs: v.cs,
      code: '義',
      ty,
      n: v.n,
      f: -1,
      c: 0,
      nf: -1,
      nc: 0,
      mt: 0,
      tf: -1,
      tc: 0,
      task: 'idle',
      air: 1,
      hp: 1,
      down: 0,
      carry: 0,
      line: 0,
      lt: 0,
      prev: null,
      resc: null,
      low: 0,
      ext: 0,
      wk: 0,
      tside: B.st && B.st.stage ? B.st.stage.side : B.arr,
      side: B.st && B.st.stage ? B.st.stage.side : B.arr,
      tmv: 0,
      pf: 0,
      len: 0,
      src: null,
      burst: 0,
      ent: null,
      ws: null,
      fat: 0,
      cyl: 1,
    });
    const roleDesc =
      v.sk === 'volp'
        ? '火場搶救義消+ ' +
          v.n +
          ' 名徒步到場' +
          (v.civMask ? '（配發個人面罩／肺力閥）' : '') +
          '，向指揮站報到，可配合拉水線入室作業。'
        : v.sk === 'vol_resc'
          ? '山域／水域搜救義消 ' + v.n + ' 名攜帶輕型破壞與搜救裝備報到，支援救助與防線作業。'
          : '一般義消 ' + v.n + ' 名徒步到場，向指揮站報到，支援外圍與後勤作業。';
    radio(inc, v.cs, (v.afterWork ? '剛下班趕赴現場報到！' : '') + roleDesc);
    tacEvt(
      inc,
      B,
      'milestone',
      v.cs + (v.afterWork ? ' 下班趕赴（' : ' 到場（') + (TAC_SKL[v.sk] ? TAC_SKL[v.sk].n : '義消') + '）',
    );
  }
}
