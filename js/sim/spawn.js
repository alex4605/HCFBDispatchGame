// 案件進線 spawn()
'use strict';
// 案件候選災點快取：地圖生成（含消防學校）後呼叫
let SPAWNC = [];
function spawnCands() {
  SPAWNC = [];
  for (let x = 1; x < N - 1; x++)
    for (let y = 1; y < N - 1; y++) {
      const k = K(x, y);
      if (RD[k] || TR[k] === 1) continue;
      let near = false;
      for (let i = 0; i < 4; i++)
        if (cls(x + DIR[i][0], y + DIR[i][1])) {
          near = true;
          break;
        }
      if (near && !inFacility(x, y)) SPAWNC.push([x, y]);
    }
}
/** 鄰近已有案件、不能再出案的格（逐案件畫出範圍，不必每個候選格比對所有案件） @returns {Uint8Array} */
function spawnBlocked() {
  const bk = new Uint8Array(NN);
  for (const i of S.inc) {
    const r = i.foot ? 5 : 3;
    for (let x = Math.max(0, Math.floor(i.x - r) + 1); x < i.x + r && x < N; x++)
      for (let y = Math.max(0, Math.floor(i.y - r) + 1); y < i.y + r && y < N; y++) bk[K(x, y)] = 1;
  }
  return bk;
}
// o（特殊日用）：{k 指定案類, where(x,y) 限定位置, ov 報案對話／參數覆寫}
function spawn(o) {
  // 候選災點（臨路的非道路陸地格）在地圖生成後快取一次，這裡只排除鄰近已有案件的格
  const bk = spawnBlocked();
  let cand = SPAWNC.filter((c) => !bk[K(c[0], c[1])]);
  if (o && o.where) {
    const c2 = cand.filter((c) => o.where(c[0], c[1]));
    if (c2.length) cand = c2;
  } else if (o && KIND[o.k] && KIND[o.k].z === 'water' && o.k !== 'flood') {
    // 指定水域案類但沒指定位置：一定挑臨水的災點
    const c2 = cand.filter((c) => zoneOf(c[0], c[1]) === 'water');
    if (c2.length) cand = c2;
  }
  // 特殊日等強制指定非機場案類時，避免落在機場管制區內
  if (o && o.k && POOL.airport && POOL.airport[3] && !POOL.airport[3].includes(o.k)) {
    const nonAp = cand.filter((c) => zoneOf(c[0], c[1]) !== 'airport');
    if (nonAp.length) cand = nonAp;
  }
  if (!cand.length) return;
  // 鄉間人口稀少：候選點落在市區外時多半重抽（附近有自家分隊時機率較高）
  const spot = o ? null : traitSpot(cand);
  let c = spot || pick(cand);
  if (!o && !spot) {
    for (let t = 0; t < 6 && !inCity(c[0], c[1]); t++) {
      const near = SPOT.some((s, i) => i < S.nst && Math.abs(s.p[0] - c[0]) + Math.abs(s.p[1] - c[1]) < 26);
      if (rng() < (near ? 0.4 : 0.14)) break;
      c = pick(cand);
    }
  }
  const z = zoneOf(c[0], c[1]),
    a = nbRoad(c[0], c[1]);
  if (!a) return;
  const probe = { ax: a[0], ay: a[1] };
  const fs = getF(probe, 0);
  let ok = false;
  for (let i = 0; i < S.nst; i++)
    if (fs.D[K(SPOT[i].x[0], SPOT[i].x[1])] !== INF) {
      ok = true;
      break;
    }
  if (!ok) return;
  const fb = getF(probe, 1);
  let bigOK = false;
  for (let i = 0; i < S.nst; i++)
    if (fb.D[K(SPOT[i].x[0], SPOT[i].x[1])] !== INF) {
      bigOK = true;
      break;
    }
  if (o) {
    const k = !bigOK && kindNeedsBig(o.k) ? 'ems' : o.k;
    return makeInc(k, c, a, z, bigOK, probe, k === o.k ? o.ov : null);
  }
  // 案類組成不隨天數改變：一律使用完整候選池，依實際發生率權重抽選（spawn-freq.js）
  let pool = ((bigOK ? POOL : POOLB)[z] || POOL.city)[3] || ['ems'];
  if (z === 'airport' && pool.length > 1) {
    const sub = AIRPORT_SUB[CROP[K(c[0], c[1])]];
    if (sub) {
      const sp = pool.filter((k) => sub.includes(k));
      if (sp.length) pool = sp;
    }
  }
  if (!pool.length) return;
  const k = pickKindW(pool, z);
  if (fiCut(k, c)) return;
  {
    const hi = hazSpawn(k);
    if (hi) return hi;
  }
  {
    const li = lmkSpawn(k, !!KIND[k].lmkOnly);
    if (li) return li;
    // 只在特定地標進線的案類（高鐵行控轉報）：找不到地標就不成案
    if (KIND[k].lmkOnly) return;
  }
  return makeInc(k, c, a, z, bigOK, probe);
}
// 建立一件案件並加入進線列表（spawn 與消防學校訓練共用）；c 為災點格、a 為臨路進場格
// 水源常數：中繼車上限、吸水供水量（L/s，受幫浦吸水能力限制，比消防栓少）
const WATER_RELAY_MAX = 2,
  DRAFT_IN = 380;
