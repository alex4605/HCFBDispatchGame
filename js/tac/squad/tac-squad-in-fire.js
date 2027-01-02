// 戰術小組室內作業：射水攻擊、侷限、防護、守線與殘火處理
'use strict';

/** 同一層離自己最近、符合條件又沒有別組在做同樣任務的空間；屋頂依分區順序找 */
function tacNearFree(B, q, task, ok) {
  const free = (x) => ok(x) && !B.sq.some((y) => y !== q && y.task === task && y.tf === q.f && y.tc === x.c);
  if (q.f === B.F && B.rfCells) return (B.rfCells.find(free) || {}).c ?? null;
  return tacNear(B, q.f, q.c, free);
}

/** 射水每秒能壓下多少火勢：水量、泡沫是否對症、車輛裝備、人數 */
function tacAttackPow(B, q, cl, foam, eff, solMod, cmd) {
  // 泡沫原液與高倍率的加成只在油料、易燃液體上有用；專用泡沫車的流量大，打油火比幫浦車的 CAFS 強。
  // 一般火打泡沫的滅火速度跟水差不多，好處是省水（water-agent.js）與較不易復燃
  // B 類原液用完或沒帶時，幫浦車的 CAFS 只剩 A 類，蓋不住油面
  const oil = wagLiquid(B, cl),
    big = q.code === '57' || q.code === '機',
    fb = foam && oil && foamKindOf(q, true) === 'B';
  const atkM = q.vcfg
    ? (q.vcfg.pumpMult || 1) *
      (fb ? (q.vcfg.foamPow || 1) * foamChem(q.vcfg) : 1) *
      (q.vcfg.arffPow || 1) *
      (q.vcfg.roboPow || 1) *
      (q.vcfg.mistPow || 1)
    : 1;
  const fo = cl.fuel ? (fb ? (big ? 1.25 : 1.05) : foam ? 0.55 : 0.3) : fb ? 1.25 : 1;
  // 空間越大、可燃物越多，同一條線要打越久
  return (0.085 * eff * q.pf * fo * solMod * atkM * (q.n / 3) * cmd) / Math.sqrt(tacSpan(B));
}

/** 水霧也會冷卻相鄰空間（禁水性物質外洩處除外） */
function tacAttackCoolNb(B, q, pw, wrK, dt, fog) {
  const nbs = q.f === B.F ? tacRoofNb(B, q.c) : tacNb(B, q.f, q.c);
  for (const cc of nbs) {
    const nb = tacCel(B, q.f, cc);
    if (nb && !(wrK && (nb.cz || 0) > 0.12 && !nb.cover && !nb.neu)) {
      nb.h = Math.max(0, nb.h - dt * pw * (fog ? 0.35 : 0.2));
      if (nb.h < 0.02) nb.h = 0;
    }
  }
}

/** 本室已撲滅：推進到同層最近的火點，沒有就原地守線 */
function tacAttackNext(inc, B, q, wrK) {
  const best = tacNearFree(
    B,
    q,
    'attack',
    (x) => x.h > 0.05 && (q.f === B.F || !(wrK && (x.cz || 0) > 0.12 && !x.cover && !x.neu)),
  );
  if (best !== null) q.tc = best;
  else {
    q.task = 'hold';
    q.tf = q.f;
    q.tc = q.c;
    tacFlrSay(inc, B, q, 'fire', '火勢已撲滅，原地守線。');
  }
}

/** 攻擊火點 */
function tacInAttack(inc, B, q, cl, dt, eff, cmd) {
  if (!(q.line && eff > 0 && q.pf > 0)) return;
  if (rng() < dt * 0.1) tacSay(q, 'attack', B);
  // 泡沫瞄由 ROE 統一決定（自動依火種／全程泡沫／禁用泡沫）
  const foam = tacFoamUse(B, q, cl);
  q.foam = foam ? 1 : 0;
  const isWr = !!(B.chem && tacCP(B.chem).wr && (cl.cz || 0) > 0.12 && !cl.cover && !cl.neu);
  if (B.chemK && isWr) {
    q.task = 'hold';
    q.tf = q.f;
    q.tc = q.c;
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '檢出禁水性物質（' + B.chem.n + '），立即停止射水，改候乾砂覆蓋！');
    return;
  }
  const solMod = tacSolarAttackMod(inc, B, q, cl).mult;
  const nz = foam ? 'jet' : tacNzOf(inc, B, q);
  let pw = tacAttackPow(B, q, cl, foam, eff, solMod, cmd) * tacNzAtk(nz, cl);
  pw *= tacTeamF(inc, B, q, 'attack', tacTeamKey('attack', q.f, q.c), pw, dt);
  // 油面沒有 B 類泡沫蓋住：水與 A 類泡沫只壓得低，剩下的小火一直復燃，要等殘油燒完才會熄
  if (cl.fuel && cl.h < 0.3 && !(foam && foamKindOf(q, true) === 'B')) pw *= 0.15;
  if (foam && wagLiquid(B, cl) && foamLeft(foamUnit(q)) > 0) foamLineB(inc, foamUnit(q), dt);
  tacSteam(inc, B, q, cl, pw * tacNzSteam(nz), dt);
  if (nz === 'fog') tacNzCool(B, q, cl, dt, Math.min(1, q.pf));
  cl.wet = 1;
  if (!isWr) {
    cl.h = Math.max(0, cl.h - dt * pw);
    if (cl.h < 0.03) {
      cl.h = 0;
      cl.dw = 1;
      cl.cfs = foam && q.cafs && q.code !== '機' ? 1 : 0;
    }
  }
  const wrK = B.chemK && B.chem && tacCP(B.chem).wr;
  tacAttackCoolNb(B, q, pw, wrK, dt, nz === 'fog');
  // 窗外的室外機還在燒：留在窗口繼續打，不然火很快又燒回室內
  if (cl.h < 0.03 && !(B.ext && B.ext.h > 0 && B.ext.f === q.f && B.ext.c === q.c)) tacAttackNext(inc, B, q, wrK);
}

