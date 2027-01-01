// 架梯行動（雙節梯／直線雲梯自動剪除一般鐵窗並建立固定立體出入口、所有非機器人小組皆可進出）、智慧撤退與可行動民眾徒步引導（共生面罩可過濃煙但耗氣加快、禁入高溫區、傾向走無煙空間）
'use strict';
// ===== 1. 鐵窗系統（無／一般平面鐵窗／突出式鐵窗） =====
const tacWinKey = (f, c, side) => f + ':' + c + ':' + side;
function tacWinBarInit(inc, B) {
  B.winBars = {};
  B.ladders = [];
  if (B.out) return;
  const oldRes = KIND_SET.oldHouse.has(B.k || '');
  const pFlat = oldRes ? 0.3 : 0.1,
    pProt = oldRes ? 0.14 : 0.04;
  for (let f = B.bf; f < B.F; f++) {
    for (const n of B.L.N) {
      if (n.ty !== 'room' || !n.wins || !n.wins.length) continue;
      for (const w of n.wins) {
        const r = rng();
        if (r < pProt) B.winBars[tacWinKey(f, n.c, w)] = { type: 'protruding', cut: 0 };
        else if (r < pProt + pFlat) B.winBars[tacWinKey(f, n.c, w)] = { type: 'flat', cut: 0 };
      }
    }
  }
}
function tacWinBar(B, f, c, side) {
  return B && B.winBars ? B.winBars[tacWinKey(f, c, side)] || null : null;
}
function tacRoomBarSummary(B, f, c) {
  const n = B.L.N[c];
  if (!n || !n.wins || f < B.bf || f >= B.F) return null;
  let hasProt = false,
    hasFlat = false,
    hasCut = false;
  for (const w of n.wins) {
    const b = tacWinBar(B, f, c, w);
    if (!b) continue;
    if (b.type === 'protruding') hasProt = true;
    else if (b.type === 'flat') {
      if (b.cut) hasCut = true;
      else hasFlat = true;
    }
  }
  return { hasProt, hasFlat, hasCut };
}
// ===== 2. 架梯固定出入口（雙節梯 1F~3F、直線雲梯至可達樓層；遇一般鐵窗自動剪除；建立後所有非機器人小組皆可進出） =====
function tacLadderAt(B, f, c) {
  return ((B && B.ladders) || []).filter((l) => l.ready && l.f === f && l.c === c);
}
function tacLadderOpenAt(B, f, c) {
  return tacLadderAt(B, f, c).filter((l) => {
    const b = tacWinBar(B, f, c, l.side);
    return !b || b.type === 'none' || b.cut;
  });
}
function tacClearAerialBy(B, uid) {
  if (!B || !B.ladders) return;
  const removed = B.ladders.filter((l) => l.kind === 'aerial' && l.u === uid);
  if (!removed.length) return;
  B.ladders = B.ladders.filter((l) => !(l.kind === 'aerial' && l.u === uid));
  B._pv = -1;
  // 雲梯收回時，清除其他小組指向該雲梯的待進入／已進入出入口快取，改由其他出入口進出
  for (const s of B.sq || []) {
    if (s.ent && s.ent.isLad && s.ent.kind === 'aerial' && s.ent.u === uid) s.ent = null;
    if (s.inEnt && s.inEnt.isLad && s.inEnt.kind === 'aerial' && s.inEnt.u === uid) s.inEnt = null;
  }
}
// 挑選適合架梯的窗戶方向（排除突出式鐵窗；優先尚無梯且無待剪鐵窗的窗口，再選一般鐵窗）
function tacPickLadSide(B, q, f, c, isAerial) {
  const n = B.L.N[c];
  if (!n || !n.wins || !n.wins.length) return { why: '此空間沒有對外窗，無法架梯' };
  const roadW = n.wins.filter((w) => B.sd[w] && B.sd[w].road && (!isAerial || !tacCanSide(B, q, w)));
  if (!roadW.length) {
    const why = isAerial ? '此室窗戶未面向雲梯車可停靠之道路' : '此室窗戶未面向可架梯之道路／空地';
    return { why: tacAlleyWhy(B, n.wins, '架梯', why) };
  }
  const okW = roadW.filter((w) => {
    const b = tacWinBar(B, f, c, w);
    return !b || b.type !== 'protruding';
  });
  if (!okW.length) return { why: '拒絕：該處窗口為突出式鐵窗（外推鐵籠），雙節梯／雲梯無安全靠點，極度危險無法架梯！' };
  const isOpenLad = (w) =>
    (B.ladders || []).some(
      (l) =>
        l.ready &&
        l.f === f &&
        l.c === c &&
        l.side === w &&
        !(tacWinBar(B, f, c, w) && !tacWinBar(B, f, c, w).cut) &&
        (!isAerial || l.u !== q.u),
    );
  const availW = okW.filter((w) => !isOpenLad(w));
  if (!availW.length) return { why: '該室窗口已建立固定梯出入口，各組可直接進出' };
  availW.sort((a, b) => {
    const ba = tacWinBar(B, f, c, a),
      bb = tacWinBar(B, f, c, b);
    const ha = ba && ba.type === 'flat' && !ba.cut ? 1 : 0,
      hb = bb && bb.type === 'flat' && !bb.cut ? 1 : 0;
    if (ha !== hb) return ha - hb;
    return (a === q.side ? 0 : 1) - (b === q.side ? 0 : 1);
  });
  return { side: availW[0], bar: tacWinBar(B, f, c, availW[0]) };
}
function tacLadCan(B, q, k, f, c) {
  if (k === 'pitchlad') {
    if (B.out) return '室外場景不適用雙節梯';
    if (q.ty === 'robot') return '拒絕：機器人無法操作或攀爬梯子';
    if (q.ty === 'ladder') return '雲梯車請使用「架設雲梯通道」';
    if (q.ty === 'boat' || q.ty === 'med' || q.sk === 'vol' || q.sdb || q.tcert)
      return '此組無法架設雙節梯（需正職幫浦／救助組或義消+）';
    if (tacIn(q)) return '人員在室內，需在屋外架設雙節梯';
    if (f === undefined || f < 0) return '請點選 1F～3F 有對外窗的房間';
    const maxF = 2 + (q.vcfg && q.vcfg.lad11F ? q.vcfg.lad11F : 0);
    if (f < B.bf) return tacBsm(B) + '無法架設雙節梯';
    if (f >= B.F) return '車頂掛梯高度不足以架設至屋頂（限 1F～' + (maxF + 1) + 'F 窗口）';
    if (f - B.bf > maxF)
      return (
        '超出' +
        (maxF >= 3 ? '玻璃纖維三節梯' : '雙節梯') +
        '有效架梯高度（限 1F～' +
        (maxF + 1) +
        'F，高樓層請改用雲梯車架設雲梯通道）'
      );
    const r = tacPickLadSide(B, q, f, c, false);
    return r.why || '';
  }
  if (k === 'aeriallad') {
    if (B.out) return '室外場景不適用雲梯通道';
    if (q.ty !== 'ladder') return '需要雲梯車才能架設直線雲梯通道';
    if (f === undefined || f < 0) return '請點選有對外窗的房間';
    if (f < B.bf) return tacBsm(B) + '無法架設雲梯';
    if (f >= B.F) return '屋頂上的人請用「上屋頂」去接';
    const lmax = tacLadMax(q);
    if (f - B.bf >= lmax) return '超出雲梯車可達樓層（限 ' + lmax + 'F 以下）';
    const r = tacPickLadSide(B, q, f, c, true);
    return r.why || '';
  }
  return null;
}
function tacLadOrder(inc, B, q, k, f, c, quiet) {
  if (k === 'pitchlad') {
    const r = tacPickLadSide(B, q, f, c, false);
    if (r.why) {
      if (!quiet) tacNo(inc, q, r.why);
      return false;
    }
    const hasBar = !!(r.bar && r.bar.type === 'flat' && !r.bar.cut);
    q.prev = null;
    q.wk = 0;
    q.ladCut = 0;
    q.cutSide = hasBar ? r.side : null;
    q.task = 'pitchlad';
    q.tf = -1;
    q.tc = 0;
    q.lf = f;
    q.lc = c;
    q.ws = r.side;
    q.ent = null;
    const ladNm = q.vcfg && q.vcfg.lad11F ? '玻璃纖維絕緣三節梯' : '雙節梯';
    if (!quiet)
      radio(
        inc,
        q.cs,
        '收到，攜帶' +
          ladNm +
          '前往' +
          TAC_SDN[r.side] +
          '側架設至' +
          tacNm(B, f, c) +
          '窗口' +
          (hasBar ? '（遇一般鐵窗將自動剪除）' : '') +
          '，建立固定出入口。',
      );
    return true;
  }
  if (k === 'aeriallad') {
    const r = tacPickLadSide(B, q, f, c, true);
    if (r.why) {
      if (!quiet) tacNo(inc, q, r.why);
      return false;
    }
    const hasBar = !!(r.bar && r.bar.type === 'flat' && !r.bar.cut);
    tacClearAerialBy(B, q.u);
    q.prev = null;
    q.wk = 0;
    q.ext = 0;
    q.ladCut = 0;
    q.cutSide = hasBar ? r.side : null;
    q.task = 'aeriallad';
    q.tf = -1;
    q.tc = 0;
    q.lf = f;
    q.lc = c;
    q.lside = r.side;
    if (r.side !== q.tside) tacTruck(inc, B, q, r.side, 1);
    if (!quiet)
      radio(
        inc,
        q.cs,
        '收到，展開直線雲梯靠抵' +
          tacNm(B, f, c) +
          '窗口' +
          (hasBar ? '（靠抵後自動剪除鐵窗）' : '') +
          '，建立固定高空出入口。',
      );
    return true;
  }
  return null;
}
function tacLadStep(inc, B, q, dt) {
  if (q.task === 'pitchlad') {
    if (q.side !== q.ws) return true; // tacOutStep 移動中
    const bar = tacWinBar(B, q.lf, q.lc, q.ws),
      needCut = !!(bar && bar.type === 'flat' && !bar.cut);
    if (!q.ladCut) {
      const ex = B.ladders.find((l) => l.f === q.lf && l.c === q.lc && l.side === q.ws);
      const need = ex ? 0 : q.ty === 'resc' ? 3.5 : 5.5;
      q.wk += dt;
      if (q.wk >= need) {
        q.wk = 0;
        if (!ex)
          B.ladders.push({
            id: 'gl' + (B._lid = (B._lid || 0) + 1),
            kind: 'ground',
            f: q.lf,
            c: q.lc,
            side: q.ws,
            u: q.u,
            cs: q.cs,
            ready: needCut ? 0 : 1,
          });
        else if (!needCut) ex.ready = 1;
        if (needCut) {
          q.ladCut = 1;
          q.cutSide = q.ws;
          radio(inc, q.cs, '雙節梯已架妥至' + tacNm(B, q.lf, q.lc) + '窗口，遇一般鐵窗，立即自動剪除中！');
          tacSay(q, 'pitchlad', B);
          return true;
        }
        B._pv = -1;
        const x = tacCel(B, q.lf, q.lc);
        if (x && !x.v) tacOpenWin(inc, B, x, q.cs);
        radio(
          inc,
          q.cs,
          '雙節梯已架設完成（' +
            tacNm(B, q.lf, q.lc) +
            ' ' +
            TAC_SDN[q.ws] +
            '側窗口），已成為固定出入口，各組皆可由此進出！',
        );
        tacEvt(inc, B, 'milestone', '固定出入口（雙節梯）：' + tacNm(B, q.lf, q.lc));
        q.task = 'idle';
        q.ws = null;
        q.ladCut = 0;
        q.cutSide = null;
      }
      return true;
    }
    // 自動剪除一般鐵窗階段
    const cutNeed = (q.ty === 'resc' ? 4.5 : 7) / (q.usar ? 1.4 : 1) / (q.vcfg ? q.vcfg.cutMult : 1);
    q.wk += dt;
    if (q.wk >= cutNeed) {
      q.wk = 0;
      q.ladCut = 0;
      q.cutSide = null;
      if (bar) bar.cut = 1;
      let ex = B.ladders.find((l) => l.f === q.lf && l.c === q.lc && l.side === q.ws);
      if (!ex)
        B.ladders.push({
          id: 'gl' + (B._lid = (B._lid || 0) + 1),
          kind: 'ground',
          f: q.lf,
          c: q.lc,
          side: q.ws,
          u: q.u,
          cs: q.cs,
          ready: 1,
        });
      else ex.ready = 1;
      B._pv = -1;
      const x = tacCel(B, q.lf, q.lc);
      if (x && !x.v) tacOpenWin(inc, B, x, q.cs);
      radio(inc, q.cs, '雙節梯架設並已自動剪除' + tacNm(B, q.lf, q.lc) + '鐵窗，成為固定出入口，各組皆可由此進出！');
      tacEvt(inc, B, 'milestone', '固定出入口（雙節梯＋剪除鐵窗）：' + tacNm(B, q.lf, q.lc));
      q.task = 'idle';
      q.ws = null;
    }
    return true;
  }
  if (q.task === 'aeriallad') {
    if (q.tmv) return true;
    if (q.ext < 1) {
      q.ext = Math.min(1, q.ext + dt / 6.5);
      return true;
    }
    const bar = tacWinBar(B, q.lf, q.lc, q.lside);
    if (bar && bar.type === 'flat' && !bar.cut) {
      if (!q.ladCut) {
        q.ladCut = 1;
        q.wk = 0;
        q.cutSide = q.lside;
        radio(inc, q.cs, '直線雲梯已靠抵' + tacNm(B, q.lf, q.lc) + '窗口，遇一般鐵窗，梯端人員自動剪除鐵窗中！');
        tacSay(q, 'aeriallad', B);
      }
      q.wk += dt;
      if (q.wk < 5.5) return true;
      q.wk = 0;
      q.ladCut = 0;
      q.cutSide = null;
      bar.cut = 1;
    }
    let ex = B.ladders.find((l) => l.kind === 'aerial' && l.u === q.u);
    if (!ex) {
      ex = {
        id: 'al' + (B._lid = (B._lid || 0) + 1),
        kind: 'aerial',
        f: q.lf,
        c: q.lc,
        side: q.lside,
        u: q.u,
        cs: q.cs,
        ready: 1,
      };
      B.ladders.push(ex);
      B._pv = -1;
      const x = tacCel(B, q.lf, q.lc);
      if (x && !x.v) tacOpenWin(inc, B, x, q.cs);
      const didCut = !!(bar && bar.cut);
      radio(
        inc,
        q.cs,
        '直線雲梯已穩固靠抵' +
          tacNm(B, q.lf, q.lc) +
          '窗口' +
          (didCut ? '並自動剪除鐵窗' : '') +
          '，成為固定高空出入口，各組皆可由此進出！',
      );
      tacEvt(inc, B, 'milestone', '固定出入口（雲梯' + (didCut ? '＋剪除鐵窗' : '') + '）：' + tacNm(B, q.lf, q.lc));
    }
    return true;
  }
  return false;
}
