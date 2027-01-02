// 案件成形：災點、災情與報案內容組成一筆案件（makeInc）；地址見 case-address.js
// 各步驟依序取用模擬亂數，順序不能調換
'use strict';
/** 災情與基本編組 */
function incBasics(d) {
  return d.hoax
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
}
/** 建立一筆案件並放進案件清單 @param {string} k 案類 @param {number[]} c 災點 @param {number[]} a 門口的路 @param {string} z 地區 @param {boolean} bigOK 大型車到得了 @param {any} probe @param {any} [ov] 訓練、特殊日指定的內容 @param {any} [ldg] 迫降客機（air-landing.js） */
function makeInc(k, c, a, z, bigOK, probe, ov, ldg) {
  const d = KIND[k],
    o = incBasics(d);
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
      need: o.need,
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
  if (ldg) inc.ldg = ldg;
  if (d.road) {
    inc.x = a[0];
    inc.y = a[1];
  }
  // 分區指揮的大型現場：沿道路佔 2～4 格
  if (TACK[k] && TACK[k].secs) inc.foot = tacSecFoot(inc);
  incAddress(inc, d, c, a);
  if (d.w) incWater(inc, bigOK);
  incGearList(inc);
  inc.calls = ldgWait(inc) ? 1 : incCallCount(inc, d); // 還沒落地：只有塔台通報
  const scl = (ov && ov.lines) || schoolLines(LMK_NEXT, k); // 演唱會指定的報案內容；學校有各級專屬的
  incComplaint(inc, d, scl);
  if (d.hoax) inc.nm = d.disguise[0];
  if (z === 'airport' && KIND[k].nmAp) inc.nm = KIND[k].nmAp;
  caseXSpawn(inc, d, ov && ov.langP);
  if (ov) {
    if (ov.sc) inc.pm.sc = ov.sc;
    if (ov.nm) inc.nm = ov.nm;
    if (ov.pm) Object.assign(inc.pm, ov.pm);
  }
  if (inc.k === 'traumaohca' && !inc.pm.dead) inc.pm.ohca = true;
  if (inc.pm.ohca && !inc.pm.dead) initOhcaState(inc);
  evalNurseTriage(inc);
  // 戰術指揮會依報案內容調整建物，先選定這次的報案對話
  if (!inc.pm.sc && !scl && TAC_VAR[k] && d.dlg) inc.pm.sc = pick(callPool((z === 'airport' && d.dlgAp) || d.dlg));
  if (d.defl) inc.pm.special = rng() < (d.spP || 0.4);
  if (!inc.pm.sc && scl && !inc.pm.special) inc.pm.sc = pick(callPool(scl));
  incSpecial(inc);
  incHeavyPatient(inc);
  inc.max = inc.left;
  inc.log = mkLog(k, d, inc);
  caseXLog(inc, d);
  if (!referDue(inc)) ccMoodLog(inc); // 語氣台詞會說車已派出，轉報農業局的不說
  if (inc.calls >= 3) incMoreCallers(inc, d);
  incTcert(inc);
  fiOnSpawn(inc);
  traitOnSpawn(inc);
  S.inc.push(inc);
  if (!inc.train) {
    const kd = KIND[inc.k];
    sfxCall(inc.al || (kd && kd.lv) || 1, inc.sd ? '重大' : (kd && kd.cat) || '');
  }
  return inc;
}

