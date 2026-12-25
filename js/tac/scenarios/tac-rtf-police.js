// RTF 自主警力行動：圍堵、搜索、攻堅、護衛、互毆、尋獲與結案階段
// 由 tac-rtf-ai.js 拆出：載入順序緊接在 tac-rtf-ai.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// 自主警力行動：圍堵→情報→搜索（含進房搜索躲藏者）→破門震撼彈攻堅→交火壓制＋護衛 RTF＋冷區員警急救搬運
function tacRtfPolice(inc, B, R, activeT, ex, hasSpec, dt) {
  const dmg = new Map();
  // 每幀只算一次：暖區是否有傷患、留守冷區的員警、尚無人處理的冷區傷患
  const hasWarmVic = B.cells.some((x) => x.vic > 0 && tacRtfZone(B, x.f, x.c) === 'warm');
  const reserve =
    hasWarmVic && R.pol.length >= 2
      ? R.pol.find((x) => !x.rtfQ && (x.tier === 'patrol' || x.tier === 'reserve'))
      : null;
  for (const p of R.pol) {
    const cfg = TAC_POL_TIER[p.tier] || TAC_POL_TIER.patrol;
    if (p.blindT > 0) p.blindT = Math.max(0, p.blindT - dt);
    if (p.supT > 0) p.supT = Math.max(0, p.supT - dt);
    if (p.state !== 'search') p.srT = 0;
    tacRtfNotify(inc, B, R, p);
    if (p.rtfQ) {
      tacRtfEscort(inc, B, R, p, activeT);
      continue;
    }
    if (p.carry > 0) {
      tacRtfCarryOut(inc, B, p, ex, dt, 'cordon', '已將冷區傷患搬運出建物交由現場救護人員接手！');
      continue;
    }
    // 陪民眾走出去、正在確認身分的，先把手上的事做完
    if (tacRtfGuide(inc, B, R, p, activeT, ex, dt)) continue;
    if (p.state === 'meet') continue;
    if (tacRtfSeek(B, R, p, activeT, dt)) continue;
    // 留 1 組員警在冷區入口：協助冷區傷患，並作為 RTF 編成的待命警力
    if (p === reserve) {
      const cv = B.cells.find(
        (x) =>
          x.vic > 0 && tacRtfZone(B, x.f, x.c) === 'cold' && !B.sq.some((q) => !q.down && q.f === x.f && q.c === x.c),
      );
      p.tgtF = -1;
      p.tgtC = -1;
      if (cv) {
        p.state = 'aid';
        p.tgtK = cv.f * B.W + cv.c;
        if (p.f === cv.f && p.c === cv.c)
          tacRtfAid(inc, B, p, cv, dt, '完成冷區' + tacNm(B, cv.f, cv.c) + '傷患止血，正搬運往出口！');
        else tacRtfWalk(B, p, cv.f, cv.c, dt);
      } else {
        p.state = 'cordon';
        if (p.f !== ex.f || p.c !== ex.c) tacRtfWalk(B, p, ex.f, ex.c, dt);
      }
      continue;
    }
    // 對峙模式且情資尚未完成：一般員警維持圍堵封鎖，不盲目突入
    if (R.mode === 'standoff' && R.intel < 100 && p.tier === 'patrol') {
      p.state = R.phase === 'intel' ? 'intel' : 'cordon';
      p.tgtF = -1;
      p.tgtC = -1;
      continue;
    }
    tacRtfHunt(inc, B, R, p, cfg, activeT, hasSpec, dmg, dt);
  }
  return dmg;
}

