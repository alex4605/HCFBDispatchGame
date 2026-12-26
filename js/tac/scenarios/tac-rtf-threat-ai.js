// 高危攻擊 RTF 的嫌犯 AI：判斷、移動與受干擾
'use strict';

// 嫌犯 AI：躲藏、位移／撤退／繞背、反鎖房門、干擾（觸發警鈴、取用滅火器噴乾粉、極少數煙霧彈）、攻擊民眾／消防員與還擊警力
function tacRtfThreatAI(inc, B, R, activeT, dt) {
  let dirty = false;
  for (const t of activeT) {
    if (t.stunT > 0) {
      t.stunT = Math.max(0, t.stunT - dt);
      t.state = 'pinned';
      continue;
    }
    if (t.hide) {
      // 躲藏中：不動、不開火；時間到或警力逼近同層相鄰空間時，可能悄悄換位置
      t.hideT -= dt;
      const close = R.pol.some((p) => p.f === t.f && B.L.N[p.c].nb.includes(t.c));
      if (t.hideT <= 0 || (close && rng() < dt * 0.05)) {
        t.hide = 0;
        t.mvT = Math.min(t.mvT, 1.5);
      }
      continue;
    }
    if (tacRtfThreatMove(inc, B, R, t, dt)) dirty = true;
    if (tacRtfIsBrawl(R.mode)) {
      if (tacRtfBrawlFight(inc, B, R, t, activeT, dt)) dirty = true;
    } else if (R.mode !== 'psych') tacRtfThreatDisrupt(inc, B, R, t, dt);
    if (R.mode === 'psych' && B.psych) {
      const syncObj = B.psych.rtfTarget === 'perp' ? B.psych.fams.find((f) => f.type === 'perpetrator') : B.psych.pat;
      if (syncObj) {
        syncObj.f = t.f;
        syncObj.c = t.c;
        if (t.vgx !== undefined) {
          syncObj.vgx = t.vgx;
          syncObj.vgy = t.vgy;
        }
      }
    }
    // 與無警力戒護的傷患同格：持續傷害
    t.atkT -= dt;
    if (t.atkT <= 0) {
      t.atkT = 12;
      const cx = tacCel(B, t.f, t.c);
      if (cx && cx.vic > 0 && t.state !== 'pinned') cx.vh = Math.max(0.18, cx.vh - 0.06);
    }
    // 攻擊射程內暴露的消防人員（包含暖區突變熱區延遲察覺中或急撤途中的 RTF 組員）
    t.atkSqT = (t.atkSqT === undefined ? 1.6 : t.atkSqT) - dt;
    if (t.atkSqT <= 0) {
      const expQ = B.sq.find((q) => tacIn(q) && !q.down && q.ty !== 'robot' && tacRtfNear(B, q, t.f, t.c));
      if (expQ) {
        t.atkSqT = 3.2;
        tacRtfHurtFire(inc, B, R, t, expQ);
      } else t.atkSqT = 0.9;
    }
    // 攻擊同格或相鄰暴露中的可行走民眾（高機率受傷；躲藏中僅同格且一定機率才被發現）
    t.atkCivT = (t.atkCivT === undefined ? 2.2 : t.atkCivT) - dt;
    if (t.atkCivT <= 0 && t.state !== 'pinned' && R.civs && R.civs.length) {
      const tgtCiv = R.civs.find(
        (cv) =>
          tacCvIn(cv) &&
          ((cv.f === t.f && cv.c === t.c) ||
            (cv.state !== 'hiding' &&
              cv.f === t.f &&
              B.L.N[t.c].nb.includes(cv.c) &&
              !R.locks.has(tacRtfEdge(t.f, t.c, cv.c)))),
      );
      if (tgtCiv) {
        t.atkCivT = 3.2;
        if (tgtCiv.state !== 'hiding' || rng() < (tgtCiv.lock ? 0.25 : 0.55)) {
          tacRtfHurtCiv(
            inc,
            B,
            R,
            t,
            tgtCiv,
            tgtCiv.state === 'hiding' ? 'hiding' : tgtCiv.role === 'fight' ? 'fight' : 'exposed',
          );
        }
      } else t.atkCivT = 1.4;
    }
    // 對正在對峙／交火的警組開槍還擊（非常低機率造成警員負傷）
    const opp = R.pol.find(
      (p) =>
        p.f === t.f &&
        (p.state === 'engage' || p.state === 'standoff') &&
        p.tgtC === t.c &&
        ((!tacRtfIsBrawl(R.mode) && R.mode !== 'psych' && !t.knife) || p.c === t.c || B.L.N[t.c].nb.includes(p.c)),
    );
    if (opp) {
      t.fireT = (t.fireT || 1.2) - dt;
      if (t.fireT <= 0) {
        t.fireT = (t.state === 'pinned' ? 1.05 + rng() * 1.15 : 0.65 + rng() * 0.75) / (t.fp || 1);
        const tp = tacRtfPos(B, t),
          pp = tacRtfPos(B, opp);
        const isMel = R.mode === 'psych' || tacRtfIsBrawl(R.mode) || t.knife ? 1 : 0;
        R.shots.push({
          f: t.f,
          x0: tp[0],
          y0: tp[1],
          x1: pp[0] + (rng() - 0.5) * 0.16,
          y1: pp[1] + (rng() - 0.5) * 0.16,
          fromPol: 0,
          tier: 'threat',
          melee: isMel,
          t: isMel ? 0.35 : 0.28,
          maxT: isMel ? 0.35 : 0.28,
        });
        if (t.knife || R.mode === 'psych' || tacRtfIsBrawl(R.mode)) {
          t.ang = Math.atan2(pp[1] - tp[1], pp[0] - tp[0]);
          t.swT = 0.35;
        }
        tacRtfHurtPol(inc, B, R, opp, false, t);
      }
    }
  }
  return dirty;
}

