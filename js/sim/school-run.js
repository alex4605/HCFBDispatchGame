// 消防學校訓練關卡執行：開訓建立模擬案件、逐步推進、教官提示與結訓評核（自 js/sim/school.js 拆出）
'use strict';

// 開始訓練：在對應訓練場建立模擬案件，由訓練隊出動並直接進入戰術指揮
function trainStart(lv) {
  if (TRAIN.inc || !SCHOOL) return;
  const L = TRAIN_LV[lv - 1];
  if (!L) return;
  const usePol = !!(L.polSite && POL_TC);
  const useMtn = !!(L.mtnSite && MTN_TC);
  const siteCell = useMtn ? MTN_TC.site : usePol ? POL_TC.bldg : SCHOOL.burn,
    siteRoad = useMtn ? MTN_TC.x : usePol ? POL_TC.x : SCHOOL.x;
  const inc = makeInc(L.k || 'mfire', siteCell, siteRoad, 'city', true, { ax: siteRoad[0], ay: siteRoad[1] });
  inc.train = lv;
  if (L.pol) inc.pol = L.pol;
  if (L.secs) inc.pm.secs = L.secs;
  if (L.tfl) inc.tfl = L.tfl.slice();
  if (L.epa) {
    inc.epa = 3;
    inc.epaTr = 1;
    inc.epaB = epaBase();
  }
  if (L.wuiTrain) {
    const wk = K(siteCell[0], siteCell[1]);
    const fx0 = siteCell[0],
      fy0 = Math.max(0, siteCell[1] - 1),
      fx1 = Math.min(N - 1, siteCell[0] + 1);
    const fm = new Map();
    fm.set(K(fx0, fy0), { x: fx0, y: fy0, h: 0.78, fu: 1, f0: 1, wet: 0 });
    fm.set(K(fx1, fy0), { x: fx1, y: fy0, h: 0.65, fu: 1, f0: 1, wet: 0 });
    inc.wf = {
      trainWave: 1,
      trainWk: wk,
      trainDir: 'n',
      o: [fx0, fy0],
      wind: { d: [0, 1], nm: '北風 3 m/s', v: 1.1, ms: 3 },
      F: fm,
      B: new Set(),
      BK: new Set(),
      bp: {},
      E: [],
      peak: fm.size,
      as: {},
      auto: 0,
      heli: { st: 0, t: 0, n: 0, sec: 'head', cd: 0, fx: [] },
      crew: { st: 0, t: 0, n: 0, sec: 'head' },
      thr: new Set([wk]),
      prot: new Set(),
      wd: new Set(),
      hit: new Set(),
      lost: 0,
      mop: 0,
      done: 0,
      t0: S.t,
    };
  }
  inc.nm = (useMtn ? '田埔山域演訓（' : usePol ? '警消聯合演訓（' : '消防學校訓練（') + L.n.split('：')[0] + '）';
  inc.addr = useMtn
    ? '田埔山域訓練場（田埔丘陵演訓園區）'
    : usePol
      ? '港都市政府警察局訓練中心（警消聯合演訓場）'
      : '楠林消防學校訓練場';
  inc.pay = 0;
  inc.pen = 0;
  inc.left = inc.max = 99999;
  inc.pm.trap = L.trap;
  inc.pm.special = false;
  inc.calls = 1;
  if (L.sc) inc.pm.sc = L.sc.slice();
  inc.pm.area = Math.min(inc.pm.area || 40, 40 + lv * 15);
  inc.pm.lvl = 1;
  inc.pm.load = '中';
  if (lv <= 2) inc.tfl = [2, 2];
  const extraTag = L.units.includes('履')
    ? '與消防機器人訓中履'
    : L.units.includes('艇')
      ? '與救生艇訓中艇'
      : L.units.includes('95')
        ? '與大傷巴士訓中95'
        : L.units.includes('21')
          ? '與雲梯車訓中21'
          : '';
  inc.log = [
    {
      w: '台',
      s:
        (L.cit ? 'CIT 警消衛聯合演訓 ' : useMtn ? '田埔山域訓練場 ' : usePol ? '警消聯合演訓 ' : '消防學校') +
        L.n +
        '：' +
        L.brief,
      t: 0,
    },
    {
      w: '台',
      s: L.cit
        ? '本關由訓中91（ALS 高救 3 人）與訓中92（BLS 救護 2 人）會同警訓中心巡邏警網與衛生局公衛護理師聯合演訓。'
        : '本關由訓練假想單位「訓中」（' +
          (lv <= 4 ? '訓中11、訓中12…另有訓中義人力組' : '訓中分隊救災編組') +
          extraTag +
          '）出動' +
          (useMtn
            ? '，於田埔山域訓練場進行移地實作演訓。'
            : usePol
              ? '，並由港都市政府警察局訓練中心警力（員警／霹靂小組／NPASOG）自主投入聯合演訓。'
              : '，車輛為訓練中心的除役／演訓消防車。'),
      t: 0,
    },
  ];
  TRAIN.inc = inc.id;
  TRAIN.lv = lv;
  const st = SPOT.findIndex((s) => s.n === '楠林'),
    cnt = {};
  for (const code of L.units) {
    const baseN = parseInt(code, 10),
      kcnt = cnt[code] || 0;
    cnt[code] = kcnt + 1;
    addU(st, code);
    const u = S.units[S.units.length - 1];
    u.cs = Number.isFinite(baseN) ? '訓中' + (baseN + kcnt) : '訓中' + code + (kcnt ? kcnt + 1 : '');
    u.trainee = 1;
    u.x = siteRoad[0];
    u.y = siteRoad[1];
    const isAls = code === '91' && (!L.cit || kcnt === 0);
    if (send(inc, u, code === '91' ? (isAls ? 'ALS' : 'BLS') : null)) {
      if (code === '91') {
        u.mode = isAls ? 'ALS' : 'BLS';
        u.tp = isAls;
        u.crew = isAls ? 3 : 2;
      }
      u.x = inc.ax;
      u.y = inc.ay;
      u.path = [[inc.ax, inc.ay]];
      if (L.histTrain || L.mtnSite || L.wuiTrain || L.tfl || L.k === 'confined') u.turn = 0;
    }
  }
  reindex();
  sel = inc.id;
  msg = '開始' + L.n + '：車輛到場後自動進入戰術指揮。';
  dirty();
}
// 結束訓練（通過、失敗或放棄）：移除訓練案件，車輛返隊
function trainEnd(why) {
  const lv = TRAIN.lv;
  const L = lv ? TRAIN_LV[lv - 1] : null;
  const inc = S.inc.find((i) => i.id === TRAIN.inc);
  if (TAC.open && TAC.id === TRAIN.inc) tacClose(why);
  if (inc) {
    release(inc, 0);
    S.inc.splice(S.inc.indexOf(inc), 1);
  }
  S.units = S.units.filter((u) => !u.trainee);
  reindex();
  TRAIN.inc = null;
  TRAIN.lv = 0;
  sel = L && L.mtnSite && MTN_TC ? MTN_TC_ID : L && L.polSite && POL_TC ? POL_TC_ID : SCHOOL_ID;
  msg = why;
  dirty();
}
// 每幀：車到場後自動進入戰術指揮、檢查目標、失敗條件
function trainStep() {
  if (!TRAIN.inc) return;
  const inc = S.inc.find((i) => i.id === TRAIN.inc);
  if (!inc) {
    TRAIN.inc = null;
    return;
  }
  if (!inc.tac || !inc.tac.played) {
    if (inc.rev && !TAC.open) tacOpen(inc);
    if (!inc.tac || !inc.tac.played) return;
  }
  const B = inc.tac,
    L = TRAIN_LV[TRAIN.lv - 1];
  // 歷史性案件教學關（第十關）：首幀將前後棟初始兵力平衡編組，並把 3 輛增援車置於待命集結區供總指揮演練調派
  if (L.histTrain && L.stageN && inc.hist && !inc.hist.trStgInit && inc.tacS && inc.tacS.length >= 2) {
    const trUs = S.units.filter((u) => u.inc === inc.id && u.st === 'work' && u.trainee);
    if (trUs.length >= L.units.length) {
      inc.hist.trStgInit = 1;
      const byCode = (c) => trUs.filter((u) => u.code === c);
      const p11 = byCode('11'),
        r71 = byCode('71'),
        a91 = byCode('91'),
        b95 = byCode('95'),
        cmdU = byCode('指');
      if (cmdU[0]) cmdU[0].tsec = 0;
      if (p11[0]) p11[0].tsec = 0;
      if (p11[1]) p11[1].tsec = 1;
      if (r71[0]) r71[0].tsec = 0;
      if (r71[1]) r71[1].tsec = 1;
      if (a91[0]) a91[0].tsec = 0;
      if (a91[1]) a91[1].tsec = 1;
      const toStage = [r71[2], a91[2], b95[0]].filter(Boolean);
      for (const u of toStage) {
        u.tsec = -1;
        u.tsecT = 0;
      }
      const prevTac = inc.tac;
      const prevCur = tacSecCur;
      for (let i = 0; i < inc.tacS.length; i++) {
        tacSecCur = i;
        inc.tac = inc.tacS[i];
        try {
          tacSync(inc);
        } finally {
          tacSecCur = prevCur;
        }
      }
      inc.tac = prevTac;
      if (typeof tacHistScanEsc === 'function') tacHistScanEsc(inc);
      radio(
        inc,
        '演習管制官',
        '【歷史性案件演習開始】前棟／後棟分區各有先遣組並由分區 AI 代理，另有 ' +
          toStage.length +
          ' 輛增援車（' +
          toStage.map((u) => u.cs).join('、') +
          '）已於待命集結區報到，請總指揮先規劃後送路線並分派增援！',
      );
      tTopH = tSideH = tBotH = '';
      if (typeof tacUI === 'function' && TAC.open) tacUI();
    }
  }
  if (TRAIN.lv <= 4 && !B.st.air && tacNeedSCBA(B)) {
    B.st.air = { u: null, side: B.arr, t: S.t, staff: 0, auto: 1 };
    for (const q of B.sq) if (q.refill === 'none') q.refill = null;
  }
  // 第一關教練提示：記錄玩家是否已下達入室攻擊、初期搜索
  if (B.sq.some((q) => q.ty === 'pump' && q.task === 'attack')) B.trAtk = 1;
  if (B.sq.some((q) => q.ty === 'resc' && (q.task === 'search' || q.task === 'search2'))) B.trSrch = 1;
  if (B.sq.some((q) => q.task === 'rit' || q.task === 'ritgo')) B.trRit = 1;
  if ((B.sp && B.sp.on) || B.st.fwd || B.sq.some((q) => q.task === 'stand' || q.task === 'fwdgo')) B.trHiStand = 1;
  if (B.sq.some((q) => /^(dctrl|dcool|vent|hydro|ppv|npv|vvent|roof|ladder|aeriallad|master)$/.test(q.task || '')))
    B.trHiTac = 1;
  if (L.ritDrill) trainRitDrill(inc, B);
  if (B.ppv || B.sq.some((q) => q.task === 'ppv')) B.trPitPpv = 1;
  if (B.cells.some((x) => x.brk) || B.sq.some((q) => q.task === 'brk')) B.trBrk = 1;
  if (B.wui && B.sq.some((q) => /^(guard|cover|beat|attack|trans)$/.test(q.task || ''))) B.trWuiDef = 1;
  if (
    B.water &&
    (B.water.ropes.length > 0 || B.sq.some((q) => q.task === 'bsrch' || q.task === 'trv' || q.task === 'throw'))
  )
    B.trSwr = 1;
  if (B.rtf && B.sq.some((q) => q.rtfLock || q.task === 'rtf')) B.trRtf = 1;
  // 大量傷病患教學：傷患人數上限、傷勢不低於黃色，避免一開場就有人來不及處置
  if (L.vicCap && !B.trCap) {
    B.trCap = 1;
    let n = 0,
      cut = 0;
    for (const x of B.cells) {
      if (!(x.vic > 0)) continue;
      const keep = Math.max(0, Math.min(x.vic, L.vicCap - n));
      cut += x.vic - keep;
      x.vic = keep;
      n += keep;
      if (keep) x.vh = Math.max(x.vh || 0, 0.5);
      else x.pin = 0;
    }
    B.vtot = Math.max(0, B.vtot - cut);
  }
  // 車禍破壞救援：記錄開場時已穩固的位置，之後新完成穩固才算；救護編組開始醫療處置
  if (!B.trStab0) B.trStab0 = new Set(B.cells.filter((x) => x.stab).map((x) => x.f + ':' + x.c));
  if (B.cells.some((x) => x.stab && !B.trStab0.has(x.f + ':' + x.c))) B.trStab = 1;
  if (B.sq.some((q) => q.ty === 'ems' && q.task === 'care' && q.cwS)) B.trCare = 1;
  if (!TAC.open) {
    trainEnd('已離開訓練場，訓練中止。');
    return;
  }
  const Bs = inc.tacS && inc.tacS.length ? inc.tacS : [B];
  // RIT 演練：演習管制官安排倒地的那一組不算失敗（要由 RIT 救出）
  const badB = Bs.find(
    (b) => b.lost || b.lodd || b.sq.some((q) => q.down && !q.trMd) || (L.wuiTrain && b.homeLost > 0),
  );
  if (badB) {
    const whyFail =
      L.wuiTrain && badB.homeLost > 0 ? '民宅遭山火延燒' : badB.lost ? '受困者罹難' : '有隊員倒地（MAYDAY）';
    trainEnd('訓練未通過：' + whyFail + '。請再試一次。');
    return;
  }
  if (L.goals.every((g) => g[1](inc, B))) {
    TRAIN.pass[TRAIN.lv - 1] = 1;
    trainSave();
    const tail =
      TRAIN.lv === 4
        ? '完成進階化災訓練。'
        : TRAIN.lv === 5
          ? '完成水域與急流救助（SWR）訓練。'
          : TRAIN.lv === 6
            ? '完成警消聯合高危情境 RTF 演訓。'
            : TRAIN.lv === 7
              ? '完成 CIT 警消衛聯合精神急症演訓。'
              : TRAIN.lv === 8
                ? '完成車禍破壞救援與斷電安全訓練。'
                : TRAIN.lv === 9
                  ? '完成局限空間與深坑缺氧救援訓練。'
                  : TRAIN.lv === 10
                    ? '完成歷史性案件演習（雙分區建築倒塌總指揮調度）！'
                    : TRAIN.lv === 11
                      ? '完成田埔山域場大量傷病患檢傷與後送演訓。'
                      : TRAIN.lv === 12
                        ? '完成田埔山域場山林建物防護（WUI）演練！'
                        : tacUnlocked()
                          ? '已取得現場指揮權，可挑戰第 4～12 關進階專精與田埔山域訓練場課程！'
                          : '繼續下一關。';
    trainEnd('🎉 ' + L.n + ' 通過！' + tail);
  }
}
/**
 * 第二關 RIT 啟動演練：RIT 編成且室內有小組作業約 15 秒後，演習管制官讓其中一組發出 MAYDAY（空間迷向、氣瓶低壓）；
 * RIT 依 MAYDAY 自動出動（tacDown），把人救出就達成。演練用：倒地者體力保底、救出後不報停送醫
 * B.trMd：0 尚未觸發｜1 MAYDAY 中｜2 已由 RIT 救出
 * @param {Incident} inc @param {TacticalState} B
 */
