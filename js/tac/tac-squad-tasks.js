// 戰術小組屋內外作業執行（tacSquadOutTask／tacSquadInTask）
'use strict';
// 屋外小組作業：休整換瓶、正壓排煙、入口破門／門控、砲塔、過渡射水、送水口、架梯／VEIS／氣墊與雲梯任務
function tacSquadOutTask(inc, B, q, k, dt, eff) {
  if (q.hp < 1) q.hp = Math.min(1, q.hp + dt * 0.03);
  const rehabU = B.st.rehab && B.st.rehab.u != null ? S.units.find((x) => x.id === B.st.rehab.u) : null;
  const logSup = (B.volLog || 0) > 0 ? 1.3 : 1;
  const rhHist = typeof tacHistRehabMult === 'function' ? tacHistRehabMult(inc, B) : 1;
  const rehabMul = (rehabU && rehabU.vstats ? rehabU.vstats.rehabBonus || 1 : 1) * logSup * rhHist;
  q.fat = Math.max(0, q.fat - dt / (B.st.rehab ? 16 / rehabMul : 80 / logSup));
  if (q.air < 1 && q.ty !== 'robot' && q.ty !== 'ladder') {
    // 換瓶：充填區依 71 車空壓機等級（機械 3 秒／電動 2.1 秒／數位 1.4 秒）；否則用車上備用瓶 7 秒；備用瓶用完又沒有充填區就無法換瓶（等救助器材車到場）
    if (q.refill === 'none' && B.st.air) q.refill = null;
    if (!q.refill) {
      q.refill = B.st.air ? 'air' : q.cyl > 0 ? 'cyl' : 'none';
      if (q.refill === 'cyl') q.cyl--;
      if (q.refill !== 'none' && typeof tacHistAirUse === 'function') tacHistAirUse(inc, B);
      if (q.refill === 'none' && !q.noCyl) {
        q.noCyl = 1;
        radio(inc, q.cs, '車上備用氣瓶用完，現場沒有氣瓶充填區，無法換瓶！請派救助器材車（71）。');
      }
    }
    const ac = tacAirComp(inc);
    const airM = typeof tacHistAirMult === 'function' ? tacHistAirMult(inc, B) : 1;
    if (q.refill !== 'none') q.air = Math.min(1, q.air + (dt * airM) / (q.refill === 'air' ? ac.airTime : 7));
    if (q.refill === 'air' && ac.fatBonus > 0) q.fat = Math.max(0, q.fat - dt * ac.fatBonus * 0.12);
    if (q.air >= 1) q.refill = null;
    return;
  }
  if (k === 'reel') {
    tacReelWork(inc, B, q, dt);
    return;
  }
  if (q.prev && q.fat < 0.5 && tacStale(B, q.prev)) {
    q.prev = null;
    q.low = 0;
    q.task = 'idle';
    return;
  }
  if (q.prev && q.fat < 0.5) {
    q.low = 0;
    const p = q.prev;
    q.prev = null;
    tacResume(inc, B, q, p, '');
    return;
  }
  if (q.prev) return;
  if (q.air >= 1) q.low = 0;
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
      if (q.wk >= (q.ty === 'resc' ? 4 : 9) / (q.vcfg ? q.vcfg.sawMult : 1)) {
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
      const skyM = q.vcfg
          ? (q.vcfg.pumpMult || 1) * (q.vcfg.arffPow || 1) * (q.vcfg.hret ? 1.22 : 1) * (q.vcfg.foamChemMult || 1)
          : 1,
        pw = 0.3 * eff * q.pf * skyM;
      if (q.vcfg && q.vcfg.ecoBonus) B._f3Eco = 1;
      lc.h = Math.max(0, lc.h - dt * pw);
      lc.s = Math.max(0, lc.s - dt * pw * 0.2);
      lc.wet = 1;
      if (!lc.v && !tacSkyOpen(B, q.lc)) tacOpenWin(inc, B, lc, q.cs);
      for (const cc of B.L.N[q.lc].nb) {
        const nb = tacCel(B, q.lf, cc);
        if (nb.h > 0.05) nb.h = Math.max(0, nb.h - dt * pw * 0.3);
      }
      q.wk += dt;
      const hit = B.sq.filter(
        (x) =>
          tacIn(x) && x.f === q.lf && (x.c === q.lc || B.L.N[q.lc].nb.includes(x.c)) && x.ty !== 'robot' && !x.down,
      );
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
    const nbs = tacNb(B, q.lf, q.lc);
    const inside = B.sq.some(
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
      loTh = hzRm ? 0.12 : 0.24,
      hiTh = hzRm ? 0.22 : 0.34;
    if (!q.tHold && lc.h <= loTh) {
      q.tHold = 1;
      q.tWhy = '火勢壓制';
      if (
        !q.tMan &&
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
      lc.h = Math.max(hzRm ? 0.06 : lc.fu > 0.1 ? 0.2 : 0, lc.h - dt * 0.14 * eff * q.pf);
      if (hzRm) lc.fu = Math.max(0, lc.fu - dt * 0.03 * eff * q.pf);
      lc.wet = 1;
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
  if (typeof tacLadStep === 'function' && tacLadStep(inc, B, q, dt)) return;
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
        lc.v = 1;
        if (shd) lc.gh = Math.max(0, (lc.gh || 0) - dt * 0.08);
        if (lc.h < 0.03) {
          lc.h = 0;
          lc.dw = 1;
        }
        // 內外夾攻：同層、射水房間附近的入室小組會被推回的熱煙燙傷（具水簾防護模組可顯著降低熱害）
        const hit = B.sq.filter(
          (x) =>
            tacIn(x) && x.f === q.lf && (x.c === q.lc || B.L.N[q.lc].nb.includes(x.c)) && x.ty !== 'robot' && !x.down,
        );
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
        const isAmb = typeof tacVicAmbulatory === 'function' && tacVicAmbulatory(lc);
        lc.vic--;
        tacPatient(inc, B, lc.vh, q.cs + ' 以雲梯', lc.vcz, isAmb ? { walk: 1 } : null);
      }
      return;
    }
    if (
      B.civs &&
      B.civs.some(
        (v) => v.f === q.lf && v.c === q.lc && v.state !== 'rescued' && v.state !== 'dead' && (v.atWin || v.revealed),
      )
    ) {
      q.wk += dt;
      if (q.wk >= 6) {
        q.wk = 0;
        if (typeof tacRescueMobAtWin === 'function') tacRescueMobAtWin(inc, B, q.lf, q.lc, q.cs + ' 以雲梯');
      }
      return;
    }
    q.task = 'idle';
  }
}

// 室內小組作業：攻擊、搜索、門控、破門、排煙、殘火、搬運瓦斯桶、屋頂作業、RIT 救援與各場景任務
function tacSquadInTask(inc, B, q, k, cl, dt, eff, cmd) {
  if (k === 'reel') {
    tacReelWork(inc, B, q, dt);
    return;
  }
  if (k === 'attack') {
    if (q.line && eff > 0 && q.pf > 0 && rng() < dt * 0.1) tacSay(q, 'attack');
    if (q.line && eff > 0 && q.pf > 0) {
      // 泡沫瞄由 ROE 統一決定（自動依火種／全程泡沫／禁用泡沫）
      const foam = typeof tacFoamUse === 'function' ? tacFoamUse(B, q, cl) : false;
      q.foam = foam ? 1 : 0;
      const isWr = !!(B.chem && tacCP(B.chem).wr && (cl.cz || 0) > 0.12 && !cl.cover && !cl.neu);
      if (B.chemK && isWr) {
        q.task = 'hold';
        q.tf = q.f;
        q.tc = q.c;
        radio(inc, q.cs, tacNm(B, q.f, q.c) + '檢出禁水性物質（' + B.chem.n + '），立即停止射水，改候乾砂覆蓋！');
        return;
      }
      const solMod = typeof tacSolarAttackMod === 'function' ? tacSolarAttackMod(inc, B, q, cl).mult : 1;
      const atkM = q.vcfg
        ? (q.vcfg.pumpMult || 1) *
          (foam ? (q.vcfg.foamPow || 1) * (q.vcfg.foamChemMult || 1) : 1) *
          (q.vcfg.arffPow || 1) *
          (q.vcfg.roboPow || 1) *
          (q.vcfg.mistPow || 1)
        : 1;
      if (foam && q.vcfg && q.vcfg.ecoBonus) B._f3Eco = 1;
      const fo = cl.fuel
          ? foam
            ? q.cafs
              ? 1.05
              : 1.25
            : 0.3
          : foam
            ? q.code === '57' || q.code === '機'
              ? 1.3
              : 1.25
            : 1,
        pw = 0.085 * eff * q.pf * fo * solMod * atkM * (q.n / 3) * cmd;
      tacSteam(inc, B, q, cl, pw, dt);
      cl.wet = 1;
      if (!isWr) {
        cl.h = Math.max(0, cl.h - dt * pw);
        if (foam && cl.emb > 0) cl.emb = Math.max(0, cl.emb - dt * 0.05);
        if (cl.h < 0.03) {
          cl.h = 0;
          cl.dw = 1;
        }
      }
      // 水霧也會冷卻門另一側的空間
      const nbs = q.f === B.F && typeof tacRoofNb === 'function' ? tacRoofNb(B, q.c) : B.L.N[q.c].nb;
      const wrK = B.chemK && B.chem && tacCP(B.chem).wr;
      for (const cc of nbs) {
        const nb = tacCel(B, q.f, cc);
        if (nb && !(wrK && (nb.cz || 0) > 0.12 && !nb.cover && !nb.neu)) {
          nb.h = Math.max(0, nb.h - dt * pw * 0.2);
          if (nb.h < 0.02) nb.h = 0;
        }
      }
      if (cl.h < 0.03) {
        // 本室已撲滅：推進到同層最近的火點
        const best =
          q.f === B.F && B.rfCells
            ? ((
                B.rfCells.find(
                  (x) =>
                    x.h > 0.05 && !B.sq.some((y) => y !== q && y.task === 'attack' && y.tf === B.F && y.tc === x.c),
                ) || {}
              ).c ?? null)
            : tacNear(
                B,
                q.f,
                q.c,
                (x) =>
                  x.h > 0.05 &&
                  !(wrK && (x.cz || 0) > 0.12 && !x.cover && !x.neu) &&
                  !B.sq.some((y) => y !== q && y.task === 'attack' && y.tf === q.f && y.tc === x.c),
              );
        if (best !== null) q.tc = best;
        else {
          q.task = 'hold';
          q.tf = q.f;
          q.tc = q.c;
          radio(inc, q.cs, tacFlr(B, q.f) + ' 火勢已撲滅，原地守線。');
        }
      }
    }
    return;
  }
  if (k === 'move') {
    if (q.carry) {
      q.task = 'carry';
      q.tf = -1;
      q.tc = 0;
    } else q.task = 'idle';
    return;
  }
  if (k === 'fwdgo') {
    q.task = 'station';
    q.stn = 'fwd';
    radio(inc, q.cs, tacFlr(B, q.f) + '前進指揮所設置完成，備用氣瓶 ' + B.fwd.stock + ' 支。');
    tacEvt(inc, B, 'milestone', '前進指揮所就位（' + tacFlr(B, q.f) + '）');
    return;
  }
  if (k === 'fwdref') {
    // 前進指揮所：換瓶（備用瓶用完就要等充填區送上來）、休息
    if (tacSafe(cl)) q.mk = 0;
    if (q.refill === 'none' && B.st.air) q.refill = null;
    if (!q.refill) {
      q.refill = B.st.air ? 'air' : B.fwd.stock > 0 ? 'cyl' : 'none';
      if (q.refill === 'cyl') B.fwd.stock--;
    }
    // 前進指揮所的備用氣瓶用完、又沒有氣瓶充填區：不能在這裡等，撤到屋外換瓶（之後回原任務）
    if (q.refill === 'none' && q.air < 1) {
      q.refill = null;
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
      radio(inc, q.cs, '前進指揮所備用氣瓶用完，撤出到屋外換瓶。');
      return;
    }
    const acFwd = tacAirComp(inc);
    if (q.refill !== 'none') q.air = Math.min(1, q.air + dt / (q.refill === 'air' ? acFwd.fwdTime : 7));
    q.fat = Math.max(0, q.fat - dt / 40 - (q.refill === 'air' && acFwd.fatBonus > 0 ? dt * acFwd.fatBonus * 0.08 : 0));
    if (q.air >= 1 && q.fat < 0.5) {
      q.refill = null;
      q.low = 0;
      let p = q.prev;
      q.prev = null;
      if (p && tacStale(B, p)) p = null;
      if (p) tacResume(inc, B, q, p, '於前進指揮所');
      else {
        const kv = tacKnownVic(B, q);
        if (kv) {
          q.task = 'search';
          q.tf = kv.f;
          q.tc = kv.c;
        } else q.task = 'idle';
      }
    }
    return;
  }
  if (k === 'beat' || k === 'brk') {
    tacWildTask(inc, B, q, k, cl, dt, cmd);
    return;
  }
  if (tacScTask(inc, B, q, k, cl, dt)) return;
  if (k === 'ident') {
    tacIdent(inc, B, q, dt);
    return;
  }
  if (k === 'dike' || k === 'neut' || k === 'snatch') {
    tacCbTask(inc, B, q, k, cl, dt);
    return;
  }
  if (k === 'care' || k === 'locate') {
    tacRescTask(inc, B, q, k, cl, dt);
    return;
  }
  if (k === 'plug') {
    tacPlug(inc, B, q, dt);
    return;
  }
  if (k === 'shore') {
    const shM =
      (q.vcfg ? q.vcfg.shorMult || 1 : 1) *
      (typeof hqGearStats === 'function' && q.ty === 'resc' ? hqGearStats().rescue.workMult : 1);
    q.wk += dt;
    if (q.wk >= (q.usar ? 14 : 20) / shM) {
      q.wk = 0;
      cl.shore = 1;
      q.task = 'idle';
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '支撐架設完成，可以進入瓦礫搜救。');
      tacEvt(inc, B, 'milestone', '支撐：' + tacNm(B, q.f, q.c));
    }
    return;
  }
  if (k === 'dcool') {
    tacDcoolStep(inc, B, q, dt);
    return;
  }
  if (k === 'gas') {
    q.wk += dt;
    if (q.wk >= 5) {
      q.wk = 0;
      tacGasMeas(inc, B, q, cl);
      q.task = 'idle';
    }
    return;
  } // 氣體偵測：到點量測約 5 秒
  if (k === 'dctrl') {
    // 門控（室內）：指定門則慢慢破開、控制開度開門並守住；否則先把本處通往火點或濃煙的門關上，再守在門邊控制開度
    if (q.dto != null && !q.dcd) {
      const dk = tacDK(B, q.f, q.c, q.dto);
      if (B.lk.has(dk)) {
        const rW = typeof hqGearStats === 'function' && q.ty === 'resc' ? hqGearStats().rescue.workMult : 1;
        q.wk += dt;
        q.frc = q.wk;
        const brkNeed =
          ((q.ty === 'resc' ? 4 : 9) / (q.usar ? 1.6 : 1) / (q.vcfg ? q.vcfg.breakMult : 1) / rW) *
          1.5 *
          tacDoorHard(B, dk);
        if (q.wk < brkNeed) return;
        q.wk = 0;
        q.frc = 0;
        B.lk.delete(dk);
        tacDoorBrk(B, dk);
      }
      const dtoCel = tacCel(B, q.f, q.dto);
      if (
        (B.cd.has(dk) || (tacHasDoor(B, q.f, q.c, q.dto) && tacDoorRisk(B, dtoCel))) &&
        tacDPulse(inc, B, q, dtoCel, dk, dt, { f: q.f, a: q.c, b: q.dto })
      )
        return;
      if (q.dpK) tacDPClear(q);
      q.wk += dt;
      if (q.wk < 1) return;
      q.wk = 0;
      q.dcd = 1;
      q.dpDone = null;
      B.cd.delete(dk);
      radio(inc, q.cs, '門控開門：' + tacNm(B, q.f, q.dto) + '的門控制開度中。');
      tacDoorIn(inc, B, q, tacCel(B, q.f, q.dto), 'dctrl');
      return;
    }
    if (!q.dcd) {
      q.wk += dt;
      if (q.wk < 3) return;
      q.wk = 0;
      q.dcd = 1;
      const nd = B.L.N[q.c];
      let sh = nd.nb.filter((o) => {
        const y = tacCel(B, q.f, o);
        return y.h > 0.05 || y.s > 0.35;
      });
      if (!sh.length) sh = nd.nb.filter((o) => B.L.N[o].ty === 'room');
      if (nd.ty === 'stair') sh = nd.nb.filter((o) => B.L.N[o].ty !== 'stair'); // 在樓梯間：關上該層的防火門
      const nod = sh.filter((o) => tacOpn(B, q.c, o));
      sh = sh.filter((o) => !nod.includes(o));
      const gone = sh.filter((o) => !tacFDClose(B, tacDK(B, q.f, q.c, o)));
      sh = sh.filter((o) => !gone.includes(o));
      const lost = sh.filter((o) => tacDGone(B, tacDK(B, q.f, q.c, o)));
      sh = sh.filter((o) => !lost.includes(o));
      if (lost.length) radio(inc, q.cs, '通往' + tacNm(B, q.f, lost[0]) + '的門已經燒毀或熔毀，關不起來。');
      if (sh.some((o) => tacDLeak(B.dm && B.dm.get(tacDK(B, q.f, q.c, o)))))
        radio(inc, q.cs, '有的門是百葉、玻璃窗門或已破壞，關上了煙熱還是會穿過。');
      for (const o of sh) B.cd.add(tacDK(B, q.f, q.c, o));
      if (nod.length) radio(inc, q.cs, '通往' + tacNm(B, q.f, nod[0]) + '是沒有門的開口，無法關閉。');
      radio(
        inc,
        q.cs,
        tacNm(B, q.f, q.c) +
          '關閉 ' +
          sh.length +
          ' 扇門，門控中。' +
          (gone.length ? '防火門已被拆除，無法關閉！' : ''),
      );
    }
    if (q.dcd) {
      const nd = B.L.N[q.c];
      if (q.dto != null) {
        const y = tacCel(B, q.f, q.dto);
        if (y.h < 0.05 && y.s < 0.25) {
          q.dto = null;
          q.dcd = 0;
          q.task = 'idle';
        }
      } else if (
        nd.ty === 'stair' ||
        !nd.nb.some((o) => {
          const y = tacCel(B, q.f, o);
          return y.h > 0.05 || y.s > 0.25;
        })
      ) {
        q.dcd = 0;
        q.task = 'idle';
      }
    }
    return;
  }
  if (k === 'force') {
    // 破壞進入：沿路的鎖都已在移動時破開；指定門則破開那扇門並打開，否則把本室其餘門鎖破開
    if (q.dto != null) {
      const dk = tacDK(B, q.f, q.c, q.dto);
      if (B.lk.has(dk)) {
        const rW = typeof hqGearStats === 'function' && q.ty === 'resc' ? hqGearStats().rescue.workMult : 1;
        q.wk += dt;
        if (
          q.wk <
          ((q.ty === 'resc' ? 4 : 9) / (q.usar ? 1.6 : 1) / (q.vcfg ? q.vcfg.breakMult : 1) / rW) * tacDoorHard(B, dk)
        )
          return;
        q.wk = 0;
        B.lk.delete(dk);
        tacDoorBrk(B, dk);
      }
      B.cd.delete(dk);
      radio(inc, q.cs, '破壞進入，' + tacNm(B, q.f, q.dto) + '的門已打開。');
      tacDoorIn(inc, B, q, tacCel(B, q.f, q.dto), 'force');
      if (typeof tacPsychOnDoorBreak === 'function') tacPsychOnDoorBreak(inc, B, dk, q);
      q.dto = null;
      q.task = 'idle';
      return;
    }
    for (const o of B.L.N[q.c].nb) {
      const k2 = tacDK(B, q.f, q.c, o);
      if (B.lk.delete(k2)) {
        tacDoorBrk(B, k2);
        B.cd.delete(k2);
        if (typeof tacPsychOnDoorBreak === 'function') tacPsychOnDoorBreak(inc, B, k2, q);
      }
    }
    q.task = 'idle';
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '破壞進入完成。');
    return;
  }
  if (k === 'overhaul') {
    // 殘火處理：翻開夾層、家具與天花板，徹底澆熄餘燼（支援 RF 屋頂分區）
    if (!cl.emb) {
      const nx =
        q.f === B.F && B.rfCells
          ? ((
              B.rfCells.find(
                (x) =>
                  x.emb &&
                  x.h < 0.05 &&
                  !B.sq.some((y) => y !== q && y.task === 'overhaul' && y.tf === B.F && y.tc === x.c),
              ) || {}
            ).c ?? null)
          : tacNear(
              B,
              q.f,
              q.c,
              (x) =>
                x.emb &&
                x.h < 0.05 &&
                !B.sq.some((y) => y !== q && y.task === 'overhaul' && y.tf === q.f && y.tc === x.c),
            );
      if (nx !== null) {
        q.tc = nx;
        return;
      }
      if (q.f < B.F && tacNextFloor(inc, B, q, 'overhaul')) return;
      q.task = 'idle';
      radio(inc, q.cs, tacFlr(B, q.f) + ' 殘火處理完成。');
      return;
    }
    const ow = tacOvhWet(B, cl),
      hasW = q.line && q.pf > 0;
    if (ow && !hasW && !q.ovW) {
      q.ovW = 1;
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '是深層悶燒，需要水線邊翻邊灑水，沒有水線很慢。');
    }
    if (hasW) cl.wet = 1;
    q.wk += dt * (q.ty === 'pump' ? 1 : 0.6) * (q.n / 3) * cmd * (ow && !hasW ? 0.35 : 1);
    if (q.wk >= 8) {
      q.wk = 0;
      q.ovW = 0;
      cl.emb = 0;
      cl.ovh = 1;
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '殘火處理完成，確認無餘燼。');
    }
    return;
  }
  if (k === 'npv') {
    // 負壓排煙：在窗口架排風機把煙抽出（不像正壓會把空氣灌進火場）
    if (!cl.v) {
      q.wk += dt;
      if (q.wk >= 3) {
        q.wk = 0;
        const needB = tacWinBreakNeed(B, cl, 0);
        tacOpenWin(inc, B, cl, q.cs, needB ? 'break' : 'open');
        radio(inc, q.cs, tacNm(B, q.f, q.c) + (needB ? '破窗' : '開窗') + '架設排風機，負壓排煙開始。');
      }
    }
    return;
  }
  if (k === 'vvent') {
    // 垂直排煙：從頂樓樓梯上屋頂，在目標房間正上方開孔
    q.wk += dt;
    if (q.wk >= 12 / (q.vcfg ? q.vcfg.sawMult : 1)) {
      q.wk = 0;
      tacCel(B, B.F - 1, q.vc).vv = 1;
      tacEarlyVent(inc, B, tacCel(B, B.F - 1, q.vc));
      q.task = 'idle';
      radio(inc, q.cs, '屋頂開孔完成，' + tacNm(B, B.F - 1, q.vc) + '垂直排煙建立。');
    }
    return;
  }
  if (k === 'hold') {
    // 守線：同層復燃立即再攻擊
    const c = tacNear(B, q.f, q.c, (x) => x.h > 0.05);
    if (c !== null) {
      q.task = 'attack';
      q.tc = c;
      q.lt = S.t;
    }
    return;
  }
  if (k === 'carrygas') {
    // 搬離瓦斯桶：確認安全溫度後關閉閥門（約 4 秒）並抱出屋外安全區
    if (B.gas === undefined || B.gasX || B.gasOut) {
      q.task = 'idle';
      return;
    }
    if (q.f !== B.gasF || q.c !== B.gas) {
      q.tf = B.gasF;
      q.tc = B.gas;
      return;
    }
    if (cl.h >= 0.25 || (cl.gh || 0) >= 0.3 || (cl.h >= 0.12 && !cl.wet)) {
      radio(
        inc,
        q.cs,
        tacNm(B, q.f, q.c) + '溫度過高（約 ' + tacTmp(B, cl) + '°C），無法直接搬離瓦斯桶，請先射水降溫！',
      );
      q.wk = 0;
      q.task = 'idle';
      return;
    }
    q.wk += dt;
    if (q.wk >= 4) {
      q.wk = 0;
      B.gasOut = 1;
      q.carryGas = 1;
      q.tf = -1;
      q.tc = 0;
      radio(inc, q.cs, '已關閉瓦斯閥並抱起瓦斯桶，正搬離至屋外安全區！');
      tacSay(q, 'carrygas');
    }
    return;
  }
  if (k === 'search' || k === 'search2') {
    const rW = typeof hqGearStats === 'function' && q.ty === 'resc' ? hqGearStats().rescue.workMult : 1;
    const rate =
      (dt /
        (q.ty === 'resc' ? 5 : 8) /
        (cl.rub ? (q.usar ? 1.2 : q.ty === 'resc' ? 2.5 : 4) * (cl.shore ? 0.7 : 1) : 1) /
        (q.usar ? 1.3 : 1) /
        (TAC_RK[tacK(B, q.f, q.c)] || { sr: 1 }).sr /
        (1 + cl.s * (tacTIC(q) ? 0.6 : 1.5)) /
        tacLowPost(cl)) *
      (q.n / 3) *
      cmd *
      (q.vcfg ? q.vcfg.srchMult : 1) *
      rW;
    if (!cl.vic && rng() < dt * 0.15)
      tacSay(q, !tacTIC(q) && cl.s > 0.7 ? 'smoke' : k === 'search2' ? 'search2' : 'search');
    if (k === 'search' && cl.srch < 1) {
      cl.srch = Math.min(1, cl.srch + rate / 0.6);
      if (cl.srch >= 1) {
        if (!cl.sl) tacPrim(B, cl, 0);
        if (B.gas !== undefined && !B.gasK && !B.gasX && !B.gasOut && q.f === B.gasF && q.c === B.gas) {
          B.gasK = 1;
          radio(
            inc,
            q.cs,
            '搜索時在' + tacNm(B, B.gasF, B.gas) + '發現桶裝瓦斯！高溫下有爆炸風險，建議降溫後執行「搬離瓦斯桶」。',
          );
          tacEvt(inc, B, 'warn', '發現桶裝瓦斯（' + tacNm(B, B.gasF, B.gas) + '）');
        }
      }
      return;
    }
    // 已由他人（如警方逐室清場、通報）確認過但尚未標記初搜的空間：到場即完成初搜，避免小組原地重複指派同一空間
    if (k === 'search' && !cl.sl) tacPrim(B, cl, 0);
    if (k === 'search2' && cl.sl < 2) {
      cl.s2 = Math.min(1, cl.s2 + rate / 1.4);
      if (cl.s2 >= 1) {
        cl.sl = 2;
        cl.srch = 1;
        if (
          cl.hid &&
          cl.rub &&
          !cl.loc &&
          B.sq.some((y) => (y.ty === 'resc' || y.usar) && y.task !== 'rit' && !y.down)
        ) {
          if (!cl.hidW) {
            cl.hidW = 1;
            radio(
              inc,
              q.cs,
              tacNm(B, q.f, q.c) + '瓦礫深處目視、呼叫都找不到人，建議以生命探測（搜救犬、音響生命探測器）確認。',
            );
          }
        } else if (cl.hid) {
          radio(
            inc,
            q.cs,
            tacNm(B, q.f, q.c) +
              (cl.rub ? '以敲擊呼叫法在瓦礫中' : '次級搜索') +
              '發現初搜遺漏的受困者 ' +
              cl.hid +
              ' 名！',
          );
          cl.vic += cl.hid;
          cl.hid = 0;
        }
      }
      return;
    }
    if (cl.vic > 0) {
      const isAmb = typeof tacVicAmbulatory === 'function' && tacVicAmbulatory(cl);
      const fw = tacFwdOK(B) && q.f > B.fwd.f && (B.fwd.stock > 0 || B.st.air);
      const sf = q.mkF >= 0 && q.mkF < q.f ? q.mkF : null;
      let need,
        needScba = !!q.mk;
      if (isAmb && typeof tacEscortExitPath === 'function') {
        const ep = tacEscortExitPath(B, q);
        if (ep.length) {
          let airS = 0;
          for (const p of ep) {
            if (p[0] < 0) continue;
            const y = tacCel(B, p[0], p[1]);
            const smk = tacEscortSmoky(y);
            if (smk) needScba = true;
            airS += smk ? 2.4 * 2.0 : needScba ? 2.0 * 1.05 : 0;
          }
          need = airS / TAC_AIR + 0.04;
        } else need = 0.18;
      } else {
        const xp = fw
          ? tacPath(B, q.f, q.c, B.fwd.f, tacNearStair(B, B.fwd.f, 0))
          : sf !== null
            ? tacPath(B, q.f, q.c, sf, tacNearStair(B, sf, 0))
            : tacPath(B, q.f, q.c, -1, 0);
        if (xp.some((p) => p[0] >= 0 && !tacSafe(tacCel(B, p[0], p[1])))) needScba = true;
        need = (xp.length * 2.6 * 1.3 * ((cl.bedv || 0) > 0 ? (tacBedSlow(q) / 1.5) * 1.45 : 1.3)) / TAC_AIR + 0.05;
      }
      if (needScba && q.air < need) {
        q.prev = null;
        q.task = 'exit';
        q.tf = -1;
        q.tc = 0;
        radio(
          inc,
          q.cs,
          tacNm(B, q.f, q.c) +
            '發現受困者 ' +
            cl.vic +
            ' 名，本組氣量不足以' +
            (isAmb ? '引導撤出' : '搬運') +
            '，回報位置撤出，請後續小組接手。',
        );
        return;
      }
    }
    if (cl.pin > 0 && !tacPinFree(cl) && !cl.pinW) {
      cl.pinW = 1;
      radio(
        inc,
        q.cs,
        tacNm(B, q.f, q.c) +
          '受困者被' +
          (cl.rub ? '倒塌結構壓住' : '車體夾住') +
          '，需要' +
          (cl.rub ? '支撐後頂升' : '車輛穩固後破壞救援') +
          '。',
      );
    }
    if (tacPinFree(cl) > 0) {
      const lb = (cl.lbv || 0) > 0,
        bed = lb || (cl.bedv || 0) > 0;
      const amb = !bed && typeof tacVicAmbulatory === 'function' && tacVicAmbulatory(cl);
      const take = bed ? 1 : Math.min(tacPinFree(cl), q.n >= 4 ? 2 : 1);
      cl.vic -= take;
      if (lb) {
        cl.lbv--;
        if (q.n < 4)
          radio(
            inc,
            q.cs,
            '脫困傷患要上' +
              (B._bedSlowMult && B._bedSlowMult < 1 ? '抽吸式固定擔架' : '長背板、頸圈固定') +
              '，4 人以上抬比較穩，本組只有 ' +
              q.n +
              ' 人，搬運會較慢。',
          );
      } else if (bed) {
        cl.bedv--;
        if (q.n < 4) radio(inc, q.cs, '臥床病患要 4 人以上抬，本組只有 ' + q.n + ' 人，搬運會很慢。');
      }
      q.cbed = bed ? 1 : 0;
      q.carry = take;
      q.cvh = cl.vh;
      q.cvc = cl.vcz || 0;
      q.escort = amb ? 1 : 0;
      q.buddyMask = amb && typeof tacCanBuddyMask === 'function' && tacCanBuddyMask(q) && tacEscortSmoky(cl) ? 1 : 0;
      q._escSay = 0;
      q._bmSay = 0;
      q._escHotW = 0;
      q.escWait = 0;
      q.task = 'carry';
      q.tf = -1;
      q.tc = 0;
      const who = amb ? '可行動民眾 ' : '受困者 ';
      const how = amb ? '徒步引導撤出' + (q.buddyMask ? '（已配戴共生面罩）' : '（優先走無煙路線）') : '搬運撤出';
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '發現' + who + take + ' 名，' + how + '。');
      q.sayT = 0;
      tacSay(q, amb ? (q.buddyMask ? 'buddy' : tacNoFire(B) || cl.s < 0.08 ? 'escortClean' : 'escort') : 'found');
      tacEvt(inc, B, 'victim', tacNm(B, q.f, q.c) + '發現' + who + take + ' 名（' + q.cs + '）');
      return;
    }
    const lv = k === 'search' ? 1 : 2;
    const best = tacNear(
      B,
      q.f,
      q.c,
      (x) =>
        (x.ty === 'room' || (lv === 2 && ((B.L.N[x.c] && B.L.N[x.c].trk) || x.hid > 0))) &&
        x.sl < lv &&
        x.h < tacHotLim(q) &&
        (q.sk !== 'vol' || tacVolClean(x)) &&
        !B.sq.some((y) => y !== q && y.task === k && y.tf === q.f && y.tc === x.c),
    );
    if (best !== null) q.tc = best;
    else if (!tacNextFloor(inc, B, q, k)) {
      q.task = 'idle';
      radio(inc, q.cs, tacFlr(B, q.f) + (k === 'search' ? ' 初期搜索完成。' : ' 次級搜索完成，本層確認淨空。'));
    }
    return;
  }
  if (k === 'guard') {
    // 防護射水：守住這個空間不讓火延燒進來
    if (q.line && eff > 0 && q.pf > 0) {
      cl.wet = 1;
      cl.h = Math.max(0, cl.h - dt * 0.03 * eff * q.pf);
      if (cl.h < 0.02) cl.h = 0;
    }
    if (B.out && q.line && eff > 0 && q.pf > 0)
      for (const o of B.L.N[q.c].wl.concat(B.L.N[q.c].nb)) if (B.L.N[o].walled) tacCel(B, q.f, o).wet = 1;
    return;
  }
  if (k === 'confine') {
    // 侷限火勢：帶水線在火點附近，對本室與相鄰房間射水降溫、濕潤，阻止延燒過來
    if (q.line && eff > 0 && q.pf > 0) {
      const pw = 0.035 * eff * q.pf * (q.n / 3) * cmd;
      cl.wet = 1;
      cl.h = Math.max(0, cl.h - dt * pw * 1.5);
      if (cl.h < 0.02) cl.h = 0;
      const nd = B.L.N[q.c];
      for (const o of nd.nb.concat(nd.wl)) {
        const y = tacCel(B, q.f, o);
        if (y.ty === 'stair') continue;
        y.wet = 1;
        if (y.h > 0) y.h = Math.max(0, y.h - dt * pw);
        if (y.pre) y.pre = Math.max(0, y.pre - dt * 0.01);
      }
    }
    return;
  }
  if (k === 'hydro') {
    // 水霧排煙：先開窗（固定窗或受熱卡死改破窗），再用水霧把煙從窗口帶出去
    if (!cl.v) {
      q.wk += dt;
      if (q.wk >= 3) {
        q.wk = 0;
        const needB = tacWinBreakNeed(B, cl, 0);
        tacOpenWin(inc, B, cl, q.cs, needB ? 'break' : 'open');
        radio(inc, q.cs, tacNm(B, q.f, q.c) + (needB ? '破窗' : '開窗') + '完成，水霧排煙。');
      }
      return;
    }
    if (q.line && eff > 0 && q.pf > 0) {
      cl.s = Math.max(0, cl.s - dt * 0.45 * q.pf);
      cl.wet = 1;
      for (const o of B.L.N[q.c].nb)
        if (!tacShut(B, q.f, q.c, o)) {
          const y = tacCel(B, q.f, o);
          y.s = Math.max(0, y.s - dt * 0.12 * q.pf);
        }
    }
    if (cl.s < 0.05 && B.L.N[q.c].nb.every((o) => tacShut(B, q.f, q.c, o) || tacCel(B, q.f, o).s < 0.15)) {
      q.task = 'hold';
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '一帶濃煙已排除。');
    }
    return;
  }
  if (k === 'vent') {
    const needB = tacWinBreakNeed(B, cl, 0);
    const need = needB ? (q.ty === 'vent' ? 2.5 : 4.5) / (q.vcfg ? q.vcfg.breakMult : 1) : q.ty === 'vent' ? 1.4 : 2.5;
    q.wk += dt;
    if (q.wk >= need) {
      q.wk = 0;
      tacOpenWin(inc, B, cl, q.cs, needB ? 'break' : 'open');
      q.task = 'idle';
      tacSay(q, needB ? 'vent' : tacNoFire(B) || cl.s < 0.08 ? 'ventClean' : 'ventOpen');
      radio(
        inc,
        q.cs,
        tacNm(B, q.f, q.c) +
          (needB
            ? cl.wFix
              ? '為固定窗無法開啟，改採破窗完成，排煙開口建立。'
              : '窗框受高熱變形卡死，改採破窗完成，排煙開口建立。'
            : tacNoFire(B) || cl.s < 0.08
              ? '已推開窗戶，自然通風開口建立。'
              : '已推開窗戶，經窗排煙開口建立。'),
      );
    }
    return;
  }
  if (k === 'roofres') {
    q.wk += dt;
    if (q.wk < 5) return;
    q.wk = 0;
    if (!B.roofS) {
      B.roofS = 1;
      radio(inc, q.cs, '已登上屋頂，' + (B.roofV ? '發現避難民眾 ' + B.roofV + ' 名。' : '屋頂無人。'));
    }
    if (B.roofV > 0) {
      const take = Math.min(B.roofV, q.n >= 4 ? 2 : 1),
        amb = (B.roofH === undefined ? 1 : B.roofH) >= 0.55;
      B.roofV -= take;
      q.carry = take;
      q.cbed = 0;
      q.cvh = B.roofH;
      q.escort = amb ? 1 : 0;
      q.buddyMask = 0;
      q._escSay = 0;
      q._bmSay = 0;
      q._escHotW = 0;
      q.escWait = 0;
      q.task = 'carry';
      q.tf = -1;
      q.tc = 0;
      radio(
        inc,
        q.cs,
        '自屋頂' +
          (amb ? '徒步引導可行動民眾 ' : '搬運民眾 ') +
          take +
          ' 名下樓' +
          (amb ? '（優先走無煙路線）' : '') +
          '。',
      );
    } else q.task = 'idle';
    return;
  }
  if (k === 'roof') {
    q.wk += dt;
    if (q.wk >= 4) {
      q.wk = 0;
      const op = q.roofOp !== 'close';
      B.roof = op ? 1 : 0;
      q.task = 'idle';
      radio(inc, q.cs, '頂樓屋頂出入口已' + (op ? (tacNoFire(B) ? '開啟。' : '開啟，樓梯間的煙往上排出。') : '關閉。'));
    }
    return;
  }
  if (k === 'ritgo') {
    const dn = B.sq.find((x) => x.u === q.resc);
    if (!dn || !dn.down || dn.gone) {
      q.task = 'rit';
      q.tf = -1;
      q.tc = 0;
      return;
    }
    if (dn.f !== q.f || dn.c !== q.c) {
      q.tf = dn.f;
      q.tc = dn.c;
      return;
    }
    q.wk += dt;
    const ritSpd =
        (q.vcfg ? q.vcfg.ritSpd || 1 : 1) * (typeof hqGearStats === 'function' ? hqGearStats().fire.ritDragMult : 1),
      ritAir = q.vcfg ? q.vcfg.ritAir || 0.7 : 0.7,
      ritHp = q.vcfg ? q.vcfg.ritHp || 0.5 : 0.5;
    if (q.wk >= 4 / ritSpd) {
      q.wk = 0;
      dn.down = 0;
      dn.hp = Math.max(dn.hp, ritHp);
      dn.air = Math.max(dn.air, ritAir);
      dn.low = 1;
      B.mayday = Math.max(0, B.mayday - 1);
      dn.task = 'exit';
      dn.tf = -1;
      dn.tc = 0;
      dn.prev = null;
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
      q.prev = { task: 'rit', tf: -1, tc: 0 };
      radio(
        inc,
        q.cs,
        'RIT 已接觸 ' +
          dn.cs +
          '，' +
          (ritSpd > 1.2 ? '以高壓快充管快速接氣並拉起混紡衣拖拉帶，迅速協同撤出。' : '更換備用氣瓶，協同撤出。'),
      );
    }
    return;
  }
}
