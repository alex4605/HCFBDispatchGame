// 派遣：編組比對、水源、出動、停車、到場
'use strict';
function spawnDuty() {
  const t = pick(DUTY),
    cand = [];
  for (let x = OX + 2; x < OX + CITY - 2; x++)
    for (let y = OY + 2; y < OY + CITY - 2; y++) {
      const k = K(x, y);
      if (!RD[k] && !TR[k] && (cls(x + 1, y) || cls(x, y + 1))) cand.push([x, y]);
    }
  if (!cand.length) return;
  const c = pick(cand),
    a = nbRoad(c[0], c[1]);
  if (!a) return;
  S.duties.push({
    id: uid++,
    n: t.n,
    code: t.c,
    dur: t.d,
    rep: t.rep || 2,
    sc: t.sc || 50,
    ev: t.ev || null,
    x: c[0],
    y: c[1],
    ax: a[0],
    ay: a[1],
    left: 75,
    unit: null,
    run: 0,
    addr: pick(RDN) + '路',
  });
}
// 公務勤務可用車種：指定車種優先，無則以功能相近的車代替（小型幫浦↔幫浦、雲梯↔高空作業）
const DUTY_ALT = { 11: ['11', '16'], 16: ['16', '11'], 21: ['21', '31'], 91: ['91', '95'], 41: ['41'] };
/** @param {string} c */
const dutyCodes = (c) => DUTY_ALT[c] || [c];
/** 公務勤務派車：指定車種排前面，其次依距離 @param {any} dd */
function dutyCands(dd) {
  const codes = dutyCodes(dd.code);
  return S.units
    .filter((u) => u.st === 'idle' && !u.lim && codes.indexOf(u.code) >= 0)
    .map((u) => ({ u, e: Math.abs(u.x - dd.x) + Math.abs(u.y - dd.y) + (u.code === dd.code ? 0 : 12) }))
    .sort((a, b) => a.e - b.e)
    .map((o) => o.u);
}
/**
 * 緊急出勤的整裝時間（遊戲秒）：聽到出勤鈴、著裝、上車、繫好安全帶後才開出車庫，白天約 7～11 秒；
 * 夜間（23～06 時）從寢室起床、下樓再著裝，另加 3～7 秒
 */
function turnoutS() {
  const r = rng();
  const h = typeof gameMinOfDay === 'function' ? Math.floor(gameMinOfDay() / 60) : 12;
  return 7 + r * 4 + (h >= 23 || h < 6 ? 3 + r * 4 : 0);
}
/** 指派公務勤務：成功回傳車輛 @param {any} dd @param {Unit} u */
function dutySend(dd, u) {
  const p = chase(getF(dd, modeOf(u.code)), u);
  if (!p) return null;
  u.path = p;
  if (typeof orientUnitToPath === 'function') orientUnitToPath(u, p);
  u.st = 'dgo';
  u.turn = 5 + rng() * 4 + (typeof sdayHitTurn === 'function' ? sdayHitTurn(u) : 0);
  u.duty = dd.id;
  u.inc = null;
  dd.unit = u.id;
  return u;
}
/**
 * 自動派公務：依序嘗試候選車；keep 為真時保留轄區應變量（同分隊須另有同車種待命，或時限將到）
 * @param {any} dd @param {boolean} [keep]
 */
