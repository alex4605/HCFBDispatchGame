// 戰術指揮：高危 RTF 民眾與傷亡（民眾初始化、逃生路徑、警員／消防／民眾中彈負傷、民眾每幀行為）
// 由 tac-rtf.js／tac-rtf-ai.js 呼叫
// 接續檔：tac-rtf-civ-step.js（躲藏、鎖門、反抗、逃跑）
'use strict';
// RTF 交火／受攻擊受傷機率分級：警員極低（防彈背心／盾牌與戰術掩蔽）、消防員中（無武器交火防護有限）、民眾高（無防護）
const TAC_RTF_HIT = {
  pol: {
    patrol: 0.015,
    swat: 0.008,
    npasog: 0.005,
    infantry: 0.006,
    reserve: 0.01,
    marine: 0.004,
    ambushPatrol: 0.035,
    ambushSpec: 0.015,
  },
  fire: { rtf: 0.28, unescorted: 0.42 },
  civ: { exposed: 0.78, fight: 0.8, hiding: 0.65 },
};

/** 民眾在一間裡站的位置：sx、sy 是他自己的偏移（約 ±0.14、±0.12 格），空間大就站開一點 @param {any} B @param {number} c @param {number} sx @param {number} sy */
function tacCvSpot(B, c, sx, sy) {
  const p = tacRtfCellPt(B, c),
    n = B.L.N[c] || { gw: 0, gh: 0 },
    k = (/** @type {number} */ w, /** @type {number} */ s) => Math.max(0.6, Math.min(5, (w - 0.24) / s));
  return [p[0] + sx * k(n.gw, 0.28), p[1] + sy * k(n.cy === undefined ? n.gh : 0, 0.24)];
}

// 依情境配置現場可行動民眾：Run（跑離，為主）、Hide（躲藏，為主）、Fight（反擊，極少）
function tacRtfCivInit(inc, B, R, mode, okRooms, t0) {
  const rnd = rng,
    pk = (a) => a[Math.floor(rnd() * a.length)];
  const tot =
    inc.train === 6
      ? 4
      : mode === 'active'
        ? tacRint(30, 50)
        : tacRtfIsBrawl(mode)
          ? mode === 'fist'
            ? tacRint(3, 6)
            : tacRint(4, 7)
          : tacRint(15, 30);
  const hasFight = !inc.train && mode !== 'fist' && rnd() < (mode === 'active' ? 0.25 : 0.18) ? 1 : 0;
  const rem = Math.max(0, tot - hasFight);
  // 孤狼隨機攻擊：跑離略多於躲藏；對峙戒護：躲藏略多於跑離；徒手鬥毆：路人多半迅速逃離現場
  let nRun = Math.max(1, Math.round(rem * (mode === 'fist' ? 0.72 : mode === 'active' ? 0.58 : 0.4)));
  let nHide = Math.max(0, rem - nRun);
  if (rem >= 2 && nHide === 0) {
    nHide = 1;
    nRun = rem - 1;
  }
  const roles = [];
  for (let i = 0; i < nRun; i++) roles.push('run');
  for (let i = 0; i < nHide; i++) roles.push('hide');
  for (let i = 0; i < hasFight; i++) roles.push('fight');
  const safeRooms = okRooms.filter((x) => !(x.f === t0.f && x.c === t0.c));
  const roomPool = safeRooms.length ? safeRooms : okRooms;
  const nearT = roomPool.filter((x) => x.f === t0.f && tacRtfZone(B, x.f, x.c) !== 'cold');
  const warmCold = roomPool.filter((x) => tacRtfZone(B, x.f, x.c) !== 'hot');
  const hCells = B.cells.filter(
    (x) => x.ty === 'hall' && !(x.f === t0.f && x.c === t0.c) && tacRtfZone(B, x.f, x.c) !== 'hot',
  );
  const runPool = warmCold.concat(hCells.slice(0, 3));
  for (let i = 0; i < roles.length; i++) {
    const role = roles[i];
    const cell =
      role === 'fight'
        ? nearT.length
          ? pk(nearT)
          : pk(roomPool)
        : role === 'run'
          ? runPool.length
            ? pk(runPool)
            : pk(roomPool)
          : warmCold.length
            ? pk(warmCold)
            : pk(roomPool);
    if (!cell) continue;
    const sx = (rnd() - 0.5) * 0.28,
      sy = (rnd() - 0.5) * 0.24;
    const at = tacCvSpot(B, cell.c, sx, sy);
    R.civs.push({
      id: i + 1,
      role,
      state: role === 'hide' ? 'hiding' : 'active',
      f: cell.f,
      c: cell.c,
      vf: cell.f,
      vgx: at[0],
      vgy: at[1],
      slotX: sx,
      slotY: sy,
      ang: rnd() * TAU,
      walk: rnd() * 6,
      mv: 0,
      mt: 0.6 + rnd() * 1.2,
      calmT: 0,
      fought: 0,
      spot: role === 'hide' ? pk(TAC_RTF_HIDE) : '',
      seed: 100 + i * 17,
      pk: [cell.f, cell.c, 70 + i, '', 0],
    });
  }
}