function trainRitDrill(inc, B) {
  if (B.trMd === 1) {
    const dn = B.sq.find((q) => q.trMd);
    if (!dn || dn.gone) return;
    dn.hp = Math.max(dn.hp, 0.6); // 演練：不會因為晚到而殉職
    if (!dn.down) {
      B.trMd = 2;
      dn.trMd = 0;
      dn.inj = 0;
      radio(inc, '演習管制官', 'RIT 已救出 ' + dn.cs + '，MAYDAY 解除。請安全官確實人員清點（PAR）。');
    }
    return;
  }
  if (B.trMd || !B.trRit || tacFireOut(B)) return;
  const cand = B.sq.filter(
    (q) =>
      tacIn(q) &&
      !q.down &&
      q.ty !== 'robot' &&
      !q.sdb &&
      !/^(rit|ritgo|carry|exit)$/.test(q.task) &&
      !q.carry &&
      tacCel(B, q.f, q.c).h < 0.3,
  );
  if (!cand.length || !B.sq.some((q) => q.task === 'rit')) {
    B.trMdT = 0;
    return;
  }
  if (!B.trMdT) B.trMdT = S.t;
  if (S.t - B.trMdT < 15) return;
  const q = cand.sort((a, b) => tacCel(B, a.f, a.c).h - tacCel(B, b.f, b.c).h)[0];
  B.trMd = 1;
  q.trMd = 1;
  radio(inc, '演習管制官', '【MAYDAY 演練】' + q.cs + ' 在' + tacNm(B, q.f, q.c) + '空間迷向、氣瓶低壓，請 RIT 出動！');
  tacDown(inc, B, q, '空間迷向、氣瓶低壓');
  q.inj = 0;
  q.hp = Math.max(q.hp, 0.6);
  q.air = Math.max(q.air, 0.25);
}
/**
 * 第一關逐步教練提示：依玩家目前選取的小組與指令，告訴他下一個要按什麼
 * @returns {string} 提示文字（HTML 已跳脫）；無提示時回傳空字串
 */