function dutyAutoSend(dd, keep) {
  if (dd.unit) return null;
  const urgent = dd.left < 30;
  for (const u of dutyCands(dd).slice(0, 6)) {
    if (keep && !urgent && !S.units.some((v) => v !== u && v.si === u.si && v.st === 'idle' && v.code === u.code))
      continue;
    if (dutySend(dd, u)) {
      reindex();
      return u;
    }
  }
  return null;
}
function match(g, u) {
  // 特搜醫療組支援 USAR 與大傷（MCI）編組（具大傷包與醫療帳篷），不擔任一般單人救護後送
  if (u.code === '99' && g.k !== 'usar' && g.k !== 'mci') return false;
  if (!g.items || !g.items.length) {
    const ok =
      g.c.indexOf(u.code) >= 0 ||
      (u.usar && g.c.indexOf('搜') >= 0) ||
      (u.code === '95' && g.c.indexOf('91') >= 0) ||
      (u.code === '機' && g.c.some((c) => c === '11' || c === '16' || c === '57' || c === '51'));
    return ok && (!g.als || u.tp);
  }
  const set = eqSet(u);
  for (const i of g.items) if (!set.has(i)) return false;
  return true;
}
const isAmbCode = (c) => c === '91' || c === '95';
const isAmb = (u) => !!(u && isAmbCode(u.code));
const isAirportInc = (inc) => {
  if (!inc) return false;
  if (inc.z === 'airport') return true;
  if (!AP) return false;
  const ix = Array.isArray(inc.x) ? inc.x[0] : inc.x,
    iy = Array.isArray(inc.x) ? inc.x[1] : inc.y;
  return ix >= AP.x0 && ix <= AP.x1 && iy >= AP.y0 && iy <= AP.y1;
};
// 港區勤務（貨櫃場、碼頭、化學品儲槽）：港務消防隊可派，且優先派遣
const isPortInc = (inc) => {
  if (!inc) return false;
  if (inc.z === 'port') return true;
  const ix = Array.isArray(inc.x) ? inc.x[0] : inc.x,
    iy = Array.isArray(inc.x) ? inc.x[1] : inc.y;
  return typeof ix === 'number' && zoneOf(ix, iy) === 'port';
};
function fill(inc, wk) {
  const r = inc.need.map(() => 0);
  let ex = 0;
  for (const u of onScene(inc)) {
    if (wk && !onDuty(u)) continue;
    let put = 0;
    for (let i = 0; i < inc.need.length; i++)
      if (r[i] < inc.need[i].n && match(inc.need[i], u)) {
        const isE =
          inc.need[i].k === 'ems' ||
          (inc.need[i].c && (inc.need[i].c.indexOf('91') >= 0 || inc.need[i].c.indexOf('95') >= 0));
        const step = u.code === '95' && isE ? Math.min(3, inc.need[i].n - r[i]) : 1;
        r[i] += step;
        put = 1;
      }
    if (!put) ex++;
  }
  r.extra = ex;
  return r;
}
function recLines(inc) {
  const d = KIND[inc.k];
  return d.fire ? Math.max(1, Math.min(6, Math.round((inc.pm.area || 60) / 90) + 1)) : 2;
}
function pumpsOn(inc) {
  let n = 0;
  for (const u of onScene(inc)) if (u.st === 'work' && CODE[u.code].cap) n++;
  return n;
}
function effLines(inc) {
  return Math.max(0, Math.min(inc.lines || 0, pumpsOn(inc) * 2));
}
// 水源角色：佔水車（含中繼）與攻擊車；面板與現場畫面共用。pumps 為在場作業中的幫浦車（不含水庫車）
function waterRoles(inc, pumps) {
  return wspRoles(inc, pumps);
}
// 循環送水時水庫車的水只經移動式水槽供應，不算在現場車上水箱
const tkU = (inc, u) => u.st === 'work' && CODE[u.code].cap && !(u.code === '61' && wspSrc(inc).kind === 'fill');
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
function refillRun(u, inc) {
  let best = null,
    bd = 1e9;
  for (const h of S.hyd) {
    const d = Math.abs(h[0] - u.x) + Math.abs(h[1] - u.y);
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  if (!best) return false;
  const p = chase(field(best[0], best[1], modeOf(u.code)), u);
  if (!p) return false;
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
      fl = Math.round(Math.ceil(hs / Math.max(1, P)) * wspFL1(WS_DES_LPM) * 10) / 10,
      cap = Math.round(wspChainCap(ws.m, P, ws.elev)),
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
  const use = Math.max(0, effLines(inc)) * LPS,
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
function waterOK(inc) {
  if (!KIND[inc.k].w) return true;
  if (inc.hooked) return true;
  let tk = 0;
  for (const u of onScene(inc)) if (tkU(inc, u)) tk += u.tank;
  if (inc.dk && inc.dk.on) tk += inc.dk.v;
  return tk > 60;
}

function pmText(inc) {
  const d = KIND[inc.k],
    p = inc.pm;
  if (d.fire)
    return [
      ['火警分級', ['', '一級', '二級', '三級', '四級'][p.lvl] + '火警'],
      ['火載量', p.load],
      ['燃燒面積', p.area + ' ㎡'],
      ['受困人數', p.trap + ' 人'],
      ['結構穩定度', p.stab],
    ];
  if (d.med)
    return [
      ['救護等級', p.als ? 'ALS' : 'BLS'],
      ['處置', p.als ? '須 EMT-P 隨車' : '基本救護即可'],
    ];
  if (p.trap !== undefined) return [['受困人數', p.trap + ' 人']];
  return [];
}
function reveal(inc, u) {
  if (typeof sdayReveal === 'function' && sdayReveal(inc, u)) return;
  if (inc.pm.fake) {
    inc.rev = 1;
    radio(inc, u.cs, '到達現場，當事人表示手錶掉落誤觸，無人受傷，任務取消。');
    return;
  }
  const d = KIND[inc.k];
  inc.rev = 1;
  if (inc.tcert && !inc.tcertR) {
    inc.tcertR = 1;
    if (!inc.tac && inc.work < inc.dur * 0.08) inc.work = Math.min(inc.dur * 0.08, inc.dur * 0.06);
    radio(
      inc,
      (inc.tcertN || '社區') + ' T-CERT',
      '我們是社區防災士，正在現場安全區進行初期輕搜救與民眾疏導；裝備與訓練有限，請消防隊接手主攻與重型搜救！',
    );
  }
  if (inc.pol === 0 && !inc.train && polNeedsAuto(inc)) callPol(inc);
  if (typeof caseXReveal === 'function' && caseXReveal(inc, u)) return;
  if (d.call && typeof unclearReveal === 'function' && unclearReveal(inc, u)) return;
  if (d.fake) {
    radio(
      inc,
      u.cs,
      '到達現場，患者可自行對答與行走，生命徵象正常，' +
        pick(['主訴與檢查所見不符，仍依規定戒護送醫。', '研判無立即危險，依規定送醫由急診評估。']),
    );
    return;
  }
  // 誤報謊報：到場先查證（可進入戰術指揮逐層查證），查證完才研判
  if (d.hoax) {
    inc.dur = Math.max(inc.dur, 45);
    radio(inc, u.cs, '到達現場，外觀未見明顯火光與煙霧，逐層查證中。');
    return;
  }
  // 救護案件精簡無線電：正常個案僅報「到達現場」，避免冗長敘述洗版
  if (typeof isEmsCase === 'function' && isEmsCase(inc)) {
    const isDoa = inc.k === 'doa' || inc.k === 'doacrime' || !!(inc.pm && inc.pm.dead);
    const crit = typeof isEmsCritical === 'function' && isEmsCritical(inc);
    radio(
      inc,
      u.cs,
      isDoa
        ? '到達現場，患者明顯死亡，請警方到場保全相驗。'
        : inc.pm.ohca
          ? '到達現場，確認 OHCA 無呼吸脈搏，立即接手壓胸並貼上電擊貼片！'
          : crit
            ? '到達現場，接觸危急病患。'
            : '到達現場。',
    );
    return;
  }
  radio(
    inc,
    u.cs,
    '到達現場，' +
      (d.fire
        ? ['', '一級', '二級', '三級', '四級'][inc.pm.lvl] +
          '火警，燃燒面積約 ' +
          inc.pm.area +
          ' ㎡' +
          (inc.pm.trap ? '，受困 ' + inc.pm.trap + ' 人' : '，暫無受困') +
          (inc.pm.claim === 'up'
            ? '，現場比報案描述輕微'
            : inc.pm.claim === 'down'
              ? '，火勢比報案描述大，請求增援'
              : '')
        : d.med
          ? '病患' +
            (inc.pm.ohca
              ? '無呼吸心跳，立即開始急救'
              : inc.pm.als
                ? '意識不清、呼吸窘迫，需高級救護處置'
                : '意識清楚、生命徵象穩定')
          : '現場為' + (inc.nm || d.n)) +
      '。',
  );
  if (d.fire && inc.pm.lvl < 3 && rng() < 0.3) {
    inc.pm.lvl++;
    inc.pm.area += 60;
    const add = arrNeed(inc.pm.lvl, !!d.wild, inc.pm.trap);
    inc.need = add.concat(inc.need.filter((g) => !add.some((a) => a.l === g.l)));
    inc.pay = Math.round(inc.pay * 1.35);
    inc.left = Math.min(inc.max, inc.left + 25);
    radio(
      inc,
      u.cs,
      '火勢延燒隔棟，升級為' + ['', '一級', '二級', '三級', '四級'][inc.pm.lvl] + '火警，請安民依編組增派。',
    );
  } else if (rng() < 0.2) {
    const g = pick(inc.need);
    g.n++;
    inc.pay = Math.round(inc.pay * 1.2);
    inc.left = Math.min(inc.max, inc.left + 15);
    radio(inc, u.cs, '現場狀況超出預估，請求增派' + g.l + '一組。');
  }
}
function fireEvent(inc, u) {
  const list = EV[inc.phs[inc.ph]];
  if (!list || inc.req) return;
  const ems = typeof isEmsCase === 'function' && isEmsCase(inc);
  const pool = ems ? list.filter((x) => x.t !== 'note') : list;
  if (!pool.length) return;
  const e = pickFit(pool, inc, (x) => x.s);
  if (!e) return;
  inc.req = { t: e.t, s: e.s, c: e.c, als: e.als || 0, cs: u ? u.cs : '現場' };
  inc.reqT = 22;
  radio(inc, u ? u.cs : '現場', e.s);
}
function answer(inc, yes, timeout) {
  const r = inc.req;
  if (!r) return;
  inc.req = null;
  inc.reqT = 0;
  if (r.t === 'note') {
    if (!timeout)
      radio(
        inc,
        CC_CALLSIGN,
        typeof ccNoteReply === 'function' ? ccNoteReply(r.cs) : r.cs + '，安民收到，請持續回報。',
      );
    return;
  }
  if (r.t === 'call') {
    if (yes) {
      inc.log.push({
        w: '民',
        s: pick([
          '我在' + inc.addr + '的後面那條巷子，你們從側門進來。',
          '不好意思，是隔壁棟，門口有一台白色機車。',
          '我在三樓，鐵門沒鎖，直接上來就好。',
        ]),
        t: S.t - inc.t0,
      });
      radio(inc, r.cs, '位置確認，續行任務。');
    } else {
      inc.left -= 14;
      radio(inc, r.cs, '自行搜索中，耗費較多時間。');
    }
    return;
  }
  // need
  if (yes) {
    const codes = ALT[r.c] || [r.c];
    let g = inc.need.find((x) => x.c.indexOf(r.c) >= 0 && !!x.als === !!r.als);
    if (g) g.n++;
    else {
      const bk = CODEQ[r.c];
      if (bk) {
        const rows = mkItems(bk, 1, r.als, (KITEM[inc.k] && KITEM[inc.k][bk]) || null);
        for (const rr2 of rows) {
          const same = inc.need.find((x) => x.item === rr2.item);
          if (same) same.n++;
          else inc.need.push(rr2);
        }
      } else {
        g = G(codes, 1, LB[r.c], r.als);
        inc.need.push(g);
      }
    }
    inc.pay = Math.round(inc.pay * 1.08);
    // 受訓不足請求：優先派具該專長的分隊
    const u2 =
      (r.cert && typeof certSkilledUnit === 'function' && certSkilledUnit(inc, r.cert, codes)) ||
      nearest(inc, codes, r.als);
    const sent = u2 && send(inc, u2, isAmb(u2) ? (r.als ? 'ALS' : 'BLS') : null);
    if (!sent && !u2) msg = '無可調度的' + LB[r.c] + '，請自行指派';
    radio(
      inc,
      CC_CALLSIGN,
      sent
        ? r.cs + '，安民同意增派' + LB[r.c] + '，已下達出動。'
        : r.cs + '，安民同意增派' + LB[r.c] + '，但目前無車可派，待調度後補派。',
    );
  } else if (r.gate) {
    radio(inc, r.cs, '了解，現場先行處置，持續等待器材到場。');
  } else {
    inc.slow = Math.max(0.62, (inc.slow || 1) * 0.85);
    radio(inc, r.cs, '了解，現場以現有人力續行，進度會慢一些。');
  }
}
function suggested(inc) {
  if (!inc.rev) return [];
  const f = fill(inc, 0);
  return inc.need.filter((g, i) => f[i] < g.n);
}
function crewUp(u, mode) {
  u._eq = null;
  if (typeof hrDirty === 'function') hrDirty();
  u.volEms = 0;
  if (!isAmb(u)) {
    u.mode = null;
    u.tp = false;
    u.crew = 2;
    return true;
  }
  if (mode === 'ALS') {
    if (!u.trainee && tpFree(u.si) <= 0) {
      if (typeof civHasPhoenix === 'function' && civHasPhoenix(u.si)) {
        u.volEms = 1;
        u.mode = 'ALS';
        u.crew = u.code === '95' ? 4 : 3;
        u.tp = true;
        u.res = false;
        return true;
      }
      msg = SPOT[u.si].n + '分隊已無可派遣的高級救護技術員';
      return false;
    }
    u.mode = 'ALS';
    u.crew = u.code === '95' ? 4 : 3;
    u.tp = true;
    u.res = !u.trainee;
    return true;
  }
  if (!u.trainee && typeof civRollPhoenix === 'function' && civRollPhoenix(u.si, false)) {
    u.volEms = 1;
    u.mode = 'ALS';
    u.crew = u.code === '95' ? 4 : 3;
    u.tp = true;
    u.res = false;
    return true;
  }
  u.mode = 'BLS';
  u.crew = u.code === '95' ? 3 : 2;
  // 消防役男隨車：一般救護多一名役男幫忙搬運、壓胸（三人編組），分隊至少留一名顧值班台
  u.sub = 0;
  if (u.code === '91' && !u.trainee && typeof stnSubCanRide === 'function' && stnSubCanRide(u.si) && rng() < 0.6) {
    u.sub = 1;
    u.crew = 3;
  }
  u.tp = rng() < (u.code === '95' ? 0.25 : 0.2);
  u.res = false;
  return true;
}
function crewDown(u) {
  u._eq = null;
  if (typeof hrDirty === 'function') hrDirty();
  u.mode = null;
  u.tp = false;
  u.crew = 0;
  u.res = false;
  u.volEms = 0;
  u.sub = 0;
}
function send(inc, u, mode) {
  if (u.lim === 'port' && !isPortInc(inc)) {
    msg = u.cs + ' 為港務消防隊，只受理港區勤務';
    return false;
  }
  const p = pathTo(u, inc);
  if (!p) {
    msg =
      u.cs +
      ' 無法進場（' +
      (isBig(u.code) ? '大型車受巷弄或山區道路限制' : isBoat(u.code) ? '無水域或道路可通達' : '無可行路線') +
      '）';
    return false;
  }
  // 救生艇沒有拖車上不了路：同分隊要有一台在隊的警備車、越野警備車或小型消防車
  const tow = typeof boatNeedsTow === 'function' && boatNeedsTow(u) ? boatTowOf(u) : null;
  if (typeof boatNeedsTow === 'function' && boatNeedsTow(u) && !tow) {
    msg = u.cs + ' 無拖曳車輛（需同分隊警備車、越野警備車或小型消防車在隊）';
    return false;
  }
  // 例行外出中改派：人已在車上，不必再檢查分隊人力，出發也快
  const rtDiv = u.st !== 'idle' && typeof stnRtOf === 'function' && !!stnRtOf(u);
  // 人力：清醒人員立即出動；不足時喚醒勤中休息人員（停休命令期間另有返隊人員補位），再不足則無法出勤
  const hc = !rtDiv && typeof hrCheck === 'function' ? hrCheck(u, mode === 'ALS') : { ok: true, delay: 0, tier: 0 };
  if (!hc.ok) {
    msg = (SPOT[u.si] ? SPOT[u.si].n + '分隊' : u.cs) + '人力不足，' + u.cs + ' 無法出勤（當班人員皆已出勤）';
    return false;
  }
  // 車況：備用車與停駛車不派遣；老舊車出勤前可能故障送修
  if (typeof fleetCanRun === 'function' && !fleetCanRun(u)) {
    msg = u.cs + (u.rsv === 1 ? ' 為備用車，未排入派遣' : ' 車況過差停駛中，須大修或汰換');
    return false;
  }
  if (typeof fleetBreak === 'function' && fleetBreak(u)) return false;
  if (!crewUp(u, mode)) return false;
  if (rtDiv) stnRtDivert(u);
  if (typeof fleetWear === 'function') fleetWear(u);
  u.path = p;
  orientUnitToPath(u, p);
  u.st = 'go';
  u.tsec = undefined;
  u.tsecT = 0;
  u.turn =
    u.code === '搜'
      ? Math.round(
          (26 + rng() * 18) *
            (u.vstats ? u.vstats.k9Turn || 1 : 1) *
            (typeof certNapTurn === 'function' ? certNapTurn(u) : 1),
        )
      : turnoutS();
  if (rtDiv) {
    u.turn = 1 + rng();
    radio(inc, u.cs, '中斷例行外出，由現地直接前往。');
  }
  u.inc = inc.id;
  u.duty = null;
  u.jam = 0;
  u.sigWait = 0;
  u.evp = 0;
  u._jamRepAt = undefined;
  u._jamStill0 = undefined;
  u._sigStopT = 0;
  u._sigKey = undefined;
  u._sigRepAt = undefined;
  u.lead = LEADC[u.code] && rng() < 0.22;
  u.turnTier = hc.tier || 0; // 分隊出勤動畫：喚醒／召回標示
  if (hc.delay) {
    u.turn += hc.delay;
    if (hc.tier === 2)
      radio(inc, u.cs, '當班人力已全數出勤，由停休返隊人員補位，約 ' + Math.round(u.turn) + ' 秒後出動。');
  }
  if (u.code === '搜') radio(inc, u.cs, '特搜人員與搜救犬集結中，預計 ' + Math.round(u.turn) + ' 秒後出發。');
  let cnt = 0;
  for (const v of S.units) if (v.inc === inc.id) cnt++;
  u.off = cnt - 1;
  if (cnt <= 8) radioQueueDispatch(inc, u, etaTo(u, inc) + Math.round(u.turn));
  else if (cnt % 4 === 0) radio(inc, CC_CALLSIGN, '安民通報，已陸續增派，目前編組 ' + cnt + ' 車。');
  if (typeof statsOnDispatch === 'function') statsOnDispatch(u);
  if (tow) boatHitch(inc, u, tow);
  return true;
}
