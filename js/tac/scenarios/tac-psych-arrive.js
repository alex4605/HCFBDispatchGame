// 精神急症場景：警方與衛生局人員抵達現場（由 tac-psych-init.js 拆出）
'use strict';

// 警方（及須隨警同步抵達的衛生局人員）抵達現場
function tacPsychArrivePolHealth(inc, B) {
  const P = B.psych;
  if (!P || P.polArrived) return;
  P.polArrived = 1;
  P.pol = P.polPlan || [];
  const hadHealth = !!P.health;
  if (!P.health && P.healthPlan) P.health = P.healthPlan;
  const newH = !hadHealth && P.health ? tacPsychCollabMeta(P.health) : null;
  P.vehs = (P.vehsPlan || []).map((v, idx) => Object.assign({}, v, { arrT: S.t + idx * 0.35 }));
  const ent0 = (B.ents && B.ents.find((e) => e.side === B.arr)) || (B.ents && B.ents[0]);
  const entF = B.bf || 0,
    entC = ent0 && ent0.c !== undefined ? ent0.c : P.pat.c;
  if (P.phase === 'rtf' && B.rtf && !B.rtf.cleared) {
    if (newH && P.health) {
      P.health.coAssess = 0;
      P.health.f = -1;
      P.health.c = 0;
      P.health.speech = '衝突昇階中，' + newH.short + '先於門外安全區待命！';
      P.health.speechT = 4;
    }
    const tgt = P.rtfTarget === 'perp' && tacPsychPerp(P) ? tacPsychPerp(P) : P.pat;
    let seq = B.rtf.polSeq || 0;
    for (const op of P.pol) {
      seq++;
      const sf = entF,
        sc2 = entC,
        pp = tacPsychCellPt(B, sf, sc2);
      B.rtf.pol.push({
        id: seq,
        cs: op.cs,
        tier: 'patrol',
        n: op.n || 2,
        arrT: S.t + (seq - 1) * 0.3,
        f: sf,
        c: sc2,
        vf: sf,
        vgx: pp[0],
        vgy: pp[1],
        ang: 0,
        state: 'advance',
        mt: 0.35,
        fireT: 0.6,
        tgtF: tgt.f,
        tgtC: tgt.c,
        tgtK: null,
        rtfQ: null,
        carry: 0,
        cvh: 0.75,
        aidT: 0,
        brT: 0,
        srT: 0,
        swT: 0,
        blindT: 0,
        supT: 0,
      });
    }
    B.rtf.polSeq = seq;
    B.rtf.wave = B.rtf.pol.length;
    B.rtf.nextPolT = 10;
    if (B.rtf.pol.length < 2) tacRtfSpawnPol(inc, B, 'patrol', true);
    radio(
      inc,
      '警方指揮',
      '警方巡邏警網' +
        (newH ? '與' + newH.nm : '') +
        '已趕抵現場！員警立即衝入壓制' +
        (P.rtfTarget === 'perp' ? '施暴方' : '失控當事人') +
        '上銬！',
    );
    tacEvt(inc, B, 'milestone', '警力趕抵接手 RTF 壓制' + (newH ? '（' + newH.short + '同步到場）' : ''));
  } else {
    const polSummary = tacPsychPolNames(P.pol);
    radio(
      inc,
      '警方指揮',
      '警方' +
        polSummary +
        (newH ? '與' + newH.nm : '') +
        '已抵達現場！' +
        (P.dvMode
          ? '（請立即點右欄「👮 牽制」或引導員警隔離施暴方）'
          : newH
            ? '（啟動身體評估時' + newH.short + '將入室會同評估）'
            : ''),
    );
    tacEvt(inc, B, 'milestone', '警方' + (newH ? '與' + newH.nm : '') + '抵達現場');
  }
}