// 護衛中的警組：緊跟所屬 RTF 消防組；威脅突入時待察覺反應（非瞬間全知）後火力掩護其急撤回冷區
function tacRtfEscort(inc, B, R, p, activeT) {
  const q = B.sq.find((x) => x.u === p.rtfQ);
  if (!q || q.down || !q.rtfLock || (q.f < 0 && q.rtfPh === 'out')) {
    p.rtfQ = null;
    p.state = 'cordon';
    return;
  }
  p.state = 'escort';
  p.tgtF = -1;
  p.tgtC = -1;
  // 走到一半路被路障或濃煙切斷：退回冷區，不要在樓下空等
  if (q.rtfPh === 'in' && q.tf >= 0 && !(p.cutT > S.t)) {
    p.cutT = S.t + 1;
    if (!tacRtfTeamReach(B, q, q.tf, q.tc)) {
      radio(inc, p.cs, '往' + tacNm(B, q.tf, q.tc) + '的樓梯不通，護送 ' + q.cs + ' 先退回冷區等通道打開。');
      q.rtfPh = 'out';
      q.tf = -1;
      q.tc = 0;
    }
  }
  if (q.f >= 0) {
    p.f = q.f;
    p.c = q.c;
  }
  const nearT = activeT.find((t) => !t.hide && tacRtfNear(B, { f: q.f, c: q.c }, t.f, t.c));
  // 若 RTF 尚在熱區突變察覺延遲初期（> 0.6s），警組亦須短暫反應，避免瞬間無敵消弭突變風險
  if (nearT && q.rtfPh !== 'out' && q.rtfPh !== 'retreat' && (!(q.hotLagT > 0) || q.hotLagT <= 0.6)) {
    q.hotLagT = 0;
    tacRtfRevealZone(B, q.f, q.c);
    tacRtfRevealZone(B, nearT.f, nearT.c);
    q.rtfPh = 'retreat';
    q.tf = -1;
    q.tc = 0;
    nearT.state = 'pinned';
    const pp = tacRtfPos(B, p),
      tp = tacRtfPos(B, nearT);
    const melE = tacRtfIsBrawl(R.mode) || R.mode === 'psych' ? 1 : 0;
    R.shots.push({
      f: p.f,
      pid: p.id,
      mi: 0,
      x0: pp[0],
      y0: pp[1],
      x1: tp[0],
      y1: tp[1],
      fromPol: 1,
      tier: p.tier,
      melee: melE,
      t: melE ? 0.35 : 0.24,
      maxT: melE ? 0.35 : 0.24,
    });
    radio(
      inc,
      p.cs,
      R.mode === 'fist'
        ? '衝突波及警戒區！以盾牌警棍擋護 ' + q.cs + ' 緊急撤回冷區！'
        : R.mode === 'brawl'
          ? '持械滋事者逼近暖區！警示壓制掩護 ' + q.cs + ' 緊急撤回冷區！'
          : '威脅突入迫近暖區！火力掩護 ' + q.cs + ' 緊急撤回冷區！',
    );
  }
}

