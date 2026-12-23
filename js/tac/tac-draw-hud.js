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
    const need = tacDressT(q, q.ppeT);
    return { p: clamp((q.wk || 0) / Math.max(1, need)), l: '著裝中', col: '#a78bfa' };
  }
  if (!tacIn(q) && !tacReady(q)) {
    const fb = Math.max(
      1,
      (q.epa ? 0 : tacDressN(B, q)) + (q.off ? Math.min(8, (q.offD || 18) / (B.st.stage ? 18 : 12)) : 0),
    );
    const dur = Math.max(1, Number.isFinite(q.rdyDur) && q.rdyDur > 0 ? q.rdyDur : fb),
      p = clamp(1 - (q.rdy - S.t) / dur),
      st = tacDressStep(B, q, p * dur, dur);
    return st
      ? { p, l: st.l, s: st.s, step: st.i + '/' + st.n, a: 'dress', col: '#94a3b8' }
      : { p, l: '停車整裝', col: '#94a3b8' };
  }
  if (!tacIn(q) && tacKitNeed(q)) {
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
    const mt = hqGearStats().fire.maskTime;
    return { p: clamp(q.mkT / Math.max(1, mt)), l: '接肺力閥', col: '#38bdf8' };
  }
  if (q.knk > 0) return { p: clamp(q.knk / 2.2), l: '敲門確認', col: '#fbbf24' };
  if (q.frc > 0) {
    const lockE = q.f < 0 && q.ent && q.ent.lock ? q.ent : null;
    const gsM = hqGearStats();
    const spd =
      (q.vcfg ? (lockE ? q.vcfg.sawMult : q.vcfg.breakMult) : 1) *
      (q.ty === 'robot' && q.vcfg && q.vcfg.roboFront ? 1.35 : 1) *
      (gsM && q.ty === 'resc' ? gsM.rescue.workMult : 1);
    const need = (q.ty === 'resc' ? 4 : q.ty === 'robot' ? 6 : 9) / (q.usar ? 1.6 : 1) / Math.max(0.5, spd);
    return { p: clamp(q.frc / need), l: lockE && lockE.gate ? '剪鎖開門' : '破門中', col: '#f59e0b' };
  }
  if (q.dpK)
    return {
      p: clamp((q.dpT || 0) / Math.max(1, TAC_DP.cyc * 2)),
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
    const shM = (q.vcfg ? q.vcfg.shorMult || 1 : 1) * (q.ty === 'resc' ? hqGearStats().rescue.workMult : 1);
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
    const needB = tacWinBreakNeed(B, cl, 0);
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
    const rs = (q.vcfg ? q.vcfg.ritSpd || 1 : 1) * hqGearStats().fire.ritDragMult;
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
 * @param {boolean} [bare] 只畫進度條、不寫字
 */
function tacDrawTaskBar(g, x, y, pr, T, lbl, bare) {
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
  if (bare) {
    g.restore();
    return;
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