/** 在國道上、拉不到平面道路的消防栓 @param {any} inc */
const incNoHyd = (inc) => incOnHw(inc) && inc.k !== 'gasstn';
/** 水源選擇與供水編組 */
function incWater(inc, bigOK) {
  const need = inc.need;
  const hy = nearHyd(inc);
  inc.hy = hy.h;
  inc.hd = hy.d;
  inc.hp = hy.p;
  inc.hin = hy.cl === 3 ? 600 : hy.cl === 2 ? 480 : hy.cl ? 340 : 0;
  // 水源選擇：消防栓夠近直接佔水 → 附近有河道、湖泊、魚塭就吸水（幫浦車吸水管或移動式抽水機）→
  // 長距離中繼（最多 2 輛中繼車，不能從深山一路拉到市區）→ 再遠才用水庫車循環送水（大車進不去時幫浦車往返運水）
  // 中繼台數依水力公式：雙線 65 mm 供水，每台幫浦車可克服 9 kgf/cm² 的摩擦損失（約 250 m）
  // 國道上沒有消防栓，水帶也不能沿匝道從平面道路拉上來：一律水庫車循環送水。加油站在平面
  const noHyd = incNoHyd(inc),
    relayN = hy.h && !noHyd ? wspRelayNeed(wspM(hy.d)) : 99,
    wt = noHyd ? null : nearWater(inc.x, inc.y, 3);
  // 水庫車要下交流道補水，往返照實際路程算
  if (noHyd && hy.h) inc.tdist = hy.d;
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
/** 能力編組展開成裝備清單，同一項合併 */
function incGearList(inc) {
  const flat = [];
  for (const g of inc.need) {
    if (!g.k) {
      flat.push(g);
      continue;
    }
    const ov = (KITEM[inc.k] && KITEM[inc.k][g.k]) || g.items;
    const rows = mkItems(g.k, g.n, g.als, ov);
    for (const r of rows) {
      const same = flat.find((x) => x.item === r.item);
      if (same) same.n = Math.max(same.n, r.n);
      else flat.push(r);
    }
  }
  if (flat.length) inc.need = flat;
}
/** 同一件會接到幾通報案 @returns {number} */
function incCallCount(inc, d) {
  const k = inc.k;
  if (d.hoax || d.quiet) return 1;
  let n;
  if (d.fire) n = 1 + Math.round((inc.pm.area || 60) / 80) + (inc.pm.lvl || 1);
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
  if (d.z === 'hiway' || d.z === 'tunnel') n += 2;
  if (inc.pm.trap) n += 1;
  return Math.max(1, Math.min(24, n));
}
/** 選定報案對話與主訴，依主訴調整救護等級 */
function incComplaint(inc, d, scl) {
  const k = inc.k,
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
        // 要破門才進得去的案類（異味破門）：保留救助編組與自己的流程，救護組開不了鎖
        const door = inc.need.filter((g) => g.k === 'rescue');
        if (!door.length) inc.phs = PHX.doa.slice();
        // 明顯死亡：不急救、不後送，一輛 BLS 救護車到場以監視器確認即可
        inc.need = door.concat(mkItems('ems', 1, 0, ['生命徵象監視器（12 導程）']));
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
}
/** 特殊變化：電梯內急病、蜂螫、動物咬傷 */
function incSpecial(inc) {
  const k = inc.k;
  // 電梯受困且內有急病：消防破門救出＋救護
  if (inc.pm.special && k === 'lift') {
    inc.nm = '電梯受困（內有急病）';
    inc.pm.cc = medIdxByImp(pick(['暈厥待查', '過度換氣症候群', '疑似急性冠心症']));
    inc.need = inc.need.concat([mkGroup('ems', 1, 0, ['生命徵象監視器（12 導程）', '氧氣與甦醒球'])]);
    inc.dur = Math.round(inc.dur * 1.2);
  }
  if (inc.pm.special && KIND[k].refer) {
    inc.nm = k === 'bee' ? '蜂螫傷救護' : k === 'snake' ? '毒蛇咬傷救護' : '動物傷人救護';
    inc.need = [
      mkGroup('ems', 1, 0, ['外傷急救包', '生命徵象監視器（12 導程）', '氧氣與甦醒球']),
      mkGroup('rescue', 1, 0, k === 'bee' ? ['防蜂衣', '捕蜂網具與伸縮桿'] : ['捕蛇夾與捕犬網', '運輸籠']),
    ];
    inc.phs = PH.med.slice();
    if (k === 'bee') {
      inc.pm.cc = 35;
      inc.pm.als = true;
    }
    if (k === 'snake') {
      inc.pm.cc = medIdxByImp('出血性毒蛇咬傷');
      inc.pm.als = true;
    }
    if (k === 'animal') inc.pm.cc = medIdxByImp('動物咬傷');
    agriCall(inc);
    inc.dur = Math.round(inc.dur * 1.3);
    inc.pay = Math.round(inc.pay * 2.2);
    inc.pen += 6;
  }
}
/** 重量級病患：救護車人力不足以搬運，加派搬運人力；樓梯無法通過時加派雲梯車吊掛 */
function incHeavyPatient(inc) {
  const Mx = inc.pm.cc !== undefined && !inc.pm.dead ? MED[inc.pm.cc] : null;
  if (Mx && Mx.crew) {
    inc.need = inc.need.concat([
      Mx.crew >= 2 ? mkGroup('aerial', 1, 0, ['雲梯與工作平台']) : mkGroup('manpower', 1, 0, ['人力編組']),
    ]);
    inc.dur = Math.round(inc.dur * (Mx.crew >= 2 ? 1.5 : 1.3));
  }
}
/** 其他民眾也打進來 */
function incMoreCallers(inc, d) {
  const tBase = Math.max(6, (inc.addrAt || 0) + 1.2);
  const extra = [
    [
      '另一位民眾',
      '我也要報案，' +
        (inc.addrCue || inc.addr) +
        '那邊' +
        (d.fire ? (inc.pm.area >= 120 ? '在冒煙，火很大' : '在冒煙，看得到火') : '出事了，很多人圍觀'),
    ],
    [
      '第三位民眾',
      d.fire
        ? d.wild
          ? '我看到山上火光很大，煙一直往這邊飄'
          : inc.z === 'airport'
            ? '從航廈這邊看得到黑煙，地勤都跑出來了'
            : inc.pm.area >= 150
              ? '我看到火從屋頂竄出來，隔壁鄰居都跑出來了'
              : inc.pm.area >= 80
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
/** 社區防災士（T-CERT）：部分鄰里災情在消防到場前即已就近展開輕搜救與疏導 */
function incTcert(inc) {
  const { k, z } = inc;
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
}
