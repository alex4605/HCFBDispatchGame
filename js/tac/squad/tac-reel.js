// 戰術指揮：車上捲盤（快速水線）的取用與收回
'use strict';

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