// 民眾逃生尋路（避開活動中的嫌犯與上鎖房門，傾向走遠離威脅的安全路線前往出口）
function tacRtfCivPath(B, R, activeT, f0, c0, ef, ec) {
  if (f0 === ef && c0 === ec) return [];
  const W = B.W,
    key = (f, c) => f * W + c,
    st = key(f0, c0),
    gl = key(ef, ec);
  const dist = new Map([[st, 0]]),
    prev = /** @type {Map<number, number[] | null>} */ (new Map([[st, null]])),
    pq = [[0, f0, c0]];
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [d, f, c] = /** @type {number[]} */ (pq.shift()),
      k = key(f, c);
    if (d > (dist.get(k) ?? 1e9)) continue;
    if (k === gl) break;
    for (const [nf, nc] of tacAdj(B, f, c)) {
      if (nf < 0) continue;
      if (nf === f && R.locks.has(tacRtfEdge(f, c, nc))) continue;
      let w = nf !== f ? 2.2 : 1.5;
      for (const t of activeT) {
        if (t.hide) continue;
        if (t.f === nf && t.c === nc) w += 50;
        else if (t.f === nf && B.L.N[t.c].nb.includes(nc)) w += 16;
      }
      const nk = key(nf, nc),
        nd = d + w;
      if (nd < (dist.get(nk) ?? 1e9)) {
        dist.set(nk, nd);
        prev.set(nk, [f, c]);
        pq.push([nd, nf, nc]);
      }
    }
  }
  if (!prev.has(gl)) return [];
  const out = [];
  let cur = [ef, ec];
  while (key(cur[0], cur[1]) !== st) {
    out.push(cur);
    const p = prev.get(key(cur[0], cur[1]));
    if (!p) return [];
    cur = p;
  }
  out.reverse();
  return out;
}

