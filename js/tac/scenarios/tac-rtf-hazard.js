// 戰術指揮：高危 RTF 的火煙與路障變數
// - 嫌犯按下火警發信機多半是干擾；極少數其實已在附近縱火（警方不會主動確認，要玩家自己從煙、熱與警報發現）
// - 被逼到絕路的嫌犯可能策略性縱火，結果自己也可能被濃煙困住、嗆傷倒地（倒地即視為威脅解除，改列傷患）
// - 員警遇到濃煙熱氣就撤到無煙處，只走無煙熱的路線；拖帶傷患時例外（快速拖出）
// - 嫌犯在樓梯間堆置路障：警方先向現場幫浦車借用雙節梯，否則請求維安特勤的攻堅梯車；太高架不到就以破門彈破除
// 防卡關：路障與無法抵達的威脅都有最後手段（破除路障、嫌犯冒煙逃竄而倒地），保證案件一定能結束
// 接續檔：tac-rtf-ladder.js（高危 RTF 的雲梯與梯子救援，以及火煙、路障的繪製）
'use strict';

const TAC_RTF_SMK_S = 0.55; // 煙層濃度門檻：員警不進入
const TAC_RTF_SMK_H = 0.12; // 熱度門檻
const TAC_RTF_ARSON_P = 0.05; // 每案嫌犯真的縱火的機率（非常低）
const TAC_RTF_BARR_P = { standoff: 0.35, active: 0.15, terror: 0.2 }; // 樓梯間路障機率
const TAC_RTF_LAD_REACH = { ground: 2, assault: 3 }; // 可架到的樓層（地面層起算，0 = 1F）：雙節梯到 3F、攻堅梯車到 4F
/** 一組警力單獨拆除樓梯路障的秒數 @type {Record<string, number>} */
const TAC_RTF_UNBAR_T = { patrol: 60, reserve: 50, infantry: 40, swat: 32, npasog: 26, marine: 24 };
const TAC_RTF_BREACH_T = 240; // 有路障、無法抵達超過此秒數：特勤破除路障
const TAC_RTF_FLEE_T = 90; // 只被濃煙隔開超過此秒數：嫌犯耐不住煙熱，往出口逃竄到警方到得了的地方
/** 該格是否有濃煙或高溫（員警不進入） @param {any} B @param {number} f @param {number} c */
function tacRtfSmoky(B, f, c) {
  if (f < 0) return false;
  const x = tacCel(B, f, c);
  return !!x && (x.s > TAC_RTF_SMK_S || x.h > TAC_RTF_SMK_H);
}
/** 避開濃煙熱氣的最短路徑（起點可在煙裡；終點有煙則不可達） */
function tacRtfSafePath(B, f0, c0, tf, tc) {
  if (tf >= 0 && tacRtfSmoky(B, tf, tc)) return [];
  const W = B.W,
    key = (f, c) => (f < 0 ? -1 : f * W + c),
    goal = key(tf, tc),
    start = key(f0, c0);
  if (goal === start) return [];
  const prev = /** @type {Map<number, number[] | null>} */ (new Map([[start, null]])),
    qu = [[f0, c0]];
  for (let i = 0; i < qu.length; i++) {
    const n = qu[i];
    if (key(n[0], n[1]) === goal) break;
    if (n[0] < 0) continue;
    for (const m of tacAdj(B, n[0], n[1])) {
      const k = key(m[0], m[1]);
      if (prev.has(k) || (k !== goal && tacRtfSmoky(B, m[0], m[1]))) continue;
      prev.set(k, n);
      qu.push(m);
    }
  }
  if (!prev.has(goal)) return [];
  const out = [];
  let cur = tf < 0 ? [-1, 0] : [tf, tc];
  while (key(cur[0], cur[1]) !== start) {
    out.push(cur);
    cur = prev.get(key(cur[0], cur[1])) || [f0, c0];
  }
  return out.reverse();
}
/** 員警用路徑：現場有煙時避開煙熱，沒煙時沿用共用路徑快取 */
function tacRtfPolPath(B, f0, c0, tf, tc) {
  const hz = B.rtf && B.rtf.hz;
  return hz && hz.smk ? tacRtfSafePath(B, f0, c0, tf, tc) : tacPath(B, f0, c0, tf, tc);
}
const tacRtfReach = (B, f0, c0, tf, tc) => (f0 === tf && c0 === tc) || tacRtfPolPath(B, f0, c0, tf, tc).length > 0;
/** 入口格 */
function tacRtfEx(B) {
  const e0 = B.ents[0] || { c: 0 };
  return { f: tacEF(B, e0), c: e0.c };
}
/** 走不到目標時改走梯子：入口 → 爬梯進窗，或窗 → 下梯到入口；回傳下一格或 null */
function tacRtfLadHop(B, p, f, c) {
  const ex = tacRtfEx(B);
  for (const l of B.ladders || []) {
    if (!l.ready || !tacLadderOpenAt(B, l.f, l.c).length) continue;
    if (tacRtfReach(B, ex.f, ex.c, p.f, p.c) && tacRtfReach(B, l.f, l.c, f, c)) {
      if (p.f === ex.f && p.c === ex.c) return { f: l.f, c: l.c, climb: 1, l };
      const pt = tacRtfPolPath(B, p.f, p.c, ex.f, ex.c);
      return pt.length ? { f: pt[0][0], c: pt[0][1] } : null;
    }
    if (tacRtfReach(B, p.f, p.c, l.f, l.c) && tacRtfReach(B, ex.f, ex.c, f, c)) {
      if (p.f === l.f && p.c === l.c) return { f: ex.f, c: ex.c, climb: 1, l };
      const pt = tacRtfPolPath(B, p.f, p.c, l.f, l.c);
      return pt.length ? { f: pt[0][0], c: pt[0][1] } : null;
    }
  }
  return null;
}
const TAC_RTF_CUT = '樓梯被路障擋住，現在到不了，等警方拆出通道或架好梯子';
/** 消防編組到得了該格嗎（人在室內走樓梯，在室外可挑梯子或入口） @param {any} B @param {any} q @param {number} f @param {number} c */
function tacRtfTeamReach(B, q, f, c) {
  if (q.f < 0) return !!tacBestEnt(B, q.side, f, c, false, q);
  return (q.f === f && q.c === c) || tacPath(B, q.f, q.c, f, c).length > 0;
}
/** 樓梯不通時可以架梯的窗：先看傷患那間，再看同一層離傷患最近、不在熱區的房間；已經有人在架或走得到就不用 @param {any} B @param {any} q @param {any} v 傷患所在 */
function tacRtfLadWin(B, q, v) {
  if (!v || q.ty !== 'resc' || v.f <= B.bf || tacRtfTeamReach(B, q, v.f, v.c)) return null;
  if (B.sq.some((o) => o.task === 'pitchlad')) return null;
  return (
    B.cells
      .filter(
        (x) =>
          x.f === v.f &&
          x.ty === 'room' &&
          tacRtfKnownZone(B, x.f, x.c) !== 'hot' &&
          !tacCan(B, q, 'pitchlad', x.f, x.c) &&
          (x === v || tacPath(B, x.f, x.c, v.f, v.c).length > 0),
      )
      .sort((a, b) => Math.abs(a.c - v.c) - Math.abs(b.c - v.c))[0] || null
  );
}
/** 警組到目標的走法：樓梯優先，走不通才改走外牆梯子；完全到不了回傳 null */
function tacRtfRoute(B, p, f, c) {
  if (p.f === f && p.c === c) return { d: 0, nx: null };
  const pt = tacRtfPolPath(B, p.f, p.c, f, c);
  if (pt.length) return { d: pt.length, nx: { f: pt[0][0], c: pt[0][1], climb: 0 } };
  const hop = tacRtfLadHop(B, p, f, c);
  return hop ? { d: 20, nx: { f: hop.f, c: hop.c, climb: hop.climb || 0 } } : null;
}
/** 追不到嫌犯的警組：有路障就到樓梯間動手拆，沒有就在原地警戒 @param {any} p */
function tacRtfBlocked(inc, B, R, p, dt) {
  const hz = R.hz,
    b = hz && hz.barr;
  p.brT = 0;
  p.tgtF = -1;
  p.tgtC = -1;
  p.state = 'cordon';
  if (!b) return;
  let best = null;
  for (const n of B.L.N) {
    if (!tacStair(B, n.c)) continue;
    for (const f of [b.f, b.f + 1]) {
      const rt = tacRtfRoute(B, p, f, n.c);
      if (rt && (!best || rt.d < best.d)) best = { d: rt.d, f, c: n.c };
    }
  }
  if (!best) return;
  p.tgtF = best.f;
  p.tgtC = best.c;
  if (best.d) {
    p.state = 'advance';
    tacRtfWalk(B, p, best.f, best.c, dt);
    return;
  }
  p.state = 'unbar';
  p.unb = S.t;
  if (!b.said) {
    b.said = 1;
    radio(inc, p.cs, '已到' + tacNm(B, best.f, best.c) + '，開始拆除樓梯路障！');
  }
}
/** 側欄：樓梯路障現在怎麼處理、還要多久 @param {any} R */
function tacRtfBarrHTML(R) {
  const hz = R.hz,
    b = hz && hz.barr;
  if (!b) return '';
  const L = hz.lad && !hz.lad.none ? hz.lad : null,
    bits = [];
  if (b.n && b.v)
    bits.push('警方拆除中 ' + Math.round((b.w || 0) * 100) + '%，約 ' + tacRS(Math.ceil((1 - (b.w || 0)) / b.v)));
  else bits.push('等警力到樓梯間拆除');
  if (L) bits.push(L.eta > 0 ? '梯子約 ' + tacRS(Math.ceil(L.eta)) + '後架好' : '可由外牆梯子進入');
  return '<div class="sub" style="color:#fdba74;margin-top:2px">🚧 樓梯路障：' + bits.join('；') + '</div>';
}
/** 路障拆除進度：樓梯間只容得下兩組同時作業，特勤有破門工具比較快 @param {any} b */
function tacRtfUnbar(inc, B, R, hz, b, dt) {
  const on = R.pol
    .filter((p) => p.state === 'unbar' && S.t - (p.unb || -9) < 1)
    .map((p) => 1 / (TAC_RTF_UNBAR_T[p.tier] || TAC_RTF_UNBAR_T.patrol))
    .sort((x, y) => y - x);
  b.n = Math.min(2, on.length);
  if (!b.n) return;
  // 救助車的油壓擴張器借給警方用，拆得更快
  const tool = B.sq.find((q) => (q.ty === 'resc' || q.usar) && !q.down);
  if (tool && !b.tool) {
    b.tool = 1;
    radio(inc, tool.cs, '油壓擴張器與圓盤切割器已借給警方拆樓梯路障。');
  }
  b.v = (on[0] + (on[1] || 0) * 0.6) * (tool ? 1.4 : 1);
  b.w = Math.min(1, (b.w || 0) + dt * b.v);
  if (b.w >= 1) tacRtfBarrClear(inc, B, hz, '樓梯間路障已拆出通道，攻堅組由樓梯推進！');
}