function tacRtfThreatMove(inc, B, R, t, dt) {
  t.mvT -= dt * (t.state === 'pinned' ? 0.25 : 1);
  if (t.mvT > 0) return false;
  t.mvT = t.mobile ? tacRint(12, 19) : tacRint(22, 34);
  const N = B.L.N,
    lowHp = t.hp < 0.55,
    polF = R.pol.filter((p) => p.f === t.f);
  // 未被目視且身在房間：躲進桌下／櫃內等死角（低血量或警力逼近時更傾向躲藏；街頭徒手鬥毆不躲藏避免卡關）
  if (!t.seen && N[t.c].ty === 'room' && R.pol.length && R.mode !== 'fist') {
    const pH =
      ((t.mobile ? 0.2 : 0.38) + (lowHp ? 0.25 : 0) + (polF.length ? 0.12 : 0)) * (R.mode === 'brawl' ? 0.3 : 1); // 互毆的人很少躲
    if (rng() < pH) {
      t.hide = 1;
      t.hideT = tacRint(24, 46);
      t.hideSpot = TAC_RTF_HIDE[Math.floor(rng() * TAC_RTF_HIDE.length)];
      t.state = 'active';
      return false;
    }
  }
  const adj = tacAdj(B, t.f, t.c).filter(([nf, nc]) => nf === t.f && !R.pol.some((p) => p.f === nf && p.c === nc));
  if (!adj.length || (!lowHp && t.state === 'pinned')) return false;
  let pick = null,
    mode = 'move';
  // 互毆：沒有警力貼身時，往最近的敵對一方逼近
  if (tacRtfIsBrawl(R.mode) && !lowHp && !polF.some((p) => p.c === t.c) && rng() < 0.65) {
    const riv = R.threats.filter((o) => o.fac !== t.fac && o.state !== 'down' && !o.hide && o.f === t.f);
    if (riv.length) {
      let bd = 1e9;
      const here = tacRtfCellPt(B, t.c);
      const dist = (pt) => Math.min(...riv.map((o) => Math.hypot(pt[0] - o.vgx, pt[1] - o.vgy)));
      if (!riv.some((o) => o.c === t.c || N[t.c].nb.includes(o.c)))
        for (const cand of adj) {
          const d = dist(tacRtfCellPt(B, cand[1]));
          if (d < bd && d < dist(here)) {
            bd = d;
            pick = cand;
          }
        }
      if (!pick) return false;
    }
  } else if (lowHp && polF.length) {
    // 戰術撤退：挑離警力最遠（房間加分）的相鄰空間
    let best = -1;
    for (const cand of adj) {
      const pt = tacRtfCellPt(B, cand[1]);
      const s =
        Math.min(...polF.map((p) => Math.hypot(pt[0] - (p.vgx || 0), pt[1] - (p.vgy || 0)))) +
        (N[cand[1]].ty === 'room' ? 1.2 : 0);
      if (s > best) {
        best = s;
        pick = cand;
        mode = 'retreat';
      }
    }
  } else if (polF.length && adj.length >= 2 && rng() < 0.42) {
    // 繞背：挑一個沒有被警力正對盯住的相鄰空間
    const fl = adj.filter((cand) => !polF.some((p) => p.c === cand[1] || p.tgtC === cand[1]));
    if (fl.length) {
      pick = fl[Math.floor(rng() * fl.length)];
      mode = 'flank';
    }
  } else if (t.mobile || rng() < 0.38) pick = adj[Math.floor(rng() * adj.length)];
  if (!pick) return false;
  const oldC = t.c;
  t.f = pick[0];
  t.c = pick[1];
  // 若嫌犯移入後正好貼近已入室的消防人員，加快其發現開火反應（形成熱區突變風險）
  if (B.sq.some((q) => tacIn(q) && !q.down && q.ty !== 'robot' && tacRtfNear(B, q, t.f, t.c)))
    t.atkSqT = Math.min(t.atkSqT || 1.2, 1.1);
  // 退入房間時可能反鎖房門，逼迫警方破門攻堅（徒手鬥毆無特勤破門故不反鎖）
  if (N[t.c].ty === 'room' && R.mode !== 'fist' && (mode === 'retreat' || rng() < 0.35)) {
    const ek = tacRtfEdge(t.f, oldC, t.c);
    if (!R.locks.has(ek)) {
      R.locks.add(ek);
      if (t.seen)
        radio(inc, '警方指揮', '通報：' + t.nm + '退入' + tacNm(B, t.f, t.c) + '並反鎖房門！特勤準備破門攻堅！');
    }
  } else if (t.seen)
    radio(
      inc,
      '警方指揮',
      mode === 'flank'
        ? '警戒！' + t.nm + '利用側門繞道移動至' + tacNm(B, t.f, t.c) + '，注意側翼與熱區變化！'
        : mode === 'retreat'
          ? t.nm + (R.mode === 'fist' ? '遭快打警力壓制，正退往' : '遭火力壓制，正退守') + tacNm(B, t.f, t.c) + '！'
          : R.mode === 'fist'
            ? '通報：' + t.nm + '移動至' + tacNm(B, t.f, t.c) + '，注意現場人員安全！'
            : '通報指揮中心：' + t.nm + '移動至' + tacNm(B, t.f, t.c) + '，注意熱區變動！',
    );
  return true;
}