function trainCoach(inc, B) {
  if (inc.train !== 1) return '';
  if (!B.sq.length) return '小組正在進場，到場後就可以下令。';
  const cur = B.sq.find((q) => q.u === TAC.sq);
  const mob = typeof isMob === 'function' && isMob();
  const pick = (ty, nm) => {
    if (cur && cur.ty === ty) return '';
    const i = B.sq.findIndex((q) => q.ty === ty && !q.down);
    return (
      '點選底部小組列的' +
      nm +
      (!mob && i >= 0 && i < 9 ? '（或按數字鍵 ' + (i + 1) + '）' : '') +
      '，畫面上該組人員會亮框。'
    );
  };
  // 選到一般義消：先說明能做與不能做的事
  if (cur && (cur.sk === 'vol' || cur.sk === 'vol_log'))
    return (
      cur.cs +
      ' 是一般義消，不能進入有煙、有熱的空間。可以在屋外「過渡射水」、破門、殘火處理，或到乾淨無煙的房間「初期搜索」；' +
      (!B.trAtk ? '入室攻擊請改選幫浦組。' : !B.trSrch ? '進屋搜索請改選救助組。' : '火滅後可以讓義消做殘火處理。')
    );
  if (!B.trAtk) {
    const p = pick('pump', '幫浦組');
    if (p) return '① ' + p;
    if (TAC.ord !== 'attack') return '② 在指令列按「入室攻擊」（快捷鍵 A）。';
    return '③ 點畫面中冒火的房間：小組會拉水線進屋壓制火勢。';
  }
  if (!B.trSrch) {
    const p = pick('resc', '救助組');
    if (p) return '④ 很好，水線已進攻。接著' + p;
    if (TAC.ord !== 'search') return '⑤ 按「初期搜索」（快捷鍵 S）。';
    return '⑥ 點有門的房間開始搜索；搜完會自動往同層下一間找。';
  }
  if (B.vtot > 0 && B.resc < B.vtot)
    return '⑦ 搜索進行中。找到受困者後救助組會自動搬出交給救護車；可以先再派一組幫浦組攻擊其他火點。';
  if (B.vtot > 0 && B.tx + (B.noTx || 0) < B.vtot) return '⑧ 受困者已救出，救護車裝載後會自動後送，稍等一下。';
  if (!tacFireOut(B)) return '⑨ 最後把剩下的火點撲滅：選幫浦組對仍在燒的房間下「入室攻擊」。';
  return '';
}