/** 這個現場一格相當於一般住宅房間的幾倍寬：廠房、倉庫、堆置場約 2.2 倍；大樓的隔間跟住宅差不多 @param {any} B */
const tacSpan = (B) => (KIND[B.k]?.fac || KIND_SET.hugeSite.has(B.k) ? tacMPU({ k: B.k }, B) / 4.5 : 1);
/**
 * 殘火處理要幾秒：一般房間 8（現場約 1.5 分鐘），空間越大越久；堆置物深層悶燒要翻開灌水約 7 分鐘；
 * 鋰電池要大量水持續降溫約 10 分鐘；掩埋場的垃圾堆又厚又大，沒有先翻開要更久 @param {any} B @param {any} cl
 */
const tacOvhT = (B, cl) => (cl.big ? 90 : cl.li ? 60 : cl.deep ? 40 : 8 * tacSpan(B));

/** 殘火處理：翻開夾層、家具與天花板，徹底澆熄餘燼（含屋頂分區） */
function tacInOverhaul(inc, B, q, cl, dt, _eff, cmd) {
  if (!cl.emb) {
    const nx = tacNearFree(B, q, 'overhaul', (x) => x.emb && x.h < 0.05);
    if (nx !== null) {
      q.tc = nx;
      return;
    }
    if (q.f < B.F && tacNextFloor(inc, B, q, 'overhaul')) return;
    q.task = 'idle';
    tacFlrSay(inc, B, q, 'ovh', '殘火處理完成。');
    return;
  }
  const ow = tacOvhWet(B, cl),
    hasW = q.line && q.pf > 0;
  if (ow && !hasW && !q.ovW) {
    q.ovW = 1;
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '是深層悶燒，需要水線邊翻邊灑水，沒有水線很慢。');
  }
  if (hasW) cl.wet = 1;
  const d = dt * (q.ty === 'pump' ? 1 : 0.6) * (q.n / 3) * cmd * (ow && !hasW ? 0.35 : 1);
  if (tacTeamWk(inc, B, q, 'overhaul', tacTeamKey('overhaul', q.f, q.c), d, tacOvhT(B, cl), dt, { keep: true })) {
    q.ovW = 0;
    cl.emb = 0;
    cl.ovh = 1;
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '殘火處理完成，確認無餘燼。');
  }
}

/** 防護射水：守住這個空間不讓火延燒進來 */
function tacInGuard(inc, B, q, cl, dt, eff) {
  if (q.line && eff > 0 && q.pf > 0) {
    cl.wet = 1;
    const pw = 0.03 * eff * q.pf * (tacNzOf(inc, B, q) === 'fog' ? 1 : 0.8);
    cl.h = Math.max(0, cl.h - dt * pw * tacTeamF(inc, B, q, 'attack', tacTeamKey('attack', q.f, q.c), pw, dt));
    if (cl.h < 0.02) cl.h = 0;
  }
  if (B.out && q.line && eff > 0 && q.pf > 0)
    for (const o of B.L.N[q.c].wl.concat(B.L.N[q.c].nb)) if (B.L.N[o].walled) tacCel(B, q.f, o).wet = 1;
}

/** 侷限火勢：在火點附近對本室與相鄰房間射水降溫、濕潤，阻止延燒過來 */
function tacInConfine(inc, B, q, cl, dt, eff, cmd) {
  if (q.line && eff > 0 && q.pf > 0) {
    // 水柱集中在本室，水霧才顧得到旁邊的房間
    const p0 = 0.035 * eff * q.pf * (q.n / 3) * cmd,
      pw = p0 * tacTeamF(inc, B, q, 'attack', tacTeamKey('attack', q.f, q.c), p0, dt),
      jet = tacNzOf(inc, B, q) === 'jet';
    cl.wet = 1;
    cl.h = Math.max(0, cl.h - dt * pw * (jet ? 2 : 1.5));
    if (cl.h < 0.02) cl.h = 0;
    const nd = B.L.N[q.c];
    for (const o of nd.nb.concat(nd.wl)) {
      const y = tacCel(B, q.f, o);
      if (y.ty === 'stair') continue;
      y.wet = 1;
      if (y.h > 0) y.h = Math.max(0, y.h - dt * pw * (jet ? 0.5 : 1));
      if (y.pre) y.pre = Math.max(0, y.pre - dt * (jet ? 0.005 : 0.01));
    }
  }
}

/** 守線：同層復燃立即再攻擊 */
function tacInHold(_inc, B, q) {
  const c = tacNear(B, q.f, q.c, (x) => x.h > 0.05);
  if (c !== null) {
    q.task = 'attack';
    q.tc = c;
    q.lt = S.t;
  }
}