// 追緝最近的威脅：已目視直追；未目視先到最後目擊位置（LKP）進房搜索，沒有再往相鄰空間推進
function tacRtfHunt(inc, B, R, p, cfg, activeT, hasSpec, dmg, dt) {
  let bestT = null,
    bestD = 999,
    bestP = null,
    goal = null;
  for (const t of activeT) {
    const gf = t.seen ? t.f : t.lkpF,
      gc = t.seen ? t.c : t.lkpC;
    // 走不到的目標不算數（路障、濃煙）：空路徑只有在人已經在那一格時才代表抵達
    const rt = tacRtfRoute(B, p, gf, gc);
    if (rt && rt.d < bestD) {
      bestD = rt.d;
      bestT = t;
      bestP = rt;
      goal = [gf, gc];
    }
  }
  if (!bestT) {
    tacRtfBlocked(inc, B, R, p, dt);
    return;
  }
  p.tgtF = goal[0];
  p.tgtC = goal[1];
  // 抵達 LKP 卻未目視：進房搜索（手電筒逐一檢查桌下、櫃內等死角）
  if (!bestT.seen && bestD === 0) {
    p.state = 'search';
    p.brT = 0;
    p.srT = (p.srT || 0) + dt * (p.blindT > 0 ? 0.6 : 1);
    if (p.srT < (TAC_POL_SRCH[p.tier] || 4)) return;
    p.srT = 0;
    const k = p.f * B.W + p.c;
    R.srchd.set(k, S.t);
    if (bestT.hide && bestT.f === p.f && bestT.c === p.c) {
      tacRtfFound(inc, B, R, p, bestT);
      return;
    }
    // 這裡沒人：往相鄰、近期沒搜過的空間推進（偏向嫌犯實際方向，以免無止境亂搜）
    const adj = tacAdj(B, p.f, p.c).filter((a) => a[0] >= 0);
    if (!adj.length) return;
    const fresh = adj.filter((a) => !(S.t - (R.srchd.get(a[0] * B.W + a[1]) || -999) < 40));
    const toward = tacPath(B, p.f, p.c, bestT.f, bestT.c)[0];
    const nx =
      toward && (rng() < 0.6 || !fresh.length)
        ? toward
        : (fresh.length ? fresh : adj)[Math.floor(rng() * (fresh.length ? fresh : adj).length)];
    bestT.lkpF = nx[0];
    bestT.lkpC = nx[1];
    radio(inc, p.cs, tacNm(B, p.f, p.c) + '搜索完畢無發現，推進搜索' + tacNm(B, nx[0], nx[1]) + '。');
    return;
  }
  if (bestT.seen && tacRtfNear(B, p, bestT.f, bestT.c)) {
    // 門遭反鎖：一般員警對峙等待特勤；霹靂／NPASOG 破門＋震撼彈突入
    const lk = tacRtfEdge(p.f, p.c, bestT.c);
    if (p.c !== bestT.c && R.locks.has(lk)) {
      if (p.tier === 'patrol') {
        p.state = 'standoff';
        return;
      }
      p.state = 'breach';
      p.brT = (p.brT || 0) + dt;
      if (p.brT >= (p.tier === 'npasog' || p.tier === 'marine' ? 1.8 : 2.5)) {
        p.brT = 0;
        R.locks.delete(lk);
        bestT.stunT = 3.8;
        bestT.state = 'pinned';
        const tp = tacRtfPos(B, bestT);
        R.flashes.push({ f: bestT.f, x: tp[0], y: tp[1], t: 0.75, maxT: 0.75 });
        if (TAC.open && TAC.id === inc.id) {
          sfxBreach();
          sfxFlashbang();
        }
        radio(inc, p.cs, '破門成功！投擲震撼彈突入' + tacNm(B, bestT.f, bestT.c) + '攻堅！');
      }
      return;
    }
    p.brT = 0;
    const standoff = R.mode === 'standoff' && p.tier === 'patrol' && !hasSpec;
    p.state = standoff ? 'standoff' : 'engage';
    if (p.supT > 0) return; // 遭突襲壓制：短暫無法還擊
    const mult = (standoff ? 0.45 : 1) * (tacRtfObscured(R, bestT.f, bestT.c) ? 0.55 : 1) * (p.blindT > 0 ? 0.5 : 1);
    dmg.set(bestT.id, (dmg.get(bestT.id) || 0) + cfg.atk * mult * (1 + p.n * 0.06));
    if (bestT.state === 'active' && cfg.pin >= 0.55) bestT.state = 'pinned';
    p.fireT -= dt;
    if (p.fireT <= 0) {
      p.fireT =
        (standoff
          ? 1.6 + rng() * 1.3
          : p.tier === 'npasog' || p.tier === 'marine'
            ? 0.35 + rng() * 0.35
            : p.tier === 'swat' || p.tier === 'infantry'
              ? 0.45 + rng() * 0.4
              : p.tier === 'reserve'
                ? 0.68 + rng() * 0.55
                : 0.85 + rng() * 0.7) * (p.blindT > 0 ? 1.6 : 1);
      const pp = tacRtfPos(B, p),
        tp = tacRtfPos(B, bestT),
        bursts = p.tier === 'patrol' ? 1 : 2;
      let mi = Math.floor(rng() * Math.min(p.n, p.tier === 'swat' ? 3 : 2));
      if ((p.tier === 'swat' || tacRtfIsBrawl(R.mode)) && mi === 0 && p.n > 1) mi = 1; // 盾牌手不揮射
      const useSpray = R.mode === 'fist' && rng() < 0.42 ? 1 : 0;
      for (let bi = 0; bi < bursts; bi++)
        R.shots.push({
          f: p.f,
          pid: p.id,
          mi,
          x0: pp[0],
          y0: pp[1],
          x1: tp[0] + (rng() - 0.5) * 0.14,
          y1: tp[1] + (rng() - 0.5) * 0.14,
          fromPol: 1,
          tier: p.tier,
          melee: R.mode === 'psych' || tacRtfIsBrawl(R.mode) ? 1 : 0,
          spray: useSpray,
          fist: R.mode === 'fist' ? 1 : 0,
          t: (useSpray ? 0.44 : 0.24) + bi * 0.08,
          maxT: (useSpray ? 0.44 : 0.24) + bi * 0.08,
        });
      // 槍聲由 tac-siren.js 依射手武器（手槍／衝鋒槍／突擊步槍）統一發出
      p.recT = 0.12;
      p.recI = mi;
      if (S.t - (R.lastComT || 0) >= 14) {
        R.lastComT = S.t;
        radio(
          inc,
          p.cs,
          R.mode === 'psych'
            ? '於' + tacNm(B, bestT.f, bestT.c) + '以警棍、電擊槍與優勢警力壓制失控患者準備上銬！'
            : standoff
              ? '與' + bestT.nm + '於' + tacNm(B, bestT.f, bestT.c) + '外持槍對峙警戒中，已封鎖通道待特勤到場！'
              : bestT.knife
                ? '於' + tacNm(B, bestT.f, bestT.c) + '持槍喝令' + bestT.nm + '放下刀械，保持安全距離，必要時開槍制止！'
                : R.mode === 'fist'
                  ? '於' + tacNm(B, bestT.f, bestT.c) + '以盾牌隔開雙方，警棍與辣椒水壓制' + bestT.nm + '中！'
                  : R.mode === 'brawl'
                    ? '於' + tacNm(B, bestT.f, bestT.c) + '以盾牌隔開雙方，警棍、電擊槍壓制' + bestT.nm + '中！'
                    : '於' + tacNm(B, bestT.f, bestT.c) + '與' + bestT.nm + '駁火壓制中，持續火力牽制！',
        );
      }
    }
    return;
  }
  p.brT = 0;
  p.state = 'advance';
  if (bestP && bestP.nx) {
    p.mt -= dt;
    if (p.mt <= 0) {
      p.f = bestP.nx.f;
      p.c = bestP.nx.c;
      p.mt = cfg.spd * (bestP.nx.climb ? 6 : 1);
    }
  }
}

