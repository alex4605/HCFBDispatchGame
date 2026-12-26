// 消防車的水：水箱、補水、往返運水與佈線供水量
'use strict';
// 水源角色：佔水車（含中繼）與攻擊車；面板與現場畫面共用。pumps 為在場作業中的幫浦車（不含水庫車）
function waterRoles(inc, pumps) {
  return wspRoles(inc, pumps);
}
// 循環送水時水庫車的水只經移動式水槽供應，不算在現場車上水箱
const tkU = (inc, u) =>
  u.st === 'work' && !u.foot && CODE[u.code].cap && !(u.code === '61' && wspSrc(inc).kind === 'fill');
function tankPool(inc) {
  let a = 0,
    b = 0;
  for (const u of onScene(inc))
    if (tkU(inc, u)) {
      a += u.tank;
      b += CODE[u.code].cap;
    }
  return [a, b];
}
function drawWater(inc, L) {
  let [pool] = tankPool(inc);
  if (pool <= 0) return 0;
  const take = Math.min(L, pool),
    r = take / pool;
  for (const u of onScene(inc)) if (tkU(inc, u)) u.tank = Math.max(0, u.tank - u.tank * r);
  return take;
}
function fillTanks(inc, L) {
  for (const u of onScene(inc)) {
    if (!tkU(inc, u)) continue;
    const cap = CODE[u.code].cap;
    const room = cap - u.tank;
    if (room <= 0) continue;
    const add = Math.min(room, L);
    u.tank += add;
    L -= add;
    if (L <= 0) break;
  }
}
const REFILL_TRY = 8; // 最多試幾支消防栓的路線
/**
 * 補水路線：由近到遠找第一支開得到的消防栓（大車進不去的巷弄跳過）
 * @param {Unit} u @returns {{ h: number[], p: any[] } | null}
 */
