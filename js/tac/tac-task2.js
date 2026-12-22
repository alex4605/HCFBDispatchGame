// 戰術指揮：門控冷卻、VEIS，以及下令時反亮可執行的目標
'use strict';
// ===== 門控冷卻 =====
// 幫浦組帶水線站在以門相連的隔壁空間，反覆開門短促射水、關門，冷卻隔壁房間的熱煙，不入室
function tacDcoolPos(B, q, f, c) {
  const lim = tacHotLim(q) * 0.8;
  let best = null,
    bs = 1e9;
  for (const o of tacNb(B, f, c)) {
    if (!tacHasDoor(B, f, c, o)) continue;
    const y = tacCel(B, f, o);
    if (y.h > lim || (y.hz || 0) > TAC_PPE[q.ppe || 'F'].p) continue;
    const sc = y.h * 3 + y.s + (B.L.N[o].ty === 'room' ? 0.3 : 0) + (q.f === f && q.c === o ? -0.5 : 0);
    if (sc < bs) {
      bs = sc;
      best = o;
    }
  }
  return best;
}
function tacDcoolCan(B, q, f, c) {
  if (q.sk === 'vol') return '拒絕：義消（一般）限屋外水線，不執行室內門控冷卻（可改派義消+或正職）';
  if (q.ty !== 'pump' && q.sk !== 'volp') return '門控冷卻需要幫浦組或義消+（帶水線）';
  if (q.sk === 'volp' && !tacVolPump(B) && !(B.sp && B.sp.on && f !== undefined && f > B.bf))
    return '現場無停妥之警消幫浦車可供拉水線';
  if (f === undefined || f < 0) return '請點選要冷卻的房間';
  if (B.out) return '室外場景沒有門可以控制';
  const x = tacCel(B, f, c);
  if (x.h < 0.12 && x.s < 0.5) return tacNm(B, f, c) + '不熱，不需要冷卻';
  if (tacDcoolPos(B, q, f, c) == null)
    return '沒有以門相連、可以站的相鄰空間（隔壁也太熱、門已燒毀，或是沒有門的開口）';
  return '';
}
function tacDcoolOrder(inc, B, q, f, c, quiet) {
  let why = tacDcoolCan(B, q, f, c);
  const o = why ? null : tacDcoolPos(B, q, f, c);
  if (!why) why = tacRefuse(B, q, 'attack', f, o);
  if (why) {
    if (!quiet) tacNo(inc, q, why);
    return false;
  }
  const ln = tacLineTo(B, q, f, o);
  if (!ln) {
    if (!quiet) msg = q.cs + '：水帶長度不足（上限 ' + TAC_HOSE + ' 條）';
    return false;
  }
  if (B.sp && B.sp.u === q.u) {
    B.sp.on = 0;
    B.sp.u = null;
    radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
  }
  q.prev = null;
  q.wk = 0;
  q.dkT = 0;
  q.dcS = 0;
  q.dcW = 0;
  q.dpK = null;
  q.dpO = 0;
  q.ws = null;
  q.task = 'dcool';
  q.tf = f;
  q.tc = o;
  q.dcT = { f, c };
  q.lt = S.t;
  q.lu = ln.u;
  q.ent = ln.ent && ln.src === 'pump' && (ln.u === q.u || q.vol) ? ln.ent : tacBestEnt(B, q.side, f, o, false, q);
  if (!quiet)
    radio(inc, q.cs, '收到，門控冷卻：由' + tacNm(B, f, o) + '經門對' + tacNm(B, f, c) + '短促射水冷卻，不入室。');
  return true;
}
function tacDcoolStep(inc, B, q, dt) {
  const T2 = q.dcT;
  if (!T2 || q.f !== T2.f || !tacNb(B, q.f, q.c).includes(T2.c)) {
    q.task = 'idle';
    q.dpK = null;
    q.dpO = 0;
    return;
  }
  const y = tacCel(B, T2.f, T2.c),
    key = tacDK(B, q.f, q.c, T2.c),
    nm = tacNm(B, T2.f, T2.c);
  if (!tacHasDoor(B, q.f, q.c, T2.c)) {
    q.dpK = null;
    q.dpO = 0;
    q.task = 'hold';
    radio(inc, q.cs, '通往' + nm + '沒有完整門扇，無法門控，原地守線。');
    return;
  }
  if (!(q.line && q.pf > 0)) {
    q.dpK = null;
    q.dpO = 0;
    return;
  }
  if (y.h < 0.25 && (y.gh || 0) < 0.32 && !y.fl && !tacVL(y)) {
    q.dpK = null;
    q.dpO = 0;
    B.cd.add(key);
    q.task = 'hold';
    radio(inc, q.cs, nm + '已冷卻壓制（約 ' + tacParam(B, y).temp + ' °C），門關上守住；火點仍需入室撲滅。');
    return;
  }
  q.dkT += dt;
  const ph = q.dkT % TAC_DP.cyc;
  q.dpK = key;
  q.dpO = ph < TAC_DP.open;
  q.dpN = Math.floor(q.dkT / TAC_DP.cyc);
  q.dpI = { f: q.f, a: q.c, b: T2.c };
  if (!q.dcS) {
    q.dcS = 1;
    radio(inc, q.cs, '門控冷卻開始：開門、短促射水、關門，冷卻' + nm + '（約 ' + tacParam(B, y).temp + ' °C）。');
    tacSay(q, 'dcool', B);
  }
  if (ph < TAC_DP.open) {
    const pw = (dt / TAC_DP.open) * q.pf * Math.min(1.2, q.n / 3);
    y.h = Math.max(y.fu > 0.05 ? 0.18 : 0, y.h - pw * 0.09); // 只打得到門口附近：不會撲滅火點
    y.gh = Math.max(0, (y.gh || 0) - pw * 0.1);
    if (y.fl && y.h < 0.25) y.fl = 0;
    if (y.h > 0.3) y.lay = Math.min(1, tacLayV(y) + pw * 0.1);
    else {
      y.lay = Math.max(0, tacLayV(y) - pw * 0.08);
      y.s = Math.min(1, y.s + pw * 0.04);
    }
    y.o2 = Math.min(20.9, y.o2 + pw * 0.4);
    if (y.h > 0.6) q.hp = Math.max(0.35, q.hp - pw * 0.01 * y.h);
  } // 開門的瞬間會被熱氣撲到
  else if (!B.lk.has(key)) B.cd.add(key);
  if (rng() < dt * 0.08) tacSay(q, 'dcool', B);
  if (q.dkT > 60 && y.h > 0.5 && !q.dcW) {
    q.dcW = 1;
    radio(inc, q.cs, nm + '門控冷卻壓不住，火勢仍大，建議入室攻擊。');
  }
}
// ===== VEIS（破窗、進入、隔離、搜索）=====
// 由窗口進入沒起火的房間：先破窗（V），進入（E）後立刻關上房門隔離（I），快速徹底搜索（S），由窗口救出受困者。
// 1F 各組都能做（架梯或直接爬窗）；2F～9F 要雲梯組架梯到窗口
function tacVeisSide(B, q, c) {
  const w = B.L.N[c].wins || [];
  if (!w.length) return null;
  if (q.ty === 'ladder') return tacLadSide(B, q, w);
  return w.slice().sort((a, b) => (B.sd[b].road ? 1 : 0) - (B.sd[a].road ? 1 : 0) || (a === q.side ? -1 : 0))[0];
}
function tacVeisCan(B, q, f, c) {
  if (q.ty === 'robot') return '機器人無法執行';
  if (q.sdb) return '自衛消防編組不執行入室搜救';
  if (q.tcert) return 'T-CERT 防災士僅執行安全區輕搜救，不執行破窗入室搜救';
  if (q.sk === 'vol') return '拒絕：義消（一般）不執行入室搜救（可改派義消+或正職）';
  if (f === undefined || f < 0) return '請點選有對外窗的房間';
  if (B.out) return '室外場景不適用';
  if (tacIn(q)) return '人員要在屋外（由窗口進入）';
  const n = B.L.N[c];
  if (n.ty !== 'room') return '請點選房間';
  if (f < B.bf) return '地下室沒有對外窗';
  if (!n.wins || !n.wins.length) return '這個房間沒有對外窗';
  const x = tacCel(B, f, c);
  if (x.h > 0.1) return '房間已經起火，不適合 VEIS（改派入室攻擊或雲梯救援）';
  if (x.sl >= 2) return '這個房間已經次級搜索過';
  const fl = f - B.bf;
  if (fl > 0 && q.ty !== 'ladder') return '2F 以上要由雲梯組架梯執行 VEIS';
  if (fl > 8) return 'VEIS 只做到 9F';
  if (q.ty === 'ladder' && fl >= (typeof tacLadMax === 'function' ? tacLadMax(q) : TAC_LADR[q.code] || 7))
    return '超出雲梯可達高度';
  if (q.ty !== 'ladder' && q.fat >= 0.85) return '拒絕：隊員體力透支，需先休息';
  if (tacVeisSide(B, q, c) == null) return '沒有大型車可停靠的道路，雲梯無法架設';
  return '';
}
function tacVeisOrder(inc, B, q, f, c, quiet) {
  const why = tacVeisCan(B, q, f, c);
  if (why) {
    if (!quiet) tacNo(inc, q, why);
    return false;
  }
  const sd = tacVeisSide(B, q, c);
  if (B.sp && B.sp.u === q.u) {
    B.sp.on = 0;
    B.sp.u = null;
    radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
  }
  q.prev = null;
  q.wk = 0;
  q.ext = 0;
  q.vp = 0;
  q.task = 'veis';
  q.tf = -1;
  q.tc = 0;
  q.lf = f;
  q.lc = c;
  q.lside = sd;
  q.ws = null;
  q.ent = null;
  if (q.ty === 'ladder' && sd !== q.tside) tacTruck(inc, B, q, sd, 1);
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，VEIS：' +
        (q.ty === 'ladder' ? '雲梯架到' : '由') +
        TAC_SDN[sd] +
        '側窗口進入' +
        tacNm(B, f, c) +
        '，破窗、隔離、搜索。',
    );
  return true;
}
function tacVeisStep(inc, B, q, dt) {
  if (q.tmv) return;
  const x = tacCel(B, q.lf, q.lc),
    lad = q.ty === 'ladder',
    nm = tacNm(B, q.lf, q.lc);
  if (q.vp >= 2 && x.h > tacHotLim(q) * 0.8) {
    q.task = 'idle';
    q.ext = 0;
    radio(inc, q.cs, nm + '溫度升高，VEIS 中止，由窗口撤出。');
    return;
  }
  if (q.ext < 1) {
    q.ext = Math.min(1, q.ext + dt / (lad ? 7 : 4));
    return;
  }
  q.wk += dt;
  if (q.vp === 0) {
    if (q.wk < 2) return;
    q.wk = 0;
    q.vp = 1;
    tacOpenWin(inc, B, x, q.cs);
    radio(inc, q.cs, '破窗（V）：' + nm + '開口完成，觀察室內煙況。');
    return;
  }
  if (q.vp === 1) {
    if (q.wk < 2) return;
    q.wk = 0;
    q.vp = 2;
    let lk = 0;
    for (const o of tacNb(B, q.lf, q.lc)) {
      if (tacOpn(B, q.lc, o, q.lf)) continue;
      const key = tacDK(B, q.lf, q.lc, o);
      if (tacDGone(B, key)) {
        lk = 1;
        continue;
      }
      B.cd.add(key);
      if (tacDLeak(B.dm && B.dm.get(key))) lk = 1;
    }
    radio(
      inc,
      q.cs,
      '由窗口進入（E），先關上房門隔離（I）' +
        (lk ? '：門有通風口、玻璃窗或已損壞，煙熱還是會進來，加快搜索' : '') +
        '。',
    );
    tacSay(q, 'veis', B);
    return;
  }
  if (q.vp === 2) {
    const tm = 7 * (TAC_RK[tacK(B, q.lf, q.lc)] || { sr: 1 }).sr * tacLowPost(x) * tacSk(q).t * (q.ck ? q.ck.t : 1);
    if (q.wk < tm) return;
    q.wk = 0;
    q.vp = 3;
    if (x.hid) {
      x.vic += x.hid;
      x.hid = 0;
    }
    tacPrim(B, x, 0.1);
    x.sl = 2;
    radio(
      inc,
      q.cs,
      '室內搜索（S）完成：' + (x.vic ? '發現受困者 ' + x.vic + ' 名，由窗口救出。' : '未發現受困者，由窗口撤出。'),
    );
    return;
  }
  if (q.vp === 3) {
    if (x.vic > 0) {
      const bed = (x.bedv || 0) > 0,
        amb = !bed && typeof tacVicAmbulatory === 'function' && tacVicAmbulatory(x);
      if (q.wk < (lad ? 8 : 6) * (bed ? 2 : 1)) return;
      q.wk = 0;
      x.vic--;
      if (bed) x.bedv--;
      tacPatient(inc, B, x.vh, q.cs + ' 以 VEIS 由窗口', x.vcz, amb ? { walk: 1 } : null);
      return;
    }
    q.task = 'idle';
    q.ext = 0;
    radio(inc, q.cs, 'VEIS 完成，' + nm + '已隔離、搜索完畢。');
    tacEvt(inc, B, 'milestone', 'VEIS：' + nm);
  }
}
function tacVeisDraw(g, G, B, vf) {
  for (const q of B.sq) {
    if (q.task !== 'veis' || q.lf !== vf || q.ty === 'ladder' || !q.lside || q.ext <= 0) continue;
    const w = tacWinPt(G, q.lc, q.lside),
      dv = TAC_SDV[q.lside],
      x = w[0] + dv[0] * 12,
      y = w[1] + dv[1] * 12;
    g.strokeStyle = '#d8d4c8';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + dv[0] * 16, y + dv[1] * 16);
    g.lineTo(w[0], w[1]);
    g.stroke();
    tacMan(
      g,
      q.vp >= 2 ? w[0] - dv[0] * 10 : x,
      q.vp >= 2 ? w[1] - dv[1] * 10 : y,
      tacPR(G.t),
      '#f3c43b',
      Math.atan2(-dv[1], -dv[0]),
      { scba: 1, rookie: !!q.rookie },
    );
    g.fillStyle = '#f3c43b';
    g.font = '600 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText('VEIS', x + dv[0] * 14, y + dv[1] * 14 - 6);
  }
}
const tacVeisDoing = (q) =>
  q.ext < 1
    ? q.ty === 'ladder'
      ? '架設雲梯到窗口中'
      : '架梯到窗口中'
    : ['破窗中（V）', '入室、關門隔離中（E・I）', '室內搜索中（S）', '由窗口救出受困者中'][q.vp] || '';
