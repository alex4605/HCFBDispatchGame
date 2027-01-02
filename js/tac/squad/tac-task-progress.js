// 統一作業進度與阻塞判定：小組旁的進度條要顯示什麼
// 回傳 {p,l,col,warn}（進度條）、{pulse:1,l,col}（持續作業脈動條）或 {wait,col,hold}（阻塞／待援警示）；純移動與待命回傳 null
'use strict';

const tacP01 = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));
/** 水線有水可射 */
const tacProgWet = (/** @type {any} */ inc, /** @type {any} */ q) => q.line && q.pf > 0 && waterOK(inc);
const tacProgDry = () => ({ wait: '待供水', col: '#ef4444' });
/** 上屋頂：雲梯隊員接人的階段，或小組在屋頂上搜索、扶人 @param {any} q */
const tacProgRoof = (q) =>
  q.rf
    ? {
        p: tacP01(q.rf.t / TAC_RF_T[q.rf.ph]),
        l: { look: '屋頂搜索', go: '過去接人', back: '帶到梯邊', down: '帶下雲梯' }[q.rf.ph],
        col: '#4ade80',
      }
    : { p: tacP01((q.wk || 0) / TAC_RF_LOOK), l: q.rfH ? '帶到梯邊' : '屋頂搜索', col: '#4ade80' };
