// 戰略 AI：玩家在戰術畫面親自指揮時，代理勤務指揮中心的派遣、請求回覆、外部通報與公務勤務
'use strict';
let stratT = 0;
function stratAI(dt) {
  stratT -= dt;
  if (stratT > 0) return;
  stratT = 1.2;
  // 災害進行中：AI 代理下達停休命令（玩家已決定過則不覆寫）
  if (S.sday && S.sday.cur && typeof hrStopOrder === 'function') {
    const H = hrEnsure();
    if (!H.stop && H.stopFor !== hrDisasterKey()) hrStopOrder(1);
  }
  // 車隊：待命車況過差時汰換新車（AI 代理維持基本出勤量能）
  if (typeof fleetAct === 'function' && depotRoom() > 0)
    for (const u of S.units)
      if (u.st === 'idle' && fleetCounted(u) && fleetCond(u) < 22 && S.money > fleetReplaceCost(u) * 3) {
        fleetAct('replace', u.id);
        break;
      }
  for (const inc of S.inc) {
    if (inc.train) continue; // 消防學校訓練案件不由戰略 AI 派遣
    const d = KIND[inc.k];
    // 現場請求一律同意（增派、位置確認）
    if (inc.req) answer(inc, true, false);
    if (inc.pm.ohca && !inc.dai) emsDaCpr(inc, '（AI 代理）');
    if (inc.pm.ohca && !inc.pio) callPioneer(inc);
    if (d.fire && !inc.dai && !d.wild && !d.road) {
      inc.dai = 'esc';
      inc.log.push({
        w: '台',
        s: '（AI 代理）請所有人往樓下或上風處疏散，低姿勢用濕毛巾摀住口鼻，不要搭電梯。',
        t: S.t - inc.t0,
      });
    }
    if (d.pow && inc.pow === 0) {
      inc.pow = 1;
      inc.powT = 30 + rng() * 30;
      radio(inc, '受理', '（AI 代理）已通報電力公司，預估 ' + Math.ceil(inc.powT) + ' 秒完成斷電。');
    }
    if ((d.pol || (typeof polNeedsAuto === 'function' && polNeedsAuto(inc))) && inc.pol === 0) callPol(inc);
    // 化災案件：通報環保署化災應變隊（加油站除外，多半不需要）
    if (EPA_K(inc.k) && inc.k !== 'gasstn' && !inc.epa && inc.rev) epaCall(inc, 1);
    // 已交給轄區分隊善後、進入收整階段或指揮官剛撤回車輛：不再自動補派回現場
    if ((typeof incNoAutoDisp === 'function' && incNoAutoDisp(inc)) || inc.rcHold > S.t) continue;
    // 派遣：火警先派分級編組，其餘依需求補足（已派出未到的車也算在內，不會重複派）
    if (!onScene(inc).length && d.cls === '火警' && !d.wild && !d.road && !(inc.al | 0)) {
      sendLv(inc, (inc.calls || 1) >= 4 ? 2 : 1);
      reindex();
    }
    auto(inc);
    reindex();
  }
  // 外縣市支援請求：轄區案件不多、待命車足夠時代為派遣
  for (const r of S.mr || [])
    if (!r.sent && S.inc.length <= 3 && mrPick(r)) {
      mrSend(r);
      msg = '（AI 代理）' + msg;
    }
  // 公務勤務：指派最近的待命車（指定車種優先，無則以相近車種代替）
  for (const dd of S.duties) dutyAutoSend(dd, false);
}
