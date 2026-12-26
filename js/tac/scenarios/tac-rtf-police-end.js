// RTF 自主警力行動：尋獲、制伏與結案階段
'use strict';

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