/** VEIS：破窗 → 隔離 → 搜索 → 救人；last 為最後一步的秒數 */
function tacProgVeis(q, last) {
  const [l, t, col] = [
    ['VEIS破窗', 2, '#fbbf24'],
    ['VEIS隔離', 2, '#fbbf24'],
    ['VEIS搜索', 8, '#34d399'],
  ][q.vp] || ['VEIS救人', last, '#4ade80'];
  return { p: tacP01((q.wk || 0) / +t), l, col };
}
/** 不顯示進度條的任務：純移動或待命 */
const TAC_PROG_NONE = new Set(['idle', 'move', 'exit', 'carry', 'station', 'rit', 'fwdgo']);
/** 進度條；幾組一起做時標出組數，擠不下的組顯示在旁邊待命 @param {any} inc @param {any} B @param {any} q @returns {any} */
function tacTaskProg(inc, B, q) {
  const r = tacProgOne(inc, B, q);
  if (!r || r.wait || r.pulse || !(q.tmN > 1) || !(S.t - q.tmT < 0.5)) return r;
  return q.tmX ? { wait: '人手已滿，待命接手', col: '#60a5fa', hold: 1 } : { ...r, l: r.l + '・' + q.tmN + ' 組' };
}
/** @param {any} inc @param {any} B @param {any} q @returns {any} */
function tacProgOne(inc, B, q) {
  if (!q || q.down || q.gone) return null;
  const k = q.task,
    inn = tacIn(q),
    cl = inn ? tacCel(B, q.f, q.c) : null,
    atTgt = inn && q.f === q.tf && q.c === q.tc;
  // 立即性阻塞與準備動作優先，讓指揮官一眼看出卡在哪
  const h = tacProgHalt(B, q, k) || tacProgLine(q, k) || tacProgAir(q, k) || tacProgDoor(q);
  if (h) return h;
  // 帶著水線移動：邊走邊延伸水線
  // 在屋外射水的任務沒有目標空間（tf 是 -1），走到定點就算到了
  const atOut = (k === 'cover' || k === 'trans') && !inn && !(q.wkS > 0) && !tacOutWant(B, q);
  if (q.hl && !q.tmv && ((!atTgt && !atOut) || q.mt > 0)) return { pulse: 1, l: '延伸水線', col: '#60a5fa' };
  if (TAC_PROG_NONE.has(k) || q.tmv) return null;
  if (q.ty === 'ladder') return tacProgLadder(inc, B, q, k);
  if (!inn) return tacProgOut(inc, B, q, k);
  // 還在往目標點走，不顯示目標進度條
  if (!atTgt || q.mt > 0) return null;
  return TAC_PROG_IN[k] ? TAC_PROG_IN[k](q, B, cl, inc, k) : null;
}
/** 立即性阻塞、除污、著裝與整裝 */
function tacProgHalt(B, q, k) {
  // 1. 立即性阻塞／特殊狀態（優先於任務進度條，讓指揮官一眼看出卡在哪）
  if (q.escort && q.carry > 0 && q.escWait) return { wait: '避熱待援', col: '#ef4444' };
  if (q.burst > 0) return { p: tacP01(1 - q.burst / 8), l: '水帶搶修', col: '#ef4444' };
  if (k === 'decon') {
    if (q.dqw) return { wait: '排隊除污', col: '#f59e0b' };
    if (q.dcNeed > 0) return { p: tacP01((q.wk || 0) / q.dcNeed), l: '除污中', col: '#38bdf8' };
    return { pulse: 1, l: '除污中', col: '#38bdf8' };
  }
  if (k === 'dress') {
    const need = tacDressT(q, q.ppeT);
    return { p: tacP01((q.wk || 0) / Math.max(1, need)), l: '著裝中', col: '#a78bfa' };
  }
  if (!tacIn(q) && !tacReady(q)) {
    const fb = Math.max(
      1,
      (q.epa ? 0 : tacDressN(B, q)) + (q.off ? Math.min(8, (q.offD || 18) / (B.st.stage ? 18 : 12)) : 0),
    );
    const dur = Math.max(1, Number.isFinite(q.rdyDur) && q.rdyDur > 0 ? q.rdyDur : fb),
      p = tacP01(1 - (q.rdy - S.t) / dur),
      st = tacDressStep(B, q, p * dur, dur);
    return st
      ? { p, l: st.l, s: st.s, step: st.i + '/' + st.n, a: 'dress', col: '#94a3b8' }
      : { p, l: '停車整裝', col: '#94a3b8' };
  }
  if (!tacIn(q) && tacKitNeed(q)) {
    const st = tacKitProg(B, q);
    if (st) return { p: st.p, l: st.l, s: st.s, step: st.i + '/' + st.n, a: 'dress', col: '#60a5fa' };
  }
  return null;
}
/** 取得水線與收回水線 */
function tacProgLine(q, k) {
  // 取得水線途中：前往接手地上水線、分水器分支、接連結送水管、回車拿水帶
  if (q.hf && !q.hl && !q.down) {
    const h = q.hf,
      nm = TAC_HF_N[h.k](h);
    if (h.k !== 'veh' && q.f === h.f && q.c === h.c)
      return {
        p: tacP01((q.hfT || 0) / TAC_HF_T[h.k]),
        l: nm,
        s: h.k === 'dl' ? '接手水線' : h.k === 'br' ? '分水器分支' : '接送水管',
        col: '#60a5fa',
      };
    return {
      pulse: 1,
      l: (h.k === 'veh' ? '' : '前往') + nm,
      s: h.k === 'veh' ? '回車拿水帶' : '前往接水線',
      col: '#60a5fa',
    };
  }
  // 收回水線：關瞄子洩壓 → 沿水帶拖出 → 屋外捲收上車
  if (k === 'reel' && q.rl) {
    const r = q.rl;
    if (r.ph === 1)
      return {
        p: tacP01(r.t / (TAC_RL_T + (r.door ? 0.15 * (r.n || 3) : 0))),
        l: r.door ? '入口拉出水線' : '關瞄子洩壓',
        col: '#60a5fa',
      };
    if (r.ph === 3) return { p: tacP01(r.t / tacRlStow(r)), l: '捲收水帶上車', col: '#60a5fa' };
    return { pulse: 1, l: r.ph === 2 ? '沿水帶收線' : '前往收線', col: '#60a5fa' };
  }
  return null;
}
/** 換氣瓶 */
function tacProgAir(q, k) {
  if (q.refill === 'none' && q.air < 1) return { wait: '等氣瓶', col: '#ef4444' };
  if (
    (!tacIn(q) || k === 'fwdref') &&
    q.air < 1 &&
    q.ty !== 'robot' &&
    q.ty !== 'ladder' &&
    q.ty !== 'boat' &&
    q.refill
  ) {
    return { p: tacP01(q.air), l: q.refill === 'air' ? '充填換瓶' : '更換氣瓶', col: '#38bdf8' };
  }
  return null;
}
/** 行進中卡在門口的作業：門控、接面罩、破門、敲門、天花板掃射 */
function tacProgDoor(q) {
  // 2. 行進中的門控／接面罩／破門／敲門／天花板掃射（非純步行，而是卡在門口作業）
  if (q.mkT > 0) {
    const mt = hqGearStats().fire.maskTime;
    return { p: tacP01(q.mkT / Math.max(1, mt)), l: '接肺力閥', col: '#38bdf8' };
  }
  if (q.knk > 0) return { p: tacP01(q.knk / 2.2), l: '敲門確認', col: '#fbbf24' };
  if (q.frc > 0) {
    const lockE = q.f < 0 && q.ent && q.ent.lock ? q.ent : null;
    return { p: tacP01(q.frc / (q.frN || 9)), l: lockE && lockE.gate ? '剪鎖開門' : '破門中', col: '#f59e0b' };
  }
  if (q.dpK)
    return {
      p: tacP01((q.dpT || 0) / Math.max(1, TAC_DP.cyc * 2)),
      l: '門控脈衝',
      col: '#38bdf8',
    };
  if (q.cSwpK) return { p: tacP01((q.cSwpT || 0) / 2.5), l: '掃射天花板', col: '#60a5fa' };
  return null;
}
/** 雲梯車作業 */
function tacProgLadder(inc, B, q, k) {
  if (q.ext < 1) return { p: tacP01(q.ext), l: '架設雲梯', col: '#fbbf24' };
  if (k === 'aeriallad')
    return q.ladCut
      ? { p: tacP01((q.wk || 0) / 5.5), l: '剪除鐵窗', col: '#f59e0b' }
      : { pulse: 1, l: '通道維持', col: '#34d399' };
  if (k === 'master') {
    const lc = tacCel(B, q.lf, q.lc);
    if (!tacProgWet(inc, q)) return tacProgDry();
    if (B.rf && B.rf.h > 0 && inc.pow < 2 && (q.lf === B.F - 1 || q.lf === B.F))
      return { pulse: 1, l: '遠距水霧', col: '#f59e0b', warn: '帶電' };
    return { p: lc ? tacP01(1 - lc.h) : 1, l: '雲梯射水', col: '#38bdf8' };
  }
  if (k === 'ladder') {
    const lc = tacCel(B, q.lf, q.lc);
    if (lc && lc.srch < 1) return { p: tacP01(lc.srch), l: '窗口搜索', col: '#34d399' };
    return { p: tacP01((q.wk || 0) / 6), l: '雲梯救人', col: '#4ade80' };
  }
  if (k === 'roofres') return tacProgRoof(q);
  if (k === 'vvent') return { p: tacP01((q.wk || 0) / 10), l: '屋頂開孔', col: '#f59e0b' };
  if (k === 'veis') return tacProgVeis(q, 8);
  return { pulse: 1, l: '雲梯作業', col: '#fbbf24' };
}
/** 屋外作業（不含純走路到定位） */
function tacProgOut(inc, B, q, k) {
  if (q.wkS > 0) return null;
  if (k === 'zone')
    return { p: tacP01((q.wk || 0) / (q.ty === 'hazmat' || q.epa ? 3 : 6)), l: '劃設管制區', col: '#f59e0b' };
  if (k === 'stand')
    return B.sp && B.sp.on
      ? { pulse: 1, l: '送水加壓', col: '#38bdf8' }
      : { p: tacP01((q.wk || 0) / 8), l: '接送水口', col: '#38bdf8' };
  if (k === 'emsby') return q.wk < EMR_T ? { p: tacP01((q.wk || 0) / EMR_T), l: '備妥擔架', col: '#34d399' } : null;
  if (k === 'cush') return { p: tacP01((q.wk || 0) / 15), l: '架設氣墊', col: '#34d399' };
  if (k === 'drain') {
    if (B.pwOn) return { wait: '待電力公司斷電', col: '#ef4444' };
    const lv = B.water && B.water.floodLv !== undefined ? B.water.floodLv : 0;
    return { p: tacP01(1 - lv), l: '抽水排水', col: '#38bdf8' };
  }
  if (k === 'pitchlad')
    return q.ladCut
      ? { p: tacP01((q.wk || 0) / 5.5), l: '剪除鐵窗', col: '#f59e0b' }
      : { p: tacP01((q.wk || 0) / 6.5), l: '架設雙節梯', col: '#fbbf24' };
  if (k === 'veis') {
    if (q.ext < 1) return { p: tacP01(q.ext), l: '架梯至窗', col: '#fbbf24' };
    return tacProgVeis(q, 6);
  }
  if (k === 'sky') {
    if (!tacProgWet(inc, q)) return tacProgDry();
    return {
      p: tacP01((q.wk || 0) / 14),
      l: tacFoamK(inc.tac, q, tacJetCell(inc.tac, q)) ? '泡沫砲塔' : '車頂砲塔',
      col: '#38bdf8',
    };
  }
  if (k === 'trans') {
    if (!tacProgWet(inc, q)) return tacProgDry();
    if (q.tHold) return { wait: '警戒・' + (q.tWhy || '待射'), col: '#60a5fa', hold: 1 };
    const lc = tacCel(B, q.lf, q.lc);
    return { p: lc ? tacP01(1 - lc.h) : 1, l: '過渡射水', col: '#38bdf8' };
  }
  if (k === 'cover') return !tacProgWet(inc, q) ? tacProgDry() : { pulse: 1, l: q.hull !== undefined ? tacShipCoolNm(q) : '周界防護', col: '#38bdf8' }; // prettier-ignore
  if (k === 'relay') return { pulse: 1, l: '中繼送水', col: '#38bdf8' };
  if (k === 'ask') return tacAskProg(B, q);
  if (k === 'push') return tacIllProg(B, q);
  if (k === 'ppv') return { pulse: 1, l: '正壓排煙', col: '#94a3b8' };
  if ((k === 'force' || k === 'dctrl') && q.wk > 0) {
    const fe = B.ents.find((x) => x.side === q.dside);
    return {
      p: tacP01(q.wk / ((q.ty === 'resc' ? 4 : 9) / (q.vcfg ? q.vcfg.sawMult : 1))),
      l: fe && fe.gate ? '剪鎖開門' : '破壞入口',
      col: '#f59e0b',
    };
  }
  if (k === 'dctrl' && q.side === q.dside) return { pulse: 1, l: '入口控門', col: '#60a5fa' };
  return null;
}
/** 室內、場區作業 @type {Record<string, (q: any, B: any, cl: any, inc: any, k: string) => any>} */
const TAC_PROG_IN = {
  attack: (q, B, cl, inc, k) => {
    if (!tacProgWet(inc, q)) return tacProgDry();
    if (k === 'attack' && cl)
      return {
        p: tacP01(1 - cl.h),
        l: tacFoamUse(B, q, cl) ? '泡沫滅火' : TAC_NZ_N[tacNzOf(inc, B, q)] + '滅火',
        col: '#38bdf8',
      };
    return { pulse: 1, l: k === 'confine' ? '侷限火勢' : '防護射水', col: '#38bdf8' };
  },
  dcool: (q, B, cl, inc) => {
    if (!tacProgWet(inc, q)) return tacProgDry();
    const y = q.dcT && tacCel(B, q.dcT.f, q.dcT.c);
    return { p: y ? tacP01(1 - y.h) : 1, l: '門控冷卻', col: '#38bdf8' };
  },
  hold: () => ({ pulse: 1, l: '守線警戒', col: '#60a5fa' }),
  search: (q, B, cl) => {
    if (cl && cl.pin > 0 && !tacPinFree(cl)) return { wait: cl.rub ? '待支撐頂升' : '待穩固破拆', col: '#f59e0b' };
    if (q.fch) return { pulse: 1, l: '準備搬運', col: '#34d399' };
    return { p: tacP01(cl ? cl.srch : 0), l: '初期搜索', col: '#34d399' };
  },
  search2: (q, B, cl) => {
    if (cl && cl.pin > 0 && !tacPinFree(cl)) return { wait: cl.rub ? '待支撐頂升' : '待穩固破拆', col: '#f59e0b' };
    return { p: tacP01(cl ? cl.s2 : 0), l: '次級搜索', col: '#34d399' };
  },
  overhaul: (q, B, cl) => ({
    p: tacP01((q.wk || 0) / (cl ? tacOvhT(B, cl) : 8)),
    l: '殘火處理',
    col: '#fb923c',
    warn: cl && tacOvhWet(B, cl) && !(q.line && q.pf > 0) ? '無水慢' : '',
  }),
  shore: (q) => {
    const shM = (q.vcfg ? q.vcfg.shorMult || 1 : 1) * (q.ty === 'resc' ? hqGearStats().rescue.workMult : 1);
    return { p: tacP01((q.wk || 0) / ((q.usar ? 14 : 20) / shM)), l: '架設支撐', col: '#fbbf24' };
  },
  stab: (q, B, cl) => ({ p: tacP01((q.wk || 0) / tacRdStabT(cl)), l: '車輛穩固', col: '#fbbf24' }),
  cvl: (q) =>
    q.cvlOn
      ? { wait: '戒護中', col: '#60a5fa' }
      : { p: tacP01((q.wk || 0) / TAC_RD_CVLW), l: '佈設戒護水線', col: '#60a5fa' },
  extr: (q, B, cl) => {
    if (cl && cl.vhz && cl.vhz.tr) return { wait: '熱失控暫停', col: '#ef4444' };
    if (cl && cl.hvT > 0) return { wait: '待電容放電', col: '#f59e0b' };
    if (cl && cl.pwOn) return { wait: '待斷電LOTO', col: '#ef4444' };
    if (cl && cl.holdT > 0) return { wait: '待醫療處置', col: '#f59e0b' };
    return { p: tacP01(cl ? cl.exP || 0 : 0), l: '破壞脫困', col: '#f59e0b' };
  },
  locate: (q, B) => ({
    p: tacP01((q.wk || 0) / (B.sar ? (q.usar ? 8 : 16) : q.usar ? 10 : 22)),
    l: B.sar ? '山域探測' : '生命探測',
    col: '#a78bfa',
  }),
  tri: (q, B) => {
    const x = q.tx ? tacCel(B, q.tx[0], q.tx[1]) : null;
    return q.triP === 'in'
      ? { pulse: 1, l: '擴音呼叫', col: '#f472b6' }
      : q.triP === 'ccp'
        ? { pulse: 1, l: '集結處分類', col: '#f472b6' }
        : {
            p: tacP01(x && x.vic ? (q.wk || 0) / Math.min(15, TAC_TRI_TAG * x.vic) : 0),
            l: '檢傷標記',
            col: '#f472b6',
          };
  },
  care: (q, B, cl) => ({ pulse: 1, l: cl && cl.hypo ? '回溫救護' : '現場救護', col: '#38bdf8' }),
  gas: (q) => ({ p: tacP01((q.wk || 0) / 5), l: '氣體偵測', col: '#a78bfa' }),
  ident: (q, B) => {
    if (B.eod)
      return {
        p: tacP01((q.wk || 0) / (q.ty === 'robot' ? 6 : q.ty === 'hazmat' || q.epa ? 9 : 14)),
        l: '爆裂物偵檢',
        col: '#f59e0b',
      };
    const effM = q.vcfg ? q.vcfg.identMult || 1 : 1;
    return { p: tacP01((q.wk || 0) / ((q.epa ? 8 : 25) / effM)), l: '化災偵檢', col: '#a78bfa' };
  },
  plug: (q, B) => {
    const pw = B.leak && Number.isFinite(B.leak.pw) ? B.leak.pw : 0;
    return { p: tacP01(pw), l: B.lift ? '電梯斷電' : '止漏作業', col: '#f59e0b' };
  },
  dike: (q) => ({ p: tacP01((q.wk || 0) / (q.ty === 'hazmat' || q.epa ? 12 : 20)), l: '圍堵作業', col: '#f59e0b' }),
  neut: (q, B) => {
    const P = B.chem ? tacCP(B.chem) : {};
    const fcm = !P.wr && !P.cor && q.vcfg ? foamChem(q.vcfg) : 1;
    const need = B.chem && B.chem.veh ? 8 : (q.ty === 'hazmat' || q.epa ? 12 : 22) / fcm;
    return {
      p: tacP01((q.wk || 0) / Math.max(1, need)),
      l: B.chem && B.chem.veh ? '吸附油漬' : '中和覆蓋',
      col: '#a78bfa',
    };
  },
  vent: (q, B, cl) => {
    const needB = tacWinBreakNeed(B, cl, 0);
    const dur = needB ? (q.ty === 'vent' ? 2.5 : 4.5) / (q.vcfg ? q.vcfg.breakMult : 1) : q.ty === 'vent' ? 1.4 : 2.5;
    return { p: tacP01((q.wk || 0) / dur), l: needB ? '破窗排煙' : '開窗排煙', col: needB ? '#f59e0b' : '#94a3b8' };
  },
  npv: (q, B, cl) =>
    cl && !cl.v
      ? { p: tacP01((q.wk || 0) / 3), l: '架負壓機', col: '#94a3b8' }
      : { pulse: 1, l: '負壓排煙', col: '#94a3b8' },
  hydro: (q, B, cl, inc) => {
    if (cl && !cl.v) return { p: tacP01((q.wk || 0) / 3), l: '開窗排煙', col: '#94a3b8' };
    if (!tacProgWet(inc, q)) return tacProgDry();
    return { p: tacP01(1 - (cl ? cl.s : 0)), l: '水霧排煙', col: '#38bdf8' };
  },
  vvent: (q) => ({ p: tacP01((q.wk || 0) / (12 / (q.vcfg ? q.vcfg.sawMult : 1))), l: '垂直排煙', col: '#f59e0b' }),
  ask: (q, B) => tacAskProg(B, q),
  carrygas: (q) => ({ p: tacP01((q.wk || 0) / 4), l: '關閥搬離', col: '#fbbf24' }),
  roof: (q) => ({ p: tacP01((q.wk || 0) / 4), l: '關出入口', col: '#94a3b8' }),
  roofres: tacProgRoof,
  ritgo: (q) => {
    const rs = (q.vcfg ? q.vcfg.ritSpd || 1 : 1) * hqGearStats().fire.ritDragMult;
    return { p: tacP01((q.wk || 0) / (4 / rs)), l: 'RIT急救', col: '#ef4444' };
  },
  rope: (q) => ({ p: tacP01((q.wk || 0) / (q.usar ? 16 : 20)), l: '繩索垂降', col: '#4ade80' }),
  clear: (q, B, cl) => ({
    p: tacP01(cl ? 1 - Math.max(0, (cl.crowd || 0) - 0.3) / 0.7 : 1),
    l: '疏導人潮',
    col: '#60a5fa',
  }),
  extg: (q, B, cl) => ({ p: tacP01(cl ? 1 - cl.h : 1), l: '滅火器滅火', col: '#fb923c' }),
  bsrch: (q) => ({ p: tacP01(q.wP || 0), l: '水面搜救', col: '#38bdf8' }),
  throw: (q) => ({ p: tacP01(q.wP || 0), l: '拋繩救援', col: '#38bdf8' }),
  trv: (q) => ({ p: tacP01(q.wP || 0), l: '架橫渡繩', col: '#fbbf24' }),
  rtf: (q) =>
    q.rtfPh === 'treat'
      ? { p: tacP01(q.rtfT || 0), l: 'RTF救護', col: '#60a5fa' }
      : { pulse: 1, l: 'RTF隨警', col: '#60a5fa' },
  beat: (q, B, cl) => ({ p: tacP01(cl ? 1 - cl.h : 1), l: '撲打山火', col: '#fb923c' }),
  brk: (q) => ({ p: tacP01((q.wk || 0) / (q.ty === 'resc' ? 15 : 25)), l: '開防火線', col: '#fbbf24' }),
  dctrl: (q) =>
    q.dcd ? { pulse: 1, l: '門控守門', col: '#60a5fa' } : { p: tacP01((q.wk || 0) / 3), l: '關門控煙', col: '#60a5fa' },
  force: (q) => ({ p: tacP01((q.wk || 0) / 6), l: '破壞門鎖', col: '#f59e0b' }),
  deesc: (q, B) => ({
    p: tacP01((q.wk || 0) / (q.psychNeed || 6.5)),
    l: B.psych && B.psych.doorLocked ? '隔門勸導' : '言語降階',
    col: '#38bdf8',
  }),
  assess: (q) => ({ p: tacP01((q.wk || 0) / (q.psychNeed || 5.5)), l: '身體評估', col: '#a78bfa' }),
  guide: (q) => ({ p: tacP01((q.wk || 0) / (q.psychNeed || 3.5)), l: '引導移動', col: '#34d399' }),
  restrain: (q) => ({ p: tacP01((q.wk || 0) / (q.psychNeed || 6)), l: '強制約束', col: '#f97316' }),
};
TAC_PROG_IN.confine = TAC_PROG_IN.guard = TAC_PROG_IN.attack;