// 持械互毆：同處或相鄰的敵對兩派互相揮砍；被砍到體力見底的一方倒地（變成傷患，等警方控制後由 RTF 救出），最多 2 人
function tacRtfBrawlFight(inc, B, R, t, activeT, dt) {
  if (t.state === 'pinned') return false;
  t.brwT = (t.brwT === undefined ? 0.5 + rng() * 2 : t.brwT) - dt;
  if (t.brwT > 0) return false;
  t.brwT = 1.4 + rng() * 1.8;
  const N = B.L.N,
    riv = activeT.find(
      (o) =>
        o !== t &&
        o.fac !== t.fac &&
        !o.hide &&
        o.state !== 'down' &&
        o.f === t.f &&
        (o.c === t.c || N[t.c].nb.includes(o.c)),
    );
  if (!riv) return false;
  const tp = tacRtfPos(B, t),
    rp = tacRtfPos(B, riv);
  R.shots.push({
    f: t.f,
    x0: tp[0],
    y0: tp[1],
    x1: rp[0],
    y1: rp[1],
    fromPol: 0,
    tier: 'threat',
    melee: 1,
    t: 0.35,
    maxT: 0.35,
  });
  t.ang = Math.atan2(rp[1] - tp[1], rp[0] - tp[0]);
  t.swT = 0.35;
  riv.hp = Math.max(0.12, riv.hp - (0.04 + rng() * 0.05));
  if (riv.hp > 0.2 || (R.brawlDown || 0) >= 2 || rng() >= 0.5) return false;
  R.brawlDown = (R.brawlDown || 0) + 1;
  riv.state = 'down';
  riv.inj = 1;
  riv.seen = 1;
  riv.lkpF = riv.f;
  riv.lkpC = riv.c;
  const x = tacCel(B, riv.f, riv.c);
  if (x) {
    const vh = 0.45 + rng() * 0.2;
    x.vh = x.vic > 0 ? Math.min(x.vh || 1, vh) : vh;
    x.vic = (x.vic || 0) + 1;
    B.vtot = (B.vtot || 0) + 1;
    x.rep = 1;
    x.srch = Math.max(x.srch || 0, 1);
  }
  R.marks.push({ f: riv.f, x: rp[0], y: rp[1], txt: R.mode === 'fist' ? '🩸互毆倒地' : '🩸遭砍傷倒地', t: 7, maxT: 7 });
  radio(
    inc,
    '警方指揮',
    riv.nm +
      '在' +
      tacNm(B, riv.f, riv.c) +
      (R.mode === 'fist'
        ? '互毆推擠倒地受傷，已無反抗能力，請 RTF 待快打警力控場後接手救護！'
        : '遭對方' + t.wpn + '擊傷倒地，已無反抗能力，請 RTF 待警方控制現場後接手救護！'),
  );
  tacEvt(inc, B, 'danger', '互毆一方遭擊傷倒地（' + tacNm(B, riv.f, riv.c) + '）');
  tacRtfZones(B, true);
  return true;
}

