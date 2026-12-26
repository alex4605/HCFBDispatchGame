// 通報斷電：依現場決定找誰（電力公司、捷運行控中心、鐵路調度中心、廠方、船方）與要等多久
'use strict';

/** 斷電單位：n 名稱、t 最短與最多再加幾秒（現場時間約 1 秒＝6 秒）、ok 完成時的回報 */
const POW_WHO = {
  // 要派人到現場確認無電壓
  tpc: { n: '電力公司', t: [30, 30], ok: '電力公司回報該區已停電，確認無電壓。' },
  // 行控中心遙控切斷，不必派人
  mrt: { n: '捷運行控中心', t: [8, 8], ok: '捷運行控中心回報軌道電源已切斷，列車停駛，可以進入軌道區。' },
  // 遙控切斷後還要確認區間淨空
  rail: { n: '鐵路調度中心', t: [15, 15], ok: '鐵路調度中心回報電車線已斷電，該區間停駛。' },
  // 船上自己發電，跟岸上的電力公司無關
  ship: { n: '船方輪機人員', t: [6, 6], ok: '輪機人員回報主配電盤與岸電都已切斷，只剩緊急照明。' },
  mach: { n: '廠方', t: [8, 8], ok: '廠方回報機台已斷電並上鎖掛牌。' },
};
/** 案件還沒開現場圖時，由案類判斷 @type {Record<string, 'mrt' | 'rail' | 'ship'>} */
const POW_KIND = { subchem: 'mrt', transit: 'mrt', train: 'rail', derail: 'rail', ship: 'ship' };

/** 這件案子的電由誰切 @param {any} inc @returns {keyof typeof POW_WHO} */
function powWho(inc) {
  const B = inc.tac;
  if (B && B.mach) return 'mach';
  if (B && B.sc && B.sc.k === 'rail') return B.T.lrt || (B.L.var === 'mrt' && !B.T.tra) ? 'mrt' : 'rail';
  return POW_KIND[inc.k] || 'tpc';
}
const powName = (/** @type {any} */ inc) => POW_WHO[powWho(inc)].n;
/** 剩餘時間：開了現場圖就用現場時間 @param {any} inc */
const powTxt = (inc) => (inc.tac ? tacRS(inc.powT) : Math.ceil(inc.powT) + ' 秒');

/** 通報斷電 @param {any} inc @param {string} by 誰通報的（放在句首） */
function powCall(inc, by) {
  if (inc.pow) return;
  const w = POW_WHO[powWho(inc)],
    r = rng();
  inc.pow = 1;
  inc.powT = inc.train ? 10 : w.t[0] + r * w.t[1];
  radio(inc, '受理', by + '已通報' + w.n + '，預估 ' + powTxt(inc) + '完成斷電。');
}

/** 斷電倒數 @param {any} inc @param {number} dt */
function powStep(inc, dt) {
  if (inc.pow !== 1) return;
  const k = powWho(inc);
  // 協作默契：電力公司調度熟不熟本局通報，決定斷電確認快慢
  inc.powT -= k === 'tpc' ? dt / syncMult('tpc') : dt;
  if (inc.powT > 0) return;
  inc.pow = 2;
  if (k === 'tpc') syncOp('tpc');
  radio(inc, POW_WHO[k].n, POW_WHO[k].ok);
}