// 警員交火負傷檢定（非常低機率；負傷員警改以倒地傷患等待 RTF／警消急救送醫）
function tacRtfHurtPol(inc, B, R, p, ambush, t) {
  if (!p || p.n <= 1 || (R.polWounded || 0) >= (R.maxPolInj || 2)) return false;
  const pw = R.mode === 'psych' && t ? TAC_PSYCH_WPN[t.pwk] || TAC_PSYCH_WPN.fists : null;
  const prob =
    (ambush
      ? p.tier === 'patrol'
        ? TAC_RTF_HIT.pol.ambushPatrol
        : TAC_RTF_HIT.pol.ambushSpec
      : TAC_RTF_HIT.pol[p.tier] || TAC_RTF_HIT.pol.patrol) *
    (pw ? pw.hit * Math.min(1.3, 0.45 + pw.dmg * 0.5) : 1) *
    ((t && t.fp) || 1) *
    (R.mode === 'fist' ? 0.25 : 1);
  if (rng() >= prob) return false;
  p.n = Math.max(1, p.n - 1);
  if (p.mem && p.mem.length > p.n) p.mem.length = p.n;
  R.polWounded = (R.polWounded || 0) + 1;
  if (pw) {
    // 精神急症：員警遭患者手持器械所傷，由同組隊友帶出交救護車後送（不在屋內留下待救受困者）
    const pp = tacRtfPos(B, p);
    R.marks.push({ f: p.f, x: pp[0], y: pp[1], txt: '🩸警員負傷', t: 7, maxT: 7 });
    tacPatient(inc, B, pw.blade ? 0.4 + rng() * 0.2 : 0.55 + rng() * 0.25, p.cs);
    radio(
      inc,
      p.cs,
      '壓制過程中一名警員遭患者以' +
        pw.nm +
        (pw.blade ? '割傷' : '擊傷') +
        '，' +
        (pw.blade ? '防彈背心未能護住手臂，' : '') +
        '隊友帶出交救護組處置，其餘警力持續控制患者！',
    );
    tacEvt(inc, B, 'danger', '警員遭失控患者以' + pw.nm + '所傷（' + tacNm(B, p.f, p.c) + '）');
    return true;
  }
  const x = tacCel(B, p.f, p.c);
  if (x) {
    const vh = 0.52 + rng() * 0.22;
    x.vh = x.vic > 0 ? Math.min(x.vh || 1, vh) : vh;
    x.vic = (x.vic || 0) + 1;
    B.vtot = (B.vtot || 0) + 1;
    x.polInj = (x.polInj || 0) + 1;
    x.polRep = 1;
    x.rep = 1;
    x.srch = Math.max(x.srch, 1);
  }
  const pp = tacRtfPos(B, p);
  R.marks.push({ f: p.f, x: pp[0], y: pp[1], txt: '🩸警員負傷', t: 7, maxT: 7 });
  radio(
    inc,
    p.cs,
    R.mode === 'fist'
      ? '壓制拉扯時 ' + tacNm(B, p.f, p.c) + ' 一名員警遭推擠挫傷，隊友支援隔開，請求 RTF／救護評估！'
      : R.mode === 'brawl' || (t && t.knife)
        ? '緊急通報！' +
          tacNm(B, p.f, p.c) +
          ' 一名警員遭' +
          (t && t.knife ? '刀械' : '器械') +
          '砍傷倒地，隊友掩護止血，請求 RTF／救護接應！'
        : '緊急通報！交火中 ' + tacNm(B, p.f, p.c) + ' 一名警員中彈負傷倒地，隊友掩護止血，請求 RTF／救護接應！',
  );
  tacEvt(
    inc,
    B,
    'danger',
    (R.mode === 'fist' ? '員警壓制衝突拉扯負傷（' : '警員交火負傷（') + tacNm(B, p.f, p.c) + '）',
  );
  return true;
}

