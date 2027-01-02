// 救護人員心理負荷：OHCA、死亡、大量傷病患與殉職累積壓力，壓低士氣目標；心理支持方案與心理急救證照加速消退
// S.emsX 的狀態、每日費用與設定也在這裡
'use strict';

/** 心理支持方案（人事室） */
const EMSX_PSY = {
  none: { n: '無', cost: 0, dec: 0, d: '僅靠個人調適' },
  cism: { n: '同儕支持（CISM）', cost: 15, dec: 3, d: '重大事件後同儕減壓座談' },
  pro: { n: '專業心理師', cost: 40, dec: 6, d: '特約心理師駐點與個別諮商' },
};
const EMSX_COORD_COST = 30; // EMOC 分流協調員每日人事費（萬元）

/** 確保延伸系統狀態 */
function emsXEnsure() {
  if (!S.emsX || typeof S.emsX !== 'object')
    S.emsX = { ref: 0, refLog: [], coord: 0, offload: 0, stress: 10, psy: 'cism', tor: 0 };
  const X = S.emsX;
  if (!Array.isArray(X.refLog)) X.refLog = [];
  if (typeof X.ref !== 'number') X.ref = 0;
  if (!EMSX_PSY[X.psy]) X.psy = 'cism'; // 同儕支持每日 15 萬，預設開辦
  if (typeof X.stress !== 'number') X.stress = 10;
  return X;
}

/** 心理負荷增減 */
function emsStress(v) {
  const X = emsXEnsure();
  X.stress = Math.max(0, Math.min(100, X.stress + v));
}

/** 結案時累積心理負荷 */
function emsStressOnClose(inc) {
  const Kd = KIND[inc.k];
  if (!Kd) return;
  let v = Kd.cls === '救護' ? 0.12 : 0.04; // 勤務量本身的累積
  if (inc.pm && inc.pm.ohca && !inc.pm.ohcaRosc) v += 1.2;
  if (inc.pm && inc.pm.dead) v += 0.8;
  if (Kd.big) v += 0.6;
  if (Kd.mci) v += 3;
  if (inc.k === 'terror' || inc.k === 'lonewolf' || inc.k === 'hijack') v += 4;
  if (KIND_SET.childTrauma.has(inc.k)) v += 1;
  if (v) emsStress(v);
}

/** 心理負荷對士氣目標的影響（人事室士氣計算） */
function emsStressMor() {
  const X = S.emsX;
  return X ? Math.max(0, X.stress - 30) * 0.4 : 0;
}

/** 每日：心理負荷消退、心理支持與分流協調員費用 */
function emsXDaily() {
  const X = emsXEnsure();
  const P = EMSX_PSY[X.psy];
  let cost = P.cost;
  if (X.coord) cost += EMSX_COORD_COST;
  if (cost > 0) {
    if (S.money >= cost) {
      S.money -= cost;
      if (P.cost) acctLog('psy', -P.cost);
      if (X.coord) acctLog('emsTrain', -EMSX_COORD_COST);
    } else {
      X.psy = 'none';
      X.coord = 0;
    }
  }
  const pfa = certOpened('pfa') ? certCityFrac('pfa') : 0;
  emsStress(-(1 + EMSX_PSY[X.psy].dec + 4 * pfa + stnFacN('psy') + hrAnonDec()));
  X.offDay = Math.round(X.offload);
  X.offload = 0;
}

/** 心理支持方案與分流協調員設定 */
function emsXSet(key, val) {
  const X = emsXEnsure();
  if (key === 'psy' && EMSX_PSY[val]) {
    X.psy = val;
    msg =
      '心理支持方案：' + EMSX_PSY[val].n + (EMSX_PSY[val].cost ? '（每日 ' + fmtMoney(EMSX_PSY[val].cost) + '）' : '');
  } else if (key === 'coord') {
    X.coord = X.coord ? 0 : 1;
    msg = X.coord
      ? 'EMOC 分流協調員上線（每日 ' + fmtMoney(EMSX_COORD_COST) + '）：急診壓床延誤減半'
      : 'EMOC 分流協調員撤除';
  }
}