// 附近的水域（河道、湖泊、海、魚塭，或湖泊地標）：回傳最近一格與名稱、到現場的路徑
function nearWater(x, y, r) {
  let b = null;
  for (let dx = -r; dx <= r; dx++)
    for (let dy = -r; dy <= r; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d > r || (b && d >= b.d)) continue;
      const xx = x + dx,
        yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
      const k = K(xx, yy),
        lm = lmkAt(xx, yy);
      const nm = TR[k] === 6 ? '魚塭' : TR[k] === 1 ? waterName(xx, yy) : lm && lm.m.k === 'lake' ? lm.m.n : null;
      if (nm) b = { x: xx, y: yy, d, nm };
    }
  if (!b) return null;
  const p = [];
  let cx = b.x,
    cy = b.y;
  while (cx !== x || cy !== y) {
    if (cx !== x) cx += Math.sign(x - cx);
    else cy += Math.sign(y - cy);
    p.push([cx, cy]);
  }
  b.p = p;
  return b;
}
// 依戰術模式多組實測平均完成時間校正電腦（戰略自動）處置耗時倍率（非戰術案件依案類與等級對齊）
const STRAT_TAC_CAL = {
  mfire: 1.05,
  hifire: 1.9,
  fact: 1.0,
  forest: 1.82,
  smoke: 3.1,
  polinj: 0.6,
  polesc: 2.6,
  polfake: 1.95,
  tunnel: 1.12,
  market: 1.53,
  grassfire: 2.85,
  wastefire: 1.44,
  drunk: 2.65,
  evfire: 3.4,
  solarfire: 1.15,
  overdose: 2.55,
  deptfire: 2.6,
  gasblast: 1.85,
  tanker: 1.47,
  skyscraper: 1.34,
  dorm: 2.0,
  hospfire: 2.39,
  chemfire: 2.8,
  farmfire: 0.9,
  warehouse: 0.98,
  hypervent: 2.15,
  suicall: 0.95,
  selfharm: 0.88,
  cook: 2.25,
  cookodor: 2.2,
  alarm: 1.75,
  co: 3.4,
  gasstn: 2.1,
  nursing: 3.1,
  truckfire: 0.98,
  carfire: 2.45,
  ship: 3.6,
  cargo: 1.13,
  psych: 1.9,
  crisis: 1.95,
  elec: 1.36,
  rtc: 2.15,
  hiway: 2.65,
  chem: 2.75,
  drown: 1.05,
  collapse: 3.9,
  tactical: 3.1,
  train: 1.17,
  derail: 2.92,
  flood: 3.1,
  slide: 3.7,
  confined: 2.45,
  crane: 3.85,
  hazmat: 3.55,
  sinkhole: 3.6,
  powerline: 0.78,
  kidcar: 0.92,
  machine: 2.3,
  stuck: 3.5,
  height: 1.29,
  swift: 1.45,
  crowd: 1.68,
  transit: 1.33,
  mob: 1.5,
  hypothermia: 0.65,
  buscrash: 1.38,
  poolgas: 3.75,
  airlanding: 2.05,
  majorind: 1.58,
  pileup: 1.29,
  brawl: 2.65,
  armedfight: 3.25,
  lonewolf: 1.39,
  terror: 2.5,
  kayak: 2.5,
  odor: 2.35,
  sewer: 3.5,
  forced: 2.45,
  fall: 1.6,
  mci: 1.68,
  search: 3.55,
  gas: 1.25,
  tree: 0.65,
  aircraft: 2.85,
  hoax: 1.65,
  lift: 3.25,
  mrescue: 2.9,
  drainfall: 3.35,
  acfire: 1.95,
  tinfire: 3.4,
  balcony: 0.68,
  fishing: 1.02,
  tentfire: 1.85,
  schoollab: 3.2,
  foodpois: 3.2,
  diveacc: 0.97,
  bessfire: 1.89,
  scaffold: 2.4,
  nightmkt: 3.5,
  nh3leak: 3.75,
  dustexp: 2.42,
  subchem: 3.9,
  dv: 1.85,
  campus: 2.1,
  smokerep: 3.15,
};
// 歷史性案件若由電腦自動處置（不進戰術指揮）時的大幅拉長倍率與最低基準工時
const HIST_AUTO_DUR_MULT = 3.6;
const HIST_AUTO_MIN_DUR = 340;

