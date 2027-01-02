// 特殊日系統：颱風、豪雨、地震、停電
// 隨機發生（約每 10～15 日一次）＋局本部「災害管理科」手動演練挑戰；重大等級第 20 日後才會出現。
// 流程：預警（地震無預警）→ 災害期間額外進線＋道路減速 → 結束結算（中央災害準備金與評鑑）。
'use strict';
// 停電疑似火警（多數是久未運轉的發電機排白煙，少數是蠟燭或用電不慎的真火警）
KIND.smokerep = {
  n: '疑似火警',
  look: 'row',
  ch: '煙',
  t: 170,
  col: C.red,
  lv: 0,
  z: 'city',
  quiet: 1,
  cls: '火警',
  base: [GB('water', 1), GB('manpower', 1)],
  dur: 6,
  pay: 420,
  pen: 6,
  q: '你看得到火光嗎？味道像什麼？',
  close: '收到，車輛已出勤，請不要靠近，看到火光請立即離開。',
  dlg: [['巷子裡有一戶在冒煙', '黑漆漆的看不清楚，不知道是什麼在燒']],
  freq: 10,
  cal: 3.15,
};
KIND.ventpwr = {
  n: '居家呼吸器斷電',
  look: 'home cot',
  ch: '呼',
  t: 140,
  col: C.ems,
  lv: 0,
  carry: 1,
  z: 'city',
  cls: '救護',
  base: [GB('ems', 1)],
  dur: 10,
  pay: 900,
  pen: 9,
  q: '呼吸器的備用電池還能撐多久？',
  close: '收到，救護車已派，先用甦醒球幫他擠壓通氣，我在線上陪您。',
  dlg: [
    ['停電了，我爸的居家呼吸器沒電了', '備用電池只剩十幾分鐘，他已經開始喘'],
    ['家裡的氧氣製造機停了，我媽嘴唇發紫', '我們沒有氧氣瓶，不知道怎麼辦'],
    ['停電呼吸器一直在叫', '病人是漸凍症，沒有呼吸器撐不久'],
  ],
  freq: 2,
};
PHX.smokerep = ['到場查看', '確認煙源', '衛教說明'];
PHX.ventpwr = PH.med;
const SDAY_SMOKE = {
  f: [
    ['對面那戶一直冒白煙，停電之後才開始的', '有轟轟的引擎聲，聞起來像柴油味'],
    ['樓下騎樓有煙一直飄上來', '好像是店家在用發電機，煙很濃我不敢確定'],
    ['隔壁頂樓冒煙，烏漆抹黑看不清楚', '有機器在響，味道像汽油'],
  ],
  r: [
    ['鄰居家窗戶有煙，裡面好像有火光在閃', '聞到燒焦塑膠的味道，他們剛剛點了蠟燭'],
    ['樓上一直冒煙，停電後他們用延長線接發電機', '有燒焦味，好像有東西在燒'],
  ],
  a: [
    ['巷子裡有一戶在冒煙', '黑漆漆的看不清楚，不知道是什麼在燒'],
    ['我看到對面公寓有煙', '停電了整條街都暗的，看不出來是哪一戶'],
  ],
};
// 道路速度倍率（null＝無影響）、淹水距離圖與停電區
let SDS = null,
  SDFLZ = null,
  SDIMG = null;
