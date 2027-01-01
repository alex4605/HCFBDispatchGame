// 車輛與氣體場景：侷限空間空氣、每幀（氣爆、油池、送風）、能力、AI、民眾與車輛繪製
// 由 tac-vehgas.js 拆出：載入順序緊接在 tac-vehgas.js 之後（同一個全域範圍，函式與常數照原順序）
// 接續檔：tac-vehgas-draw.js（民眾與車輛的繪製）
'use strict';

// 侷限空間的空氣：管道內缺氧（濃度越高含氧越低）；送風機運轉時快速稀釋
function tacScAir(B) {
  for (const x of B.cells) {
    const n = B.L.N[x.c];
    if (!n.pipe && !n.hole) continue;
    x.o2 = Math.min(x.o2, 20.9 - (n.hole ? 1.5 : 6) * Math.min(1, (x.cz || 0) * 1.3));
  }
}
// 每幀：氣體引燃與氣爆、油池泡沫覆蓋與引燃、侷限空間送風與偵測
// 小案件：案類等級 0（車禍受困、兒童受困車內等），漏油、起火機率與引燃速度都較低
const tacSmall = (B) => !!(B.T && B.T.small) || (KIND[B.k] && (KIND[B.k].lv || 0) === 0);
function tacVehGasStep(inc, B, dt) {
  const sc = B.sc.k;
  if (sc === 'pit') {
    if (B.ppv)
      for (const x of B.cells) {
        const n = B.L.N[x.c];
        if (n.pipe || n.hole) x.cz = Math.max(0, (x.cz || 0) - dt * 0.03);
      }
    tacScAir(B);
    for (const x of B.cells) if (x.vic > 0 && x.o2 < 16) x.vh -= (dt * 0.003 * (16 - x.o2)) / 4;
    const h = B.cells.find((x) => B.L.N[x.c].hole);
    if (h.gm && !B.pitGm) {
      B.pitGm = 1;
      const ps = B.cells.filter((x) => B.L.N[x.c].pipe);
      let o2 = 21,
        hs = 0;
      for (const x of ps) {
        x.gm = Object.assign({ t: S.t }, tacGasRead(B, x));
        o2 = Math.min(o2, x.gm.o2);
        hs = Math.max(hs, x.gm.h2s);
      }
      radio(
        inc,
        '安全官',
        '人孔垂放探管測得管道內 O₂ 最低 ' +
          o2 +
          '%、H₂S 最高 ' +
          hs +
          ' ppm' +
          (o2 < 19.5 || hs >= 10
            ? '，屬危險環境：持續送風，救助組著空氣呼吸器、繫救援繩進入。'
            : '，可進入，仍須持續監測。'),
      );
      tacEvt(inc, B, 'milestone', '侷限空間氣體偵測完成');
    }
  }
  B.scT = (B.scT || 0) - dt;
  if (B.scT > 0) return;
  B.scT = 1;
  // 可燃氣體：濃度到爆炸範圍（≥100% LEL）時，破壞器材的火花或住戶開關電器可能引燃；整棟斷電後只剩靜電與電池門鈴
  if (B.chem && B.chem.lelk && !B.blasted && sc !== 'pit') {
    const lel = (x) => ((x.cz || 0) > 0.12 ? tacGasRead(B, x).lel : 0);
    let hot = 0,
      spark = null;
    for (const x of B.cells) if (lel(x) >= 100) hot++;
    for (const q of B.sq) {
      if (!(q.frc > 0) || tacEntryMode(B, q) !== 'force' || q.ty === 'robot') continue;
      const cs = [q.f >= 0 ? tacCel(B, q.f, q.c) : null, q.nf >= 0 ? tacCel(B, q.nf, q.nc) : null].filter(Boolean);
      const c = cs.find((x) => lel(x) >= 60);
      if (c && rng() < 0.12) {
        spark = { x: c, q };
        break;
      }
    }
    const src =
      hot &&
      S.t - B.t0 > 60 &&
      !B.cells.some((x) => x.h > 0.05) &&
      rng() < 0.0025 * Math.sqrt(hot) * (inc.pow >= 2 ? 0.25 : 1)
        ? B.cells.filter((x) => lel(x) >= 100).sort((a, b) => b.cz - a.cz)[0]
        : null;
    if (spark) tacScBlast(inc, B, spark.x, spark.q.cs + ' 破壞門鎖的火花');
    else if (src) tacScBlast(inc, B, src, B.out ? '不明火源（車輛引擎、靜電）' : '不明火源（電器開關、門鈴）');
  }
  // 油池：沒有泡沫覆蓋時可能被引燃（引擎熱、靜電、路過車輛）；泡沫車或 CAFS 車防護射水覆蓋
  if (B.chem && B.chem.fuel) {
    for (const q of B.sq)
      if (
        q.task === 'guard' &&
        q.line &&
        q.pf > 0 &&
        tacIn(q) &&
        q.f === q.tf &&
        q.c === q.tc &&
        (q.code === '57' || q.code === '機' || q.cafs || (q.vcfg && q.vcfg.foamSys))
      ) {
        for (const c of [q.c].concat(B.L.N[q.c].nb)) {
          const y = tacCel(B, 0, c);
          if ((y.pool || y.fuel) && !((y.foam || 0) > S.t)) {
            // B 類才能在油面形成封住油氣的膜；只剩 A 類時泡沫很快就被油破壞，得一直補
            const fu = foamUnit(q),
              kd = foamKindOf(q, true);
            if (!kd) continue;
            y.foam = S.t + (kd === 'B' ? 150 : 40);
            y.foamA = kd === 'A' ? 1 : 0;
            if (kd === 'B') foamSpendB(inc, fu, 40);
            if (!B.foamM) {
              B.foamM = 1;
              radio(
                inc,
                q.cs,
                kd === 'B'
                  ? 'B 類泡沫覆蓋油池完成，隔絕油氣。'
                  : '先用 A 類 CAFS 蓋住油池，撐不久，需要帶 B 類原液的泡沫車。',
              );
            }
          }
        }
      }
    const fire = B.cells.some((x) => x.h > 0.05);
    const ig = B.spill ? 0 : tacSmall(B) ? 0.004 : 0.03; // 每秒引燃機率：小案件（車禍受困等）低很多；機坪漏油另外算（tac-air-ramp.js）
    for (const x of B.cells)
      if (
        (x.pool || x.fuel) &&
        x.fu > 0 &&
        x.h < 0.02 &&
        !(x.foam > S.t) &&
        !(x.fmB > 0.3) &&
        !fire &&
        rng() < dt * ig
      ) {
        x.h = 0.3;
        x.s = 0.5;
        radio(inc, '安全官', tacNm(B, 0, x.c) + '油池被引燃！應先以泡沫覆蓋油池。');
        tacEvt(inc, B, 'danger', '油池引燃（' + tacNm(B, 0, x.c) + '）', 1);
        tacDecPool(inc, B, x);
        break;
      }
  }
  // 氣爆後，瓦斯持續外洩的地方一直有火（止漏才會熄）
  if (B.blasted && B.leak && B.leak.on) {
    const x = tacCel(B, B.leak.f, B.leak.c);
    if (x.fu > 0) x.h = Math.max(x.h, 0.35);
  }
}
// 氣爆：起火、窗戶炸破、附近人員與受困者受傷，可燃氣體燒掉；之後轉為火災搶救
function tacScBlast(inc, B, x, why) {
  B.blasted = 1;
  B.chem.vap = 0;
  const f = x.f,
    near = [x.c].concat(B.L.N[x.c].nb, B.L.N[x.c].wl);
  radio(inc, '安全官', tacNm(B, f, x.c) + '可燃氣體遭' + why + '引燃，發生氣爆（評鑑 -4）！');
  tacEvt(inc, B, 'danger', '氣爆：' + tacNm(B, f, x.c) + '（' + why + '）', 1, [f, x.c]);
  repLose(4, '現場氣爆', inc);
  B.viol.blast = 1;
  for (const c of near) {
    const y = tacCel(B, f, c);
    if (y.fu > 0) y.h = Math.max(y.h, c === x.c ? 0.7 : 0.3);
    y.s = Math.max(y.s, 0.7);
    if (B.L.N[c].win && f >= B.bf) {
      y.v = 1;
      y.wcr = 1;
    }
    if (y.vic) y.vh -= 0.45;
  }
  for (const y of B.cells) if (y.f === f) y.cz = (y.cz || 0) * 0.1;
  for (const q of B.sq)
    if (tacIn(q) && q.f === f && near.includes(q.c) && q.ty !== 'robot' && !q.down) {
      const hm = tacHelmetDmgMult(q);
      q.hp -= (q.c === x.c ? 0.6 : 0.35) * hm;
      if (q.hp < 0.3) tacDown(inc, B, q, '氣爆');
    }
  B.dmg = Math.max(B.dmg, 0.35);
}
// 能力限制：機器人不能下人孔；坑道的氣源無法止漏
function tacVehGasCan(B, q, k, f, c) {
  if (!B.sc || f === undefined || f < 0) return '';
  if (B.sc.k === 'pit' && q.ty === 'robot' && (B.L.N[c].pipe || B.L.N[c].hole)) return '機器人無法進入人孔';
  return '';
}
// 拒絕命令：侷限空間程序、可燃氣體環境
function tacVehGasRefuse(B, q, k, f, c, rt) {
  if (B.sc.k === 'pit' && k !== 'exit' && k !== 'gas' && rt.some((p) => B.L.N[p[1]].pipe)) {
    if (q.ty !== 'resc' && !q.usar) return '拒絕：侷限空間要由救助組（三腳架、救援繩索與供氣設備）進入';
    if (!B.pitGm) return '拒絕：侷限空間還沒做氣體偵測，依規定不得進入（先對人孔做氣體偵測）';
    if ((q.ppe || 'F') === 'C') return '拒絕：C 級濾毒罐不能進入缺氧的侷限空間';
  }
  if (B.chem && B.chem.lelk && !B.blasted && B.sc.k !== 'pit') {
    const lel = (p) => {
      const x = tacCel(B, p[0], p[1]);
      return (x.cz || 0) > 0.05 ? tacGasRead(B, x).lel : 0;
    };
    if (k === 'force') {
      const m = Math.max(...[c].concat(B.L.N[c].nb).map((o) => lel([f, o])));
      if (m >= 20) return '拒絕：附近可燃氣體約 ' + m + '% LEL，破壞器材可能產生火花，請改用門控進入（手動器材）';
    }
    if (!TAC_SCOK[k] && !(TAC_HOSEK[k] && B.cells.some((x) => x.h > 0.05))) {
      const hot = rt.find((p) => lel(p) >= 50);
      if (hot)
        return (
          '拒絕：' + tacNm(B, hot[0], hot[1]) + '可燃氣體約 ' + lel(hot) + '% LEL，有爆炸危險，先關斷氣源、開窗通風'
        );
    }
  }
  return '';
}
// 戰術 AI：可燃氣體改門控、侷限空間送風、通風排除氣體、油池泡沫覆蓋、毒氣中救人換裝
function tacVehGasSafetyAI(inc, B) {
  if (B.chem && B.chem.lelk && !B.blasted && B.sc.k !== 'pit' && (B.roe || 'force') === 'force' && !B.roeSet) {
    B.roeSet = 1;
    B.roe = 'dctrl';
    radio(inc, '安全官', '可燃氣體外洩，禁用會產生火花的破壞器材與電器，各組改採門控進入（手動器材）！');
  }
}
function tacVehGasAI(inc, B, free, take) {
  const sc = B.sc.k;
  // 侷限空間只能由救助組進入：現場沒有救助組（或特搜）時請求增援，在途的不重複請求
  if (
    sc === 'pit' &&
    !B.reqR &&
    !B.sq.some((q) => q.ty === 'resc' || q.usar) &&
    !incHasUnit(inc, (u) => u.code === '71')
  ) {
    B.reqR = 1;
    tacReinf(inc, B, 'resc');
  }
  if (sc === 'pit' && !B.ppv && !B.sq.some((q) => q.task === 'ppv')) {
    const r = free.find((q) => !tacIn(q) && !tacCan(B, q, 'ppv'));
    if (r && tacOrder(inc, r, 'ppv', -1, 0, 1)) {
      take(r);
      radio(inc, r.cs, '送風機架設於人孔，往管道內送風。');
    }
  }
  if (B.chem && B.chem.vap && !B.sq.some((q) => q.task === 'vent')) {
    const w = B.cells
      .filter((x) => x.ty === 'room' && x.cz > 0.08 && !x.v && B.L.N[x.c].win && x.f >= B.bf)
      .sort((a, b) => b.cz - a.cz)[0];
    const r =
      w &&
      free.find(
        (q) =>
          (q.ty === 'vent' || q.ty === 'resc' || q.ty === 'pump' || q.ty === 'hazmat' || q.epa) &&
          !q.line &&
          (q.ppe || 'F') !== 'C' &&
          !((q.ppe === 'A' || q.ppe === 'B') && tacSuitVic(B)) &&
          TAC_PPE[q.ppe || 'F'].p >= (w.hz || 0),
      );
    if (r && tacOrder(inc, r, 'vent', w.f, w.c, 1)) {
      take(r);
      radio(inc, r.cs, '前往' + tacNm(B, w.f, w.c) + '開窗通風。');
    }
  }
  if (
    B.chem &&
    B.chem.fuel &&
    B.leak &&
    !B.cells.some((x) => x.h > 0.05) &&
    B.cells.some((x) => (x.pool || x.fuel) && x.fu > 0 && !(x.foam > S.t)) &&
    !B.sq.some((q) => q.task === 'guard')
  ) {
    const r =
      free.find((q) => !q.line && q.ty === 'pump' && foamLeft(foamUnit(q)) > 0) ||
      free.find((q) => (q.code === '57' || q.code === '機' || q.cafs || (q.vcfg && q.vcfg.foamSys)) && !q.line) ||
      null;
    if (r && tacOrder(inc, r, 'guard', 0, B.leak.c, 1)) {
      take(r);
      radio(inc, r.cs, '以泡沫覆蓋油池，防止引燃。');
    }
  }
  if ((sc === 'pool' || sc === 'nh3') && B.chemK && B.cells.some((x) => x.vic > 0 && (x.hz || 0) >= 2)) {
    const r = free.find((q) => (q.ty === 'resc' || q.ty === 'pump') && !tacIn(q) && (q.ppe || 'F') === 'F' && !q.line);
    if (r && tacPPE(inc, B, r, 'B', 1)) take(r);
  }
}
