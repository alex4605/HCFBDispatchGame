// 戰術畫面 HUD：小組標記、作業進度條、樓層側欄與懸停資訊卡
'use strict';
// 射流粒子：水為淡藍細水滴（快、直、尾端散成水霧）；泡沫為乳白團塊（較慢、較粗、氣泡成簇，落點堆積泡沫毯）
// ph 0→1 為飛行進度；foam 時呼叫端把 ph 放慢、拋物線壓低
function tacJetDot(g, x, y, rad, foam, k, ph) {
  if (!foam) {
    g.fillStyle = 'rgba(170,210,245,' + (0.6 - ph * 0.25).toFixed(2) + ')';
    g.beginPath();
    g.arc(x, y, rad, 0, TAU);
    g.fill();
    return;
  }
  g.fillStyle = 'rgba(250,250,240,' + (0.88 - ph * 0.2).toFixed(2) + ')';
  g.beginPath();
  for (let j = 0; j < 3; j++) {
    const an = k * 2.1 + j * 2.09,
      bx = x + Math.cos(an) * rad * 0.45,
      by = y + Math.sin(an) * rad * 0.45;
    g.moveTo(bx + rad * 0.62, by);
    g.arc(bx, by, rad * 0.62, 0, TAU);
  }
  g.fill();
  g.strokeStyle = 'rgba(203,213,225,.55)';
  g.lineWidth = 0.6;
  g.stroke();
}
// 泡沫毯：落點附近的白色泡沫堆（射泡沫時才畫）
function tacFoamPad(g, x, y, r, T, k) {
  g.fillStyle = 'rgba(248,250,244,.55)';
  g.beginPath();
  for (let j = 0; j < 6; j++) {
    const an = j * 1.05 + k,
      rr = r * (0.55 + 0.25 * Math.sin(T * 0.8 + j * 1.7 + k));
    g.moveTo(x + Math.cos(an) * r * 0.5 + rr, y + Math.sin(an) * r * 0.5);
    g.arc(x + Math.cos(an) * r * 0.5, y + Math.sin(an) * r * 0.5, rr, 0, TAU);
  }
  g.fill();
}
// 統一作業進度與阻塞判定：回傳 {p,l,col,warn}（進度條）、{pulse:1,l,col}（持續作業脈動條）或 {wait,col,hold}（阻塞／待援警示）；純移動與待命回傳 null
function tacTaskProg(inc, B, q) {
  if (!q || q.down || q.gone) return null;
  const k = q.task,
    cl = tacIn(q) ? tacCel(B, q.f, q.c) : null,
    atTgt = tacIn(q) && q.f === q.tf && q.c === q.tc;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  // 1. 立即性阻塞／特殊狀態（優先於任務進度條，讓指揮官一眼看出卡在哪）
  if (q.escort && q.carry > 0 && q.escWait) return { wait: '避熱待援', col: '#ef4444' };
  if (q.burst > 0) return { p: clamp(1 - q.burst / 8), l: '水帶搶修', col: '#ef4444' };
  if (k === 'decon') {
    if (q.dqw) return { wait: '排隊除污', col: '#f59e0b' };
    if (q.dcNeed > 0) return { p: clamp((q.wk || 0) / q.dcNeed), l: '除污中', col: '#38bdf8' };
    return { pulse: 1, l: '除污中', col: '#38bdf8' };
  }
  if (k === 'dress') {
    const need = typeof tacDressT === 'function' ? tacDressT(q, q.ppeT) : 10;
    return { p: clamp((q.wk || 0) / Math.max(1, need)), l: '著裝中', col: '#a78bfa' };
  }
  if (!tacIn(q) && !tacReady(q)) {
    const fb = Math.max(
      1,
      (q.epa ? 0 : typeof tacDressN === 'function' ? tacDressN(B, q) : 4) +
        (q.off ? Math.min(8, (q.offD || 18) / (B.st.stage ? 18 : 12)) : 0),
    );
    const dur = Math.max(1, Number.isFinite(q.rdyDur) && q.rdyDur > 0 ? q.rdyDur : fb),
      p = clamp(1 - (q.rdy - S.t) / dur),
      st = typeof tacDressStep === 'function' ? tacDressStep(B, q, p * dur, dur) : null;
    return st
      ? { p, l: st.l, s: st.s, step: st.i + '/' + st.n, a: 'dress', col: '#94a3b8' }
      : { p, l: '停車整裝', col: '#94a3b8' };
  }
  if (!tacIn(q) && typeof tacKitNeed === 'function' && tacKitNeed(q)) {
    const st = tacKitProg(B, q);
    if (st) return { p: st.p, l: st.l, s: st.s, step: st.i + '/' + st.n, a: 'dress', col: '#60a5fa' };
  }
  // 取得水線途中：前往接手地上水線、分水器分支、接連結送水管、回車拿水帶
  if (q.hf && !q.hl && !q.down) {
    const h = q.hf,
      nm = TAC_HF_N[h.k](h);
    if (h.k !== 'veh' && q.f === h.f && q.c === h.c)
      return {
        p: clamp((q.hfT || 0) / TAC_HF_T[h.k]),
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
        p: clamp(r.t / (TAC_RL_T + (r.door ? 0.15 * (r.n || 3) : 0))),
        l: r.door ? '入口拉出水線' : '關瞄子洩壓',
        col: '#60a5fa',
      };
    if (r.ph === 3) return { p: clamp(r.t / tacRlStow(r)), l: '捲收水帶上車', col: '#60a5fa' };
    return { pulse: 1, l: r.ph === 2 ? '沿水帶收線' : '前往收線', col: '#60a5fa' };
  }
  if (q.refill === 'none' && q.air < 1) return { wait: '缺備用瓶', col: '#ef4444' };
  if (
    (!tacIn(q) || k === 'fwdref') &&
    q.air < 1 &&
    q.ty !== 'robot' &&
    q.ty !== 'ladder' &&
    q.ty !== 'boat' &&
    q.refill
  ) {
    return { p: clamp(q.air), l: q.refill === 'air' ? '充填換瓶' : '更換氣瓶', col: '#38bdf8' };
  }
  // 2. 行進中的門控／接面罩／破門／敲門／天花板掃射（非純步行，而是卡在門口作業）
  if (q.mkT > 0) {
    const mt = typeof hqGearStats === 'function' ? hqGearStats().fire.maskTime : 3;
    return { p: clamp(q.mkT / Math.max(1, mt)), l: '接肺力閥', col: '#38bdf8' };
  }
  if (q.knk > 0) return { p: clamp(q.knk / 2.2), l: '敲門確認', col: '#fbbf24' };
  if (q.frc > 0) {
    const lockE = q.f < 0 && q.ent && q.ent.lock ? q.ent : null;
    const gsM = typeof hqGearStats === 'function' ? hqGearStats() : null;
    const spd =
      (q.vcfg ? (lockE ? q.vcfg.sawMult : q.vcfg.breakMult) : 1) *
      (q.ty === 'robot' && q.vcfg && q.vcfg.roboFront ? 1.35 : 1) *
      (gsM && q.ty === 'resc' ? gsM.rescue.workMult : 1);
    const need = (q.ty === 'resc' ? 4 : q.ty === 'robot' ? 6 : 9) / (q.usar ? 1.6 : 1) / Math.max(0.5, spd);
    return { p: clamp(q.frc / need), l: lockE && lockE.gate ? '剪鎖開門' : '破門中', col: '#f59e0b' };
  }
  if (q.dpK)
    return {
      p: clamp((q.dpT || 0) / Math.max(1, typeof TAC_DP !== 'undefined' ? TAC_DP.cyc * 2 : 8)),
      l: '門控脈衝',
      col: '#38bdf8',
    };
  if (q.cSwpK) return { p: clamp((q.cSwpT || 0) / 2.5), l: '掃射天花板', col: '#60a5fa' };
  // 帶著水線移動：邊走邊延伸水線
  if (q.hl && !q.tmv && (!tacIn(q) || !atTgt || q.mt > 0)) return { pulse: 1, l: '延伸水線', col: '#60a5fa' };
  // 3. 純移動或待命不顯示進度條
  if (
    k === 'idle' ||
    k === 'move' ||
    k === 'exit' ||
    k === 'carry' ||
    k === 'station' ||
    k === 'rit' ||
    k === 'fwdgo' ||
    q.tmv
  )
    return null;
  // 4. 雲梯車作業
  if (q.ty === 'ladder') {
    if (q.ext < 1) return { p: clamp(q.ext), l: '架設雲梯', col: '#fbbf24' };
    if (k === 'aeriallad')
      return q.ladCut
        ? { p: clamp((q.wk || 0) / 5.5), l: '剪除鐵窗', col: '#f59e0b' }
        : { pulse: 1, l: '通道維持', col: '#34d399' };
    if (k === 'master') {
      const lc = tacCel(B, q.lf, q.lc);
      if (!(q.line && q.pf > 0 && waterOK(inc))) return { wait: '待供水', col: '#ef4444' };
      if (B.rf && B.rf.h > 0 && inc.pow < 2 && (q.lf === B.F - 1 || q.lf === B.F))
        return { pulse: 1, l: '遠距水霧', col: '#f59e0b', warn: '帶電' };
      return { p: lc ? clamp(1 - lc.h) : 1, l: '雲梯射水', col: '#38bdf8' };
    }
    if (k === 'ladder') {
      const lc = tacCel(B, q.lf, q.lc);
      if (lc && lc.srch < 1) return { p: clamp(lc.srch), l: '窗口搜索', col: '#34d399' };
      return { p: clamp((q.wk || 0) / 6), l: '雲梯救人', col: '#4ade80' };
    }
    if (k === 'roofres')
      return !B.roofS
        ? { p: clamp((q.wk || 0) / 5), l: '屋頂搜索', col: '#34d399' }
        : { p: clamp((q.wk || 0) / 8), l: '屋頂救人', col: '#4ade80' };
    if (k === 'vvent') return { p: clamp((q.wk || 0) / 10), l: '屋頂開孔', col: '#f59e0b' };
    if (k === 'veis')
      return q.vp === 0
        ? { p: clamp((q.wk || 0) / 2), l: 'VEIS破窗', col: '#fbbf24' }
        : q.vp === 1
          ? { p: clamp((q.wk || 0) / 2), l: 'VEIS隔離', col: '#fbbf24' }
          : q.vp === 2
            ? { p: clamp((q.wk || 0) / 8), l: 'VEIS搜索', col: '#34d399' }
            : { p: clamp((q.wk || 0) / 8), l: 'VEIS救人', col: '#4ade80' };
    return { pulse: 1, l: '雲梯作業', col: '#fbbf24' };
  }
  // 5. 屋外作業（不含純走路到定位）
  if (!tacIn(q)) {
    if (q.wkS > 0) return null;
    if (k === 'zone')
      return { p: clamp((q.wk || 0) / (q.ty === 'hazmat' || q.epa ? 3 : 6)), l: '劃設管制區', col: '#f59e0b' };
    if (k === 'stand')
      return B.sp && B.sp.on
        ? { pulse: 1, l: '送水加壓', col: '#38bdf8' }
        : { p: clamp((q.wk || 0) / 8), l: '接送水口', col: '#38bdf8' };
    if (k === 'cush') return { p: clamp((q.wk || 0) / 15), l: '架設氣墊', col: '#34d399' };
    if (k === 'drain') {
      if (B.pwOn) return { wait: '待電力公司斷電', col: '#ef4444' };
      const lv = B.water && B.water.floodLv !== undefined ? B.water.floodLv : 0;
      return { p: clamp(1 - lv), l: '抽水排水', col: '#38bdf8' };
    }
    if (k === 'pitchlad')
      return q.ladCut
        ? { p: clamp((q.wk || 0) / 5.5), l: '剪除鐵窗', col: '#f59e0b' }
        : { p: clamp((q.wk || 0) / 6.5), l: '架設雙節梯', col: '#fbbf24' };
    if (k === 'veis') {
      if (q.ext < 1) return { p: clamp(q.ext), l: '架梯至窗', col: '#fbbf24' };
      return q.vp === 0
        ? { p: clamp((q.wk || 0) / 2), l: 'VEIS破窗', col: '#fbbf24' }
        : q.vp === 1
          ? { p: clamp((q.wk || 0) / 2), l: 'VEIS隔離', col: '#fbbf24' }
          : q.vp === 2
            ? { p: clamp((q.wk || 0) / 8), l: 'VEIS搜索', col: '#34d399' }
            : { p: clamp((q.wk || 0) / 6), l: 'VEIS救人', col: '#4ade80' };
    }
    if (k === 'sky') {
      if (!(q.line && q.pf > 0 && waterOK(inc))) return { wait: '待供水', col: '#ef4444' };
      return { p: clamp((q.wk || 0) / 14), l: '車頂砲塔', col: '#38bdf8' };
    }
    if (k === 'trans') {
      if (!(q.line && q.pf > 0 && waterOK(inc))) return { wait: '待供水', col: '#ef4444' };
      if (q.tHold) return { wait: '警戒・' + (q.tWhy || '待射'), col: '#60a5fa', hold: 1 };
      const lc = tacCel(B, q.lf, q.lc);
      return { p: lc ? clamp(1 - lc.h) : 1, l: '過渡射水', col: '#38bdf8' };
    }
    if (k === 'cover')
      return !(q.line && q.pf > 0 && waterOK(inc))
        ? { wait: '待供水', col: '#ef4444' }
        : { pulse: 1, l: '周界防護', col: '#38bdf8' };
    if (k === 'relay') return { pulse: 1, l: '中繼送水', col: '#38bdf8' };
    if (k === 'ppv') return { pulse: 1, l: '正壓排煙', col: '#94a3b8' };
    if ((k === 'force' || k === 'dctrl') && q.wk > 0) {
      const fe = B.ents.find((x) => x.side === q.dside);
      return {
        p: clamp(q.wk / ((q.ty === 'resc' ? 4 : 9) / (q.vcfg ? q.vcfg.sawMult : 1))),
        l: fe && fe.gate ? '剪鎖開門' : '破壞入口',
        col: '#f59e0b',
      };
    }
    if (k === 'dctrl' && q.side === q.dside) return { pulse: 1, l: '入口控門', col: '#60a5fa' };
    return null;
  }
  // 6. 室內／場區作業（若還在往目標點走，不顯示目標進度條）
  if (!atTgt || q.mt > 0) return null;
  if (k === 'attack' || k === 'confine' || k === 'guard') {
    if (!(q.line && q.pf > 0 && waterOK(inc))) return { wait: '待供水', col: '#ef4444' };
    if (k === 'attack' && cl) return { p: clamp(1 - cl.h), l: '射水滅火', col: '#38bdf8' };
    return { pulse: 1, l: k === 'confine' ? '侷限火勢' : '防護射水', col: '#38bdf8' };
  }
  if (k === 'dcool') {
    if (!(q.line && q.pf > 0 && waterOK(inc))) return { wait: '待供水', col: '#ef4444' };
    const y = q.dcT && tacCel(B, q.dcT.f, q.dcT.c);
    return { p: y ? clamp(1 - y.h) : 1, l: '門控冷卻', col: '#38bdf8' };
  }
  if (k === 'hold') return { pulse: 1, l: '守線警戒', col: '#60a5fa' };
  if (k === 'search') {
    if (cl && cl.pin > 0 && !tacPinFree(cl)) return { wait: cl.rub ? '待支撐頂升' : '待穩固破拆', col: '#f59e0b' };
    return { p: clamp(cl ? cl.srch : 0), l: '初期搜索', col: '#34d399' };
  }
  if (k === 'search2') {
    if (cl && cl.pin > 0 && !tacPinFree(cl)) return { wait: cl.rub ? '待支撐頂升' : '待穩固破拆', col: '#f59e0b' };
    return { p: clamp(cl ? cl.s2 : 0), l: '次級搜索', col: '#34d399' };
  }
  if (k === 'overhaul')
    return {
      p: clamp((q.wk || 0) / 8),
      l: '殘火處理',
      col: '#fb923c',
      warn: cl && tacOvhWet(B, cl) && !(q.line && q.pf > 0) ? '無水慢' : '',
    };
  if (k === 'shore') {
    const shM =
      (q.vcfg ? q.vcfg.shorMult || 1 : 1) *
      (typeof hqGearStats === 'function' && q.ty === 'resc' ? hqGearStats().rescue.workMult : 1);
    return { p: clamp((q.wk || 0) / ((q.usar ? 14 : 20) / shM)), l: '架設支撐', col: '#fbbf24' };
  }
  if (k === 'stab') return { p: clamp((q.wk || 0) / tacRdStabT(cl)), l: '車輛穩固', col: '#fbbf24' };
  if (k === 'cvl')
    return q.cvlOn
      ? { wait: '戒護中', col: '#60a5fa' }
      : { p: clamp((q.wk || 0) / TAC_RD_CVLW), l: '佈設戒護水線', col: '#60a5fa' };
  if (k === 'extr') {
    if (cl && cl.vhz && cl.vhz.tr) return { wait: '熱失控暫停', col: '#ef4444' };
    if (cl && cl.hvT > 0) return { wait: '待電容放電', col: '#f59e0b' };
    if (cl && cl.pwOn) return { wait: '待斷電LOTO', col: '#ef4444' };
    if (cl && cl.holdT > 0) return { wait: '待醫療處置', col: '#f59e0b' };
    return { p: clamp(cl ? cl.exP || 0 : 0), l: '破壞脫困', col: '#f59e0b' };
  }
  if (k === 'locate')
    return {
      p: clamp((q.wk || 0) / (B.sar ? (q.usar ? 8 : 16) : q.usar ? 10 : 22)),
      l: B.sar ? '山域探測' : '生命探測',
      col: '#a78bfa',
    };
  if (k === 'tri') {
    const x = q.tx ? tacCel(B, q.tx[0], q.tx[1]) : null;
    return q.triP === 'in'
      ? { pulse: 1, l: '擴音呼叫', col: '#f472b6' }
      : q.triP === 'ccp'
        ? { pulse: 1, l: '集結處分類', col: '#f472b6' }
        : { p: clamp(x && x.vic ? (q.wk || 0) / Math.min(15, TAC_TRI_TAG * x.vic) : 0), l: '檢傷標記', col: '#f472b6' };
  }
  if (k === 'care') return { pulse: 1, l: cl && cl.hypo ? '回溫救護' : '現場救護', col: '#38bdf8' };
  if (k === 'gas') return { p: clamp((q.wk || 0) / 5), l: '氣體偵測', col: '#a78bfa' };
  if (k === 'ident') {
    if (B.eod)
      return {
        p: clamp((q.wk || 0) / (q.ty === 'robot' ? 6 : q.ty === 'hazmat' || q.epa ? 9 : 14)),
        l: '爆裂物偵檢',
        col: '#f59e0b',
      };
    const effM = q.vcfg ? q.vcfg.identMult || 1 : 1;
    return { p: clamp((q.wk || 0) / ((q.epa ? 8 : 25) / effM)), l: '化災偵檢', col: '#a78bfa' };
  }
  if (k === 'plug') {
    const pw = B.leak && Number.isFinite(B.leak.pw) ? B.leak.pw : 0;
    return { p: clamp(pw), l: B.lift ? '電梯斷電' : '止漏作業', col: '#f59e0b' };
  }
  if (k === 'dike')
    return { p: clamp((q.wk || 0) / (q.ty === 'hazmat' || q.epa ? 12 : 20)), l: '圍堵作業', col: '#f59e0b' };
  if (k === 'neut') {
    const P = B.chem ? tacCP(B.chem) : {};
    const fcm = !P.wr && !P.cor && q.vcfg ? q.vcfg.foamChemMult || 1 : 1;
    const need = B.chem && B.chem.veh ? 8 : (q.ty === 'hazmat' || q.epa ? 12 : 22) / fcm;
    return {
      p: clamp((q.wk || 0) / Math.max(1, need)),
      l: B.chem && B.chem.veh ? '吸附油漬' : '中和覆蓋',
      col: '#a78bfa',
    };
  }
  if (k === 'vent') {
    const needB = typeof tacWinBreakNeed === 'function' && tacWinBreakNeed(B, cl, 0);
    const dur = needB ? (q.ty === 'vent' ? 2.5 : 4.5) / (q.vcfg ? q.vcfg.breakMult : 1) : q.ty === 'vent' ? 1.4 : 2.5;
    return { p: clamp((q.wk || 0) / dur), l: needB ? '破窗排煙' : '開窗排煙', col: needB ? '#f59e0b' : '#94a3b8' };
  }
  if (k === 'npv')
    return cl && !cl.v
      ? { p: clamp((q.wk || 0) / 3), l: '架負壓機', col: '#94a3b8' }
      : { pulse: 1, l: '負壓排煙', col: '#94a3b8' };
  if (k === 'hydro') {
    if (cl && !cl.v) return { p: clamp((q.wk || 0) / 3), l: '開窗排煙', col: '#94a3b8' };
    if (!(q.line && q.pf > 0 && waterOK(inc))) return { wait: '待供水', col: '#ef4444' };
    return { p: clamp(1 - (cl ? cl.s : 0)), l: '水霧排煙', col: '#38bdf8' };
  }
  if (k === 'vvent')
    return { p: clamp((q.wk || 0) / (12 / (q.vcfg ? q.vcfg.sawMult : 1))), l: '垂直排煙', col: '#f59e0b' };
  if (k === 'carrygas') return { p: clamp((q.wk || 0) / 4), l: '關閥搬離', col: '#fbbf24' };
  if (k === 'roof') return { p: clamp((q.wk || 0) / 4), l: '開關屋頂', col: '#94a3b8' };
  if (k === 'roofres') return { p: clamp((q.wk || 0) / 5), l: '屋頂搜救', col: '#4ade80' };
  if (k === 'ritgo') {
    const rs =
      (q.vcfg ? q.vcfg.ritSpd || 1 : 1) * (typeof hqGearStats === 'function' ? hqGearStats().fire.ritDragMult : 1);
    return { p: clamp((q.wk || 0) / (4 / rs)), l: 'RIT急救', col: '#ef4444' };
  }
  if (k === 'rope') return { p: clamp((q.wk || 0) / (q.usar ? 16 : 20)), l: '繩索垂降', col: '#4ade80' };
  if (k === 'clear')
    return { p: clamp(cl ? 1 - Math.max(0, (cl.crowd || 0) - 0.3) / 0.7 : 1), l: '疏導人潮', col: '#60a5fa' };
  if (k === 'extg') return { p: clamp(cl ? 1 - cl.h : 1), l: '滅火器滅火', col: '#fb923c' };
  if (k === 'bsrch') return { p: clamp(q.wP || 0), l: '水面搜救', col: '#38bdf8' };
  if (k === 'throw') return { p: clamp(q.wP || 0), l: '拋繩救援', col: '#38bdf8' };
  if (k === 'trv') return { p: clamp(q.wP || 0), l: '架橫渡繩', col: '#fbbf24' };
  if (k === 'rtf')
    return q.rtfPh === 'treat'
      ? { p: clamp(q.rtfT || 0), l: 'RTF救護', col: '#60a5fa' }
      : { pulse: 1, l: 'RTF隨警', col: '#60a5fa' };
  if (k === 'beat') return { p: clamp(cl ? 1 - cl.h : 1), l: '撲打山火', col: '#fb923c' };
  if (k === 'brk') return { p: clamp((q.wk || 0) / (q.ty === 'resc' ? 15 : 25)), l: '開防火線', col: '#fbbf24' };
  if (k === 'dctrl')
    return q.dcd
      ? { pulse: 1, l: '門控守門', col: '#60a5fa' }
      : { p: clamp((q.wk || 0) / 3), l: '關門控煙', col: '#60a5fa' };
  if (k === 'force') return { p: clamp((q.wk || 0) / 6), l: '破壞門鎖', col: '#f59e0b' };
  if (k === 'deesc')
    return {
      p: clamp((q.wk || 0) / (q.psychNeed || 6.5)),
      l: B.psych && B.psych.doorLocked ? '隔門勸導' : '言語降階',
      col: '#38bdf8',
    };
  if (k === 'assess') return { p: clamp((q.wk || 0) / (q.psychNeed || 5.5)), l: '身體評估', col: '#a78bfa' };
  if (k === 'guide') return { p: clamp((q.wk || 0) / (q.psychNeed || 3.5)), l: '引導移動', col: '#34d399' };
  if (k === 'restrain') return { p: clamp((q.wk || 0) / (q.psychNeed || 6)), l: '強制約束', col: '#f97316' };
  return null;
}