function stratCalDur(k, d, baseDur, isHist, isTrain) {
  let mul = STRAT_TAC_CAL[k];
  if (mul == null) {
    // 無戰術面板的案類：依同案類／等級的戰術耗時中位比例對齊
    const lv = d && d.lv ? d.lv : 0;
    if (d && d.cls === '救護') mul = lv >= 1 ? 1.65 : 1.42;
    else if (d && d.cls === '公務') mul = 1.2;
    else if (d && d.cls === '救助') mul = 1.55;
    else mul = 1.45;
  }
  let out = Math.max(8, Math.round(baseDur * mul));
  if (isHist && !isTrain) {
    out = Math.max(HIST_AUTO_MIN_DUR, Math.round(out * HIST_AUTO_DUR_MULT));
  }
  return out;
}
function makeInc(k, c, a, z, bigOK, probe, ov) {
  const d = KIND[k];
  const o = d.hoax
    ? {
        need: d.base.map((g) => ({ c: g.c.slice(), n: g.n, l: g.l, als: g.als, k: g.k })),
        pm: { mal: rng() < 0.35 },
        dur: d.dur,
        pay: d.pay,
        pen: d.pen,
      }
    : d.fire
      ? mkFire(d)
      : d.med
        ? mkMed()
        : d.trap
          ? mkTrap()
          : {
              need: d.base.map((g) => ({ c: g.c.slice(), n: g.n, l: g.l, als: g.als, k: g.k })),
              pm: {},
              dur: d.dur,
              pay: d.pay,
              pen: d.pen,
            };
  const need = o.need;
  const isHistSpawn = tacIsHistoric({ k }, null);
  // 訓練與城鎮韌性演習課目不套用歷史性案件自動處置的大幅拉長（演習有固定時段）
  const isTrainSpawn = !!(ov && (ov.train || ov.drill));
  const rawDur = Math.round(o.dur * DURX * (1 + o.need.reduce((a, g) => a + g.n, 0) / 12));
  const rawLeft = Math.round(
    (o.t || d.t) * TX * (1 + o.need.reduce((a, g) => a + g.n, 0) / 26) * (inCity(c[0], c[1]) ? 1 : 1.45),
  );
  const inc = /** @type {Incident} */ (
    /** @type {any} */ ({
      id: uid++,
      k,
      x: c[0],
      y: c[1],
      ax: a[0],
      ay: a[1],
      z,
      bigOK,
      F: probe.F,
      left: isHistSpawn && !isTrainSpawn ? Math.max(rawLeft, 220) : rawLeft,
      max: 0,
      work: 0,
      dur: stratCalDur(k, d, rawDur, isHistSpawn, isTrainSpawn),
      histAuto: isHistSpawn && !isTrainSpawn ? 1 : 0,
      pay: o.pay,
      pen: o.pen,
      pm: o.pm,
      need,
      hy: null,
      hd: 999,
      hp: null,
      relay: 0,
      tender: 0,
      addr: '',
      rev: 0,
      note: '',
      t0: S.t,
      fl: {},
      phs: phasesFor(k, d),
      ph: -1,
      req: null,
      reqT: 0,
      pol: d.police ? 2 : 0,
      polT: 0,
      pow: 0,
      powT: 0,
      pio: 0,
      pioT: 0,
      pioAed: 0,
      dai: '',
      defl: 0,
      clr: d.tac ? (d.clrT ? d.clrT[0] + rng() * (d.clrT[1] - d.clrT[0]) : 40 + rng() * 35) : 0,
      lines: 0,
      dry: 0,
      hook: 0,
      hooked: 0,
      burst: 0,
      burstT: 45,
    })
  );
  if (d.road) {
    inc.x = a[0];
    inc.y = a[1];
  }
  // 分區指揮的大型現場：沿道路佔 2～4 格
  if (TACK[k] && TACK[k].secs) inc.foot = tacSecFoot(inc);
  const hidL = LMK_NEXT && LMK_NEXT.hid; // 沒納管的農地工廠：沒有正式名稱，報案人只說得出在哪片田裡
  const baseAddr = hidL
    ? ruralAddr(c[0], c[1])
    : LMK_NEXT
      ? lmkName(LMK_NEXT)
      : z === 'airport'
        ? '港都國際機場 ' +
          ({ 10: '航廈大廳', 11: '滑行道／停機坪', 12: '塔台周邊', 19: '貨運站', 20: '修護保養廠', 21: '油庫' }[
            CROP[K(c[0], c[1])]
          ] ||
            (KIND_SET.airTerminal.has(k)
              ? '航廈大廳'
              : KIND_SET.airHangar.has(k)
                ? '修護保養廠'
                : KIND_SET.airApron.has(k)
                  ? '滑行道／停機坪'
                  : pick(['航廈大廳', '滑行道／停機坪', '修護保養廠'])))
        : z === 'forest'
          ? '山區產業道路 ' + (1 + Math.floor(rng() * 30)) + 'K'
          : !inCity(c[0], c[1])
            ? ruralAddr(c[0], c[1])
            : industryAddr(c[0], c[1]) ||
              pick(RDN) + (rng() < 0.5 ? '路' : '街') + (1 + Math.floor(rng() * 500)) + '號';
  // 只有發生在路上或戶外的案件才用國道里程；國道旁住家裡的案件（家暴、急產等）照一般地址
  const onHw = z === 'hiway' && (!!d.road || KIND_SET.hiwayFire.has(k) || (!d.fire && KIND_SET.outdoor.has(k)));
  inc.addrHint = onHw
    ? '國道沿線'
    : z === 'airport'
      ? '小澳機場周邊'
      : z === 'port'
        ? '港區周邊'
        : z === 'forest'
          ? '山區'
          : z === 'rural'
            ? '鄉間／郊區'
            : '市區基地台';
  // 台灣 119 多元報地址方式：里程碑、地標前／附近、電力公司電箱／電桿編號、路燈編號、門牌
  const nearL = (() => {
    if (LMK_NEXT) return null;
    let b = null,
      bd = 7;
    for (const m of LMK) {
      if (m.hid) continue;
      const mx = m.x0 + m.w / 2,
        my = m.y0 + m.h / 2,
        dd = Math.abs(c[0] - mx) + Math.abs(c[1] - my);
      if (dd < bd) {
        bd = dd;
        b = { m, d: dd };
      }
    }
    return b;
  })();
  const r0 = rng();
  // 戶外／路上的案件（車禍、山區、水域、電線、路樹等）報案人才常看電桿、路燈編號報位置；
  // 在家或建物內的案件報案人通常知道門牌，只有路過的目擊者偶爾報電桿／路燈
  const outdoor = !!d.road || !!d.wild || KIND_SET.outdoor.has(k);
  // 診所報案一定說得出門牌
  const door = KIND_SET.staffCall.has(k) && z !== 'airport';
  const poleP = outdoor ? 0.42 : z === 'forest' || z === 'rural' ? 0.1 : 0.04;
  const lampP = outdoor ? 0.25 : 0.03;
  const wn = d.z === 'water' && k !== 'flood' && !LMK_NEXT ? nearWater(c[0], c[1], 3) : null;
  if (wn && wn.nm !== '魚塭') {
    // 水域案件：報案人說得出是哪條河、哪片海岸
    const cue = wn.nm === '海岸' ? '海岸邊' : wn.nm + '岸邊';
    inc.addr = cue + '（' + baseAddr + '）';
    inc.addrKind = 'lmk_near';
    inc.addrCue = cue;
  } else if (hidL) {
    const cue = '田中間一間鐵皮工廠';
    inc.addr = cue + '（' + baseAddr + '）';
    inc.addrKind = 'lmk_near';
    inc.addrCue = cue;
  } else if (door && !LMK_NEXT) {
    inc.addr = pick(RDN) + '路' + (1 + Math.floor(rng() * 500)) + '號';
    inc.addrKind = 'street';
    inc.addrCue = inc.addr;
  } else if (LMK_NEXT || z === 'airport') {
    inc.addr = baseAddr;
    inc.addrKind = 'lmk';
    inc.addrCue = baseAddr;
  } else if (onHw) {
    const hn = hwName(c[0], c[1]),
      hm = hwMile(hn, c[0], c[1]);
    const cue = hn + pick(hm.dir) + ' ' + hm.km;
    inc.addr = cue;
    inc.addrKind = 'mile';
    inc.addrCue = cue;
  } else if (nearL && nearL.d <= 2.6) {
    const cue = nearL.m.n + '前';
    inc.addr = cue + '（' + baseAddr + '）';
    inc.addrKind = 'lmk_front';
    inc.addrCue = cue;
  } else if (nearL && nearL.d <= 6 && r0 < 0.45) {
    const cue = nearL.m.n + '附近';
    inc.addr = cue + '（' + baseAddr + '）';
    inc.addrKind = 'lmk_near';
    inc.addrCue = cue;
  } else if (
    (z === 'forest' || z === 'rural' || z === 'industry' || z === 'port' || k === 'elec' || k === 'powerline') &&
    r0 < poleP
  ) {
    const isBox = rng() < 0.45;
    const cue = isBox
      ? '電力公司電箱 ' +
        pick(['A', 'B', 'C', 'G', 'K']) +
        (10 + Math.floor(rng() * 89)) +
        '-' +
        String(100 + Math.floor(rng() * 899))
      : '電桿 ' +
        pick(['G', 'H', 'K']) +
        (1000 + Math.floor(rng() * 8999)) +
        ' ' +
        pick(['FA', 'FB', 'DC', 'EB']) +
        (10 + Math.floor(rng() * 89));
    inc.addr = cue + '（' + baseAddr + '）';
    inc.addrKind = 'pole';
    inc.addrCue = cue;
  } else if ((z === 'forest' || (z === 'rural' && RG[K(a[0], a[1])] === RGK.PROV)) && r0 < 0.78) {
    const cue =
      (z === 'forest' ? '山區產業道路 ' : '台 ' + pick([20, 21, 27, 28, 29]) + ' 線 ') +
      (1 + Math.floor(rng() * 45)) +
      '.' +
      Math.floor(rng() * 10) +
      'K';
    inc.addr = cue;
    inc.addrKind = 'mile';
    inc.addrCue = cue;
  } else if ((z === 'city' || z === 'water' || z === 'port') && r0 < lampP) {
    const cue =
      '路燈編號 港市' +
      pick(['三榮', '左屯', '苓和', '前津', '鼓嶺', '鳳岡', '小澳', '楠林', '旗洲']) +
      ' ' +
      String(10000 + Math.floor(rng() * 89999));
    inc.addr = cue + '（' + baseAddr + '）';
    inc.addrKind = 'lamp';
    inc.addrCue = cue;
  } else {
    inc.addr = baseAddr;
    inc.addrKind = 'street';
    inc.addrCue = baseAddr;
  }
  if (d.w) {
    const hy = nearHyd(inc);
    inc.hy = hy.h;
    inc.hd = hy.d;
    inc.hp = hy.p;
    inc.hin = hy.cl === 3 ? 600 : hy.cl === 2 ? 480 : hy.cl ? 340 : 0;
    // 水源選擇：消防栓夠近直接佔水 → 附近有河道、湖泊、魚塭就吸水（幫浦車吸水管或移動式抽水機）→
    // 長距離中繼（最多 2 輛中繼車，不能從深山一路拉到市區）→ 再遠才用水庫車循環送水（大車進不去時幫浦車往返運水）
    // 中繼台數依水力公式：雙線 65 mm 供水，每台幫浦車可克服 9 kgf/cm² 的摩擦損失（約 250 m）
    const relayN = hy.h ? wspRelayNeed(wspM(hy.d)) : 99,
      wt = nearWater(inc.x, inc.y, 3);
    if (relayN > 0 && wt && (relayN > WATER_RELAY_MAX || wt.d <= 2)) {
      inc.draft = 1;
      inc.drN = wt.nm;
      inc.hy = [wt.x, wt.y];
      inc.hd = wt.d;
      inc.hp = wt.p;
      inc.hin = DRAFT_IN;
      inc.relay = 0;
    } else if (hy.h && relayN <= WATER_RELAY_MAX) {
      inc.relay = relayN;
      const g = need.find((g) => g.c.indexOf('11') >= 0);
      if (g) g.n += inc.relay;
    } else {
      inc.tender = 1;
      // 大型車進不去（山區產業道路）時，水庫車無法到場：改由幫浦車輪流往返補水，多派一輛
      if (!bigOK) {
        inc.shuttle = 1;
        const g = need.find((g) => g.c.indexOf('11') >= 0 || g.c.indexOf('16') >= 0);
        if (g) g.n++;
        else need.push(G(['11', '16'], 2, '幫浦車'));
      }
      // 循環送水：至少兩輛水庫車輪替（一輛卸水、一輛往返補水）
      else {
        const g = need.find((g) => g.c.indexOf('61') >= 0);
        if (g) g.n = Math.max(g.n, 2);
        else need.push(G(['61'], 2, '水庫車'));
      }
    }
    // 供水計畫：戰略與戰術兩層共用（不呼叫亂數）
    inc.wsp = wspBuild(inc);
  }
  const flat = [];
  for (const g of inc.need) {
    if (!g.k) {
      flat.push(g);
      continue;
    }
    const ov = (KITEM[k] && KITEM[k][g.k]) || g.items;
    const rows = mkItems(g.k, g.n, g.als, ov);
    for (const r of rows) {
      const same = flat.find((x) => x.item === r.item);
      if (same) same.n = Math.max(same.n, r.n);
      else flat.push(r);
    }
  }
  if (flat.length) inc.need = flat;
  inc.calls = (function () {
    if (d.hoax || d.quiet) return 1;
    let n;
    if (d.fire) n = 1 + Math.round((o.pm.area || 60) / 80) + (o.pm.lvl || 1);
    else if (
      k === 'mci' ||
      k === 'aircraft' ||
      k === 'collapse' ||
      k === 'train' ||
      k === 'derail' ||
      k === 'terror' ||
      k === 'nursing'
    )
      n = 4 + Math.floor(rng() * 6);
    else if (d.police) n = 1;
    else if (d.cls === '救護') n = 1 + (rng() < 0.3 ? 1 : 0);
    else n = 1 + Math.floor(rng() * 3);
    if (d.z === 'hiway') n += 2;
    if (o.pm.trap) n += 1;
    return Math.max(1, Math.min(24, n));
  })();
  const scl = schoolLines(LMK_NEXT, k), // 學校有各級專屬的報案內容
    dlgm = d.dlgm && callPool(scl || d.dlgm);
  if (dlgm) {
    // 報案對話第 5 欄為權重（差分變體較罕見，預設 1）
    let wr = rng() * dlgm.reduce((s, x) => s + (x[4] || 1), 0);
    let sc2 = dlgm[dlgm.length - 1];
    for (const x of dlgm) {
      wr -= x[4] || 1;
      if (wr < 0) {
        sc2 = x;
        break;
      }
    }
    inc.pm.sc = sc2;
    if (sc2[2] >= 0) {
      inc.pm.cc = sc2[2];
      inc.pm.als = MED[sc2[2]].lv >= 1;
      inc.pm.ohca = MED[sc2[2]].lv === 2;
      // 主訴屬危急（如大血管阻塞中風、張力性氣胸）而派遣編組只有 BLS 時，升級為 ALS 救護車
      if (inc.pm.als && !inc.need.some((g) => g.als)) {
        const gi = inc.need.findIndex((g) => g.k === 'ems');
        if (gi >= 0) inc.need[gi] = mkGroup('ems', inc.need[gi].n, 1, inc.need[gi].items);
      }
      if (MED[sc2[2]].dead) {
        inc.pm.dead = 1;
        inc.pm.als = false;
        inc.pm.ohca = false;
        inc.phs = PHX.doa.slice();
        // 明顯死亡：不急救、不後送，一輛 BLS 救護車到場以監視器確認即可
        inc.need = mkItems('ems', 1, 0, ['生命徵象監視器（12 導程）']);
      }
    }
    if (sc2[3] === 'fake') {
      inc.pm.fake = 1;
      inc.dur = 5;
      inc.pay = Math.round(inc.pay * 0.3);
      inc.need = inc.need.slice(0, 1);
    }
  } else if (MCMAP[k]) {
    const ci2 = MED.indexOf(pick(medFit(MCMAP[k].map((i) => MED[i])))),
      M2 = MED[ci2];
    inc.pm.cc = ci2;
    inc.pm.als = M2.lv >= 1;
    inc.pm.ohca = M2.lv === 2;
  } else if (d.call) unclearSpawn(inc, d);
  if (d.hoax) inc.nm = d.disguise[0];
  caseXSpawn(inc, d);
  if (ov) {
    if (ov.sc) inc.pm.sc = ov.sc;
    if (ov.nm) inc.nm = ov.nm;
    if (ov.pm) Object.assign(inc.pm, ov.pm);
  }
  if (inc.k === 'traumaohca' && !inc.pm.dead) inc.pm.ohca = true;
  if (inc.pm.ohca && !inc.pm.dead) initOhcaState(inc);
  evalNurseTriage(inc);
  // 戰術指揮會依報案內容調整建物，先選定這次的報案對話
  if (!inc.pm.sc && !scl && TAC_VAR[k] && d.dlg) inc.pm.sc = pick(callPool(d.dlg));
  if (d.defl) inc.pm.special = rng() < (d.spP || 0.4);
  if (!inc.pm.sc && scl && !inc.pm.special) inc.pm.sc = pick(callPool(scl));
  // 電梯受困且內有急病：消防破門救出＋救護
  if (inc.pm.special && k === 'lift') {
    inc.nm = '電梯受困（內有急病）';
    inc.pm.cc = medIdxByImp(pick(['暈厥待查', '過度換氣症候群', '疑似急性冠心症']));
    inc.need = inc.need.concat([mkGroup('ems', 1, 0, ['生命徵象監視器（12 導程）', '氧氣與甦醒球'])]);
    inc.dur = Math.round(inc.dur * 1.2);
  }
  if (inc.pm.special && (k === 'bee' || k === 'animal')) {
    inc.nm = k === 'bee' ? '蜂螫傷救護' : '動物咬傷救護';
    inc.need = [
      mkGroup('ems', 1, 0, ['外傷急救包', '生命徵象監視器（12 導程）', '氧氣與甦醒球']),
      mkGroup('rescue', 1, 0, k === 'bee' ? ['防蜂衣', '捕蜂網具與伸縮桿'] : ['捕蛇夾與捕犬網', '運輸籠']),
    ];
    inc.phs = k === 'bee' ? PH.med.slice() : ['接觸傷患', '評估過敏反應', '傷處處置', '動物移置', '轉交救護'];
    if (k === 'bee') {
      inc.pm.cc = 35;
      inc.pm.als = true;
    }
    inc.dur = Math.round(inc.dur * 1.3);
    inc.pay = Math.round(inc.pay * 2.2);
    inc.pen += 6;
  }
  // 重量級病患：救護車人力不足以搬運，加派搬運人力；樓梯無法通過時加派雲梯車吊掛
  const Mx = inc.pm.cc !== undefined && !inc.pm.dead ? MED[inc.pm.cc] : null;
  if (Mx && Mx.crew) {
    inc.need = inc.need.concat([
      Mx.crew >= 2 ? mkGroup('aerial', 1, 0, ['雲梯與工作平台']) : mkGroup('manpower', 1, 0, ['人力編組']),
    ]);
    inc.dur = Math.round(inc.dur * (Mx.crew >= 2 ? 1.5 : 1.3));
  }
  inc.max = inc.left;
  inc.log = mkLog(k, d, inc);
  caseXLog(inc, d);
  ccMoodLog(inc);
  if (inc.calls >= 3) {
    const tBase = Math.max(6, (inc.addrAt || 0) + 1.2);
    const extra = [
      [
        '另一位民眾',
        '我也要報案，' +
          (inc.addrCue || inc.addr) +
          '那邊' +
          (d.fire ? (o.pm.area >= 120 ? '在冒煙，火很大' : '在冒煙，看得到火') : '出事了，很多人圍觀'),
      ],
      [
        '第三位民眾',
        d.fire
          ? d.wild
            ? '我看到山上火光很大，煙一直往這邊飄'
            : o.pm.area >= 150
              ? '我看到火從屋頂竄出來，隔壁鄰居都跑出來了'
              : o.pm.area >= 80
                ? '二樓窗戶一直冒黑煙，鄰居都跑出來了'
                : '有一戶在冒煙，住戶好像都在外面了'
          : d.med || d.trap || d.carry || inc.pm.cc !== undefined || inc.pm.trap > 0
            ? '現場有人躺著，已經有人在幫忙了'
            : '現場還沒有人來處理，你們派人了嗎',
      ],
      ['路過民眾', '我在對面，剛剛聽到很大的聲音，你們快一點'],
    ];
    const m = Math.min(extra.length, inc.calls >= 6 ? 3 : inc.calls >= 4 ? 2 : 1);
    for (let i2 = 0; i2 < m; i2++) {
      const msg = radioNormText(extra[i2][1]);
      inc.log.push({ w: '民', s: '（' + extra[i2][0] + '）' + msg, t: tBase + i2 * 5.5 });
    }
    inc.log.sort((a2, b2) => a2.t - b2.t);
  }
  // 社區防災士（T-CERT）：部分鄰里災情在消防到場前即已就近展開輕搜救與疏導
  if (
    !inc.tcert &&
    !inc.train &&
    !inc.sd &&
    !(S.sday && S.sday.cur) &&
    (z === 'city' || z === 'rural') &&
    KIND_SET.villageChief.has(k) &&
    rng() < 0.14
  ) {
    inc.tcert = 1;
    inc.tcertN = pick(['興中', '光華', '民權', '忠孝', '福德', '仁愛', '中正', '復興', '大同', '和平']) + '里';
    inc.log.push({
      w: '民',
      s: '（' + inc.tcertN + ' T-CERT 防災士）我們社區防災士已先在現場安全區進行初期輕搜救與民眾疏導，請消防隊支援！',
      t: (inc.log.length ? inc.log[inc.log.length - 1].t : 0) + 3,
    });
  }
  fiOnSpawn(inc);
  traitOnSpawn(inc);
  S.inc.push(inc);
  if (!inc.train) {
    const kd = KIND[inc.k];
    sfxCall(inc.al || (kd && kd.lv) || 1, inc.sd ? '重大' : (kd && kd.cat) || '');
  }
  return inc;
}