// ===== 下令時反亮可執行的目標 =====
// 依指令的目標規則篩出本層可以點的房間或區塊（以第一個可執行此指令的選取小組判斷），每 0.5 秒重算
function tacTgtOK(B, q, k, f, c) {
  const x = tacCel(B, f, c),
    n = B.L.N[c],
    room = n.ty === 'room',
    fl = f - B.bf,
    wins = n.wins && n.wins.length && f >= B.bf,
    road = wins && n.wins.some((w) => B.sd[w] && B.sd[w].road);
  const fireNb = () => tacNb(B, f, c).some((o) => tacCel(B, f, o).h > 0.2);
  switch (k) {
    case 'attack':
      return x.h > 0.05;
    case 'confine':
      return x.h < 0.6 && (x.h > 0.05 || fireNb());
    case 'trans':
      return room && road && fl >= 0 && fl <= 1 && x.h > 0.05;
    case 'sky':
      return x.h > 0.05 && (tacSkyOpen(B, c) ? tacSkySides(B, q, c).length > 0 : room && road && fl >= 0 && fl <= 2);
    case 'cover':
    case 'guard':
      return !!B.out && !!n.walled;
    case 'overhaul':
      return !!x.emb;
    case 'search':
      return (room && x.sl < 1) || x.vic > 0;
    case 'search2':
      return (room || !!n.trk || x.hid > 0) && x.sl < 2;
    case 'vent':
      return room && wins && !x.v;
    case 'hydro':
      return room && wins && x.s > 0.2;
    case 'npv':
      return room && wins && (x.s > 0.2 || (B.chem && B.chem.vap && (x.cz || 0) > 0.08));
    case 'vvent':
      return f === B.F - 1 && !x.vv;
    case 'ladder':
    case 'master':
      return (
        room &&
        road &&
        (q.ty !== 'ladder' || fl < (typeof tacLadMax === 'function' ? tacLadMax(q) : TAC_LADR[q.code] || 7))
      );
    case 'pitchlad':
      return typeof tacLadCan === 'function' ? !tacLadCan(B, q, 'pitchlad', f, c) : wins && road && fl >= 0 && fl <= 2;
    case 'aeriallad':
      return typeof tacLadCan === 'function'
        ? !tacLadCan(B, q, 'aeriallad', f, c)
        : wins &&
            road &&
            fl >= 0 &&
            (q.ty !== 'ladder' || fl < (typeof tacLadMax === 'function' ? tacLadMax(q) : TAC_LADR[q.code] || 7));
    case 'shore':
      return !!x.rub;
    case 'care':
      return x.vic > 0;
    case 'locate':
      return (!!x.rub || !!B.sar) && !x.loc;
    case 'plug':
    case 'ident':
      return (
        (k === 'ident' && !!B.eod && !B.eod.found && c === B.eod.c) ||
        !!(B.leak && B.leak.f === f && B.leak.c === c) ||
        (x.cz || 0) > 0.05 ||
        (x.hz || 0) > 0
      );
    case 'beat':
      return x.h > 0.05 && /grass|reed|shrub|forest/.test(tacK(B, f, c) || '');
    case 'brk':
      return x.h < 0.02 && /grass|reed|shrub|forest/.test(tacK(B, f, c) || '');
    case 'force':
      return tacNb(B, f, c).some((o) => B.lk.has(tacDK(B, f, c, o)));
    case 'dctrl':
      return tacNb(B, f, c).some(
        (o) =>
          !tacOpn(B, c, o, f) && (B.lk.has(tacDK(B, f, c, o)) || tacCel(B, f, o).h > 0.05 || tacCel(B, f, o).s > 0.4),
      );
    case 'dcool':
      return !tacDcoolCan(B, q, f, c);
    case 'veis':
      return !tacVeisCan(B, q, f, c);
    case 'rope':
      return !!x.ledge && x.vic > 0;
    case 'clear':
      return (x.crowd || 0) > 0.3;
    case 'extg':
      return x.h > 0.03;
    case 'snatch':
      return tacPinFree(x) > 0 && (x.hz || 0) > 0 && !!(x.rep || x.srch >= 1 || B.out);
    case 'stab':
      return x.pin > 0 && !x.rub && !x.stab;
    case 'extr':
      return x.pin > 0 && (!x.rub || !!x.shore);
    case 'cvl':
      return tacRdCvlOk(B, f, c);
    case 'dike':
    case 'neut':
      return (x.cz || 0) > 0.03 || !!(B.leak && B.leak.f === f && B.leak.c === c);
    case 'bsrch':
      return !!B.water && !!n.water;
    case 'throw':
      return !!B.water && !!n.water && !x.sub && tacWAdjShore(B, c) !== null;
    case 'trv':
      return !!B.water && !!(n.bar || n.tetra) && !x.rope;
    case 'rtf':
      return !!B.rtf && !B.rtf.cleared && tacRtfZone(B, f, c) === 'warm';
    case 'gas':
      return true;
    case 'deesc':
      return (
        !!B.psych &&
        B.psych.pat.f === f &&
        (B.psych.pat.c === c || (!!B.psych.doorLocked && B.psych.lockAdj && B.psych.lockAdj.includes(c)))
      );
    case 'assess':
    case 'restrain':
      return !!B.psych && B.psych.pat.f === f && B.psych.pat.c === c;
    case 'guide':
      return !!(B.psych && TAC.guideTgt) && n.ty !== 'stair';
    default:
      return false;
  }
}
function tacTgtSet(B, qs, k, vf) {
  const q = (typeof tacOrdWhy === 'function' && qs.find((x) => !tacOrdWhy(B, x, k))) || qs[0];
  const ln = (B.ladders || []).length;
  const gk = k === 'guide' && TAC.guideTgt ? TAC.guideTgt.kind + TAC.guideTgt.id : '';
  const C = TAC.tgC;
  if (C && C.k === k && C.vf === vf && C.q === q.u && C.ln === ln && C.gk === gk && S.t - C.t < 0.5 && C.B === B)
    return C;
  const cells = new Set(),
    sides = [],
    wins = [],
    ck = k === 'cover' && B.out ? 'guard' : k;
  const isLadCmd = k === 'pitchlad' || k === 'aeriallad' || k === 'ladder' || k === 'veis';
  if (vf < B.F)
    for (const n of B.L.N) {
      let ok;
      try {
        ok =
          tacTgtOK(B, q, k, vf, n.c) &&
          (k === 'dcool' || k === 'veis' || k === 'pitchlad' || k === 'aeriallad' || !tacCan(B, q, ck, vf, n.c));
      } catch {
        ok = false;
      }
      if (ok) {
        cells.add(n.c);
        if (isLadCmd && n.wins && n.wins.length && vf >= B.bf) {
          const isAer = k === 'aeriallad' || k === 'ladder' || (k === 'veis' && q.ty === 'ladder');
          for (const w of n.wins) {
            if (!(B.sd[w] && B.sd[w].road)) continue;
            if (isAer && tacCanSide(B, q, w)) continue;
            const bar = typeof tacWinBar === 'function' ? tacWinBar(B, vf, n.c, w) : null;
            if ((k === 'pitchlad' || k === 'aeriallad') && bar && bar.type === 'protruding') continue;
            if (
              (k === 'pitchlad' || k === 'aeriallad') &&
              (B.ladders || []).some(
                (l) =>
                  l.ready &&
                  l.f === vf &&
                  l.c === n.c &&
                  l.side === w &&
                  (!bar || bar.type === 'none' || bar.cut) &&
                  (!isAer || l.u !== q.u),
              )
            )
              continue;
            wins.push({ c: n.c, side: w, hasBar: !!(bar && bar.type === 'flat' && !bar.cut) });
          }
        }
      }
    }
  if (k === 'cover' || k === 'guard')
    for (const s of ['n', 's', 'w', 'e']) if (B.exp && B.exp[s] !== undefined) sides.push(s);
  if (k === 'force' || k === 'dctrl')
    for (const e of B.ents || [])
      if ((k === 'force' ? e.lock : e.lock || !e.open) && !e.free && !(k === 'dctrl' && e.gate)) sides.push(e.side);
  if (k === 'guide' && TAC.guideTgt && B.psych) sides.push(B.arr || 's');
  return (TAC.tgC = { k, vf, q: q.u, ln, gk, t: S.t, B, cells, sides, wins });
}
function tacTgtDraw(g, G, B, vf, T, qs) {
  const k = TAC.ord;
  if (!k || !qs.length || k === 'move' || k === 'truck') return;
  const C = tacTgtSet(B, qs, k, vf),
    a = 0.55 + 0.35 * Math.sin(T * 4),
    pu = 0.5 + 0.5 * Math.sin(T * 5);
  g.save();
  for (const c of C.cells) {
    const r = G.r(c);
    g.fillStyle = 'rgba(93,202,165,' + (0.2 + 0.08 * Math.sin(T * 4)).toFixed(3) + ')';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.strokeStyle = 'rgba(120,235,190,' + a.toFixed(2) + ')';
    g.lineWidth = 3;
    g.setLineDash([6, 4]);
    g.strokeRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4);
  }
  g.setLineDash([]);
  // 可架梯窗口（雙節梯／雲梯通道／雲梯救援／VEIS）：在外牆窗位畫出高亮度梯位反亮條與導引箭頭
  if (C.wins && C.wins.length) {
    for (const w of C.wins) {
      const pt = tacWinPt(G, w.c, w.side),
        dv = TAC_SDV[w.side],
        hz = w.side === 'n' || w.side === 's';
      const col = w.hasBar
        ? 'rgba(250,204,21,' + (0.72 + 0.28 * pu).toFixed(2) + ')'
        : 'rgba(74,222,128,' + (0.75 + 0.25 * pu).toFixed(2) + ')';
      g.strokeStyle = col;
      g.lineWidth = 5;
      g.beginPath();
      if (hz) {
        g.moveTo(pt[0] - 10, pt[1]);
        g.lineTo(pt[0] + 10, pt[1]);
      } else {
        g.moveTo(pt[0], pt[1] - 10);
        g.lineTo(pt[0], pt[1] + 10);
      }
      g.stroke();
      // 道路側指向窗口的脈動指標
      const ax = pt[0] + dv[0] * (12 + pu * 4),
        ay = pt[1] + dv[1] * (12 + pu * 4),
        tx = pt[0] + dv[0] * 4,
        ty = pt[1] + dv[1] * 4;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(tx, ty);
      g.stroke();
      g.fillStyle = col;
      g.beginPath();
      g.arc(tx, ty, 3, 0, TAU);
      g.fill();
      g.font = '700 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(w.hasBar ? '🪜✂️' : '🪜', pt[0] + dv[0] * 22, pt[1] + dv[1] * 22);
    }
  }
  if (vf === B.bf || k === 'cover' || k === 'guard') {
    const P = {
      n: [G.bx, G.by, G.bx + G.bw, G.by],
      s: [G.bx, G.by + G.bh, G.bx + G.bw, G.by + G.bh],
      w: [G.bx, G.by, G.bx, G.by + G.bh],
      e: [G.bx + G.bw, G.by, G.bx + G.bw, G.by + G.bh],
    };
    for (const s of C.sides) {
      if (k === 'force' || k === 'dctrl') {
        const d = tacDoor(G, s);
        g.strokeStyle = 'rgba(93,202,165,' + a.toFixed(2) + ')';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(d[0], d[1], 11, 0, TAU);
        g.stroke();
        continue;
      }
      const p = P[s],
        dv = TAC_SDV[s];
      g.strokeStyle = 'rgba(93,202,165,' + a.toFixed(2) + ')';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(p[0] + dv[0] * 10, p[1] + dv[1] * 10);
      g.lineTo(p[2] + dv[0] * 10, p[3] + dv[1] * 10);
      g.stroke();
    }
  }
  g.restore();
  if (!C.cells.size && !C.sides.length) {
    let tip = '本層沒有可執行「' + (tacTN(B, k) || k) + '」的目標';
    if (k === 'guide' && B.psych && !TAC.guideTgt) tip = '① 請先點選要引導的對象（患者／家屬／員警，或右側欄的引導鈕）';
    else if ((k === 'deesc' || k === 'assess' || k === 'restrain') && B.psych && B.psych.pat.f !== vf)
      tip = '患者在 ' + tacNm(B, B.psych.pat.f, B.psych.pat.c) + '，請切換到該樓層';
    else if (k === 'pitchlad' && (vf < B.bf || vf - B.bf > 2))
      tip = '雙節梯僅能架設於 1F～3F 面向道路的窗口，請切換樓層';
    else if (k === 'aeriallad' && vf < B.bf) tip = '地下室無法架設雲梯通道，請切換至地面以上樓層';
    g.fillStyle = 'rgba(233,161,59,.95)';
    g.font = '600 12px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(tip, G.bx + G.bw / 2, G.by + 6);
  }
}
// ===== 排煙時的煙流箭頭 =====
// 有排煙行動（破窗、負壓、正壓、垂直排煙、屋頂出入口）時：開口往外的灰色箭頭、門與開口間由濃往淡的煙流方向
function tacSmokeArrows(g, G, B, vf, T) {
  if (B.out || vf >= B.F) return;
  const W = B.W,
    N = B.cells.length,
    np = B.npvS || TAC_ESET,
    pp = B.ppvS || TAC_ESET,
    fp = B.fp && B.fp.hotEdges;
  const act = B.ppv || np.size || B.roof || (fp && fp.size) || B.cells.some((x) => x.v || x.vv);
  if (!act) return;
  const arrow = (x0, y0, x1, y1, w, col) => {
    const a = Math.atan2(y1 - y0, x1 - x0),
      L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 4) return;
    g.strokeStyle = col;
    g.lineWidth = w;
    g.setLineDash([5, 4]);
    g.lineDashOffset = -T * 18;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x1 - Math.cos(a - 0.5) * (5 + w), y1 - Math.sin(a - 0.5) * (5 + w));
    g.lineTo(x1 - Math.cos(a + 0.5) * (5 + w), y1 - Math.sin(a + 0.5) * (5 + w));
    g.closePath();
    g.fill();
  };
  const col = (s) => 'rgba(190,190,198,' + Math.min(0.9, 0.35 + s * 0.6).toFixed(2) + ')';
  g.save();
  for (const n of B.L.N) {
    const x = tacCel(B, vf, n.c),
      key = vf * W + n.c,
      c = G.ctr(n.c);
    // 破窗／負壓排風：往窗外
    if ((x.v || np.has(key)) && x.s > 0.06 && n.wins && n.wins.length && vf >= B.bf) {
      const sd = n.wins.find((w) => B.sd[w] && B.sd[w].road) || n.wins[0],
        w = tacWinPt(G, n.c, sd),
        dv = TAC_SDV[sd];
      arrow(
        c[0] + (w[0] - c[0]) * 0.35,
        c[1] + (w[1] - c[1]) * 0.35,
        w[0] + dv[0] * 18,
        w[1] + dv[1] * 18,
        np.has(key) ? 3.5 : 2.5,
        x.h > 0.4 ? 'rgba(255,138,76,.88)' : col(x.s),
      );
    }
    // 垂直排煙、頂樓樓梯間屋頂出入口：往上
    if ((x.vv || (n.ty === 'stair' && vf === B.F - 1 && B.roof)) && x.s > 0.04) {
      g.strokeStyle = col(x.s);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(c[0], c[1], 11, 0, TAU);
      g.stroke();
      arrow(c[0], c[1] + 7, c[0], c[1] - 8, 2.5, col(x.s));
    }
    // 門與開口之間：由濃往淡（通風路徑拉火以橘紅色呈現，一般排煙以灰色呈現）
    for (const o of tacNb(B, vf, n.c)) {
      if (o < n.c || tacShut(B, vf, n.c, o)) continue;
      const y = tacCel(B, vf, o),
        d = x.s - y.s;
      const ia = key,
        ib = vf * W + o,
        fpAB = fp && fp.has(ia * N + ib),
        fpBA = fp && fp.has(ib * N + ia);
      const ppd = pp.has(key) && pp.has(ib);
      if (Math.abs(d) < 0.06 && !ppd && !fpAB && !fpBA) continue;
      const [a, b] = fpAB ? [n.c, o] : fpBA ? [o, n.c] : d >= 0 ? [n.c, o] : [o, n.c],
        m = tacDoorMid(G, a, b),
        ca = G.ctr(a),
        cb = G.ctr(b),
        la = Math.hypot(cb[0] - ca[0], cb[1] - ca[1]) || 1,
        ux = (cb[0] - ca[0]) / la,
        uy = (cb[1] - ca[1]) / la;
      const hotFP = fpAB || fpBA;
      arrow(
        m[0] - ux * 13,
        m[1] - uy * 13,
        m[0] + ux * 13,
        m[1] + uy * 13,
        hotFP ? 2.8 : 1.5 + Math.min(2, Math.abs(d) * 4),
        hotFP ? 'rgba(255,148,72,.88)' : col(Math.max(x.s, y.s)),
      );
    }
  }
  g.restore();
}