// 戰術畫布繪製單一作業進度條或阻塞標籤
/**
 * @param {any[][]} [lbl] 這一幀已畫的文字框；有給就避開重疊（重疊時只畫進度條、不寫字）
 */
function tacDrawTaskBar(g, x, y, pr, T, lbl) {
  g.save();
  if (pr.wait) {
    const tx = (pr.hold ? '⏸ ' : '⏳ ') + pr.wait;
    g.font = '600 9px ' + FONT;
    const tw = g.measureText(tx).width + 8;
    g.fillStyle = pr.col === '#ef4444' ? 'rgba(127,29,29,.92)' : pr.hold ? 'rgba(30,58,138,.9)' : 'rgba(120,53,15,.92)';
    scRR(g, x - tw / 2, y - 1, tw, 13, 3);
    g.fill();
    g.strokeStyle = pr.col || '#f59e0b';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = '#f8fafc';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(tx, x, y + 5.5);
    g.restore();
    return;
  }
  const bw = 36,
    bh = 5,
    bx = x - bw / 2,
    by = y;
  g.fillStyle = 'rgba(10,12,16,.84)';
  g.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  if (pr.pulse) {
    const w2 = bw * 0.45,
      off = ((T * 28) % (bw + w2)) - w2;
    g.save();
    g.beginPath();
    g.rect(bx, by, bw, bh);
    g.clip();
    g.fillStyle = pr.col || '#34d399';
    g.fillRect(bx + off, by, w2, bh);
    g.restore();
  } else {
    g.fillStyle = pr.col || '#34d399';
    g.fillRect(bx, by, Math.max(2, bw * (pr.p || 0)), bh);
  }
  const lb = (pr.s || pr.l) + (pr.p !== undefined && !pr.pulse ? ' ' + Math.round(pr.p * 100) + '%' : '');
  g.font = '600 8.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  const lw = g.measureText(lb).width + 4;
  const box = [x - lw / 2, by + bh + 1, lw, 10];
  if (
    lbl &&
    lbl.some((r) => box[0] < r[0] + r[2] && box[0] + box[2] > r[0] && box[1] < r[1] + r[3] && box[1] + box[3] > r[1])
  ) {
    g.restore();
    return;
  }
  if (lbl) lbl.push(box);
  g.fillStyle = 'rgba(10,12,16,.76)';
  g.fillRect(box[0], box[1], lw, 10);
  g.fillStyle = pr.warn ? '#fca5a5' : 'rgba(241,245,249,.92)';
  g.fillText(lb, x, by + bh + 1.5);
  g.restore();
}

