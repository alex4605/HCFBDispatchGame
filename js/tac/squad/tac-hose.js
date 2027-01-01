// 戰術指揮：手持水線的條數、放下、接手與取得方式
// 接續檔：tac-reel.js（車上捲盤（快速水線）的取用與收回）、tac-water-lines.js（水線接續、水壓分配與流量）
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
      radio(inc, q.cs, TAC_HF_N[q.hf.k]({ ...q.hf, cs: q.hf.cs === q.cs ? '剛才' : q.hf.cs }) + '。');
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