// 戰術側欄上方：訓練目標清單
/** @param {Incident} inc @param {number} [hist] 歷史性案件總覽：預設收合（下一步另由「下一步」卡顯示），只留進度 */
function trainGoalsHTML(inc, hist) {
  if (!inc.train) return '';
  const B = inc.tac,
    L = TRAIN_LV[inc.train - 1];
  const doneN = L.goals.filter((g) => g[1](inc, B)).length,
    fold = hist ? 0 : TRAIN.gFold;
  if (hist && !TRAIN.hOpen)
    return (
      '<div class="note" style="background:#1f3346;color:#d6e6f6;padding:5px 8px"><b>🎓 ' +
      esc(L.n) +
      '</b> <span class="mono">' +
      L.goals.map((g) => (g[1](inc, B) ? '●' : '○')).join('') +
      ' ' +
      doneN +
      '/' +
      L.goals.length +
      '</span><button class="trfold" data-trbrief="h" style="float:right">▾ 說明與目標</button></div>'
    );
  return (
    '<div class="note" style="background:#1f3346;color:#d6e6f6"><b>🎓 ' +
    L.n +
    '（' +
    doneN +
    '/' +
    L.goals.length +
    '）</b><button class="trfold" data-trbrief="' +
    (hist ? 'h' : 'g') +
    '" style="float:right">' +
    (fold ? '▾ 說明' : '▴ 收合') +
    '</button>' +
    (fold ? '' : '<div style="margin:4px 0 6px;line-height:1.45">' + trainSteps(L.brief) + '</div>') +
    (() => {
      const t = trainCoach(inc, B);
      return t
        ? '<div class="trcoach" style="margin:4px 0;padding:4px 6px;border-radius:4px;background:#3b2f12;color:#fde68a"><b>🧭 教官提示：</b>' +
            esc(t) +
            '</div>'
        : '';
    })() +
    '<div style="border-top:1px solid rgba(255,255,255,.12);padding-top:4px">' +
    (fold
      ? (() => {
          const g = L.goals.find((x) => !x[1](inc, B));
          return g ? '下一步：⬜ ' + g[0] : '✅ 全部目標完成';
        })()
      : L.goals.map((g) => (g[1](inc, B) ? '✅ ' : '⬜ ') + g[0]).join('<br>')) +
    '</div></div>'
  );
}