// 搜出躲藏的嫌犯：有機會先遭對方突襲開槍（員警較容易被突襲）
function tacRtfFound(inc, B, R, p, t) {
  t.hide = 0;
  t.seen = 1;
  t.seenBy = 'contact';
  t.lkpF = t.f;
  t.lkpC = t.c;
  t.state = 'active';
  t.mvT = Math.max(t.mvT, 6);
  const tp = tacRtfPos(B, t);
  R.marks.push({ f: t.f, x: tp[0], y: tp[1], txt: '躲藏處：' + (t.hideSpot || '死角'), t: 8, maxT: 8 });
  if (rng() < (p.tier === 'patrol' ? 0.45 : 0.22)) {
    p.supT = 2.5;
    const pp = tacRtfPos(B, p);
    const mel = tacRtfIsBrawl(R.mode) || t.knife;
    for (let i = 0; i < (mel ? 1 : 3); i++)
      R.shots.push({
        f: t.f,
        x0: tp[0],
        y0: tp[1],
        x1: pp[0] + (rng() - 0.5) * 0.2,
        y1: pp[1] + (rng() - 0.5) * 0.2,
        fromPol: 0,
        tier: 'threat',
        melee: mel ? 1 : 0,
        t: 0.22 + i * 0.1 + (mel ? 0.13 : 0),
        maxT: 0.22 + i * 0.1 + (mel ? 0.13 : 0),
      });
    radio(
      inc,
      p.cs,
      '遭突襲！' +
        t.nm +
        '躲在' +
        tacNm(B, t.f, t.c) +
        (t.hideSpot || '') +
        (R.mode === 'fist'
          ? '突然衝出揮拳，組員舉盾擋護！'
          : R.mode === 'brawl'
            ? '突然衝出揮砍，組員舉盾格擋！'
            : t.knife
              ? '突然持刀衝出，組員後退拉開距離持槍喝令！'
              : '突然開火，組員就掩蔽回擊！'),
    );
    tacRtfHurtPol(inc, B, R, p, true, t);
  } else
    radio(
      inc,
      p.cs,
      '搜索發現' +
        t.nm +
        '躲藏於' +
        tacNm(B, t.f, t.c) +
        (t.hideSpot || '') +
        (R.mode === 'fist'
          ? '！喝令停止反抗、壓制上銬中！'
          : R.mode === 'brawl'
            ? '！喝令放下器械、上銬壓制中！'
            : t.knife
              ? '！持槍喝令放下刀械壓制中！'
              : '！持槍喝令壓制中！'),
    );
  tacEvt(inc, B, 'milestone', '警方搜出躲藏的嫌犯');
}