// 消防員遭威脅攻擊檢定（中機率受傷；遇熱區突變或未擊中亦迫使急撤並同步已知熱區）
function tacRtfHurtFire(inc, B, R, t, q) {
  if (!q || q.down || q.f < 0 || q.ty === 'robot') return false;
  if (R.mode === 'psych' && q.psyHitT > S.t) {
    if (!q.rtfLock) {
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
    }
    return false;
  } // 剛在暴力爆發瞬間受傷撤離中，不重複判定
  const tp = tacRtfPos(B, t),
    qp = tacRtfCellPt(B, q.c);
  const isMelAtk = tacRtfIsBrawl(R.mode) || R.mode === 'psych' || t.knife ? 1 : 0;
  R.shots.push({
    f: t.f,
    x0: tp[0],
    y0: tp[1],
    x1: qp[0] + (rng() - 0.5) * 0.16,
    y1: qp[1] + (rng() - 0.5) * 0.16,
    fromPol: 0,
    tier: 'threat',
    melee: isMelAtk,
    t: isMelAtk ? 0.35 : 0.28,
    maxT: isMelAtk ? 0.35 : 0.28,
  });
  tacRtfRevealZone(B, q.f, q.c);
  tacRtfRevealZone(B, t.f, t.c);
  const wasShift = !!(q.hotLagT > 0 || q.rtfPh === 'retreat');
  q.hotLagT = 0;
  let armor = q.vcfg && q.vcfg.rtfArmor ? q.vcfg.rtfArmor : 0;
  for (const u of onScene(inc)) if (u.st === 'work' && u.vstats && u.vstats.rtfArmor > armor) armor = u.vstats.rtfArmor;
  const emsG = q.ty === 'ems' ? hqGearStats().ems : null;
  const stabOn = !!(emsG && emsG.stabVest);
  const pw = R.mode === 'psych' ? TAC_PSYCH_WPN[t.pwk] || TAC_PSYCH_WPN.fists : null;
  const noPolP = R.mode === 'psych' && (!R.pol || !R.pol.length);
  const isBlunt = (tacRtfIsBrawl(R.mode) || R.mode === 'psych') && !t.knife && !(pw && pw.blade);
  const hHitM = isBlunt ? tacHelmetHitMult(q, false) : 1;
  const hDmgM = isBlunt ? tacHelmetDmgMult(q, false) : 1;
  const helmOn = hDmgM < 1;
  const prob = Math.min(
    0.94,
    (q.rtfLock ? TAC_RTF_HIT.fire.rtf : TAC_RTF_HIT.fire.unescorted) *
      (1 - armor * 0.55) *
      (stabOn ? emsG.stabHitMult : 1) *
      hHitM *
      (pw ? pw.hit : 1) *
      (noPolP ? 1.65 : 1) *
      (R.mode === 'fist' ? 0.6 : 1) *
      (t.fp || 1),
  );
  if (rng() < prob) {
    R.ffWounded = (R.ffWounded || 0) + 1;
    const dmg =
      (inc.train === 6 || inc.train === 7 ? 0.22 + rng() * 0.1 : 0.34 + rng() * 0.22) *
      (1 - armor * 0.5) *
      (stabOn ? emsG.stabDmgMult : 1) *
      hDmgM *
      (pw ? pw.dmg * (stabOn ? pw.vest : 1) : 1) *
      (noPolP ? 1.25 : 1) *
      (R.mode === 'fist' ? 0.65 : 1);
    q.hp = Math.max(inc.train === 6 || inc.train === 7 ? 0.38 : 0.22, q.hp - dmg);
    q.inj = 1;
    const mel = tacRtfIsBrawl(R.mode) || R.mode === 'psych' || t.knife,
      who = R.mode === 'psych' ? '失控患者' : R.mode === 'fist' ? '鬥毆民眾' : t.knife ? '持刀攻擊者' : '滋事者',
      wp =
        R.mode === 'psych'
          ? t.wpn || '拳腳／抓扯'
          : R.mode === 'fist'
            ? '徒手拳腳'
            : t.wpn || (t.knife ? '刀' : '器械');
    R.marks.push({
      f: q.f,
      x: qp[0],
      y: qp[1],
      txt:
        stabOn && helmOn
          ? '🦺防刺衣＋岩盔緩衝'
          : stabOn
            ? '🦺防刺背心緩衝'
            : helmOn
              ? '⛑️頭盔緩衝鈍擊'
              : armor > 0
                ? '🦺防護衣緩衝負傷'
                : mel
                  ? '🩸人員遭攻擊負傷'
                  : '🩸消防員中彈負傷',
      t: 7,
      maxT: 7,
    });
    radio(
      inc,
      q.cs,
      (wasShift
        ? mel
          ? '撤退途中遭' + who + '以' + wp + '攻擊！'
          : '熱區突變撤退途中遭武裝嫌犯開火擊中！'
        : mel
          ? '遭' + who + '以' + wp + '攻擊' + (noPolP ? '（無警力保護）' : '') + '！'
          : '遭武裝嫌犯攻擊！') +
        tacNm(B, q.f, q.c) +
        (stabOn && helmOn
          ? '防刺背心與頭盔有效吸收衝擊，僅輕微擦挫傷，立即退回安全區！'
          : stabOn
            ? '防刺背心成功吸收主要衝擊，救護員僅輕微擦挫傷，立即退回安全區！'
            : helmOn
              ? q.ty === 'ems'
                ? 'ABS 救護岩盔護住頭部緩衝鈍擊，輕傷退回安全區！'
                : '專業救助盔緩衝頭部衝擊，輕傷退回安全區！'
              : armor > 0
                ? '防彈背心吸收部分衝擊，隊員輕傷急撤回冷區！'
                : '隊員負傷，緊急撤回冷區！'),
    );
    tacEvt(inc, B, 'danger', '現場人員遭攻擊負傷（' + q.cs + '）');
    if (q.hp < 0.3) {
      if (q.rtfLock) tacRtfUnlock(inc, B, q, '', true);
      tacDown(inc, B, q, mel ? '遭' + who + '擊傷倒地' : '遭武裝嫌犯攻擊倒地');
    } else {
      if (q.rtfLock) q.rtfPh = 'retreat';
      else q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
    }
    return true;
  }
  if (!(q._rtfMissW > S.t)) {
    q._rtfMissW = S.t + 10;
    const melM = tacRtfIsBrawl(R.mode) || R.mode === 'psych' || t.knife,
      whoM = R.mode === 'psych' ? '失控患者' : R.mode === 'fist' ? '鬥毆民眾' : t.knife ? '持刀攻擊者' : '滋事者';
    radio(
      inc,
      q.cs,
      melM
        ? wasShift
          ? '撤退途中遭' + whoM + '撲抓，幸及時閃開，全速撤回冷區！'
          : '遭' + whoM + '揮打撲抓，幸及時閃開！立即拉開距離撤回冷區！'
        : wasShift
          ? '熱區突變急撤途中遭嫌犯開火！幸未擊中，全速撤回冷區！'
          : '遭嫌犯開火威脅，幸未擊中！立即撤回冷區掩蔽！',
    );
  }
  if (q.rtfLock && q.rtfPh !== 'out') {
    q.rtfPh = 'retreat';
    q.tf = -1;
    q.tc = 0;
  } else if (!q.rtfLock) {
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
  }
  return false;
}

