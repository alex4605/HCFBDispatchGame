// 屋外射水：車頂砲塔與過渡射水（入口 tacSquadOutTask 在 tac-squad-tasks.js）
'use strict';
/** 砲塔打油面、沒有 B 類泡沫時剩幾成壓制力：清水三成、A 類泡沫五成五，和手持水線相同（tacAttackPow） @param {any} B @param {any} q @param {any} cl */
const tacSkyOil = (B, q, cl) => (tacFoamK(B, q, cl) ? 0.55 : 0.3);
/** 內外夾攻：射水房間與相鄰房間裡的入室小組，會被推回的熱煙燙到 */
const tacPushHit = (B, q) =>
  B.sq.filter(
    (x) => tacIn(x) && x.f === q.lf && (x.c === q.lc || B.L.N[q.lc].nb.includes(x.c)) && x.ty !== 'robot' && !x.down,
  );
/** 火點是禁水性化學品，不能再射水 @param {any} B @param {any} lc */
const tacNoWater = (B, lc) => B.chemK && B.chem && tacCP(B.chem).wr && (lc.cz || 0) > 0.12 && !lc.cover && !lc.neu;
/** 車頂砲塔：大流量直流水柱經窗口打進室內，快速降溫壓制；室內有小組時會被熱煙蒸汽波及 */
function tacOutSky(inc, B, q, dt, eff) {
  if (q.tmv) return;
  const lc = tacCel(B, q.lf, q.lc);
  if (tacNoWater(B, lc)) {
    q.wk = 0;
    q.ws = null;
    q.task = 'idle';
    radio(inc, q.cs, tacNm(B, q.lf, q.lc) + '為禁水性物質（' + B.chem.n + '），立即停止砲塔射水！');
    return;
  }
  if (q.line && eff > 0 && q.pf > 0) tacSkyFire(inc, B, q, lc, dt, eff);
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
      tacNm(B, q.lf, q.lc) + (shut ? '不能進去' : '要經過污染區') + '，車頂砲塔已從屋外把火打熄並灌水浸透，停止射水。',
    );
    q.task = 'idle';
    return;
  }
  if (q.wk >= 14 || lc.h < 0.1) {
    q.wk = 0;
    radio(inc, q.cs, tacNm(B, q.lf, q.lc) + '車頂砲塔壓制完成，停止砲塔，轉入室攻擊。');
    if (lc.h < 0.03 || !tacOrder(inc, q, 'attack', q.lf, q.lc, 1)) q.task = 'idle';
  }
}
/** 車頂砲塔打在火點上的這一幀 */
function tacSkyFire(inc, B, q, lc, dt, eff) {
  // 砲塔流量約是三條水線，油料火打 B 類泡沫時原液也用得快
  const fb = tacFoamUse(B, q, lc) && wagLiquid(B, lc) && foamLeft(foamUnit(q)) > 0;
  const skyM = q.vcfg
      ? (q.vcfg.pumpMult || 1) *
        (q.vcfg.arffPow || 1) *
        (q.vcfg.hret ? 1.22 : 1) *
        (fb ? (q.vcfg.foamPow || 1) * foamChem(q.vcfg) : 1)
      : 1,
    p0 = 0.3 * eff * q.pf * skyM * (lc.fuel && !fb ? tacSkyOil(B, q, lc) : 1),
    pw = p0 * tacTeamF(inc, B, q, 'sky', tacTeamKey('sky', q.lf, q.lc), p0, dt, q.lf, q.lc);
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
    radio(inc, '安全官', '注意，' + tacFlr(B, q.lf) + ' 有入室小組，車頂砲塔會把熱煙蒸汽壓回室內，請協調內外攻擊！');
  }
  for (const x of hit) x.hp -= dt * 0.02;
}
/** 過渡射水收線待命 */
function tacTransStop(q) {
  q.warn = 0;
  q.wk = 0;
  q.tHold = 0;
  q.tWhy = '';
  q.ws = null;
  q.task = 'idle';
}
/** 過渡射水：從窗口外降溫壓制；室內有人或火勢控溫至門檻時暫停射水但持線對準窗口警戒，若回溫且室內無人自動再射 */
function tacOutTrans(inc, B, q, dt, eff) {
  const lc = tacCel(B, q.lf, q.lc),
    nm = tacNm(B, q.lf, q.lc);
  if (tacNoWater(B, lc)) {
    tacTransStop(q);
    radio(inc, q.cs, nm + '為禁水性物質（' + B.chem.n + '），立即停止過渡射水！');
    return;
  }
  if (lc.h < 0.03 && !lc.emb) {
    tacTransStop(q);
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
  if (tacTransHold(inc, B, q, lc, nm, gear, loTh, hiTh)) return;
  if (q.line && eff > 0 && q.pf > 0) tacTransFire(inc, B, q, lc, nbs, dt, eff, hzRm || !gear);
}
/** 過渡射水的暫停與續射：壓到門檻就停（能入室就轉入室攻擊），回溫就再射；回傳 true 表示這一幀不射水 */
function tacTransHold(inc, B, q, lc, nm, gear, loTh, hiTh) {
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
      return true;
    }
    // 壓一下、回溫、再壓會來回很多次：同一組兩分鐘內只報一次
    if (tacSayGap(B, 'th' + q.u, 120))
      radio(inc, q.cs, nm + '火勢已壓制降溫，暫停射水並持水線對準窗口警戒（若回溫且室內無人將自動續射）。');
    return true;
  }
  if (q.tHold) {
    if (lc.h >= hiTh || (q.tWhy === '室內有人' && lc.h >= loTh)) {
      q.tHold = 0;
      const w0 = q.tWhy;
      q.tWhy = '';
      if (tacSayGap(B, 'tr' + q.u, 120))
        radio(
          inc,
          q.cs,
          nm +
            (w0 === '室內有人' && lc.h < hiTh
              ? '室內人員已撤出，恢復過渡射水！'
              : '溫度回升且室內無人，恢復過渡射水壓制！'),
        );
    } else return true;
  }
  return false;
}
/** 過渡射水打在火點上的這一幀；shut 為人進不去、要在屋外一直打到熄 */
function tacTransFire(inc, B, q, lc, nbs, dt, eff, shut) {
  // 從窗外打不到死角，一般火點只壓到剩小火再由入室組打熄；人進不去的就一直打到熄
  // 水霧從窗外打不遠，還會把煙熱往裡面推
  const fog = tacNzOf(inc, B, q) === 'fog';
  if (fog && lc.h > 0.3)
    for (const o of nbs)
      if (!tacShut(B, q.lf, q.lc, o)) tacCel(B, q.lf, o).s = Math.min(1, tacCel(B, q.lf, o).s + dt * 0.03);
  const low = shut || lc.fu <= 0.1 ? 0 : 0.2,
    pw = 0.14 * eff * q.pf * (fog ? 0.55 : 1);
  lc.h = Math.min(
    lc.h,
    Math.max(low, lc.h - dt * pw * tacTeamF(inc, B, q, 'trans', tacTeamKey('trans', q.lf, q.lc), pw, dt, q.lf, q.lc)),
  );
  if (shut) lc.fu = Math.max(0, lc.fu - dt * 0.03 * eff * q.pf);
  lc.wet = 1;
  if (!lc.v) tacSfx(B, 'glassB');
  lc.v = 1;
  q.wk += dt;
}