// 結算警方火力對威脅的壓制與排除
function tacRtfResolve(inc, B, R, activeT, dmg, dt) {
  let down = false;
  for (const t of activeT) {
    const d = dmg.get(t.id) || 0;
    if (d > 0) {
      t.state = 'pinned';
      t.hp = Math.max(0, t.hp - dt * d);
      // 互毆：被警力圍住、體力下降時常會棄械投降／放棄反抗
      const surr = tacRtfIsBrawl(R.mode) && t.hp < 0.45 && rng() < dt * (R.mode === 'fist' ? 0.18 : 0.12);
      if (t.hp <= 0 || surr) {
        t.state = 'down';
        t.hide = 0;
        down = true;
        t.surr = surr ? 1 : 0;
        if (R.mode === 'psych') {
          t.cuffed = 1;
          if (B.psych) {
            if (B.psych.rtfTarget === 'perp') {
              B.psych.perpCuffed = 1;
              B.psych.phase = 'active';
              B.psych.escalated = 0;
              const pfam = B.psych.fams.find((f) => f.type === 'perpetrator');
              if (pfam) {
                pfam.heldBy = 'cuffed';
                pfam.isolated = 1;
                pfam.f = -1;
                pfam.c = 0;
                pfam.speech = '放開我！';
                pfam.speechT = 3;
              }
              B.psych.emo = Math.min(B.psych.emo, 58);
              B.psych.viol = Math.min(B.psych.viol, 20);
              radio(
                inc,
                '警方指揮',
                '施暴方（' +
                  tacNm(B, t.f, t.c) +
                  '）已遭警方壓制上銬帶離現場！現場恢復安全，請救護組進場安撫並評估受害當事人傷勢！',
              );
              tacEvt(inc, B, 'milestone', '警方制伏上銬施暴方，開放救護評估受害者');
            } else {
              B.psych.cuffed = 1;
              B.psych.handedOver = 1;
              B.psych.phase = 'handover';
              B.psych.pat.state = 'cuffed';
              B.psych.pat.f = t.f;
              B.psych.pat.c = t.c;
              if (t.vgx !== undefined) {
                B.psych.pat.vgx = t.vgx;
                B.psych.pat.vgy = t.vgy;
              }
              B.psych.emo = Math.min(B.psych.emo, 55);
              B.psych.viol = Math.min(B.psych.viol, 25);
              radio(
                inc,
                '警方指揮',
                t.nm + '（' + tacNm(B, t.f, t.c) + '）已遭警方壓制上銬控制！現移交救護人員進場執行「強制約束」送醫。',
              );
              tacEvt(inc, B, 'milestone', '警方制伏上銬完成，移交救護人員強制約束');
            }
          } else {
            radio(inc, '警方指揮', t.nm + '（' + tacNm(B, t.f, t.c) + '）已遭警方壓制上銬控制！');
          }
        } else {
          radio(
            inc,
            '警方指揮',
            t.nm +
              '（' +
              tacNm(B, t.f, t.c) +
              '）' +
              (!tacRtfIsBrawl(R.mode)
                ? '已遭警方開火壓制制伏！'
                : R.mode === 'fist'
                  ? surr
                    ? '停止反抗配合蹲伏，已上銬控制！'
                    : '已遭快打警力壓制上銬！'
                  : surr
                    ? '棄械投降，已上銬控制！'
                    : '已遭警方以警棍、電擊槍壓制上銬！'),
          );
          tacEvt(inc, B, 'milestone', t.nm + '已遭制伏');
        }
      }
    } else if (t.state === 'pinned' && !(t.stunT > 0)) t.state = 'active';
  }
  if (down) tacRtfZones(B, true);
}