function sdayS() {
  return (
    S.sday || (S.sday = { next: 9 + (((((S.seed || 0) | 0) % 4) + 4) % 4), sched: null, cur: null, log: [], seq: 1 })
  );
}
function sdayName(k, lv) {
  return SDAY[k].lv[lv];
}
function sdayPrepCost(p, lv) {
  return Math.round(SDAY_PREP[p].c * (lv ? 1.5 : 1));
}
// 各水域（河道、海、魚塭）向外的曼哈頓距離（≤6），供淹水區與臨水案件選點
function sdayFloodMap() {
  if (SDFLZ) return SDFLZ;
  const D = new Uint8Array(N * N).fill(255),
    q = [];
  for (let k = 0; k < N * N; k++)
    if (TR[k] === 1 || TR[k] === 6) {
      D[k] = 0;
      q.push(k);
    }
  for (let h = 0; h < q.length; h++) {
    const k = q[h],
      x = k % N,
      y = (k / N) | 0,
      d = D[k];
    if (d >= 6) continue;
    for (const [dx, dy] of DIR) {
      const xx = x + dx,
        yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
      const k2 = K(xx, yy);
      if (D[k2] > d + 1) {
        D[k2] = d + 1;
        q.push(k2);
      }
    }
  }
  return (SDFLZ = D);
}
// 排程：每日結算時檢查（訓練中不排；城鎮韌性防空演習為玩家主動發起，不隨機強制觸發）
function sdayDaily() {
  if (TRAIN.inc) return;
  const s = sdayS();
  if (s.sched || s.cur || s.wrap || S.day < s.next) return;
  const r = rng() * 5.2,
    k = r < 1 ? 'typhoon' : r < 2.2 ? 'rain' : r < 3.0 ? 'quake' : r < 4.1 ? 'outage' : 'wildfire';
  const lv = S.day >= 20 && rng() < 0.35 ? 1 : 0;
  // 規模夠大後，部分特殊日改為複合災害（js/sim/sday-comp.js）
  const co = S.day >= 20 ? sdayCompOpen() : [];
  if (co.length && rng() < SDAY_COMP_P) sdaySchedule(co[Math.floor(rng() * co.length)], 'c', false);
  else sdaySchedule(traitSday(k), lv, false);
  s.next = S.day + 10 + Math.floor(rng() * 6);
}
// 排入一場災害（手動演練挑戰或隨機），預警期間可啟動應變措施
function sdaySchedule(k, lv, man) {
  const s = sdayS(),
    C = lv === 'c' ? SDAY_COMP[k] : null,
    comp = C ? k : null;
  if (C) {
    if (S.nst < C.nst) return C.n + '需 ' + C.nst + ' 隊以上規模';
    k = C.st[0][0];
    lv = C.st[0][1];
  }
  const E = SDAY[k];
  if (s.sched || s.cur) return '已有災害進行中或預警中';
  if (s.wrap) return '上一場災害收尾中，完成結算後才能再開演練';
  if (lv && S.day < 20) return '重大等級第 20 日後開放';
  const lead = k === 'quake' ? (man ? 25 : 30 + rng() * 120) : E.lead[lv];
  s.sched = { k, lv, at: S.t + lead, ann: S.t, man: !!man, hide: k === 'quake', prep: {} };
  if (comp) Object.assign(s.sched, { comp, ci: 0 });
  if (k !== 'quake')
    msg =
      E.ic +
      ' ' +
      E.warn[lv] +
      '（約 ' +
      Math.round(lead) +
      ' 秒後' +
      (k === 'outage' ? '停電' : k === 'resilience' ? '開始演習' : '影響本市') +
      '）— 可至局本部災害管理科啟動應變措施';
  return '';
}
// 應變措施：預警或災害期間皆可啟動
function sdayPrep(p) {
  const s = sdayS(),
    ev = s.cur || s.sched,
    P = SDAY_PREP[p];
  if (!ev || !P || (ev.hide && !s.cur)) return;
  if (!sdayPrepFits(P, ev)) return;
  if (ev.prep[p]) return;
  const c = sdayPrepCost(p, ev.lv);
  if (S.money < c) {
    msg = '經費不足：' + P.n + ' 需 ' + fmtMoney(c);
    return;
  }
  S.money -= c;
  acctLog('sday', -c);
  ev.prep[p] = 1;
  if (p === 'power' && s.cur && s.cur.k === 'outage') {
    const c2 = s.cur;
    c2.t1 = c2.t0 + (c2.t1 - c2.t0) * 0.65;
  }
  // 山林大火進行中補啟應變措施：即時生效於主山火案件
  if (s.cur && s.cur.k === 'wildfire') {
    for (const ic of S.inc) {
      if (ic.sd !== s.cur.id || !ic.sdWf) continue;
      if (p === 'wf_heli') {
        ic.wfHeliFast = 1;
        if (ic.wf && ic.wf.heli.st < 2) {
          ic.wf.heli.st = 1;
          ic.wf.heli.t = Math.min(ic.wf.heli.t || 45, 45);
        }
      } else if (p === 'wf_crew') {
        ic.wfCrewFast = 1;
        if (ic.wf && ic.wf.crew.st < 2) {
          ic.wf.crew.st = 1;
          ic.wf.crew.t = Math.min(ic.wf.crew.t || 60, 60);
        }
      } else if (p === 'wf_water') ic.wfWater = 1;
      else if (p === 'warn') ic.wfWarn = 1;
    }
  }
  // 城鎮韌性演習進行中補啟憲警聯合演訓協調：即時加速所有演習警方到場
  if (s.cur && s.cur.k === 'resilience' && p === 'res_opfor') {
    for (const ic of S.inc) {
      if (ic.sd === s.cur.id && ic.drill) ic.drillPolFast = 1;
    }
  }
  msg = '已啟動：' + P.n + '（-' + fmtMoney(c) + '）';
}
// 義消待命：首車到場後，在地義消從附近（4～9 格外的道路）開民車或義消警備車趕到現場；任務結束就地解散、不存檔
function sdayVolSend(inc, cur) {
  let a = null;
  for (let r = 4; r <= 9 && !a; r++)
    for (let dx = -r; dx <= r && !a; dx++) {
      const dy = r - Math.abs(dx);
      for (const yy of dy ? [inc.ay + dy, inc.ay - dy] : [inc.ay]) {
        const xx = inc.ax + dx;
        if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
        const k = K(xx, yy);
        if (RD[k] && RD[k] !== 4 && RD[k] !== 5) {
          a = [xx, yy];
          break;
        }
      }
    }
  if (!a) return;
  const { si } = volNear(inc),
    civ = rng() < 0.55,
    g = 2 + Math.floor(rng() * 3);
  cur.vn = (cur.vn || 0) + 1;
  const u = addU(si, '警');
  u.temp = 1;
  u.vol = 1;
  u.volG = g;
  u.cs = SPOT[si].n + '義消' + (civ ? '民車' : '') + cur.vn;
  u.stn = SPOT[si].n + '義消分隊';
  u.x = a[0];
  u.y = a[1];
  reindex();
  if (send(inc, u)) {
    u.turn = 8 + rng() * 14;
    radio(
      inc,
      u.cs,
      '在地義消 ' +
        g +
        ' 組' +
        (civ ? '開自用車' : '搭義消警備車') +
        '趕往現場協助，預計 ' +
        ((etaTo(u, inc) || 0) + Math.round(u.turn)) +
        ' 秒到達。',
    );
  } else u.gone = 1;
}
// T-CERT（社區自主防災編組）：災害期間部分案件已有防災士先行處置，爭取時間並提供現場情資
const SDAY_TCERT = { typhoon: 0.3, rain: 0.3, quake: 0.35, outage: 0.25, wildfire: 0.35, resilience: 0.35 };
function sdayTcert(k, real) {
  if (k === 'smokerep')
    return real === undefined
      ? '防災士正在查看冒煙的那一戶'
      : rng() < 0.9
        ? real
          ? '防災士說屋內有火光、聞到燒焦味，已經疏散鄰居'
          : '防災士確認是發電機在排煙，屋主已經關機'
        : real
          ? '防災士說好像只是發電機，但不太確定'
          : '防災士說屋裡可能有東西在燒，不太確定';
  return (
    {
      flood: '防災士已協助一樓住戶撤到二樓，正在堆沙包',
      swift: '防災士在岸邊拋繩，持續用手電筒照著受困者',
      tree: '防災士已經拉起封鎖線，指揮車輛改道',
      powerline: '防災士已拉起警戒線，不讓民眾靠近',
      lift: '防災士已用對講機確認裡面的人狀況，持續安撫',
      gas: '防災士已關閉瓦斯總開關，正在疏散整棟住戶',
      collapse: '防災士已清點住戶，知道還有誰沒出來',
      slide: '防災士已疏散坡下住戶，正在清點人數',
      mfire: '防災士已用滅火器初期滅火，協助住戶疏散',
      homefall: '防災士在旁邊陪伴，幫傷者保暖、不讓他亂動',
      co: '防災士已打開門窗通風，把人移到戶外',
      ventpwr: '防災士送來行動電源，暫時讓呼吸器撐住',
      sinkhole: '防災士已拉起封鎖線、引導車輛繞道',
      drainfall: '防災士在孔口拋繩，持續跟落水者對話',
      forest: '防災士已協助山區聚落住戶預先撤離，並在入口引導消防車上山',
      grassfire: '防災士已勸導附近農戶遠離火線並協助引導水箱車進入產業道路',
      hazmat: '民防與防災士已拉設無人機殘骸／未爆彈警戒線，引導周邊民眾撤離',
      tactical: '防災士已協助重要設施人員就地掩蔽並向憲警通報紅軍假想敵動向',
      terror: '民防團已完成周邊疏散與警戒引導，等待反特攻與分區救災編組接手',
      mci: '民防與防災士已協助將模擬戰傷傷患集中至預定檢傷區',
      chem: '防災士已引導上風處民眾避難，並標示模擬毒化警戒範圍',
    }[k] || '防災士已在現場維持秩序，等一下會引導消防車進來'
  );
}
// 災害開始：計算影響範圍、道路減速，地震先湧入一波報案，山林大火生成主山火戰役，韌性演習展開核心課目
function sdayBegin() {
  const s = sdayS(),
    sc = s.sched,
    E = SDAY[sc.k];
  s.sched = null;
  const cur = {
    id: s.seq++,
    k: sc.k,
    lv: sc.lv,
    man: sc.man,
    t0: S.t,
    t1: S.t + E.dur[sc.lv] * (sc.k === 'outage' && sc.prep.power ? 0.65 : 1),
    ann: sc.ann,
    sp: 4,
    prep: sc.prep,
    st: { n: 0, ok: 0, fail: 0, abort: 0, sF: 0, sR: 0, rep0: S.rep },
    area: null,
  };
  if (sc.comp) Object.assign(cur, { comp: sc.comp, ci: sc.ci | 0, pk: sc.pk, wt: S.t });
  s.cur = cur;
  sdayStage(cur);
}
/** 一波災害開始：影響範圍、道路減速與第一批案件（單一災害只有一波） */
function sdayStage(cur) {
  const E = SDAY[cur.k];
  SDIMG = null;
  cur.area = null;
  if (cur.k === 'outage') {
    if (cur.lv) cur.area = [OX, OY, OX + CITY, OY + CITY];
    else {
      const w = 13 + Math.floor(rng() * 5),
        cx = OX + w + Math.floor(rng() * Math.max(1, CITY - 2 * w)),
        cy = OY + w + Math.floor(rng() * Math.max(1, CITY - 2 * w));
      cur.area = [cx - w, cy - w, cx + w, cy + w];
    }
  }
  sdayGrid(cur);
  msg =
    E.ic +
    ' ' +
    sdayName(cur.k, cur.lv) +
    (cur.k === 'quake'
      ? '：' + (cur.lv ? '規模 6.8，本市震度 6 強，多處災情' : '規模 5.6，本市震度 4 級')
      : cur.k === 'outage'
        ? '：' + (cur.lv ? '全市停電' : '停電區域內號誌全暗')
        : cur.k === 'wildfire'
          ? '：山區主火場爆發，請啟動山火作戰圖與聚落防護'
          : cur.k === 'resilience'
            ? '：全市演習課目展開（無人機 UXO、空襲防護、紅軍反特攻）；若車輛吃緊可隨時於案件中「終止演習」'
            : '：災害應變開始') +
    (cur.k === 'wildfire' || cur.k === 'resilience' ? '' : '，請注意大量進線');
  if (cur.comp) sdayCompEnter(cur);
  if (cur.k === 'quake') {
    const n = Math.round(E.burst[cur.lv] * sdayScale()) + (cur.prep.warn ? -1 : 0);
    for (let i = 0; i < n; i++) sdaySpawn(cur);
  } else if (cur.k === 'resilience') {
    // 立即展開三項核心演習課目：無人機未爆彈 UXO、重要設施紅軍反特攻、空襲建物火警
    sdaySpawn(cur, 'hazmat');
    sdaySpawn(cur, cur.lv ? 'terror' : 'tactical');
    sdaySpawn(cur, 'mfire');
    cur.sp = E.iv[cur.lv] * (cur.prep.warn ? 1.33 : 1);
  } else if (cur.k === 'wildfire') {
    let wfInc = null;
    for (let t = 0; t < 4 && !wfInc; t++) wfInc = spawn({ k: 'forest', where: (x, y) => zoneOf(x, y) === 'forest' });
    if (wfInc) {
      wfInc.sd = cur.id;
      wfInc.sdWf = 1;
      wfInc.wfLv = cur.lv;
      wfInc.wfHeliFast = !!cur.prep.wf_heli;
      wfInc.wfCrewFast = !!cur.prep.wf_crew;
      wfInc.wfWater = !!cur.prep.wf_water;
      wfInc.wfWarn = !!cur.prep.warn;
      cur.st.n++;
      const lm = (cur.prep.eoc ? 1.3 : 1) * (cur.prep.wf_water ? 1.4 : 1);
      if (lm !== 1) {
        wfInc.left = Math.round(wfInc.left * lm);
        wfInc.max = wfInc.left;
      }
      if (rng() < (SDAY_TCERT.wildfire || 0.35) + (cur.prep.warn ? 0.35 : 0)) {
        wfInc.tcert = 1;
        cur.st.tc = (cur.st.tc || 0) + 1;
        wfInc.tcertN = pick(['美里', '旗峰', '杉林', '六龜', '甲仙', '燕坪']) + '里';
        wfInc.log.push({
          w: '民',
          s: '（' + wfInc.tcertN + ' T-CERT 防災士）' + sdayTcert('forest') + '。',
          t: (wfInc.log.length ? wfInc.log[wfInc.log.length - 1].t : 0) + 3,
        });
      }
    }
  }
}
function sdayInArea(cur, x, y) {
  const a = cur.area;
  return !a || (x >= a[0] && y >= a[1] && x < a[2] && y < a[3]);
}
function sdayGrid(cur) {
  const g = new Float32Array(N * N).fill(1),
    lv = cur.lv;
  if (cur.k === 'typhoon' || cur.k === 'rain') {
    const D = sdayFloodMap(),
      R = cur.k === 'rain' ? (lv ? 5 : 3) : 2,
      v = cur.k === 'rain' ? (lv ? 0.4 : 0.55) : lv ? 0.5 : 0.65,
      base = cur.k === 'typhoon' ? (lv ? 0.8 : 0.9) : 1;
    for (let k = 0; k < N * N; k++) g[k] = D[k] <= R ? v : base;
  } else if (cur.k === 'quake') {
    if (lv) for (let k = 0; k < N * N; k++) g[k] = RD[k] === 6 ? 0.3 : 0.9;
  } else if (cur.k === 'outage') {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (sdayInArea(cur, x, y)) g[K(x, y)] = 0.8;
  } else if (cur.k === 'wildfire') {
    // 山區產業道路因濃煙與能見度下降略微減速
    const sv = lv ? 0.72 : 0.82;
    for (let k = 0; k < N * N; k++) if (RD[k] === 5) g[k] = sv;
  } else if (cur.k === 'resilience') {
    // 防空避難與演訓交通管制：市區幹道略微減速
    const sv = lv ? 0.82 : 0.88;
    for (let k = 0; k < N * N; k++) if (RD[k] === 2 || RD[k] === 3) g[k] = sv;
  }
  SDS = g;
}

/** 颱風／豪雨強度：{rain, wind}（特殊日中段最強） */
function sirenWx() {
  const cur = S.sday && S.sday.cur;
  if (!cur || (cur.k !== 'rain' && cur.k !== 'typhoon')) return null;
  const p = (S.t - cur.t0) / Math.max(1, cur.t1 - cur.t0);
  const x = (0.45 + 0.55 * Math.sin(Math.PI * Math.max(0, Math.min(1, p)))) * (cur.lv ? 1 : 0.8);
  return { rain: x, wind: cur.k === 'typhoon' ? x : 0 };
}
