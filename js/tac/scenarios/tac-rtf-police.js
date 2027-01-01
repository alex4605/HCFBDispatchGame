// RTF 自主警力行動：圍堵、搜索、攻堅、護衛、互毆、尋獲與結案階段
// 由 tac-rtf-ai.js 拆出：載入順序緊接在 tac-rtf-ai.js 之後（同一個全域範圍，函式與常數照原順序）
// 接續檔：tac-rtf-police-end.js（尋獲、制伏與結案階段）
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
    p.tid = 0; // 這一步追哪名嫌犯；沒在追的警組不佔名額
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
    tacRtfHunt(inc, B, R, p, cfg, activeT, hasSpec, dmg, dt, reserve);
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

/** 選要追的嫌犯：最近的優先；已有足夠警組在追的排後面，其他組繞過去找下一名，不會全部擠在入口對付同一人 @param {any} B @param {any} R @param {any} p @param {any[]} activeT @param {any} reserve */
function tacRtfPickThreat(B, R, p, activeT, reserve) {
  const can = [];
  for (const t of activeT) {
    const gf = t.seen ? t.f : t.lkpF,
      gc = t.seen ? t.c : t.lkpC;
    // 走不到的目標不算數（路障、濃煙）：空路徑只有在人已經在那一格時才代表抵達
    const rt = tacRtfRoute(B, p, gf, gc);
    if (rt) can.push({ t, rt, goal: [gf, gc], full: 0 });
  }
  if (can.length > 1) {
    const hunters = R.pol.filter((/** @type {any} */ o) => !o.rtfQ && !(o.carry > 0) && o !== reserve).length,
      cap = Math.max(1, Math.ceil(hunters / can.length));
    for (const o of can) {
      const nx = o.rt.nx;
      // 下一步就會撞上另一名看得到的嫌犯：不能硬闖過去，先處理眼前這名
      const block = nx && activeT.some((t) => t !== o.t && t.seen && !t.hide && t.f === nx.f && t.c === nx.c);
      if (block || R.pol.filter((/** @type {any} */ q) => q !== p && q.tid === o.t.id).length >= cap) o.full = 1;
    }
  }
  return can.sort((a, b) => a.full - b.full || a.rt.d - b.rt.d)[0] || null;
}

// 追緝威脅：已目視直追；未目視先到最後目擊位置（LKP）進房搜索，沒有再往相鄰空間推進
function tacRtfHunt(inc, B, R, p, cfg, activeT, hasSpec, dmg, dt, reserve) {
  const pick = tacRtfPickThreat(B, R, p, activeT, reserve);
  if (!pick) {
    tacRtfBlocked(inc, B, R, p, dt);
    return;
  }
  const { t: bestT, rt: bestP, goal } = pick,
    bestD = bestP.d;
  p.tid = bestT.id;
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
