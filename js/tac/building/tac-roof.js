// 屋頂（RF = B.F）獨立樓層分區與完整互動：太陽能光電板（帶電限制）、空調機組（可燃）、水塔（物理遮蔽／阻火）、樓梯間出入口、屋頂空地
'use strict';
const TAC_RFK = {
  stair: { n: '樓梯間出入口', fk: 0, fu: 0, col: '#2f343d' },
  solar: { n: '太陽能光電板', fk: 1.05, fu: 0.9, col: '#1c2940', elec: 1 },
  ac: { n: '空調機組', fk: 1.25, fu: 1, col: '#383a36' },
  tank: { n: '蓄水塔區', fk: 0, fu: 0, col: '#2a3236', shield: 1 },
  open: { n: '屋頂空地', fk: 0, fu: 0, col: '#3a3833' },
};
function tacRoofInit(inc, B) {
  if (B.out) {
    B.rfCells = null;
    return;
  }
  const L = B.L,
    rf = [];
  const rooms = L.N.filter((n) => n.ty === 'room' && !n.court).map((n) => n.c);
  const pool = rooms.slice().sort(() => rng() - 0.5);
  const assign = {};
  // 太陽能板：以相鄰分區連成陣列（solarfire 必配光電陣列；一般建物約 55% 設有太陽能陣列）
  const isSolF = !!(B.T && B.T.roofF);
  const ship = inc.k === 'ship'; // 船的頂甲板沒有光電板、空調機組與水塔
  const hasSolar = !ship && (isSolF || rng() < 0.55);
  const nSolar = hasSolar
    ? Math.min(
        pool.length,
        isSolF
          ? Math.max(2, Math.min(4, Math.ceil(pool.length * 0.55)))
          : Math.min(2, Math.max(1, Math.floor(pool.length * 0.45))),
      )
    : 0;
  const solOrder = [];
  if (nSolar > 0 && pool.length) {
    const roomSet = new Set(pool);
    const seed = pool.shift();
    assign[seed] = 'solar';
    solOrder.push(seed);
    roomSet.delete(seed);
    while (solOrder.length < nSolar && pool.length) {
      // 優先挑選與現有光電區相鄰的屋頂空間，形成連貫陣列
      const cand = [];
      for (const sc of solOrder)
        for (const nb of tacRoofNb(B, sc)) if (roomSet.has(nb) && !cand.includes(nb)) cand.push(nb);
      const pickC = cand.length ? cand[Math.floor(rng() * cand.length)] : pool[0];
      const idx = pool.indexOf(pickC);
      if (idx >= 0) pool.splice(idx, 1);
      roomSet.delete(pickC);
      assign[pickC] = 'solar';
      solOrder.push(pickC);
    }
  }
  // 空調機組／冷卻水塔（可燃機電負載）
  const nAc = ship ? 0 : Math.min(pool.length, rooms.length >= 4 ? 2 : 1);
  for (let i = 0; i < nAc && pool.length; i++) assign[pool.shift()] = 'ac';
  // 蓄水塔（不燃障礙與熱遮蔽）
  const nTank = ship ? 0 : Math.min(pool.length, rooms.length >= 3 ? 1 : 0);
  for (let i = 0; i < nTank && pool.length; i++) assign[pool.shift()] = 'tank';
  for (const n of L.N) {
    const rk = n.ty === 'stair' ? 'stair' : assign[n.c] || 'open';
    const def = TAC_RFK[rk];
    rf.push({
      f: B.F,
      c: n.c,
      ty: n.ty === 'stair' ? 'stair' : 'roof',
      rfKind: rk,
      elec: !!def.elec,
      shield: !!def.shield,
      sl: 1,
      s2: 1,
      hid: 0,
      o2: 20.9,
      emb: 0,
      fk: def.fk,
      h: 0,
      gh: 0,
      fu: def.fu,
      s: 0,
      v: 1,
      vic: 0,
      vh: 1,
      srch: 1,
      fl: 0,
      wet: 0,
      char: 0,
      soot: 0,
      wmark: 0,
    });
  }
  // 若為屋頂光電板火警（B.rf）：僅起火 1 處主要光電板分區（35% 機率已微幅延燒至 1 處相鄰光電板），絕不整面屋頂同時全面起火
  if (B.rf && B.rf.h > 0 && solOrder.length) {
    const p0 = rf[solOrder[0]];
    if (p0) {
      p0.h = B.rf.h;
      p0.s = Math.min(0.75, p0.h * 0.85);
      const adjSol = tacRoofNb(B, p0.c)
        .map((c) => rf[c])
        .filter((x) => x && x.rfKind === 'solar' && x !== p0);
      if (adjSol.length && rng() < 0.35) {
        const p1 = adjSol[Math.floor(rng() * adjSol.length)];
        p1.h = 0.14 + rng() * 0.1;
        p1.s = Math.min(0.45, p1.h * 0.85);
      }
    }
  }
  B.rfCells = rf;
}
// 屋頂分區鄰接（屋頂為開放平臺，相鄰分區以 nb＋wl 皆可步行連通，但水塔區繞行較慢）
function tacRoofNb(B, c) {
  const n = B.L.N[c];
  if (!n) return [];
  const s = new Set(n.nb || []);
  for (const o of n.wl || []) s.add(o);
  return tacGoneNb(B, B.F, c, [...s]);
}
// 屋頂火煙物理與設施互動（太陽能帶電、空調燃燒、水塔隔熱阻火、與頂樓熱交換）
function tacRoofStep(inc, B, dt) {
  if (!B.rfCells || B.out) return;
  const rf = B.rfCells,
    topF = B.F - 1;
  // 鐵皮屋頂（單層／低層開放倉庫）導熱較快；RC 鋼筋混凝土樓板（公寓／多層建物）具厚樓板隔熱，向下延燒極慢
  const thinRoof = !!(B.thin || B.radd || (B.T && B.T.lay === 'open' && B.F - B.bf <= 2));
  let maxSolarH = 0,
    anySolarFire = false;
  for (const x of rf) {
    x.o2 = 20.9;
    const top = tacCel(B, topF, x.c);
    // 頂樓垂直排煙口或頂樓猛烈火勢向屋頂冒煙與傳熱（水塔區有物理熱遮蔽）
    if (top && (top.vv || top.h > 0.55)) {
      x.s = Math.min(0.85, Math.max(x.s, top.s * (top.vv ? 0.65 : 0.3)));
      if (!x.shield && x.fu > 0 && x.h < 0.05 && (top.h > 0.72 || (top.vv && top.h > 0.5))) {
        x.pre = (x.pre || 0) + dt * (top.vv ? 0.06 : 0.025);
        if (x.pre >= 1) {
          x.pre = 0;
          x.h = 0.18;
          radio(inc, '安全官', '頂樓火勢向上竄燒，屋頂' + TAC_RFK[x.rfKind].n + '起火燃燒！');
          tacEvt(inc, B, 'warn', '屋頂' + TAC_RFK[x.rfKind].n + '起火');
        }
      }
    }
    // 屋頂樓梯間煙況（若排煙口開啟）
    if (x.rfKind === 'stair' && B.roof && top) {
      x.s = Math.max(x.s, top.s * 0.7);
    }
    // 屋頂餘燼：與室內相同，一段時間沒復燃就自然熄滅（避免燒盡的屋頂分區永遠卡住結案）
    if (x.emb && x.h < 0.02) {
      x.embT = (x.embT === undefined ? 150 : x.embT) - dt;
      if (x.embT <= 0) x.emb = 0;
    }
    // 燃燒動態（太陽能板／空調機組）
    if (x.h > 0.02) {
      if (x.fu > 0) {
        const grow = x.rfKind === 'solar' ? (inc.pow >= 2 ? 0.001 : 0.0022) : 0.003;
        x.fu = Math.max(0, x.fu - dt * 0.0018 * x.h);
        if (!x.wet) x.h = Math.min(1, x.h + dt * grow * (x.fk || 1));
        x.s = Math.min(0.9, Math.max(x.s, x.h * (x.rfKind === 'ac' ? 0.85 : 0.65)));
        x.char = Math.min(1, (x.char || 0) + dt * 0.004 * x.h);
      } else {
        x.h = Math.max(0, x.h - dt * 0.025);
        if (x.h < 0.04 && x.h > 0) {
          x.h = 0;
          x.emb = 1;
          x.embT = 150;
        }
      }
      // 屋頂相鄰分區延燒（水塔區為不燃隔熱屏障，不燃燒亦阻擋橫向延燒；只逐步延燒至相鄰分區）
      if (x.h > 0.34) {
        for (const o of tacRoofNb(B, x.c)) {
          const nb = rf[o];
          if (!nb || nb.shield || nb.fu <= 0 || nb.wet || nb.h > 0.08) continue;
          nb.pre = (nb.pre || 0) + dt * 0.018 * (x.h - 0.3);
          if (nb.pre >= 1) {
            nb.pre = 0;
            nb.h = 0.16;
            radio(inc, '安全官', '屋頂火勢延燒至相鄰的' + TAC_RFK[nb.rfKind].n + '！');
          }
        }
        // 屋頂火向下熱傳導／燒穿直下層：需先累積樓板蓄熱（rfPre）達 100% 才會引燃直下層，不直接秒燒
        const thr = thinRoof ? 0.48 : 0.58;
        if (top && top.ty === 'room' && top.fu > 0 && top.h < 0.04 && !top.wet && !x.wet && x.h > thr) {
          const rate = thinRoof ? 0.014 * (x.h - 0.42) : 0.0024 * (x.h - 0.52);
          top.rfPre = (top.rfPre || 0) + dt * rate;
          if (top.rfPre >= 0.5 && !top.rfWarn) {
            top.rfWarn = 1;
            top.s = Math.max(top.s, 0.18);
            radio(
              inc,
              '安全官',
              '屋頂' +
                TAC_RFK[x.rfKind].n +
                '持續高溫，直下層' +
                tacNm(B, topF, x.c) +
                '天花板開始升溫冒煙，請儘速降溫防範向下延燒！',
            );
          }
          if (top.rfPre >= 1) {
            top.rfPre = 0;
            top.h = 0.14;
            top.s = Math.max(top.s, 0.45);
            radio(
              inc,
              '安全官',
              '⚠ 屋頂火勢' + (thinRoof ? '燒穿鐵皮屋頂' : '高溫熱傳導') + '，引燃直下層' + tacNm(B, topF, x.c) + '！',
            );
            tacEvt(inc, B, 'warn', '屋頂火勢延燒至直下層（' + tacNm(B, topF, x.c) + '）');
          }
        } else if (top && top.rfPre && top.rfPre > 0 && (top.wet || x.wet || x.h <= thr)) {
          top.rfPre = Math.max(0, top.rfPre - dt * 0.018);
          if (top.rfPre < 0.25) top.rfWarn = 0;
        }
      }
    } else {
      // 露天自然散煙，並冷卻直下層蓄熱
      x.s = Math.max(0, x.s - dt * 0.12);
      if (top && top.rfPre && top.rfPre > 0) {
        top.rfPre = Math.max(0, top.rfPre - dt * 0.025);
        if (top.rfPre < 0.25) top.rfWarn = 0;
      }
    }
    if (x.rfKind === 'solar' && x.h > 0.02) {
      maxSolarH = Math.max(maxSolarH, x.h);
      anySolarFire = true;
    }
    x.wet = 0;
  }
  // 與既有的 B.rf 雙向同步，相容既有雲梯射水與側欄顯示
  if (anySolarFire) {
    if (!B.rf) B.rf = { h: maxSolarH };
    else {
      // 若雲梯已壓低 B.rf.h，回寫到燃燒中的太陽能分區；否則取太陽能分區最大火勢
      if (B.rf.h < maxSolarH - 0.05) {
        for (const x of rf) if (x.rfKind === 'solar' && x.h > B.rf.h) x.h = Math.max(0, B.rf.h);
      } else B.rf.h = maxSolarH;
    }
  } else if (B.rf && B.rf.h > 0) {
    B.rf.h = 0;
  }
}
// 屋頂太陽能光電板帶電限制檢查（水線射水時呼叫）
function tacSolarAttackMod(inc, B, q, cl) {
  if (!cl || cl.f !== B.F || cl.rfKind !== 'solar') return { mult: 1, block: false };
  if (inc.pow >= 2) return { mult: 1, block: false };
  // 未斷電：直流水柱有感電風險，強制降為遠距間歇水霧（效果 0.28×）並警告
  if (!q._solW || S.t - q._solW > 25) {
    q._solW = S.t;
    radio(
      inc,
      q.cs,
      '⚠ 屋頂太陽能板仍帶電（電力公司未斷電）！禁止直流近距離射水以免感電，暫採遠距水霧控溫（效率大幅受限），建議通報電力公司斷電或使用滅火器！',
    );
    tacEvt(inc, B, 'warn', '太陽能光電板帶電：射水受限（' + q.cs + '）');
  }
  return { mult: q && q.vcfg && q.vcfg.ladInsul ? 0.42 : 0.28, block: false };
}
// 檢查屋頂是否仍有火或餘燼（用於結案與滅火判定）
function tacRoofSumH(B) {
  if (!B || !B.rfCells) return { sumH: 0, out: true, emb: false };
  let sumH = 0,
    out = true,
    emb = false;
  for (const x of B.rfCells) {
    sumH += x.h;
    if (x.h >= 0.04) out = false;
    if (x.emb) emb = true;
  }
  return { sumH, out, emb };
}