// 威脅全數排除後：員警急救搬運，霹靂／NPASOG 逐室清場
function tacRtfClearPhase(inc, B, R, ex, dt) {
  if (!R.cleared) {
    R.cleared = 1;
    if (R.mode === 'psych' || R.mode === 'fist') R.sweepDone = 1;
    tacRtfZones(B, true);
    if (R.mode === 'psych') {
      if (B.psych && B.psych.rtfTarget === 'perp') {
        radio(inc, '警方指揮', '施暴方已上銬控制帶離，請救護組安全接觸受害方執行安撫與身體評估！');
        tacEvt(inc, B, 'milestone', '施暴方已控制，開放受害方安全評估');
      } else {
        radio(inc, '警方指揮', '失控患者已上銬控制並警戒中，請救護組立即進入對患者執行「強制約束」並後送就醫！');
        tacEvt(inc, B, 'milestone', '警方控場完成，開放救護組強制約束送醫');
      }
    } else {
      radio(
        inc,
        '警方指揮',
        R.mode === 'fist'
          ? '鬥毆雙方已全數隔開壓制上銬！快打員警協助傷患急救與搬運，消防救護可全面接手！'
          : R.mode === 'brawl'
            ? '互毆雙方已全數控制、器械已扣押！員警協助現場傷患急救與搬運，消防救護全面進場！'
            : '所有武裝威脅已排除！霹靂／NPASOG 持續逐室清場排除殘餘威脅，員警協助現場傷患急救與搬運，消防救護全面進場！',
      );
      tacEvt(
        inc,
        B,
        'milestone',
        R.mode === 'fist' ? '快打警力完成控場，開放救護接手與協助搬運' : '警方排除威脅，進入逐室清場與救援階段',
      );
    }
    for (const q of B.sq)
      if (q.rtfLock) tacRtfUnlock(inc, B, q, '威脅已排除，解除 RTF 隨警鎖控，恢復由消防指揮。', false);
    for (const p of R.pol) {
      p.rtfQ = null;
      p.tgtF = -1;
      p.tgtC = -1;
      p.tgtK = null;
      p.swT = 0;
      p.srT = 0;
      if (!p.carry) p.state = 'clear';
    }
  }
  if (R.mode === 'psych') return;
  for (const p of R.pol) {
    tacRtfNotify(inc, B, R, p);
    if (p.carry > 0) {
      tacRtfCarryOut(inc, B, p, ex, dt, 'clear', '已將民眾搬運出建物交由現場救護人員接手！');
      continue;
    }
    // 員警：優先對傷患急救搬運（特勤專注清場）
    if (p.tier === 'patrol') {
      let bestV = null,
        bestD = 999;
      for (const x of B.cells) {
        if (x.vic <= 0) continue;
        const k = x.f * B.W + x.c;
        if (R.pol.some((o) => o !== p && o.tgtK === k && (o.state === 'aid' || o.state === 'carry'))) continue;
        if (B.sq.some((q) => !q.down && (q.task === 'search' || q.task === 'rtf') && q.f === x.f && q.c === x.c))
          continue;
        // 煙熱中的傷患留給消防救出
        if (tacRtfSmoky(B, x.f, x.c)) continue;
        const same = x.f === p.f && x.c === p.c,
          pt = same ? null : tacRtfPolPath(B, p.f, p.c, x.f, x.c);
        if (!same && !pt.length) continue;
        const d = same ? 0 : pt.length;
        if (d < bestD) {
          bestD = d;
          bestV = x;
        }
      }
      if (bestV) {
        const vk = bestV.f * B.W + bestV.c;
        p.tgtK = vk;
        p.state = 'aid';
        p.swT = 0;
        if (bestD === 0) {
          if (p.aidNotified !== vk) {
            p.aidNotified = vk;
            radio(inc, p.cs, '於' + tacNm(B, bestV.f, bestV.c) + '對倒地民眾實施現場止血急救，隨後搬運出建物！');
          }
          tacRtfAid(
            inc,
            B,
            p,
            bestV,
            dt,
            '完成' + tacNm(B, bestV.f, bestV.c) + '傷患急救包紮，正將民眾搬運往出口交給救護！',
          );
        } else {
          p.aidT = 0;
          tacRtfWalk(B, p, bestV.f, bestV.c, dt);
        }
        continue;
      }
    }
    if (!R.sweepDone) {
      let tgt = null;
      if (p.tgtK !== null && !R.swept.has(p.tgtK)) {
        const cx = tacCel(B, Math.floor(p.tgtK / B.W), p.tgtK % B.W);
        if (cx && cx.ty === 'room') tgt = { x: cx, k: p.tgtK };
      }
      if (!tgt) tgt = tacRtfPickSweep(B, R, p);
      if (tgt) {
        p.tgtK = tgt.k;
        p.state = 'sweep';
        if (p.f === tgt.x.f && p.c === tgt.x.c) {
          p.swMax =
            p.tier === 'npasog' || p.tier === 'marine'
              ? 2.1
              : p.tier === 'swat' || p.tier === 'infantry'
                ? 2.7
                : p.tier === 'reserve'
                  ? 3.2
                  : 3.6;
          p.swT += dt;
          if (p.swT >= p.swMax) {
            p.swT = 0;
            R.swept.add(tgt.k);
            p.tgtK = null;
            tgt.x.srch = Math.max(tgt.x.srch, 1);
            if (tgt.x.vic > 0 && p.tier !== 'patrol')
              radio(
                inc,
                p.cs,
                tacNm(B, tgt.x.f, tgt.x.c) +
                  '清場無殘餘威脅，屋內有 ' +
                  tgt.x.vic +
                  ' 名傷患交由員警與救護處置，本組繼續推進清場！',
              );
            if (R.swept.size >= R.sweepTot) {
              R.sweepDone = 1;
              radio(inc, '警方指揮', '全棟 ' + R.sweepTot + ' 處空間已逐室清場完畢，確認各角落均無殘餘威脅！');
              tacEvt(inc, B, 'milestone', '警方全棟逐室清場淨空');
            }
          }
        } else {
          p.swT = 0;
          tacRtfWalk(B, p, tgt.x.f, tgt.x.c, dt);
        }
        continue;
      }
    }
    p.state = 'clear';
    p.swT = 0;
    p.tgtK = null;
  }
}