function tacDrawSquads(g, inc, B, G, TP, vf, t, T) {
  // 小組
  const fr = tacPR(t),
    slot = {};
  TAC.sqp = {};
  const LBL = (TAC.lblPre || []).slice(); // LBL：這一幀已畫的名牌框（避免屋外小組名牌疊在一起；含車名與畫面外標示）
  // 顯示位置平滑追隨目標位置（換位、換樓層時不瞬移），朝向依實際移動方向平滑轉動
  // RTF／精神急症高危現場：防彈裝備取在場車輛最高等級（與 tac-rtf.js 減傷計算一致）
  const hiRisk = !!(B.rtf || B.psych);
  let rtfArm = 0;
  if (hiRisk) {
    for (const q of B.sq) if (q.vcfg && q.vcfg.rtfArmor > rtfArm) rtfArm = q.vcfg.rtfArmor;
    if (typeof onScene === 'function')
      for (const u of onScene(inc))
        if (u.st === 'work' && u.vstats && u.vstats.rtfArmor > rtfArm) rtfArm = u.vstats.rtfArmor;
  }
  const armKind = rtfArm >= 0.7 ? 'plate' : rtfArm > 0 ? 'iiia' : '';
  const gsD = typeof hqGearStats === 'function' ? hqGearStats() : null;
  const now = performance.now(),
    fdt = Math.min(0.1, (now - (TAC.vt || now)) / 1000);
  TAC.vt = now;
  TAC.vis = TAC.vis || {};
  for (const q of B.sq) {
    if (q.ty === 'ladder') continue;
    const key = q.f < 0 ? 'out' + q.side : q.f + ',' + q.c,
      k = (slot[key] = (slot[key] || 0) + 1);
    const p0 = tacSqPos(B, G, q, k - 1);
    if (!p0) {
      delete TAC.vis[q.u];
      continue;
    }
    let v = TAC.vis[q.u];
    if (!v || v.vf !== TAC.vf || Math.hypot(p0[0] - v.x, p0[1] - v.y) > t * (q.task === 'decon' ? 10 : 3))
      v = TAC.vis[q.u] = { x: p0[0], y: p0[1], a: -Math.PI / 2, sp: 0, vf: TAC.vf };
    const kk = 1 - Math.exp(-fdt * (TAC.spd >= 1 ? 14 : 9)),
      nx = v.x + (p0[0] - v.x) * kk,
      ny = v.y + (p0[1] - v.y) * kk,
      sp = fdt > 0 ? Math.hypot(nx - v.x, ny - v.y) / fdt : 0;
    if (sp > 6) {
      const ta = Math.atan2(ny - v.y, nx - v.x);
      let da = ta - v.a;
      while (da > Math.PI) da -= TAU;
      while (da < -Math.PI) da += TAU;
      v.a += da * Math.min(1, fdt * 10);
    }
    v.x = nx;
    v.y = ny;
    v.sp = v.sp + (sp - v.sp) * Math.min(1, fdt * 8);
    const p = [v.x, v.y];
    const n = Math.min(4, q.n),
      sel = TAC.sq === q.u || TAC.ms.indexOf(q.u) >= 0,
      moving = q.mt > 0 || q.wkS > 0 || v.sp > 6;
    TAC.sqp[q.u] = p;
    const tgt = q.f === q.tf && q.c === q.tc && q.f >= 0 ? G.ctr(q.c) : null;
    let a = moving ? v.a : q.f >= 0 ? v.a : -Math.PI / 2;
    const qun = tacUidN(q.u);
    // 精神急症：救護組在患者身旁作業時面向患者
    {
      const P = B.psych;
      if (P && !moving && P.pat && P.pat.f === q.f && P.pat.c === q.c && P.pat.vgx !== undefined)
        a = Math.atan2(G.by + P.pat.vgy * G.t - p[1], G.bx + P.pat.vgx * G.t - p[0]);
    }
    if (q.task === 'attack' && q.line && tgt) a = -Math.PI / 2 + Math.sin(T * 0.7 + qun) * 0.9;
    if (sel) {
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(p[0], p[1], fr * 3.2, 0, TAU);
      g.stroke();
    }
    if (q.down) {
      const pul = 0.5 + 0.5 * Math.sin(T * 8);
      g.fillStyle = 'rgba(226,86,79,' + (0.3 + 0.35 * pul).toFixed(2) + ')';
      g.beginPath();
      g.arc(p[0], p[1], fr * 4, 0, TAU);
      g.fill();
    }
    if (q.ty === 'robot') {
      g.save();
      g.translate(p[0], p[1]);
      g.rotate(a);
      g.fillStyle = '#6b7f96';
      scRR(g, -fr * 1.6, -fr * 1.1, fr * 3.2, fr * 2.2, 2);
      g.fill();
      g.fillStyle = '#222';
      g.fillRect(-fr * 1.6, -fr * 1.4, fr * 3.2, fr * 0.4);
      g.fillRect(-fr * 1.6, fr * 1, fr * 3.2, fr * 0.4);
      g.fillStyle = '#c9d3e0';
      g.fillRect(fr * 0.8, -fr * 0.25, fr * 1.4, fr * 0.5);
      g.restore();
    } else if (q.ty === 'boat') {
      g.save();
      g.translate(p[0], p[1]);
      g.rotate(a);
      g.fillStyle = 'rgba(186,230,253,.35)';
      g.beginPath();
      g.ellipse(-fr * 2.2, 0, fr * 1.4, fr * 0.8, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#ea580c';
      scRR(g, -fr * 2.4, -fr * 1.3, fr * 4.8, fr * 2.6, fr * 1.2);
      g.fill();
      g.strokeStyle = '#fef3c7';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#1e293b';
      scRR(g, -fr * 1.4, -fr * 0.7, fr * 2.6, fr * 1.4, fr * 0.4);
      g.fill();
      if (q.bCarry && q.bCarry.length) {
        g.fillStyle = '#fde047';
        g.beginPath();
        g.arc(fr * 0.4, 0, fr * 0.55, 0, TAU);
        g.fill();
      }
      g.restore();
    } else {
      const pr0 = tacTaskProg(inc, B, q),
        gear = typeof tacGearing === 'function' && tacGearing(B, q),
        isEms = q.ty === 'ems' || q.ty === 'med',
        isTc = !!q.tcert,
        role = isTc ? 'tcert' : q.ty === 'resc' ? 'rescue' : isEms ? 'ems' : 'fire',
        hazLv = isTc || q.sdb ? '' : q.ppe || '';
      for (let i = 0; i < n; i++) {
        // 救護分工：ALS 組由第一員（高級救護技術員）背心電監視器；鳳凰義消協勤時最後一員是義消，攜鏟式擔架
        const emsR =
          q.ty !== 'ems' ? '' : q.volEms && i === n - 1 ? 'vol' : (q.als || q.volEms) && i === 0 ? 'als' : '';
        // 停車整裝：消防／救助隊員在車側背氣瓶、戴面罩；救護人員剛下車即穿救護背心取救護包
        const gm = gear ? tacGearMember(B, q, i, n, fr, T) : null;
        if (gm && gm.hide) continue;
        if (gm) {
          if (!isEms && !isTc && gm.cyl) tacScbaProp(g, gm.cyl[0], gm.cyl[1], fr, gm.a);
          tacMan(g, gm.x, gm.y, fr, '#f3c43b', gm.a, {
            scba: !isEms && !isTc && !q.sdb && gm.scba,
            role,
            lead: i === 0 && !isEms && !isTc,
            rookie: !!q.rookie,
            hiRisk,
            armor: armKind,
            stab: !!(gsD && gsD.ems.stabVest),
            kit:
              !isEms || gm.pose === 'hands'
                ? undefined
                : gm.kit !== undefined
                  ? gm.kit
                  : emsR === 'vol'
                    ? 4
                    : emsR === 'als'
                      ? 1
                      : i % 4,
            emsR,
            act: gm.act,
            pose: gm.pose,
            t: T + i * 0.37 + qun * 0.11,
            haz: hazLv,
          });
          continue;
        }
        // 行進時成縱隊、步伐擺動；靜止時散開成小圈
        const gait = moving ? Math.sin(T * 11 + i * 1.7) : 0,
          sp2 = moving ? 1.9 : 1.5,
          lat = moving ? ((i % 2) - 0.5) * fr * 1.1 : Math.sin(i * 2.1 + qun) * fr * 1.3;
        const ox = Math.cos(a) * (-i * fr * sp2) + Math.cos(a + Math.PI / 2) * lat + Math.cos(a) * gait * fr * 0.15,
          oy = Math.sin(a) * (-i * fr * sp2) + Math.sin(a + Math.PI / 2) * lat + Math.sin(a) * gait * fr * 0.15;
        const act =
          q.down || q.carry || q.psychCarry
            ? ''
            : tacSqAct(pr0, i, moving) ||
              (!moving && i === 0 && (q.task === 'idle' || q.task === 'station') ? 'radio' : '');
        if (q.mil && typeof tacRtfOfficer === 'function') {
          g.save();
          g.translate(p[0] + ox, p[1] + oy);
          g.rotate(q.down ? a + Math.PI / 2 : a + gait * 0.18);
          tacRtfOfficer(g, q.milTier || 'infantry', fr, {
            step: gait,
            gun: null,
            hands: !!(q.carry || q.task === 'search' || q.task === 'clear'),
            lead: i === 0,
            radio: act === 'radio' ? T : 0,
            cbrn: typeof tacMilMask === 'function' && tacMilMask(B, q),
          });
          g.restore();
          continue;
        }
        tacMan(g, p[0] + ox, p[1] + oy, fr, '#f3c43b', q.down ? a + Math.PI / 2 : a + gait * 0.18, {
          scba: !isEms && !isTc && !q.sdb && (q.f >= 0 || q.task === 'rit' || act === 'mask'),
          step: gait,
          role,
          lead: i === 0 && !isEms && !isTc,
          rookie: !!q.rookie,
          hiRisk,
          armor: armKind,
          stab: !!(gsD && gsD.ems.stabVest),
          kit: !isEms ? undefined : emsR === 'vol' ? 4 : emsR === 'als' ? 1 : i % 4,
          emsR,
          act,
          t: T + i * 0.37 + qun * 0.11,
          pose:
            q.carry || q.psychCarry
              ? 'carry'
              : !moving && (q.task === 'deesc' || q.task === 'assess' || q.task === 'restrain')
                ? q.task
                : '',
          haz: hazLv,
          down: !!q.down,
        });
      }
      // 特搜搜救犬：瓦礫／倒塌／山搜現場隨領犬員，生命探測時鬆繩嗅聞、鎖定氣味趴下吠叫
      if (typeof tacK9SarOn === 'function' && tacK9SarOn(B, q)) {
        const srch = q.task === 'locate' || (!!B.sar && q.task === 'search');
        const d = tacK9SarPos(p, a, srch ? tgt : null, fr, T, srch ? (pr0 ? pr0.p || 0 : 0) : null, moving, qun);
        if (!d.off)
          tacK9Leash(
            g,
            p[0] + Math.cos(a - Math.PI / 2) * fr * 0.6,
            p[1] + Math.sin(a - Math.PI / 2) * fr * 0.6,
            d.x,
            d.y,
            fr,
          );
        g.save();
        g.translate(d.x, d.y);
        g.rotate(d.a);
        tacK9Dog(g, fr, { kind: 'sar', pose: d.pose, step: d.step || 0, t: T + qun, bark: d.bark });
        g.restore();
      }
    }
    if (q.task === 'sky' && q.line && q.pf > 0 && q.lf === vf) {
      const tp2 = TAC.tp && TAC.tp[q.u],
        c2 = G.ctr(q.lc);
      if (tp2) {
        const fm = !!q.foam;
        if (fm) tacFoamPad(g, c2[0], c2[1], G.t * 0.22, T, q.u);
        for (let k = 0; k < 12; k++) {
          const ph = (T * (fm ? 1.7 : 2.8) + k / 12) % 1,
            sp = ((k % 3) - 1) * 0.1;
          const ex = tp2[0] + (c2[0] - tp2[0]) * ph,
            ey = tp2[1] + (c2[1] - tp2[1]) * ph - Math.sin(ph * Math.PI) * (fm ? 14 : 22);
          tacJetDot(g, ex + sp * 24, ey, fm ? 3.5 + ph * 5 : 2.5 + ph * 7, fm, k, ph);
        }
      }
    }
    if (q.task === 'trans' && q.line && q.pf > 0 && q.lf === vf && q.side === q.ws) {
      const c2 = G.ctr(q.lc);
      if (q.tHold) {
        const w = tacWinPt(G, q.lc, q.ws);
        g.save();
        g.strokeStyle = 'rgba(125,179,232,.55)';
        g.lineWidth = 1.4;
        g.setLineDash([4, 4]);
        g.beginPath();
        g.moveTo(p[0], p[1]);
        g.lineTo(w[0], w[1]);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = 'rgba(16,22,30,.82)';
        const lb = '警戒・' + (q.tWhy || '待射');
        g.font = '600 9px ' + FONT;
        const tw = g.measureText(lb).width + 8;
        const mx = (p[0] + w[0]) / 2,
          my = (p[1] + w[1]) / 2 - 8;
        g.fillRect(mx - tw / 2, my - 6, tw, 13);
        g.fillStyle = '#9ecbf2';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(lb, mx, my + 0.5);
        g.restore();
      } else {
        const fm = !!q.foam;
        if (fm) tacFoamPad(g, c2[0], c2[1], G.t * 0.2, T, q.u);
        for (let k = 0; k < 8; k++) {
          const ph = (T * (fm ? 1.5 : 2.4) + k / 8) % 1,
            sp = ((k % 3) - 1) * 0.12;
          const ex = p[0] + (c2[0] - p[0]) * ph,
            ey = p[1] + (c2[1] - p[1]) * ph - Math.sin(ph * Math.PI) * (fm ? 7 : 12);
          tacJetDot(g, ex + sp * 20, ey, fm ? 3 + ph * 4 : 2 + ph * 6, fm, k, ph);
        }
      }
    }
    // 統一作業進度條／阻塞警示（取代零星進度條，涵蓋所有非移動作業）
    if (q.mk && tacIn(q) && !q.down) {
      g.strokeStyle = 'rgba(125,211,232,.75)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(p[0], p[1], fr * 1.9, 0, TAU);
      g.stroke();
    }
    if (q.task === 'attack' && q.line && q.pf > 0 && !q.burst && tgt && !q.down) {
      // 水線：細長水柱、末端散開；泡沫線：較短、較慢的乳白團塊，前方堆出泡沫毯
      const fm = !!q.foam,
        rch = t * (fm ? 0.3 : 0.4) * Math.max(0.25, q.pf);
      if (fm) tacFoamPad(g, p[0] + Math.cos(a) * (fr * 2 + rch), p[1] + Math.sin(a) * (fr * 2 + rch), fr * 1.4, T, q.u);
      else {
        // 水柱主幹（實心細線，壓力越高越長）
        g.strokeStyle = 'rgba(186,220,250,.55)';
        g.lineWidth = Math.max(1, fr * 0.28);
        g.beginPath();
        g.moveTo(p[0] + Math.cos(a) * fr * 1.6, p[1] + Math.sin(a) * fr * 1.6);
        g.lineTo(p[0] + Math.cos(a) * (fr * 2 + rch * 0.7), p[1] + Math.sin(a) * (fr * 2 + rch * 0.7));
        g.stroke();
      }
      for (let k = 0; k < (fm ? 6 : 8); k++) {
        const ph = (T * (fm ? 1.3 : 2.4) + k / (fm ? 6 : 8)) % 1,
          sp = ((k % 3) - 1) * (fm ? 0.18 : 0.25) * ph;
        tacJetDot(
          g,
          p[0] + Math.cos(a + sp) * (fr * 2 + ph * rch),
          p[1] + Math.sin(a + sp) * (fr * 2 + ph * rch),
          fm ? fr * (0.55 + ph * 0.5) : fr * (0.22 + ph * 0.75),
          fm,
          k,
          ph,
        );
      }
    }
    if (q.carry && q.escort) {
      const cnt = Math.min(2, q.carry);
      for (let ci = 0; ci < cnt; ci++) {
        const gait = moving ? Math.sin(T * 11 + ci * 2.3 + 1.4) : 0;
        const back = (1.55 + ci * 1.45) * fr,
          lat = (ci === 0 ? 1.25 : -1.25) * fr;
        const cx = p[0] - Math.cos(a) * back + Math.cos(a + Math.PI / 2) * lat,
          cy = p[1] - Math.sin(a) * back + Math.sin(a + Math.PI / 2) * lat;
        if (q.buddyMask) {
          // 共生面罩高壓呼吸管：從消防員氣瓶連接至民眾面罩
          const sx = p[0] - Math.cos(a) * fr * 0.45,
            sy = p[1] - Math.sin(a) * fr * 0.45,
            tx = cx + Math.cos(a) * fr * 0.52,
            ty = cy + Math.sin(a) * fr * 0.52;
          const mx = (sx + tx) / 2 + Math.cos(a + Math.PI / 2) * fr * 0.45,
            my = (sy + ty) / 2 + Math.sin(a + Math.PI / 2) * fr * 0.45;
          g.strokeStyle = 'rgba(56,189,248,.92)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(sx, sy);
          g.quadraticCurveTo(mx, my, tx, ty);
          g.stroke();
        }
        tacVicDraw(g, cx, cy, fr, a + gait * 0.15, {
          pose: 'stand',
          walk: gait,
          buddyMask: !!q.buddyMask,
          seed: tacUidN(q.u) + ci + 5,
          T,
        });
      }
    } else if (q.carry) {
      tacVicDraw(g, p[0] - Math.cos(a) * fr * 1.9, p[1] - Math.sin(a) * fr * 1.9, tacVicSc(t), a, {
        pose: 'carry',
        seed: tacUidN(q.u) || 1,
        T,
      });
    }
    if (q.carryGas) {
      tacGasCylDraw(
        g,
        p[0] + Math.cos(a + Math.PI / 2) * fr * 1.8,
        p[1] + Math.sin(a + Math.PI / 2) * fr * 1.8,
        0.7,
        'carry',
        T,
      );
    }
    const pr = tacTaskProg(inc, B, q);
    if (pr) tacDrawTaskBar(g, p[0], p[1] + fr * 2.2, pr, T, sel ? undefined : LBL);
    g.font = '10px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    const dcTag = q.task === 'decon' ? (q.dqw ? '⏳排隊除污 ' : '🚿除污中 ') : '';
    const escTag = q.escort && q.carry ? (q.escWait ? '🔥避熱待援 ' : q.buddyMask ? '🫧共生面罩 ' : '🚶引導民眾 ') : '';
    const lt =
        (q.down ? 'MAYDAY ' : '') +
        (q.rtfLock ? 'RTF🔒 ' : '') +
        escTag +
        (q.carryGas ? '🛢️搬瓦斯 ' : '') +
        dcTag +
        (q.task === 'rit' || q.task === 'ritgo' ? 'RIT ' : '') +
        q.cs +
        (q.line && q.f >= 0 ? ' ' + Math.round(q.pf * 100) + '%' : ''),
      lw = g.measureText(lt).width;
    let lx = p[0] - fr * 2,
      ly = p[1] - fr * 3,
      shown = true;
    const hitL = (y) => LBL.some((r) => lx < r[0] + r[2] && lx + lw > r[0] && y - 11 < r[1] + r[3] && y > r[1]);
    if (hitL(ly) && !sel && !q.down && q.task !== 'decon' && !q.escort) {
      if (!hitL(ly - 11)) ly -= 11;
      else if (!hitL(ly + fr * 6 + 11)) ly += fr * 6 + 11;
      else shown = q.f >= 0;
    } // 屋外擠在一起時往上下讓位，仍重疊就不寫名字（選取、倒地、除污或引導民眾時一定顯示）
    if (shown) {
      LBL.push([lx, ly - 11, lw, 11]);
      g.fillStyle = q.down
        ? '#ff5a4a'
        : q.escort && q.escWait
          ? '#fca5a5'
          : q.escort && q.buddyMask
            ? '#7dd3fc'
            : q.escort
              ? '#86efac'
              : q.rtfLock
                ? '#93c5fd'
                : q.task === 'decon'
                  ? '#7dd3fc'
                  : sel
                    ? '#e9a13b'
                    : 'rgba(236,234,227,.9)';
      g.fillText(lt, lx, ly);
      if (
        q.ty !== 'robot' &&
        q.ty !== 'boat' &&
        q.ty !== 'ems' &&
        (tacAcc(B) || (q.vcfg && q.vcfg.scbaTele) || (typeof hqGearStats === 'function' && hqGearStats().fire.telePass))
      ) {
        g.fillStyle = 'rgba(0,0,0,.6)';
        g.fillRect(lx, ly + 1, 26, 3);
        g.fillStyle =
          tacIn(q) && !q.mk && !B.wild ? '#7a7870' : q.air < 0.25 ? '#e2564f' : q.air < 0.5 ? '#e9a13b' : '#5dcaa5';
        g.fillRect(lx, ly + 1, 26 * q.air, 3);
      }
    }
    TAC.hits.unshift({ t: 'sq', id: q.u, x: p[0] - fr * 3.5, y: p[1] - fr * 4, w: fr * 7, h: fr * 7 });
  }
  // 對話泡泡：入室小組喊話（約 3 秒）
  {
    const now = performance.now(),
      BB = [];
    for (const q of B.sq) {
      if (!q.say || now - q.say.t > 3000) continue;
      const p = TAC.sqp[q.u];
      if (!p || (tacIn(q) ? q.f !== vf : vf !== B.bf && !B.out)) continue;
      g.font = '600 11px ' + FONT;
      const w = g.measureText(q.say.s).width + 12,
        bx = p[0] - w / 2;
      let by = p[1] - fr * 4 - 24;
      while (BB.some((r) => bx < r[0] + r[2] && bx + w > r[0] && by < r[1] + 20 && by + 20 > r[1])) by -= 22;
      BB.push([bx, by, w]); // 泡泡重疊就往上疊
      const a = Math.min(1, (3000 - (now - q.say.t)) / 400);
      g.globalAlpha = a;
      g.fillStyle = 'rgba(250,248,240,.95)';
      scRR(g, bx, by, w, 18, 6);
      g.fill();
      g.beginPath();
      g.moveTo(p[0] - 4, by + 18);
      g.lineTo(p[0] + 4, by + 18);
      g.lineTo(p[0], by + 24);
      g.fill();
      g.fillStyle = '#1a1a18';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(q.say.s, p[0], by + 9.5);
      g.globalAlpha = 1;
    }
  }
  // 雲梯組、幫浦組、救生艇與救護組也可以點車輛選取
  for (const q of B.sq) {
    const p = TP[q.u];
    if (p && (q.ty === 'ladder' || q.ty === 'pump' || q.ty === 'boat' || q.ty === 'ems'))
      TAC.hits.push({ t: 'sq', id: q.u, x: p[0] - 14, y: p[1] - 14, w: 28, h: 28 });
    if (p && (q.ty === 'ladder' || q.ty === 'pump' || q.ty === 'boat' || q.ty === 'ems') && !TAC.sqp[q.u])
      TAC.sqp[q.u] = p;
    if (p && (TAC.sq === q.u || TAC.ms.indexOf(q.u) >= 0)) {
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 2;
      g.strokeRect(p[0] - 28, p[1] - 14, 56, 28);
    }
  }
}

function tacDrawFloorSidebar(g, B, G, vf, T) {
  if (!G.sw || G.sw <= 0) return;
  const slim = G.sw < 90;
  // 樓層概況：桌面為完整側欄，手機窄螢幕縮為精簡 44px 樓層條，不遮蔽平面圖
  const railW = G.sx + G.sw + (slim ? 4 : 10);
  g.fillStyle = '#161615';
  g.fillRect(0, 0, railW, tH);
  if (slim) {
    g.strokeStyle = 'rgba(255,255,255,.08)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(railW - 0.5, 0);
    g.lineTo(railW - 0.5, tH);
    g.stroke();
  }
  g.fillStyle = '#9d9a92';
  g.font = (slim ? '10px ' : '11px ') + FONT;
  g.textAlign = slim ? 'center' : 'left';
  g.textBaseline = 'top';
  g.fillText(slim ? '樓層' : '樓層概況', slim ? G.sx + G.sw / 2 : G.sx, slim ? 5 : 8);
  const ry = G.fy(B.F),
    rh = G.sh - 3;
  if (!B.out) {
    let rmh = 0,
      rms = 0,
      rfTag = '';
    if (B.rfCells)
      for (const x of B.rfCells) {
        rmh = Math.max(rmh, x.h);
        rms = Math.max(rms, x.s);
        if (x.h > 0.04 && !rfTag) rfTag = x.rfKind === 'solar' ? '光電火' : x.rfKind === 'ac' ? '空調火' : '屋頂火';
      }
    const rns = B.sq.filter((q) => q.f === B.F).length;
    g.fillStyle = B.roof ? '#2a2d33' : '#24211d';
    g.fillRect(G.sx, ry, G.sw, rh);
    if (rms > 0.05) {
      g.fillStyle = 'rgba(90,92,98,' + (rms * 0.55).toFixed(2) + ')';
      g.fillRect(G.sx, ry, G.sw, rh);
    }
    if (rmh > 0.05) {
      g.fillStyle = 'rgba(255,' + ((120 - rmh * 70) | 0) + ',40,' + (0.35 + rmh * 0.6).toFixed(2) + ')';
      g.fillRect(G.sx, ry + rh - 4, G.sw * Math.min(1, rmh * 1.2), 4);
    }
    if (vf >= B.F) {
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 2;
      g.strokeRect(G.sx - 1, ry - 1, G.sw + 2, rh + 2);
    }
    g.fillStyle = rmh > 0.05 ? '#ff8a6a' : '#eceae3';
    g.font = (slim ? '600 10.5px ' : '600 11px ') + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const rty = slim && rh >= 26 ? ry + 9 : ry + rh / 2;
    g.fillText('RF', G.sx + (slim ? 3 : 4), rty);
    if (rns) {
      g.fillStyle = '#f3c43b';
      g.textAlign = 'right';
      g.font = (slim ? '600 9.5px ' : '600 11px ') + FONT;
      g.fillText(slim ? '●' + rns : '●' + rns + ' 組', G.sx + G.sw - (slim ? 2 : 4), rty);
    }
    if (slim) {
      if (rh >= 26) {
        const badges = [];
        if (rmh > 0.05 || (B.rf && B.rf.h > 0)) badges.push(['火', '#ff8a5a']);
        if (B.roofV) badges.push(['人', '#e9a13b']);
        if (B.roof) badges.push(['排', '#5dcaa5']);
        if (badges.length) {
          g.font = '600 9px ' + FONT;
          g.textAlign = 'left';
          let bx0 = G.sx + 3;
          for (const [bt, bc] of badges) {
            if (bx0 > G.sx + G.sw - 9) break;
            g.fillStyle = bc;
            g.fillText(bt, bx0, ry + rh - 9);
            bx0 += 12;
          }
        }
      }
      TAC.hits.push({ t: 'flr', f: B.F, x: 0, y: ry, w: railW, h: rh });
    } else {
      g.textAlign = 'left';
      g.font = '10px ' + FONT;
      g.fillStyle = rmh > 0.05 || (B.roofV && (T * 2) % 1 < 0.6) ? '#ff8a6a' : '#9d9a92';
      g.fillText(
        (rfTag ? rfTag + ' ' : B.rf && B.rf.h > 0 ? '光電火 ' : '') +
          (B.roof ? '排煙開 ' : '') +
          (B.roofV ? (B.roofS ? '避難 ' + B.roofV : '通報有人') : ''),
        G.sx + 26,
        ry + rh / 2,
      );
      TAC.hits.push({ t: 'flr', f: B.F, x: G.sx, y: ry, w: G.sw, h: rh });
    }
  }
  const smk = (v) => (v > 0.7 ? '濃煙' : v > 0.4 ? '中煙' : v > 0.15 ? '薄煙' : '');
  for (let f = 0; f < B.F; f++) {
    const y = G.fy(f),
      h = G.sh - 3;
    let mh = 0,
      ms = 0,
      vic = 0,
      un = 0,
      emb = 0,
      tmax = 25;
    for (let c = 0; c < B.W; c++) {
      const x = tacCel(B, f, c);
      mh = Math.max(mh, x.h);
      ms = Math.max(ms, x.s);
      if (x.srch >= 1) vic += x.vic;
      if (x.ty === 'room' && x.sl < 1) un++;
      if (x.emb) emb++;
      tmax = Math.max(tmax, tacParam(B, x).temp);
    }
    g.fillStyle = f < B.bf ? '#1d1c1a' : '#24211d';
    g.fillRect(G.sx, y, G.sw, h);
    if (ms > 0.05) {
      g.fillStyle = 'rgba(90,92,98,' + (ms * 0.6).toFixed(2) + ')';
      g.fillRect(G.sx, y, G.sw, h);
    }
    if (mh > 0.05) {
      g.fillStyle = 'rgba(255,' + ((120 - mh * 70) | 0) + ',40,' + (0.35 + mh * 0.6).toFixed(2) + ')';
      g.fillRect(G.sx, y + h - 4, G.sw * Math.min(1, mh * 1.2), 4);
    }
    if (f === vf) {
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 2;
      g.strokeRect(G.sx - 1, y - 1, G.sw + 2, h + 2);
    }
    if (f === B.bf && B.bf) {
      g.strokeStyle = '#5dcaa5';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(G.sx - 2, y + h + 1.5);
      g.lineTo(G.sx + G.sw + 2, y + h + 1.5);
      g.stroke();
    }
    const ns = B.sq.filter((q) => q.f === f).length,
      dn = B.sq.some((q) => q.f === f && q.down);
    const hasHint =
      (f === B.hint && B.cells.some((x) => x.f === f && (x.vic || x.hid) && x.srch < 1)) ||
      B.cells.some((x) => x.f === f && x.rep && x.srch < 1);
    const hasLad = !!(B.ladders && B.ladders.some((l) => l.ready && l.f === f));
    const hasCz = !!(B.cz && B.cz.has(f));

    if (slim) {
      const twoRow = h >= 26;
      const ty = twoRow ? y + 9 : y + h / 2;
      g.fillStyle = f === B.of && !B.hoax ? (tacNoFire(B) ? '#7db3e8' : '#ff8a6a') : '#eceae3';
      g.font = '600 10.5px ' + FONT;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(tacFlr(B, f), G.sx + 3, ty);
      if (ns) {
        g.fillStyle = dn && (T * 3) % 1 < 0.5 ? '#ff5a4a' : '#f3c43b';
        g.font = '600 9.5px ' + FONT;
        g.textAlign = 'right';
        g.fillText((dn ? '!' : '●') + ns, G.sx + G.sw - 2, ty);
      }
      if (twoRow) {
        const dots = [];
        if (hasCz) dots.push(['坍', '#ff5a4a']);
        if (mh > 0.05) dots.push(['火', '#ff8a5a']);
        else if (emb) dots.push(['燼', '#f08a3c']);
        if (vic) dots.push(['困', '#ff6a5a']);
        else if (hasHint) dots.push(['人', '#e9a13b']);
        if (hasLad) dots.push(['梯', '#5dcaa5']);
        if (dots.length) {
          g.font = '600 9px ' + FONT;
          g.textAlign = 'left';
          let dx = G.sx + 3;
          for (const [dt, dc] of dots) {
            if (dx > G.sx + G.sw - 9) break;
            g.fillStyle = dc;
            g.fillText(dt, dx, y + h - 9);
            dx += 12;
          }
        }
      }
      TAC.hits.push({ t: 'flr', f, x: 0, y, w: railW, h });
      continue;
    }

    const big = h >= 30,
      ty = big ? y + 11 : y + h / 2;
    g.fillStyle = f === B.of && !B.hoax ? (tacNoFire(B) ? '#7db3e8' : '#ff8a6a') : '#eceae3';
    g.font = '600 11px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(tacFlr(B, f), G.sx + 4, ty);
    if (ns) {
      g.fillStyle = dn && (T * 3) % 1 < 0.5 ? '#ff5a4a' : '#f3c43b';
      g.textAlign = 'right';
      g.fillText((dn ? 'MAYDAY ' : '') + '●' + ns + ' 組', G.sx + G.sw - 4, ty);
    }
    // 摘要：火勢與溫度、煙、受困、未搜索、餘燼
    const parts = [];
    if (mh > 0.05) parts.push(['火 ' + tmax + '°C', '#ff8a5a']);
    else if (ms > 0.15) parts.push([smk(ms), '#b5b2aa']);
    if (vic) parts.push(['受困 ' + vic, '#ff6a5a']);
    else if (f === B.hint && B.cells.some((x) => x.f === f && (x.vic || x.hid) && x.srch < 1))
      parts.push(['通報有人', '#e9a13b']);
    if (B.cells.some((x) => x.f === f && x.rep && x.srch < 1)) parts.push(['民眾指稱', '#e9a13b']);
    if (hasLad) parts.push(['🪜梯口', '#5dcaa5']);
    if (un && (mh > 0.05 || f === B.hint || ns)) parts.push(['未搜 ' + un, '#7db3e8']);
    if (emb) parts.push(['餘燼 ' + emb, '#f08a3c']);
    if (hasCz) parts.unshift(['坍塌', '#ff5a4a']);
    g.font = '10px ' + FONT;
    g.textAlign = 'left';
    let px = big ? G.sx + 4 : G.sx + 30;
    const py = big ? y + h - 12 : y + h / 2;
    for (const pr of parts) {
      const w = g.measureText(pr[0]).width;
      if (px + w > G.sx + G.sw - (big ? 2 : 44)) break;
      g.fillStyle = pr[1];
      g.fillText(pr[0], px, py);
      px += w + 6;
    }
    TAC.hits.push({ t: 'flr', f, x: G.sx, y, w: G.sw, h });
  }
}

function tacDrawHoverCard(g, inc, B, G, L, vf) {
  // 空間參數提示框（滑鼠停留或左鍵釘選查看的空間，支援 RF 屋頂分區）
  const hv = TAC.pin && TAC.pin.f === vf ? TAC.pin : TAC.hov;
  if (hv && (vf < B.F || (vf === B.F && B.rfCells))) {
    const h0 =
      TAC.pin && TAC.pin.f === vf
        ? { f: TAC.pin.f, c: TAC.pin.c }
        : TAC.hits.find((h) => h.t === 'cell' && hv.x >= h.x && hv.x <= h.x + h.w && hv.y >= h.y && hv.y <= h.y + h.h);
    if (h0) {
      if (TAC.pin && TAC.pin.f === vf) {
        const pr = G.r(h0.c);
        g.strokeStyle = 'rgba(125,179,232,.9)';
        g.lineWidth = 2;
        g.strokeRect(pr[0] + 2, pr[1] + 2, pr[2] - 4, pr[3] - 4);
      }
      const x = tacCel(B, h0.f, h0.c),
        P = tacParam(B, x),
        n = L.N[h0.c],
        nf = tacNoFire(B),
        oa = tacOpenAir(B, x),
        isRf = h0.f === B.F;
      const nm0 = tacNm(B, h0.f, h0.c),
        kn = !isRf && n.ty === 'room' ? TAC_RK[tacK(B, h0.f, h0.c)].n : '';
      const rows = [[nm0 + (kn && !nm0.includes(kn) ? '　' + kn : ''), '#eceae3']];
      if (isRf) {
        rows.push([
          '火勢強度　' + Math.round((x.h || 0) * 100) + '% · 煙量 ' + Math.round((x.s || 0) * 100) + '%',
          x.h > 0.3 ? '#ff6a5a' : x.h > 0.02 ? '#e9a13b' : '#9d9a92',
        ]);
        if (x.rfKind === 'solar')
          rows.push([
            inc.pow >= 2
              ? '✓ 太陽能光電板：電力公司已斷電，可正常射水'
              : '⚡ 帶電限制：未斷電水柱受限（0.28×），建議斷電或滅火器',
            inc.pow >= 2 ? '#5dcaa5' : '#fbbf24',
          ]);
        else if (x.rfKind === 'ac') rows.push(['空調機組：可燃機電負載，燃燒會產生濃煙並波及鄰區', '#e9a13b']);
        else if (x.rfKind === 'tank') rows.push(['蓄水塔區：不燃物理遮蔽，阻擋屋頂橫向延燒（繞行稍慢）', '#7db3e8']);
        else if (x.rfKind === 'stair')
          rows.push([
            '屋頂排煙口：' + (B.roof ? '已開啟排煙' : '未開啟（登頂即可開啟）'),
            B.roof ? '#5dcaa5' : '#9d9a92',
          ]);
        else rows.push(['屋頂空地：露天開放空間，可作為登頂集結或避難區', '#9d9a92']);
        if (x.emb) rows.push(['餘燼未處理（須殘火處理）', '#ff8a5a']);
      } else {
        if (!nf) {
          rows.push(
            [
              '溫度　煙層 ' + P.temp + ' °C · 腰部 ' + P.tlow + ' °C',
              P.temp > 500 ? '#ff6a5a' : P.temp > 150 ? '#e9a13b' : '#9d9a92',
            ],
            ['能見度　' + P.vis + ' m', P.vis < 1 ? '#ff6a5a' : P.vis < 5 ? '#e9a13b' : '#9d9a92'],
            ['燃燒面積　' + P.burn + ' / ' + P.area + ' ㎡', P.burn ? '#ff8a5a' : '#9d9a92'],
            ['含氧量　' + P.o2 + ' %', P.o2 < 14 ? '#ff6a5a' : P.o2 < 18 ? '#e9a13b' : '#9d9a92'],
            [
              '煙層下緣　約 ' + tacLayM(x) + ' m' + (tacLayV(x) < 0.45 ? '（低姿）' : ''),
              tacLayV(x) < 0.25 ? '#ff6a5a' : tacLayV(x) < 0.45 ? '#e9a13b' : '#9d9a92',
            ],
          );
          if (oa)
            rows.splice(rows.length - 1, 1, [
              '露天：煙順' + (B.wind ? B.wind.nm.slice(0, B.wind.nm.indexOf('風') + 1) : '風') + '往下風處飄散',
              '#9d9a92',
            ]);
          else {
            const ws = tacWinSt(B, x, n);
            rows.push(['對外窗戶　' + ws[0], ws[1]]);
          }
        } else {
          if ((B.sc && B.sc.k === 'pit') || P.o2 < 19.5)
            rows.push(['含氧量　' + P.o2 + ' %', P.o2 < 14 ? '#ff6a5a' : P.o2 < 18 ? '#e9a13b' : '#9d9a92']);
          if (!oa && (B.chem || (B.sc && /^(gas|co|ledge|chem|lab)$/.test(B.sc.k)))) {
            const ws = tacWinSt(B, x, n);
            rows.push(['對外窗戶　' + ws[0], ws[1]]);
          }
        }
        const bs = typeof tacRoomBarSummary === 'function' ? tacRoomBarSummary(B, h0.f, h0.c) : null;
        if (bs) {
          if (bs.hasProt) rows.push(['鐵窗　突出式外推鐵籠（禁止架梯，極度危險）', '#ff6a5a']);
          if (bs.hasFlat) rows.push(['鐵窗　一般平面鐵窗（架設雙節梯／雲梯時自動剪除）', '#f59e0b']);
          if (bs.hasCut && !bs.hasFlat) rows.push(['鐵窗　已剪除（窗口可出入）', '#5dcaa5']);
        }
        const lads = typeof tacLadderAt === 'function' ? tacLadderAt(B, h0.f, h0.c) : [];
        if (lads.length) {
          const openL = typeof tacLadderOpenAt === 'function' ? tacLadderOpenAt(B, h0.f, h0.c).length > 0 : true;
          rows.push([
            '固定出入口　' +
              lads.map((l) => (l.kind === 'aerial' ? '直線雲梯' : '雙節梯')).join('／') +
              (openL ? '（各組皆可進出・機器人禁行）' : '（剪除鐵窗中）'),
            openL ? '#5dcaa5' : '#f59e0b',
          ]);
        }
        const visCivs = (B.civs || []).filter(
          (v) => v.f === h0.f && v.c === h0.c && v.state !== 'rescued' && v.state !== 'dead' && (v.atWin || v.revealed),
        );
        if (visCivs.length)
          rows.push([
            '待救民眾　' +
              visCivs.length +
              ' 名（' +
              (visCivs.some((v) => v.atWin) ? '臨窗呼救・關門待救' : '關門待救') +
              '）',
            '#fbbf24',
          ]);
        {
          let dn = 0;
          for (const o of tacNb(B, h0.f, h0.c)) {
            if (tacOpn(B, h0.c, o, h0.f)) continue;
            const dt2 = tacDoorTxt(B, h0.f, h0.c, o);
            if (!dt2) continue;
            if (++dn > 5) break;
            rows.push(['往' + tacNm(B, h0.f, o) + '：' + dt2[0], dt2[1]]);
          }
        }
        for (const rr of tacWallRows(B, x)) rows.push(rr);
        if (!nf && ((x.char || 0) >= 0.15 || (x.soot || 0) >= 0.35)) {
          const ch = x.char || 0,
            st = x.soot || 0;
          const lb =
            ch >= 0.75
              ? '重度焦炭 ' + Math.round(ch * 100) + '%'
              : ch >= 0.35
                ? '中度炭化 ' + Math.round(ch * 100) + '%'
                : ch >= 0.15
                  ? '輕度燒灼 ' + Math.round(ch * 100) + '%'
                  : '煙燻痕跡 ' + Math.round(st * 100) + '%';
          rows.push([
            '火場痕跡　' + lb + ((x.wmark || 0) > 0.35 ? '（射水濕潤）' : ''),
            ch >= 0.6 ? '#c99a78' : '#9d9a92',
          ]);
        }
        if (!nf && B.fp && B.fp.hotNodes && B.fp.hotNodes.has(h0.f * B.W + h0.c))
          rows.push(['⚠ 通風路徑（Flow Path）：熱煙正被拉往排煙口', '#f08a3c']);
        if (x.gm) {
          const a = Math.round((S.t - x.gm.t) / 60);
          rows.push(['氣體偵測（' + (a ? a + ' 分鐘前' : '剛剛') + '）', '#7db3e8']);
          for (const gk of TAC_GAS)
            rows.push(['　' + gk[1] + '　' + x.gm[gk[0]] + ' ' + gk[2], tacGasCol(gk[0], x.gm[gk[0]])]);
        }
        if (x.emb) rows.push(['餘燼未處理（可能復燃）', '#ff8a5a']);
        if (B.gasK && !B.gasX && !B.gasOut && h0.f === B.gasF && h0.c === B.gas) {
          const hot = x.h >= 0.25 || (x.gh || 0) >= 0.3 || (x.h >= 0.12 && !x.wet);
          rows.push([
            hot ? '🛢️ 桶裝瓦斯（過熱！須先射水降溫再搬離）' : '🛢️ 桶裝瓦斯（已降溫，可執行「搬離瓦斯桶」）',
            hot ? '#ff6a5a' : '#e9a13b',
          ]);
        }
        for (const rr of tacRescRows(B, x)) rows.push(rr);
        for (const rr of tacScRows(B, x)) rows.push(rr);
        if (n.ty === 'room') rows.push([x.sl >= 2 ? '已次級搜索' : x.sl === 1 ? '已初期搜索' : '未搜索', '#7db3e8']);
        if (!nf) {
          if (x.o2 < 13 && x.h > 0.35 && !x.v) rows.push(['⚠ 缺氧悶燒：開口可能爆燃', '#ff6a5a']);
          if (oa) {
            if (x.h > 0.5) rows.push(['⚠ 輻射熱強：下風處與鄰近區域易延燒、飛火', '#ff6a5a']);
          } else if (x.h > 0.7 && x.s > 0.6 && !x.fl && !x.vv) rows.push(['⚠ 閃燃前兆', '#ff6a5a']);
          else if (tacLayV(x) < 0.25 && (x.h > 0.55 || (x.gh || 0) > 0.6) && !x.fl)
            rows.push(['⚠ 煙層下降（滾燃風險）', '#ff6a5a']);
        }
      }
      const showBar = !oa && !nf && !isRf;
      const isMob = tW <= 680;
      g.font = (isMob ? '11px ' : '12px ') + FONT;
      const rowH = isMob ? 15 : 16;
      const rawW = Math.max(isMob ? 150 : 170, ...rows.map((r) => g.measureText(r[0]).width)) + 16 + (showBar ? 38 : 0),
        bw = Math.min(tW - 12, rawW),
        bh = Math.max(rows.length * rowH + 10, showBar ? 92 : 34);
      let bx = hv.x + 14,
        by = hv.y + 10;
      if (bx + bw > tW - 6) bx = hv.x - bw - 10;
      bx = Math.max(6, Math.min(tW - bw - 6, bx));
      if (by + bh > tH - 6) by = tH - bh - 6;
      by = Math.max(6, by);
      g.save();
      g.fillStyle = 'rgba(12,12,11,.94)';
      g.fillRect(bx, by, bw, bh);
      g.strokeStyle = 'rgba(255,255,255,.18)';
      g.lineWidth = 1;
      g.strokeRect(bx, by, bw, bh);
      g.beginPath();
      g.rect(bx + 1, by + 1, bw - 2, bh - 2);
      g.clip();
      g.font = (isMob ? '11px ' : '12px ') + FONT;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      rows.forEach((r, k) => {
        g.fillStyle = r[1];
        g.fillText(r[0], bx + 8, by + 6 + k * rowH);
      });
      if (showBar) tacLayBar(g, bx + bw - 30, by + 18, Math.min(bh - 26, 110), x);
      g.restore();
    }
  }
}
