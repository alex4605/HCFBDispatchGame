// 戰術指揮：門控冷卻與 VEIS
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
  // 緊貼鄰棟的窗外沒有地方站；防火巷只有 1F 能爬窗，架不了梯
  const w = (B.L.N[c].wins || []).filter((s) => !tacWalled(B, s));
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
  if (f < B.bf) return tacBsm(B) + '沒有對外窗';
  if (!n.wins || !n.wins.length) return '這個房間沒有對外窗';
  const x = tacCel(B, f, c);
  if (x.h > 0.1) return '房間已經起火，不適合 VEIS（改派入室攻擊或雲梯救援）';
  if (x.sl >= 2) return '這個房間已經次級搜索過';
  const on = B.sq.find((y) => y !== q && y.task === 'veis' && y.lf === f && y.lc === c && !y.down);
  if (on) return on.cs + ' 已經從這裡的窗口進去，一扇窗一次只容得下一組';
  const fl = f - B.bf;
  if (fl > 0 && q.ty !== 'ladder') return '2F 以上要由雲梯組架梯執行 VEIS';
  if (fl > 8) return 'VEIS 只做到 9F';
  if (q.ty === 'ladder' && fl >= tacLadMax(q)) return '超出雲梯可達高度';
  if (q.ty !== 'ladder' && q.fat >= 0.85) return '拒絕：隊員體力透支，需先休息';
  if (n.wins.every((s) => tacWalled(B, s))) return '這個房間的窗戶緊貼鄰棟，窗外沒有地方可以進入';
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
        amb = !bed && tacVicAmbulatory(x);
      if (q.wk < (lad ? 8 : 6) * (bed ? 2 : 1)) return;
      q.wk = 0;
      x.vic--;
      if (bed) x.bedv = (x.bedv || 0) - 1;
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
      { id: tacPId(q, 0), scba: 1, rookie: !!q.rookie, ...tacKitOf(q) },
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