// 民眾遭威脅攻擊檢定（高機率受傷；受傷倒地轉為現場傷患待救護車後送）
function tacRtfHurtCiv(inc, B, R, t, cv, ctx) {
  if (!cv || !tacCvIn(cv)) return false;
  cv.ct = null;
  cv.gp = 0;
  const tp = tacRtfPos(B, t),
    cp = tacRtfPos(B, cv);
  R.shots.push({
    f: t.f,
    x0: tp[0],
    y0: tp[1],
    x1: cp[0] + (rng() - 0.5) * 0.14,
    y1: cp[1] + (rng() - 0.5) * 0.14,
    fromPol: 0,
    tier: 'threat',
    t: 0.28,
    maxT: 0.28,
  });
  const prob = Math.min(
    0.95,
    (ctx === 'fight' ? TAC_RTF_HIT.civ.fight : ctx === 'hiding' ? TAC_RTF_HIT.civ.hiding : TAC_RTF_HIT.civ.exposed) *
      (1 + (((t && t.fp) || 1) - 1) * 0.4),
  );
  if (rng() < prob) {
    cv.state = 'down';
    R.civWounded = (R.civWounded || 0) + 1;
    const x = tacCel(B, cv.f, cv.c);
    if (x) {
      const vh = 0.4 + rng() * 0.28;
      x.vh = x.vic > 0 ? Math.min(x.vh || 1, vh) : vh;
      x.vic = (x.vic || 0) + 1;
      B.vtot = (B.vtot || 0) + 1;
      if (t.seen || R.pol.some((p) => tacRtfNear(B, p, cv.f, cv.c))) {
        x.rep = 1;
        x.srch = Math.max(x.srch, 1);
      }
    }
    R.marks.push({
      f: cv.f,
      x: cp[0],
      y: cp[1],
      txt: ctx === 'fight' ? '🩸反擊民眾倒地' : '🩸民眾遭攻擊',
      t: 7,
      maxT: 7,
    });
    if (ctx === 'fight' || !(R.civAtkRad > S.t)) {
      R.civAtkRad = S.t + 10;
      radio(
        inc,
        '現場通報',
        ctx === 'fight'
          ? '勇敢民眾於' + tacNm(B, cv.f, cv.c) + '試圖反擊牽制嫌犯，遭攻擊受傷倒地！'
          : tacNm(B, cv.f, cv.c) + '傳出尖叫與攻擊聲，逃生民眾遭襲受傷倒地！',
      );
    }
    tacEvt(inc, B, 'danger', (ctx === 'fight' ? '反擊民眾受傷（' : '民眾遭攻擊受傷（') + tacNm(B, cv.f, cv.c) + '）');
    return true;
  }
  // 僥倖未中：立刻轉為跑離
  cv.role = 'run';
  cv.state = 'active';
  cv.mt = 0;
  return false;
}
