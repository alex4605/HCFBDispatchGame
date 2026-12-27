// 戰術小組屋外作業執行（tacSquadOutTask；室內作業見 tac-squad-in.js）
'use strict';
/** 內外夾攻：射水房間與相鄰房間裡的入室小組，會被推回的熱煙燙到 */
const tacPushHit = (B, q) =>
  B.sq.filter(
    (x) => tacIn(x) && x.f === q.lf && (x.c === q.lc || B.L.N[q.lc].nb.includes(x.c)) && x.ty !== 'robot' && !x.down,
  );
// 屋外小組作業：休整換瓶、正壓排煙、入口破門／門控、砲塔、過渡射水、送水口、架梯／VEIS／氣墊與雲梯任務
function tacSquadOutTask(inc, B, q, k, dt, eff) {
  if (q.hp < 1) q.hp = Math.min(1, q.hp + dt * 0.03);
  const rehabU = B.st.rehab && B.st.rehab.u != null ? findUnit(B.st.rehab.u) : null;
  const logSup = (B.volLog || 0) > 0 ? 1.3 : 1;
  const rhHist = tacHistRehabMult(inc, B);
  const rehabMul = (rehabU && rehabU.vstats ? rehabU.vstats.rehabBonus || 1 : 1) * logSup * rhHist;
  tacRecover(inc, q, dt, B.st.rehab ? TAC_REC.rehab / rehabMul : TAC_REC.self / logSup);
  if ((q.refill || q.air < TAC_SWAP) && q.ty !== 'robot' && q.ty !== 'ladder') {
    // 換瓶約 1 分鐘：先拿充填區灌好的，再用幫浦車備用瓶（一車一組 3 支）；都沒有就等空壓機把空瓶灌好，或等救助器材車到場
    if (q.refill === 'none') q.refill = null;
    if (!q.refill) tacRefillPick(inc, B, q);
    const ac = tacAirComp(inc);
    if (q.refill !== 'none') q.air = Math.min(1, q.air + dt / (q.refill === 'air' ? ac.airTime : 7));
    if (q.refill === 'air' && ac.fatBonus > 0) q.fat = Math.max(0, q.fat - dt * ac.fatBonus * 0.12);
    if (q.air >= 1) q.refill = null;
    return;
  }
  if (k === 'reel') {
    tacReelWork(inc, B, q, dt);
    return;
  }
  if (q.prev && tacRested(q) && tacStale(B, q.prev)) {
    q.prev = null;
    q.low = 0;
    q.task = 'idle';
    return;
  }
  if (q.prev && tacRested(q)) {
    q.low = 0;
    const p = q.prev;
    q.prev = null;
    tacResume(inc, B, q, p, '');
    return;
  }
  if (q.prev) return;
  // 人已經在建物外才接到撤出（例如正要進門時該區變成熱區）：不會再經過大門，直接轉為待命，否則會一直掛在「撤出中」、擋住收尾
  if (k === 'exit') {
    q.task = 'idle';
    return;
  }
  if (q.air >= TAC_SWAP) q.low = 0;
  if (k === 'ask') {
    tacAskWork(inc, B, q, dt);
    return;
  }
  if (k === 'emsby') {
    tacEmsReadyWork(inc, q, dt);
    return;
  }
  if (k === 'ppv') {
    if (!B.ppv) {
      B.ppv = 1;
      B.ppvSide = q.side;
      radio(inc, q.cs, '正壓排煙：送風機於' + TAC_SDN[q.side] + '側入口就位，開始送風。');
      const hot = B.cells.filter((x) => x.ty !== 'stair' && x.h > 0.45).sort((a, b) => b.h - a.h)[0];
      if (hot) tacEarlyVent(inc, B, hot);
    }
    return;
  }
  if (k === 'force') {
    // 破壞進入：預先破開這一側入口的鐵捲門、鐵門或圍籬閘門
    const e = B.ents.find((x) => x.side === q.dside);
    if (!e || e.free || !e.lock) {
      q.task = 'idle';
      radio(
        inc,
        q.cs,
        e && e.free
          ? TAC_SDN[q.dside] + '側為開放式露天邊界，可直接步入。'
          : TAC_SDN[q.dside] + '側' + (e && e.gate ? e.gateNm || '圍籬閘門' : '入口') + '未上鎖，可直接進入。',
      );
      return;
    }
    q.wk += dt;
    if (q.wk >= (q.ty === 'resc' ? 4 : 9) / (q.vcfg ? q.vcfg.sawMult : 1)) {
      q.wk = 0;
      e.lock = 0;
      if (e.gate) e.open = 1;
      q.task = 'idle';
      radio(
        inc,
        q.cs,
        TAC_SDN[e.side] +
          '側' +
          (e.gate ? (e.gateNm || '圍籬閘門') + '剪鎖破開完成，可以進入。' : '入口破壞完成，可以進入。'),
      );
    }
    return;
  }
  if (k === 'dctrl') {
    // 門控進入：入口上鎖先破壞，之後守在入口控制開度，入口不會變成進氣路徑
    const e = B.ents.find((x) => x.side === q.dside);
    if (!e || e.free || e.gate) {
      q.task = 'idle';
      radio(inc, q.cs, TAC_SDN[q.dside] + '側為露天場區邊界，無需室內門控。');
      return;
    }
    if (e && e.lock) {
      q.wk += dt;
      q.frc = q.wk;
      q.frN = (q.ty === 'resc' ? 4 : 9) / (q.vcfg ? q.vcfg.sawMult : 1);
      if (q.wk >= q.frN) {
        q.wk = 0;
        q.frc = 0;
        e.lock = 0;
        radio(inc, q.cs, TAC_SDN[e.side] + '側入口破壞完成，門控中，控制進氣。');
      }
    }
    return;
  }
  if (k === 'sky') {
    // 車頂砲塔：大流量直流水柱經窗口打進室內，快速降溫壓制；室內有小組時會被熱煙蒸汽波及
    if (q.tmv) return;
    const lc = tacCel(B, q.lf, q.lc);
    if (B.chemK && B.chem && tacCP(B.chem).wr && (lc.cz || 0) > 0.12 && !lc.cover && !lc.neu) {
      q.wk = 0;
      q.ws = null;
      q.task = 'idle';
      radio(inc, q.cs, tacNm(B, q.lf, q.lc) + '為禁水性物質（' + B.chem.n + '），立即停止砲塔射水！');
      return;
    }
    if (q.line && eff > 0 && q.pf > 0) {
      // 砲塔流量約是三條水線，油料火打 B 類泡沫時原液也用得快
      const fb = tacFoamUse(B, q, lc) && wagLiquid(B, lc) && foamLeft(foamUnit(q)) > 0;
      const skyM = q.vcfg
          ? (q.vcfg.pumpMult || 1) * (q.vcfg.arffPow || 1) * (q.vcfg.hret ? 1.22 : 1) * (fb ? foamChem(q.vcfg) : 1)
          : 1,
        pw = 0.3 * eff * q.pf * skyM;
      if (fb) foamLineB(inc, foamUnit(q), dt, 3);
      lc.h = Math.max(0, lc.h - dt * pw);
      lc.s = Math.max(0, lc.s - dt * pw * 0.2);
      lc.wet = 1;
      if (!lc.v && !tacSkyOpen(B, q.lc)) tacOpenWin(inc, B, lc, q.cs);
      for (const cc of B.L.N[q.lc].nb) {
        const nb = tacCel(B, q.lf, cc);
        if (nb.h > 0.05) nb.h = Math.max(0, nb.h - dt * pw * 0.3);
      }
      q.wk += dt;
      const hit = tacPushHit(B, q);
      if (hit.length && !q.warn) {
        q.warn = 1;
        radio(
          inc,
          '安全官',
          '注意，' + tacFlr(B, q.lf) + ' 有入室小組，車頂砲塔會把熱煙蒸汽壓回室內，請協調內外攻擊！',
        );
      }
      for (const x of hit) x.hp -= dt * 0.02;
    }
    // 污染區、快塌或已經塌了的建物人員進不去，砲塔要在屋外打到熄、再灌水把深層餘燼浸透；一般火點壓下來就轉入室
    const shut = tacCanStruct(B, q, 'attack', q.lf);
    if (shut || (lc.hz || 0) >= 2 || !tacGearOK(inc, B, q, lc)) {
      if (q.wk < 20 || lc.h >= 0.03) return;
      q.wk = 0;
      lc.h = 0;
      lc.emb = 0;
      lc.ovh = 1;
      radio(
        inc,
        q.cs,
        tacNm(B, q.lf, q.lc) +
          (shut ? '不能進去' : '要經過污染區') +
          '，車頂砲塔已從屋外把火打熄並灌水浸透，停止射水。',
      );
      q.task = 'idle';
      return;
    }
    if (q.wk >= 14 || lc.h < 0.1) {
      q.wk = 0;
      radio(inc, q.cs, tacNm(B, q.lf, q.lc) + '車頂砲塔壓制完成，停止砲塔，轉入室攻擊。');
      if (lc.h < 0.03 || !tacOrder(inc, q, 'attack', q.lf, q.lc, 1)) q.task = 'idle';
    }
    return;
  }
  if (k === 'trans') {
    // 過渡射水：從窗口外降溫壓制；室內有人或火勢控溫至門檻時暫停射水但持線對準窗口警戒，若回溫且室內無人自動再射
    const lc = tacCel(B, q.lf, q.lc),
      nm = tacNm(B, q.lf, q.lc);
    if (B.chemK && B.chem && tacCP(B.chem).wr && (lc.cz || 0) > 0.12 && !lc.cover && !lc.neu) {
      q.warn = 0;
      q.wk = 0;
      q.tHold = 0;
      q.tWhy = '';
      q.ws = null;
      q.task = 'idle';
      radio(inc, q.cs, nm + '為禁水性物質（' + B.chem.n + '），立即停止過渡射水！');
      return;
    }
    if (lc.h < 0.03 && !lc.emb) {
      q.warn = 0;
      q.wk = 0;
      q.tHold = 0;
      q.tWhy = '';
      q.ws = null;
      q.task = 'idle';
      radio(inc, q.cs, nm + '火勢已撲滅，過渡射水收線待命。');
      return;
    }
    // 人進不去的污染區：熄了以後再從窗口灌水浸透餘燼
    if (lc.h < 0.03 && q.wk >= 20 && (tacCanStruct(B, q, 'attack', q.lf) || !tacGearOK(inc, B, q, lc))) {
      lc.emb = 0;
      lc.ovh = 1;
      return;
    }
    const nbs = tacNb(B, q.lf, q.lc);
    // 山林、草地火警是露天的，撲打的人在旁邊也照樣射水
    const inside =
      !B.wild &&
      B.sq.some(
        (x) =>
          x !== q &&
          tacIn(x) &&
          x.f === q.lf &&
          (x.c === q.lc || (nbs.includes(x.c) && !tacShut(B, q.lf, q.lc, x.c))) &&
          x.ty !== 'robot' &&
          !x.down,
      );
    if (inside) {
      if (!q.tHold || q.tWhy !== '室內有人') {
        q.tHold = 1;
        q.tWhy = '室內有人';
        radio(inc, q.cs, nm + '室內有友軍作業，暫停射水，持水線對準窗口警戒。');
      }
      return;
    }
    const hzRm = (lc.hz || 0) >= 2,
      gear = tacGearOK(inc, B, q, lc), // 穿消防衣進不去的污染區：留在屋外一直打到熄
      loTh = !gear ? 0 : hzRm ? 0.12 : 0.24,
      hiTh = !gear ? 0.05 : hzRm ? 0.22 : 0.34;
    if (!q.tHold && lc.h <= loTh) {
      q.tHold = 1;
      q.tWhy = '火勢壓制';
      if (
        !q.tMan &&
        gear &&
        q.sk !== 'vol' &&
        !B.sq.some((y) => y !== q && y.task === 'attack' && y.tf === q.lf && y.tc === q.lc) &&
        tacOrder(inc, q, 'attack', q.lf, q.lc, 1)
      ) {
        q.tHold = 0;
        q.tWhy = '';
        radio(inc, q.cs, nm + '過渡射水壓制完成，轉入室徹底撲滅。');
        return;
      }
      radio(inc, q.cs, nm + '火勢已壓制降溫，暫停射水並持水線對準窗口警戒（若回溫且室內無人將自動續射）。');
      return;
    }
    if (q.tHold) {
      if (lc.h >= hiTh || (q.tWhy === '室內有人' && lc.h >= loTh)) {
        q.tHold = 0;
        const w0 = q.tWhy;
        q.tWhy = '';
        radio(
          inc,
          q.cs,
          nm +
            (w0 === '室內有人' && lc.h < hiTh
              ? '室內人員已撤出，恢復過渡射水！'
              : '溫度回升且室內無人，恢復過渡射水壓制！'),
        );
      } else return;
    }
    if (q.line && eff > 0 && q.pf > 0) {
      // 從窗外打不到死角，一般火點只壓到剩小火再由入室組打熄；人進不去的就一直打到熄
      // 水霧從窗外打不遠，還會把煙熱往裡面推
      const fog = tacNzOf(inc, B, q) === 'fog';
      if (fog && lc.h > 0.3)
        for (const o of nbs)
          if (!tacShut(B, q.lf, q.lc, o)) tacCel(B, q.lf, o).s = Math.min(1, tacCel(B, q.lf, o).s + dt * 0.03);
      const low = hzRm || !gear || lc.fu <= 0.1 ? 0 : 0.2;
      lc.h = Math.min(lc.h, Math.max(low, lc.h - dt * 0.14 * eff * q.pf * (fog ? 0.55 : 1)));
      if (hzRm || !gear) lc.fu = Math.max(0, lc.fu - dt * 0.03 * eff * q.pf);
      lc.wet = 1;
      if (!lc.v) tacSfx(B, 'glassB');
      lc.v = 1;
      q.wk += dt;
    }
    return;
  }
  if (k === 'stand') {
    if (!B.sp.on) {
      q.wk += dt;
      if (q.wk >= 8) {
        q.wk = 0;
        B.sp.on = 1;
        B.sp.u = q.u;
        radio(inc, q.cs, '已接妥' + TAC_SDN[B.sp.side] + '側送水口，連結送水管加壓完成，各樓層出水口可接線。');
      }
    }
    return;
  }
  if (tacLadStep(inc, B, q, dt)) return;
  if (k === 'veis') {
    tacVeisStep(inc, B, q, dt);
    return;
  }
  if (tacScOutTask(inc, B, q, k, dt)) return;
  if (q.ty === 'ladder' && (k === 'ladder' || k === 'master' || k === 'vent' || k === 'roof' || k === 'roofres')) {
    if (q.ext < 1) {
      q.ext = Math.min(1, q.ext + dt / (k === 'roofres' ? 10 : 7));
      return;
    }
    if (k === 'roofres') {
      if (!B.roofS) {
        q.wk += dt;
        if (q.wk >= 5) {
          q.wk = 0;
          B.roofS = 1;
          radio(inc, q.cs, '雲梯抵達屋頂，' + (B.roofV ? '發現避難民眾 ' + B.roofV + ' 名。' : '屋頂無人。'));
        }
        return;
      }
      if (B.roofV > 0) {
        q.wk += dt;
        if (q.wk >= 8) {
          q.wk = 0;
          B.roofV--;
          tacPatient(
            inc,
            B,
            B.roofH,
            q.cs + ' 以雲梯自屋頂',
            0,
            (B.roofH === undefined ? 1 : B.roofH) >= 0.55 ? { walk: 1 } : null,
          );
        }
        return;
      }
      q.task = 'idle';
      return;
    }
    const lc = tacCel(B, q.lf, q.lc);
    if (k === 'roof') {
      const op = q.roofOp !== 'close';
      if (!!B.roof !== op) {
        B.roof = op ? 1 : 0;
        radio(inc, q.cs, '雲梯就位，頂樓樓梯間屋頂出入口已' + (op ? '開啟，樓梯間的煙往上排出。' : '關閉。'));
      }
      q.task = 'idle';
      return;
    }
    if (k === 'vvent') {
      q.wk += dt;
      if (q.wk >= 10) {
        q.wk = 0;
        const x = tacCel(B, B.F - 1, q.vc);
        x.vv = 1;
        tacEarlyVent(inc, B, x);
        q.task = 'idle';
        radio(inc, q.cs, '雲梯就位，於' + tacNm(B, B.F - 1, q.vc) + '正上方屋頂開孔，垂直排煙建立。');
      }
      return;
    }
    if (k === 'vent') {
      if (!lc.v) {
        tacOpenWin(inc, B, lc, q.cs, 'break');
        radio(inc, q.cs, '雲梯抵達窗口，' + tacNm(B, q.lf, q.lc) + '經窗排煙（外側破窗）開口完成。');
      }
      q.task = 'idle';
      return;
    }
    if (k === 'master') {
      const lm = q.vcfg ? q.vcfg.ladPow || 1 : 1,
        shd = q.vcfg && q.vcfg.ladShield ? 1 : 0;
      const rfT = B.rf && B.rf.h > 0 && (q.lf === B.F - 1 || q.lf === B.F),
        exT = B.ext && B.ext.h > 0 && q.lf === B.ext.f && q.lc === B.ext.c;
      if (q.line && eff > 0 && q.pf > 0 && (rfT || exT)) {
        if (rfT) {
          const pw = inc.pow >= 2;
          if (!pw && !B.rfW) {
            B.rfW = 1;
            radio(inc, '安全官', '屋頂光電板仍帶電，只能以水霧遠距射水，等待電力公司斷電！');
          }
          B.rf.h = Math.max(0, B.rf.h - dt * 0.035 * eff * q.pf * lm * (pw ? 1 : 0.3));
          if (B.rf.h <= 0) radio(inc, q.cs, '屋頂光電板火勢已撲滅。');
        }
        if (exT) {
          B.ext.h = Math.max(0, B.ext.h - dt * 0.08 * eff * q.pf * lm);
          if (B.ext.h <= 0) radio(inc, q.cs, '外牆室外機火勢已撲滅。');
        }
      }
      if (q.lf === B.F && lc) {
        if (q.line && eff > 0 && q.pf > 0 && lc.h > 0) {
          const sm = lc.rfKind === 'solar' && inc.pow < 2 ? 0.3 : 1;
          lc.h = Math.max(0, lc.h - dt * 0.06 * eff * q.pf * lm * sm);
          lc.wet = 1;
          if (lc.h < 0.03) lc.h = 0;
        }
        if (lc.h <= 0 && !rfT) {
          q.task = 'idle';
          radio(inc, q.cs, tacNm(B, q.lf, q.lc) + '火勢已熄，雲梯停止射水。');
        }
        return;
      }
      if (lc.h <= 0 && !rfT && !exT) {
        q.task = 'idle';
        radio(inc, q.cs, tacNm(B, q.lf, q.lc) + '火勢已熄，雲梯停止射水。');
        return;
      }
      if (q.line && eff > 0 && q.pf > 0) {
        lc.h = Math.max(0, lc.h - dt * 0.06 * eff * q.pf * lm);
        lc.wet = 1;
        if (!lc.v) tacSfx(B, 'glassB');
        lc.v = 1;
        if (shd) lc.gh = Math.max(0, (lc.gh || 0) - dt * 0.08);
        if (lc.h < 0.03) {
          lc.h = 0;
          lc.dw = 1;
        }
        // 內外夾攻：同層、射水房間附近的入室小組會被推回的熱煙燙傷（具水簾防護模組可顯著降低熱害）
        const hit = tacPushHit(B, q);
        if (hit.length && !q.warn) {
          q.warn = 1;
          radio(inc, '安全官', '注意，' + tacFlr(B, q.lf) + ' 有入室小組，雲梯射水會把熱煙壓回室內，請協調內外攻擊！');
        }
        if (!hit.length) q.warn = 0;
        for (const x of hit) x.hp -= dt * 0.015 * (shd ? 0.45 : 1);
      }
      return;
    }
    // 雲梯救援：先由窗口搜索，再逐一救下（含臨窗呼救的可行動民眾）
    if (lc.srch < 1) {
      lc.srch = Math.min(1, lc.srch + dt / 9);
      if (lc.srch >= 1) {
        tacPrim(B, lc, 0.1);
        radio(
          inc,
          q.cs,
          tacNm(B, q.lf, q.lc) + '窗口初期搜索完成，' + (lc.vic ? '發現受困者 ' + lc.vic + ' 名。' : '未發現受困者。'),
        );
      }
      return;
    }
    if (lc.vic > 0) {
      q.wk += dt;
      if (q.wk >= 6) {
        q.wk = 0;
        const isAmb = tacVicAmbulatory(lc);
        lc.vic--;
        tacPatient(inc, B, lc.vh, q.cs + ' 以雲梯', lc.vcz, isAmb ? { walk: 1 } : null);
      }
      return;
    }
    if (
      B.civs &&
      B.civs.some(
        (v) =>
          v.f === q.lf &&
          v.c === q.lc &&
          v.state !== 'rescued' &&
          v.state !== 'dead' &&
          v.state !== 'evac' &&
          (v.atWin || v.revealed),
      )
    ) {
      q.wk += dt;
      if (q.wk >= 6) {
        q.wk = 0;
        tacRescueMobAtWin(inc, B, q.lf, q.lc, q.cs + ' 以雲梯');
      }
      return;
    }
    q.task = 'idle';
  }
}