function refillPath(u) {
  const mode = modeOf(u.code),
    dist = (h) => Math.abs(h[0] - u.x) + Math.abs(h[1] - u.y);
  const hs = S.hyd.filter((h) => canEnter(kcls(K(h[0], h[1]), mode), mode)).sort((a, b) => dist(a) - dist(b));
  for (const h of hs.slice(0, REFILL_TRY)) {
    const p = chase(field(h[0], h[1], mode), u);
    if (p) return { h, p };
  }
  return null;
}
function refillRun(u, inc) {
  if (u.noFillT > S.t) return false; // 剛才找不到路：過幾秒再找，不必每一步都重算
  const r = refillPath(u);
  if (!r) {
    u.noFillT = S.t + 10;
    return false;
  }
  const p = r.p;
  // 循環一趟的時間照實際去的那支消防栓估
  if (u.code === '61') inc.tdist = Math.abs(r.h[0] - inc.x) + Math.abs(r.h[1] - inc.y);
  unpark(u);
  u.path = p;
  orientUnitToPath(u, p);
  u.st = 'fill';
  u.back = inc.id;
  u.dmpM = 0;
  u.dump = 0;
  if (u.code === '61') u.rtn = 1;
  radio(
    inc,
    u.cs,
    u.code === '61' && tenderOn(inc)
      ? '卸水完畢，空車回最近消防栓補水（每趟約 ' + fmt(tenderCycle(inc)) + '）。'
      : '水箱見底，返回最近水源補水，來回約需一段時間。',
  );
  return true;
}
// 運水接力（無消防栓且水庫車進不去）：現場水量低於一半、且沒有車在補水途中時，
// 派水最少的一輛把剩水倒給其他車後去補水；只剩一輛時等水箱見底才走
function shuttleRun(inc) {
  const ps = onScene(inc).filter((u) => u.st === 'work' && CODE[u.code].cap && !u.back);
  if (!ps.length) return;
  const away = S.units.filter((u) => u.back === inc.id).length;
  const [pool, cap] = tankPool(inc);
  if (ps.length >= 2) {
    const maxAway = pool < cap * 0.25 && ps.length >= 4 ? Math.min(3, Math.floor(ps.length / 2)) : 1;
    if (away >= maxAway || pool > cap * 0.5) return;
    const u = ps.reduce((a, b) => (b.tank < a.tank ? b : a));
    let left = u.tank;
    for (const v of ps) {
      if (v === u || left <= 0) continue;
      const add = Math.min(CODE[v.code].cap - v.tank, left);
      v.tank += add;
      left -= add;
    }
    u.tank = left;
    refillRun(u, inc);
  } else if (ps[0].tank <= 60) refillRun(ps[0], inc);
}
// 消防栓分流：同一支栓或同一管網的其他案件也在用水（見 wspShare）
function hydShare(inc) {
  return wspShare(inc);
}
// 每條攻擊線的瞄子壓力（kgf/cm²）與影響原因（面板顯示）：[壓力, [原因…]]
/** 水線出水壓力與原因 @returns {[number,string[]]} */
function lineInfo(inc, noz) {
  const base = noz === '2.5 吋' ? 5 : 7,
    why = [];
  let f = 1;
  if (!waterOK(inc)) return [0, ['水源見底，射水中斷']];
  const ws = wspSrc(inc),
    relayN = wspChain(inc).relayN;
  if (!inc.hooked && ws.kind !== 'shuttle') why.push(inc.hook > 0 ? '佔水中，暫用車上水箱' : '尚未佔水，只用車上水箱');
  else if (ws.kind === 'shuttle') why.push('幫浦車往返運水，只用車上水箱');
  else if (tenderOn(inc)) {
    const T = inc.dk;
    why.push('水庫車循環送水' + (T && T.on ? '（水槽 ' + Math.round(T.v / 100) / 10 + ' 噸）' : '（水槽架設中）'));
  } else if (ws.kind === 'draft') {
    f *= WS_DRAFT_F;
    why.push('由' + ws.nm + '吸水，吸程損失 −8%');
  } else {
    // 供水管線：摩擦損失由幫浦車分段克服（不影響瞄子壓力），但管線越長能送的水量越少
    const P = wspPumpsInChain(inc),
      hs = wspHoses(ws.m),
      fl = Math.round(Math.ceil(hs / Math.max(1, P)) * wspLineLoss(WS_DES_LPM) * 10) / 10,
      cap = Math.round(wspCap(inc, ws, P)),
      sh = hydShare(inc);
    if (hs > 2)
      why.push(
        '供水管線 ' +
          ws.m +
          ' m（雙線各 ' +
          hs +
          ' 條水帶）' +
          (relayN ? '，' + relayN + ' 輛中繼分段加壓' : '') +
          '，每段摩擦損失約 ' +
          fl +
          ' kgf/cm²' +
          (cap < ws.q * sh ? '，管線最多送 ' + wspLpm(cap) + ' L/min' : ''),
      );
    else if (relayN) why.push(relayN + ' 輛中繼加壓');
    if (sh < 1) {
      f *= Math.max(0.6, sh + 0.25);
      why.push(
        '同一消防栓或管網 ' +
          Math.round((1 / sh) * 10) / 10 +
          ' 案共用 −' +
          Math.round((1 - Math.max(0.6, sh + 0.25)) * 100) +
          '%',
      );
    }
  }
  const use = wyeLoad(inc, effLines(inc)) * LPS,
    inflow = inflowOf(inc);
  if (inc.hooked && inflow < use) {
    const tp = tankPool(inc);
    why.push(
      '供水 ' +
        wspLpm(inflow) +
        ' < 用水 ' +
        wspLpm(use) +
        ' L/min，水箱補差（剩 ' +
        (tp[1] ? Math.round((tp[0] / tp[1]) * 100) : 0) +
        '%）',
    );
  }
  if (inc.dry) {
    f *= 0.4;
    why.push('水量不足，間歇射水');
  }
  return [Math.round(base * f * 10) / 10, why.length ? why : ['正常']];
}
// 實際供水量（L/s）：模擬與面板共用同一個算式
function inflowOf(inc) {
  if (!inc.hooked) return 0;
  if (tenderOn(inc)) return Math.round(tenderRate(inc)); // 循環送水：依水庫車數量與往返時間
  let tend = 0;
  for (const u of onScene(inc)) if (u.st === 'work' && u.code === '61') tend++;
  // 主水源（栓量 × 分流與供水管線上限取小）＋現場水庫車補水
  return Math.round(wspSupply(inc) + Math.min(300, tend * 150));
}
/** 這一案用不用得到供水系統：火警類案件，或現場後來起火的車禍（inc.wet） @param {any} inc */
const incWet = (inc) => !!(KIND[inc.k] && (KIND[inc.k].w || inc.wet));
function waterOK(inc) {
  if (!incWet(inc)) return true;
  if (inc.hooked) return true;
  let tk = 0;
  for (const u of onScene(inc)) if (tkU(inc, u)) tk += u.tank;
  if (inc.dk && inc.dk.on) tk += inc.dk.v;
  return tk > 60;
}