// 干擾：觸發火警警鈴、取下牆上滅火器朝警方噴灑乾粉（主要手段）、極少數持有煙霧彈
function tacRtfThreatDisrupt(inc, B, R, t, dt) {
  if (t.disT === undefined) t.disT = tacRint(18, 32);
  const pressed = R.pol.some((p) => tacRtfNear(B, p, t.f, t.c));
  t.disT -= dt * (pressed ? 1.6 : 1);
  if (t.disT > 0) return;
  t.disT = tacRint(24, 40);
  if (t.ext === undefined) t.ext = tacRint(1, 2); // 沿途可取得的建物滅火器數量
  const r = rng();
  if (t.ext > 0 && R.smokes.length < 3 && (pressed ? r < 0.62 : r < 0.3)) {
    t.ext--;
    const tp = tacRtfPos(B, t);
    R.smokes.push({ kind: 'ext', f: t.f, c: t.c, t: 15, maxT: 15 });
    R.sprays.push({ f: t.f, x: tp[0], y: tp[1], ang: t.ang || 0, tid: t.id, t: 2.6, maxT: 2.6 });
    for (const p of R.pol) if (tacRtfNear(B, p, t.f, t.c)) p.blindT = 5;
    radio(
      inc,
      '警方指揮',
      '警戒！' +
        (t.seen ? t.nm + '於' + tacNm(B, t.f, t.c) : '嫌犯') +
        '取下建物滅火器朝警方噴灑乾粉，現場粉塵瀰漫視線受阻！',
    );
  } else if (!R.alarmT && r < 0.55) {
    R.alarmT = 18;
    // 多半是干擾；極少數其實已在附近縱火，警方要等查證才知道（查無火煙才會回報）
    radio(inc, '警方指揮', '干擾通報：嫌犯按下火警發信機觸發警鈴，警方查證有無火煙中！');
    tacRtfAlarmPressed(inc, B, R, t);
  } else if (R.mode === 'standoff' && !t.nade && r > 0.97) {
    t.nade = 1;
    R.smokes.push({ kind: 'smoke', f: t.f, c: t.c, t: 26, maxT: 26 });
    radio(
      inc,
      '警方指揮',
      '警戒！' +
        (t.seen ? t.nm + '於' + tacNm(B, t.f, t.c) : '嫌犯') +
        '投擲煙霧彈掩護（研判事前預謀準備），視線受阻！',
    );
  }
}
