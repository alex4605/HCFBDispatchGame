// 高複雜度案件現場受訓不足時，請求有該項證照的分隊支援（證照與持證比例在 training-tree.js）
'use strict';

const CERT_SK_LOW = 0.25; // 現場專長持證比例低於此值視為「受訓等級不高」
const CERT_SK_OK = 0.35; // 支援分隊至少需達此持證比例

/** 案件對應的專長證照（以案類比對，不含只依分類加成的通用證照） */
function certSkillIds(inc, Kd) {
  const ids = [];
  for (const c of CERTS) {
    if (!c.fx || c.init || c.base || !/resc|water|haz/.test(c.cat)) continue;
    if (c.fx.some((f) => (f.k || f.m) && certFxHit(f, inc, Kd))) ids.push(c.id);
  }
  return ids;
}

/** 現場專長持證比例：各專長證照取現場人員平均，取最高者 */
function certSkillOn(inc, ids) {
  const us = certCrew(inc);
  if (!us.length) return { v: 1, id: ids[0] };
  let best = { v: -1, id: ids[0] };
  for (const id of ids) {
    if (!certOpened(id)) continue;
    let s = 0;
    for (const u of us) s += certFrac(id, u.si);
    if (s / us.length > best.v) best = { v: s / us.length, id };
  }
  if (best.v < 0) best.v = 0;
  return best;
}

/** 支援車種：救助→救助器材車、倒塌（NAP）→都市搜救車、水域→救生艇、化災→化災車 */
function certSkillCodes(id) {
  const c = CERT_BY[id];
  if (id === 'nap') return ['搜', '71'];
  if (c.cat === 'water') return ['艇', '71'];
  if (c.cat === 'haz') return ['51', '機'];
  return ['71'];
}

/** 最近一台可出勤、且所屬分隊具該專長（持證比例達門檻）的車輛 */
function certSkilledUnit(inc, id, codes) {
  let best = null,
    bd = Infinity;
  for (const u of S.units) {
    if (u.st !== 'idle' || typeof u.si !== 'number' || u.si < 0 || u.si >= S.nst) continue;
    if (codes.indexOf(u.code) < 0 && !(u.usar && codes.indexOf('搜') >= 0)) continue;
    if (certFrac(id, u.si) < CERT_SK_OK) continue;
    if (!limOK(u, codes, null, inc)) continue;
    if (!fleetCanRun(u)) continue;
    const hc = hrCheck(u, false);
    if (hc && !hc.ok) continue;
    const e = etaTo(u, inc);
    if (e === null || e >= bd) continue;
    bd = e;
    best = u;
  }
  return best;
}

/** 高複雜度：救助 Lv.2 以上，或化災類 Lv.2 以上 */
function certSkillCx(Kd) {
  return (Kd.cls === '救助' || Kd.hz || Kd.cls === '其他') && (Kd.lv || 0) >= 2;
}

/** 每 tick：作業開始一段時間後檢查一次；受訓不足則請求有受訓的分隊支援 */
function certSkillCheck(inc, dt, first) {
  if (!first || inc.fl.sk || inc.req) return;
  const Kd = KIND[inc.k];
  if (!Kd || !certSkillCx(Kd) || inc.ph < 1) return;
  inc.skT = (inc.skT || 0) + dt;
  if (inc.skT < 15) return;
  inc.fl.sk = 1;
  const ids = certSkillIds(inc, Kd);
  if (!ids.length) return;
  const on = certSkillOn(inc, ids);
  if (on.v >= CERT_SK_LOW) return;
  const c = CERT_BY[on.id];
  const codes = certSkillCodes(on.id);
  const u = certSkilledUnit(inc, on.id, codes);
  if (!u) {
    // 全市沒有可派的受訓分隊：現場以基本技術處置
    inc.slow = Math.max(0.6, (inc.slow || 1) * 0.9);
    radio(inc, first.cs, '現場人員未受過' + c.n + '，以基本技術處置，作業較慢。');
    return;
  }
  inc.req = {
    t: 'need',
    s: '現場人員多未受過' + c.n + '，請求具' + c.n + '的分隊支援（建議' + SPOT[u.si].n + '）。',
    c: u.code,
    als: 0,
    cs: first.cs,
    cert: on.id,
  };
  inc.reqT = 22;
  radio(inc, first.cs, inc.req.s);
}