// ===== 每幀更新 =====
function tacRtfHazStep(inc, B, R, activeT, dt) {
  if (R.mode === 'psych' || R.mode === 'fist' || R.mode === 'brawl') return;
  const hz = R.hz || (R.hz = tacRtfHazInit(inc, B, R));
  hz.scanT = (hz.scanT || 0) - dt;
  if (hz.scanT <= 0) {
    hz.scanT = 0.5;
    hz.smk = B.cells.some((x) => x.f >= 0 && (x.s > TAC_RTF_SMK_S || x.h > TAC_RTF_SMK_H)) ? 1 : 0;
  }
  if (hz.smk) {
    tacRtfPolSmoke(inc, B, R, hz, dt);
    tacRtfThreatSmoke(inc, B, R, hz, activeT, dt);
  }
  if (hz.arson && !hz.lit) tacRtfArsonCornered(inc, B, R, hz, activeT, dt);
  if (hz.alarmChk > 0) {
    hz.alarmChk -= dt;
    // 警方確認：沒有火煙才會回報「研判為干擾」；真的有人縱火時不會有這則確認
    if (hz.alarmChk <= 0 && !hz.lit) radio(inc, '警方指揮', '火警發信機位置查無火煙，研判為嫌犯干擾。');
  }
  tacRtfBarrStep(inc, B, R, hz, activeT, dt);
}
function tacRtfHazInit(inc, B, R) {
  const hz = { smk: 0, arson: 0, lit: null, barr: /** @type {{ f: number } | null} */ (null), lad: null, unT: 0 };
  if (!inc.train && (R.mode === 'standoff' || R.mode === 'active' || R.terror)) {
    if (rng() < TAC_RTF_ARSON_P) hz.arson = 1;
    const pb = TAC_RTF_BARR_P[R.terror ? 'terror' : R.mode] || 0;
    const ex = tacRtfEx(B);
    const tf = Math.max(-1, ...R.threats.map((t) => t.f));
    if (tf > ex.f && rng() < pb) {
      hz.barr = { f: tf - 1 };
      B.sbar = { [tf - 1]: 1 };
      B._pv = -1;
      radio(
        inc,
        '警方指揮',
        '嫌犯於' +
          tacFlr(B, tf - 1) +
          '往' +
          tacFlr(B, tf) +
          '的樓梯間堆置桌櫃路障，警力無法由樓梯上樓，研議改由外牆架梯進入！',
      );
      tacEvt(inc, B, 'danger', '嫌犯在樓梯間設置路障');
    }
  }
  return hz;
}
/** 嫌犯按下火警發信機時呼叫：多半是干擾；縱火案則同時在鄰近空間點火 */
function tacRtfAlarmPressed(inc, B, R, t) {
  const hz = R.hz || (R.hz = tacRtfHazInit(inc, B, R));
  hz.alarmChk = 15;
  if (hz.arson && !hz.lit) tacRtfIgnite(inc, B, R, hz, t);
}
function tacRtfIgnite(inc, B, R, hz, t) {
  const cand = [t.c, ...B.L.N[t.c].nb].filter((c) => {
    const x = tacCel(B, t.f, c);
    return x && x.ty === 'room' && x.fu > 0.2;
  });
  if (!cand.length) return;
  // 往警方逼近的方向點火（擋住追兵），沒有警力在同層就點在自己附近
  const near = R.pol.find((p) => p.f === t.f);
  const c = near
    ? cand.reduce((a, b) =>
        tacPath(B, t.f, b, near.f, near.c).length < tacPath(B, t.f, a, near.f, near.c).length ? b : a,
      )
    : cand[Math.floor(rng() * cand.length)];
  const x = tacCel(B, t.f, c);
  x.h = Math.max(x.h, 0.28);
  x.s = Math.max(x.s, 0.2);
  hz.lit = { f: t.f, c, t: S.t };
  if (B.peak === undefined) B.peak = 0;
}
// 嫌犯被包圍時策略性縱火（僅縱火案）
function tacRtfArsonCornered(inc, B, R, hz, activeT, dt) {
  for (const t of activeT) {
    if (t.state !== 'pinned' && !R.pol.some((p) => tacRtfNear(B, p, t.f, t.c))) continue;
    if (rng() < dt * 0.05) {
      tacRtfIgnite(inc, B, R, hz, t);
      return;
    }
  }
}
// 員警在濃煙熱氣中：沒有拖帶傷患就往入口撤到無煙處
function tacRtfPolSmoke(inc, B, R, hz, dt) {
  const ex = tacRtfEx(B);
  for (const p of R.pol) {
    if (p.carry > 0 || p.f < 0 || !tacRtfSmoky(B, p.f, p.c)) continue;
    p.mt -= dt;
    if (p.mt > 0) continue;
    const pt = tacPath(B, p.f, p.c, ex.f, ex.c);
    if (pt.length) {
      p.f = pt[0][0];
      p.c = pt[0][1];
    }
    p.mt = (TAC_POL_TIER[p.tier] || TAC_POL_TIER.patrol).spd;
    p.hp = Math.max(0.2, (p.hp || 1) - 0.01);
    if (!(p.smkSaid > S.t - 60)) {
      p.smkSaid = S.t;
      radio(inc, p.cs, tacNm(B, p.f, p.c) + '濃煙熱氣竄入，本組沒有呼吸防護，撤至無煙區待命！');
    }
  }
}
// 嫌犯在煙裡：先往沒煙的鄰格逃；逃不掉就持續嗆傷，倒地後改列傷患
function tacRtfThreatSmoke(inc, B, R, hz, activeT, dt) {
  let down = false;
  for (const t of activeT) {
    const x = tacCel(B, t.f, t.c);
    if (!x || !tacRtfSmoky(B, t.f, t.c)) continue;
    t.smkT = (t.smkT || 0) + dt;
    if (t.smkT > 3) {
      const out = B.L.N[t.c].nb.find((c) => !tacRtfSmoky(B, t.f, c) && tacNb(B, t.f, t.c).includes(c));
      if (out !== undefined) {
        t.c = out;
        t.smkT = 0;
        continue;
      }
    }
    t.hp = Math.max(0, t.hp - dt * 0.02 * (x.s + 2 * x.h));
    if (t.hp > 0) continue;
    t.state = 'down';
    t.hide = 0;
    t.smkDown = 1;
    x.vic += 1;
    x.vh = Math.min(x.vh || 0.6, 0.45);
    x.sl = 0;
    B.vtot = (B.vtot || 0) + 1;
    down = true;
    radio(
      inc,
      '警方指揮',
      t.nm + '疑似遭濃煙嗆倒於' + tacNm(B, t.f, t.c) + '，威脅解除！該處煙熱過大，請消防進入救出（警方戒護後送）。',
    );
    tacEvt(inc, B, 'milestone', t.nm + '遭濃煙嗆倒，改列受困傷患');
  }
  if (down) tacRtfZones(B, true);
}
// 路障與梯子：判斷警方到不到得了嫌犯，到不了就借雙節梯／請攻堅梯車／最後破除路障
function tacRtfBarrStep(inc, B, R, hz, activeT, dt) {
  // 威脅排除後拆除路障
  if (hz.barr && !activeT.length) {
    hz.barr.clr = (hz.barr.clr || 0) + dt;
    if (hz.barr.clr >= 20) tacRtfBarrClear(inc, B, hz, '威脅排除，員警已拆除樓梯間路障，樓梯恢復通行。');
    return;
  }
  if (hz.barr) tacRtfUnbar(inc, B, R, hz, hz.barr, dt);
  if (hz.lad && hz.lad.eta > 0) {
    hz.lad.eta -= dt;
    if (hz.lad.eta <= 0) {
      if (hz.lad.kind === 'assault' && !hz.lad.veh) {
        // 攻堅梯車到場：跟其他警車一起停在外圍車位，特勤卸下梯具扛到窗下架設
        hz.lad.veh = { id: 9001, tier: 'aladder', arrT: S.t };
        hz.lad.eta = 20;
        radio(
          inc,
          '維安特勤',
          '攻堅梯車到場停靠外圍，卸下攻堅梯扛往' + tacNm(B, hz.lad.f, hz.lad.c) + '窗下架設（約 20 秒）！',
        );
      } else tacRtfLadRaise(inc, B, hz);
    }
  }
  hz.chkT = (hz.chkT || 0) - dt;
  if (hz.chkT > 0) return;
  hz.chkT = 2;
  const ex = tacRtfEx(B);
  const cut = activeT.filter((t) => t.f >= 0 && !tacRtfReach(B, ex.f, ex.c, t.f, t.c));
  // 最後目擊位置被煙封住、人其實在到得了的地方：改往有動靜的位置搜索，不要在入口空等
  for (const t of activeT) {
    if (t.seen || t.lkpF === undefined || cut.includes(t) || tacRtfReach(B, ex.f, ex.c, t.lkpF, t.lkpC)) t.lostT = 0;
    else if ((t.lostT = (t.lostT || 0) + 2) >= 10) {
      t.lostT = 0;
      t.lkpF = t.f;
      t.lkpC = t.c;
      radio(inc, '警方指揮', '原搜索位置進不去，' + tacNm(B, t.f, t.c) + '附近有動靜，改往該處搜索！');
    }
  }
  if (!cut.length) {
    hz.unT = 0;
    return;
  }
  hz.unT += 2;
  const t = cut[0];
  const viaLad = (B.ladders || []).some(
    (l) => l.ready && tacLadderOpenAt(B, l.f, l.c).length && tacRtfReach(B, l.f, l.c, t.f, t.c),
  );
  if (!viaLad && !hz.lad) tacRtfLadPlan(inc, B, R, hz, t);
  if (hz.barr) {
    if (hz.unT < TAC_RTF_BREACH_T) return;
    hz.unT = 0;
    tacRtfBarrClear(inc, B, hz, '特勤以破門彈與油壓擴張器強行破除樓梯間路障，攻堅組由樓梯推進！');
    return;
  }
  if (hz.unT < TAC_RTF_FLEE_T) return;
  // 煙熱圍困、沒有任何路線：嫌犯撐不住冒煙往出口逃竄，每次檢查走一格，直到警方到得了（煙熱傷害照算）
  for (const x of cut) {
    const pt = tacPath(B, x.f, x.c, ex.f, ex.c);
    if (!pt.length || pt[0][0] < 0) continue;
    x.hide = 0;
    x.f = x.lkpF = pt[0][0];
    x.c = x.lkpC = pt[0][1];
  }
  if (!(hz.fleeSaid > S.t - 60)) {
    hz.fleeSaid = S.t;
    radio(inc, '警方指揮', '受困嫌犯耐不住煙熱冒險移動，各組注意！');
  }
}
function tacRtfBarrClear(inc, B, hz, msg) {
  hz.barr = null;
  delete B.sbar;
  B._pv = -1;
  radio(inc, '警方指揮', msg);
  tacEvt(inc, B, 'milestone', '樓梯間路障已排除');
}
