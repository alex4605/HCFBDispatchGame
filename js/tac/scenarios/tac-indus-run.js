// 化學洩漏、實驗室、吊車倒塌、人孔受困：初始化、任務執行與戰術 AI（資料表見 tac-indus.js）
'use strict';
// ===== 初始化 =====
function tacIndusSides(B, m) {
  const sd = {};
  for (const s of TAC_SIDES) sd[s] = m[s];
  B.sd = sd;
  B.exp = {};
  B.sp = null;
  B.ents = TAC_SIDES.filter((s) => sd[s].road && B.L.ent[s] !== undefined).map((s) => ({
    side: s,
    c: B.L.ent[s],
    lock: 0,
  }));
  if (!sd[B.arr] || !sd[B.arr].road) B.arr = B.ents[0].side;
  if (B.hyd && !sd[B.hyd.side].road) B.hyd.side = B.arr;
}
const TAC_CHEMS_INDUS = [
  '氨氣',
  '氯氣',
  '鹽酸',
  '硫酸',
  '氫氟酸',
  '氫氧化鈉（液鹼）',
  '甲苯',
  '丙酮',
  '甲醇',
  '金屬鈉',
];
function tacIndusInit(inc, B, T, put, seed) {
  const sc = T.sc,
    t = tacTxt(inc),
    R = rng,
    N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court),
    cel = (f, c) => tacCel(B, f, c),
    pk = (a) => a[Math.floor(R() * a.length)];
  const chemOf = (nm) => Object.assign({}, TAC_CHEM.find((c) => c.n === nm) || { n: nm, lv: 2 }, { vap: 1 });
  if (sc === 'chem') {
    const wf = B.L.var === 'wharf';
    if (wf) B.sea = 1;
    tacIndusSides(B, {
      e: { road: 2, big: true, nm: '廠區道路' },
      w: { road: 2, big: true, nm: '廠區道路' },
      n: { road: 0, big: false, nm: wf ? '工業區' : '廠外民宅' },
      s: { road: 0, big: false, nm: wf ? '港區水域' : '廠區圍牆' },
    });
    // 一半機率風往民宅那側吹（下風處民宅受影響）
    if (R() < 0.5)
      for (let i = 0; i < 12; i++) {
        const w = tacWind();
        if (w.d[1] < -0.5) {
          B.wind = w;
          break;
        }
      }
    const src = pk(
      rooms
        .filter((n) => n.kind === (B.L.var === 'drum' ? 'drum' : 'tankc'))
        .concat(rooms.filter((n) => n.kind === 'dock')),
    );
    const nm = /氨/.test(t)
      ? '氨氣'
      : /氯/.test(t)
        ? '氯氣'
        : /酸/.test(t)
          ? pk(['鹽酸', '硫酸', '氫氟酸'])
          : pk(TAC_CHEMS_INDUS);
    B.chem = chemOf(nm);
    B.chemK = 0;
    B.leak = { f: 0, c: src.c, on: 1 };
    B.of = 0;
    B.oc = src.c;
    const near = rooms.filter((n) => /proc|yoff|dock|drum|tankc/.test(n.kind) && tacGd(B, n.c, src.c) < 2.2);
    for (let i = 0, n = tacRint(1, 3); i < n; i++)
      put(0, pk(near.length ? near : rooms).c, 1, 0.6 + R() * 0.3, i === 0 ? 1 : 0);
    for (const n of rooms)
      if (n.kind === 'home') {
        const x = cel(0, n.c);
        x.sl = 0;
        x.srch = 0;
      }
    {
      const hs = rooms.filter((n) => n.kind === 'home');
      for (let i = 0, n = tacRint(0, 2); i < n && hs.length; i++) put(0, pk(hs).c, 1, 0.9, 0);
    }
    seed(90);
    B.sc.brief =
      '化學物質洩漏：' +
      tacNm(B, 0, src.c) +
      '化學品外洩（報案說是' +
      (R() < 0.4 ? B.chem.n : '不明化學品') +
      '），有員工倒地；廠外民宅在' +
      (B.wind && B.wind.d[1] < -0.5 ? '下風處' : '旁邊') +
      '。先劃設管制區、在上風處開設除污站，著 A 級化物辨識後止漏；液體要圍堵、廢水不能流進排水溝；下風處民眾疏散或就地避難，受污染的人除污後才能送醫。';
    return true;
  }
  if (sc === 'lab') {
    const lf = Math.min(B.F - 1, Math.max(1, B.bf + 1 + Math.floor(R() * (B.F - B.bf - 1)))),
      big = rooms.filter((n) => !n.small && n.u === undefined),
      sm = rooms.filter((n) => n.small);
    const lab = pk(big.length ? big : rooms),
      prep = sm.find((n) => n.nb.includes(lab.c)) || pk(sm.length ? sm : rooms);
    for (let f = 0; f < B.F; f++) {
      cel(f, lab.c).k = f === lf ? 'lab' : 'class';
      if (prep !== lab) cel(f, prep.c).k = f === lf ? 'prep' : cel(f, prep.c).k;
    }
    const mix = R() < 0.25,
      nm = mix ? '氯氣' : pk(['鹽酸', '氨氣', '硫酸', '甲醇', '金屬鈉', '氫氧化鈉（液鹼）']);
    B.chem = chemOf(nm);
    if (mix) B.chem.srcN = '漂白水與鹽酸誤混';
    B.chemK = R() < 0.5 ? 1 : 0;
    B.leak = { f: lf, c: (R() < 0.6 ? lab : prep).c, on: 1 };
    B.of = lf;
    B.oc = B.leak.c;
    // 學生：實驗室內與隔壁教室（還沒疏散完的）；蒸氣比空氣重時樓下也有人不適
    for (let i = 0, n = tacRint(2, 5); i < n; i++) put(lf, lab.c, 1, 0.6 + R() * 0.3, 1);
    const adj = rooms.filter((n) => n !== lab && tacGd(B, n.c, lab.c) < 2.5);
    for (let i = 0, n = tacRint(1, 3); i < n && adj.length; i++) put(lf, pk(adj).c, 1, 0.75 + R() * 0.2, 0);
    if (tacCP(B.chem).vd > 1.15 && lf > B.bf)
      for (let i = 0, n = tacRint(0, 2); i < n; i++) put(lf - 1, pk(rooms).c, 1, 0.85, 0);
    seed(70);
    B.sc.brief =
      '學校實驗室藥劑外洩：' +
      tacFlr(B, lf) +
      '化學實驗室' +
      (B.chem.srcN ? B.chem.srcN + '產生氯氣' : '藥劑外洩') +
      (B.chemK ? '（老師說是' + B.chem.n + '）' : '（不明藥劑）') +
      '，多名學生咳嗽、眼睛刺痛，老師已帶部分學生疏散到操場。' +
      (tacCP(B.chem).vd > 1.15 ? '蒸氣比空氣重，會沿樓梯往下層沉。' : '') +
      '著適當防護搜救、開窗通風，化物辨識後止漏與中和；受污染的學生要大量除污、檢傷後再送醫，家長與媒體在校門口。';
    return true;
  }
  if (sc === 'mvc') {
    B.lk.clear();
    B.cd.clear(); // 事故車與車道沒有門鎖（車門變形由破壞救援處理）
    const V = B.L.var || '',
      city = V === 'city',
      mtn = V === 'mtn';
    tacIndusSides(B, {
      e: { road: city ? 2 : 4, big: true, nm: city ? '市區道路' : mtn ? '山區道路' : '國道車道' },
      w: { road: city ? 2 : 4, big: true, nm: city ? '市區道路' : mtn ? '山區道路' : '國道車道' },
      n: { road: 0, big: false, nm: city ? '騎樓店面' : mtn ? '邊坡' : /v/.test(V) ? '高架護欄外' : '護欄外' },
      s: { road: 0, big: false, nm: city ? '騎樓店面' : mtn ? '溪谷' : /v/.test(V) ? '高架護欄外' : '護欄外' },
    });
    if (!city) B.hyd = null;
    // 車流方向（上游）；市區也有後方來車。道路帶狀模型見 js/tac/road/tac-road.js
    // 市區原本不抽這個亂數；照舊只在非市區抽，避免後面的場景生成（漏油等）位移
    if (!city) R(); // 以前用來抽車流方向；現在固定（TAC_RD_UP），照舊抽一次
    B.traf = { up: TAC_RD_UP };
    tacRoadInit(inc, B);
    for (const n of rooms) if (n.kind === 'shopf') for (const m of n.nb) B.cd.add(tacDK(B, 0, n.c, m));
    const vs = rooms.filter((n) => /^(car|cab|bus)$/.test(n.kind));
    let pin = 0,
      tot = 0;
    for (const n of vs) {
      const bus = n.kind === 'bus',
        k = bus ? tacRint(8, 15) : tacRint(1, 3),
        x = cel(0, n.c);
      put(0, n.c, k, bus ? 0.75 + R() * 0.2 : 0.55 + R() * 0.35, 1);
      tot += k;
      const p = bus ? tacRint(1, 2) : R() < (inc.k === 'hiway' ? 0.6 : 0.45) ? Math.min(k, tacRint(1, 2)) : 0;
      if (p) {
        x.pin = p;
        pin += p;
      }
    }
    const v0 = pk(vs);
    B.of = 0;
    B.oc = v0.c;
    const sm = tacSmall(B); // 小案件：漏油約 15%、一開始就起火約 5%（國道、連環車禍：40%、25%）
    // 車輛油箱破損漏油：少量汽油（禁火源、止漏、木屑吸附），不需要空氣呼吸器
    const trFuel = !!(inc.train && TRAIN_LV[inc.train - 1]?.fuel);
    if (R() < (sm ? 0.15 : 0.4) || trFuel) {
      B.chem = Object.assign({}, TAC_FUEL, { n: '汽油（車輛油箱破損）', veh: 1, lv: 0 });
      B.chemK = 1;
      B.leak = { f: 0, c: pk(vs).c, on: 1 };
      cel(0, B.leak.c).fuel = 1;
      for (const x of B.cells) x.czOk = 1;
      if (!trFuel && R() < (sm ? 0.05 : 0.25)) {
        const x = cel(0, B.leak.c);
        x.h = 0.4;
        x.s = 0.6;
      }
    }
    B.sc.brief =
      (inc.k === 'buscrash' ? '遊覽車車禍' : inc.k === 'pileup' ? '連環車禍' : '國道事故') +
      '：' +
      vs.length +
      ' 輛車' +
      (inc.k === 'pileup' ? '追撞' : '碰撞') +
      '，傷患約 ' +
      tot +
      ' 名，其中 ' +
      pin +
      ' 名被車體夾住要破壞救援。' +
      '先在上游設置警戒（大型車斜停當屏障車、往上游佈導引車與交通錐，可在圖上拖曳停車、選封路範本與破壞器材：油壓要救助車停作業區旁、多封一個車道，電池式可停路肩但對大型車較慢），車輛穩固後再破壞救援（救助組、特搜最快）；救護車停下游車頭朝外，救出後排拖車順序、逐步開放車道減少回堵，指派檢傷官、醫療站分類後送' +
      (incHwy(inc) ? '；國道已通報國道警察與高公局（防撞緩衝車到場可換下屏障車）' : '') +
      (B.chem ? '；有車輛油料外洩，禁止火源，先止漏、圍堵並泡沫覆蓋' : '') +
      '。';
    return true;
  }
  if (sc === 'crane') {
    B.lk.clear();
    const rdv = B.L.var === 'road';
    tacIndusSides(
      B,
      rdv
        ? {
            e: { road: 2, big: true, nm: '道路' },
            w: { road: 2, big: true, nm: '道路' },
            n: { road: 0, big: false, nm: '騎樓店面' },
            s: { road: 0, big: false, nm: '工區圍籬' },
          }
        : {
            e: { road: 2, big: true, nm: '工區道路' },
            w: { road: 2, big: true, nm: '工區道路' },
            n: { road: 2, big: true, nm: '道路' },
            s: { road: 0, big: false, nm: '工區圍籬' },
          },
    );
    if (T.tree) return true;
    const db = rooms.filter(
      (n) => n.kind === 'debris' || n.kind === 'crane' || n.kind === 'scaf' || (rdv && n.kind === 'car'),
    );
    let pin = 0,
      tot = 0;
    for (const n of db) {
      const x = cel(0, n.c);
      if (n.kind !== 'scaf') x.rub = 1;
    }
    for (const n of db.filter((n) => n.kind !== 'scaf')) {
      if (R() < 0.25) continue;
      const k = tacRint(1, 2),
        x = cel(0, n.c);
      put(0, n.c, k, 0.5 + R() * 0.35, R() < 0.6 ? 1 : 0);
      x.pin = Math.min(k, R() < 0.7 ? 1 : k);
      pin += x.pin;
      tot += k;
    }
    if (!tot) {
      const n = pk(db.filter((n) => n.kind !== 'scaf')),
        x = cel(0, n.c);
      put(0, n.c, 1, 0.55, 1);
      x.pin = 1;
      pin = 1;
      tot = 1;
    }
    for (const n of rooms.filter((n) => n.kind === 'site' || n.kind === 'scaf'))
      if (R() < 0.3) {
        put(0, n.c, 1, 0.8, 1);
        tot++;
      }
    B.of = 0;
    B.oc = db[0].c;
    if (T.ind && R() < 0.35) {
      const s = pk(rooms.filter((n) => n.kind === 'proc' || n.kind === 'debris'));
      B.chem = chemOf(pk(['氨氣', '鹽酸', '甲苯', '氯氣']));
      B.chemK = 0;
      B.leak = { f: 0, c: s.c, on: 1 };
      seed(40);
    }
    B.sc.brief =
      (T.ind ? '大型工安意外：廠區鋼構倒塌' : '吊車倒塌：吊臂倒在工區') +
      '，約 ' +
      tot +
      ' 名工人受傷，其中 ' +
      pin +
      ' 名被壓在倒塌結構下。倒塌結構可能二次崩塌：先架設支撐（救助組、特搜），再以氣墊頂升、破壞救援（要先支撐）' +
      (B.chem ? '；廠內管線破裂，有化學品外洩，劃設管制區' : '') +
      '。';
    return true;
  }
  return false;
}
// 人孔掉落（沿用侷限空間）：只有一人掉落，約六成管道內沒有有害氣體
function tacIndusPost(inc, B) {
  if (inc.k !== 'drainfall' || !B.sc || B.sc.k !== 'pit') return;
  const vs = B.cells.filter((x) => x.vic > 0);
  for (const x of vs.slice(1)) {
    B.vtot -= x.vic;
    x.vic = 0;
  }
  const gas = rng() < 0.4;
  if (!gas) {
    B.leak.on = 0;
    for (const x of B.cells) {
      x.cz = 0;
      x.o2 = 20.9;
    }
  }
  B.sc.brief =
    '人孔掉落受困：一名民眾掉進' +
    (B.L.varN || '人孔') +
    '，人在底部受傷爬不出來。' +
    (gas ? '管道內可能缺氧、有硫化氫：' : '') +
    '依侷限空間程序先對人孔氣體偵測' +
    (gas ? '、往人孔送風' : '') +
    '，再由救助組架三腳架、繫救援繩下去救人。';
}
// ===== 車輛穩固、破壞救援 =====
function tacIndusCan(B, q, k, f, c) {
  if (k === 'cvl') return tacRdCvlCan(B, q, f, c);
  if (k !== 'stab' && k !== 'extr') return null;
  if (q.ty === 'robot' || q.ty === 'ladder') return '此組無法執行';
  if (q.sk === 'vol') return '拒絕：義消（一般）不執行破壞救援';
  if (f === undefined || f < 0) return '請點選有人受困的車輛或倒塌結構';
  const x = tacCel(B, f, c);
  if (!((x.pin || 0) > 0)) return '這裡沒有被夾住的受困者';
  if (x.ledge) return '懸在外牆的受困者請用雲梯救援或繩索救援';
  if (k === 'stab') {
    if (x.rub) return '倒塌結構請用「支撐」';
    if (x.stab) return '已穩固';
    return '';
  }
  if (x.rub && !x.shore) return '要先架設支撐，才能頂升、破壞救援（避免二次崩塌）';
  if (q.ty !== 'resc' && !q.usar && q.ty !== 'pump') return '破壞救援需要救助組、特搜或幫浦組的破壞器材';
  return '';
}
function tacIndusTask(inc, B, q, k, cl, dt) {
  if (k === 'cvl') {
    tacRdCvlTask(inc, B, q, dt);
    return;
  }
  if (!(cl.pin > 0)) {
    q.task = 'idle';
    return;
  }
  q.wk += dt;
  if (k === 'stab') {
    if (q.wk < tacRdStabT(cl)) return;
    q.wk = 0;
    cl.stab = 1;
    q.task = 'idle';
    const hz = tacRdStabDone(inc, B, q, cl);
    radio(
      inc,
      q.cs,
      tacNm(B, q.f, q.c) + '車輛穩固完成（墊木、支撐、拔鑰匙斷電）' + hz + (cl.hvT > 0 ? '。' : '，可以破壞救援。'),
    );
    return;
  }
  q.wk = 0;
  tacExtrStep(inc, B, q, cl, dt);
}
// 搜索時被夾住的受困者不能直接搬運
const tacPinFree = (x) => Math.max(0, x.vic - (x.pin || 0));
// ===== 戰術 AI =====
/** 被壓住、夾住的人：瓦礫先架支撐、車輛先穩固，再破壞救援 @param {Incident} inc @param {TacticalState} B @param {Squad[]} free @param {Function} take */
function tacPinAI(inc, B, free, take) {
  for (const x of B.cells) {
    if (!((x.pin || 0) > 0)) continue;
    if (B.sq.some((q) => q.tf === x.f && q.tc === x.c && /stab|extr|shore/.test(q.task))) continue;
    if (x.rub && !x.shore) {
      let r = free.find((q) => (q.ty === 'resc' || q.usar) && q.air > 0.5);
      // 救助組都被編成 RIT：由一組閒置的幫浦組接手 RIT，把救助組換出來架支撐
      if (!r) {
        const rt = B.sq.find((q) => q.task === 'rit' && (q.ty === 'resc' || q.usar)),
          p = free.find((q) => q.ty === 'pump' && !q.line && !tacIn(q));
        if (rt && p && tacOrder(inc, p, 'rit', -1, 0, 1)) {
          take(p);
          r = rt;
          radio(inc, p.cs, '接替 RIT，讓' + rt.cs + '去架設支撐。');
        }
      }
      if (r && tacOrder(inc, r, 'shore', x.f, x.c, 1)) {
        take(r);
        radio(inc, r.cs, '前往' + tacNm(B, x.f, x.c) + '架設支撐。');
      }
      continue;
    }
    if (!x.rub && !x.stab) {
      const r = free.find((q) => q.ty !== 'robot' && q.ty !== 'ladder' && !q.vol && !q.line);
      if (r && tacOrder(inc, r, 'stab', x.f, x.c, 1)) {
        take(r);
        radio(inc, r.cs, '前往' + tacNm(B, x.f, x.c) + '車輛穩固。');
      }
      continue;
    }
    const r =
      free.find((q) => q.usar) || free.find((q) => q.ty === 'resc') || free.find((q) => q.ty === 'pump' && !q.line);
    if (r && tacOrder(inc, r, 'extr', x.f, x.c, 1)) {
      take(r);
      radio(inc, r.cs, '前往' + tacNm(B, x.f, x.c) + '破壞救援。');
    }
  }
}
function tacIndusAI(inc, B, free, take) {
  const sc = B.sc.k;
  // 受困類情境；以及任何出現瓦礫壓住受困者的現場（氣爆、恐攻爆炸區的生命探測找到被壓住的人）
  const resc = /^(mvc|crane|rail|sink|air|crowd|collapse)$/.test(sc);
  if (resc || B.cells.some((x) => x.pin > 0 && x.vic > 0)) {
    if (!B.reqR3 && !incHasUnit(inc, (u) => u.code === '71' || u.code === '搜')) {
      B.reqR3 = 1;
      tacReinf(inc, B, 'resc');
    }
    tacPinAI(inc, B, free, take);
    if (sc === 'mvc') tacRdCvlAI(inc, B, free, take);
    if (tacTriWant(inc, B)) tacStnOpen(inc, B, 'triage', 1);
    tacMciAmb(inc, B, 8, 2);
  }
  if (sc === 'lab' || sc === 'chem') {
    if (EPA_K(inc.k) && !inc.epa) epaCall(inc, 1);
    tacMciAmb(inc, B, 6, 1, 3);
  }
}
// ===== 現場民眾 =====
function tacIndusCiv(inc, B, k) {
  const sc = B.sc && B.sc.k;
  if (!/chem|lab|mvc|crane/.test(sc || '')) return undefined;
  if (sc === 'lab')
    return {
      who: '實驗課的學生大部分帶出來了，可是點名還少幾個，可能還在實驗室跟隔壁教室。',
      fire: '沒有起火，是' + tacFlr(B, B.of) + '實驗室' + (B.chem.srcN || '藥劑打翻') + '。',
      gas: B.chemK ? '是' + B.chem.n + '，藥品櫃在實驗室旁邊的藥品室。' : '我不確定是哪一瓶，味道很刺鼻。',
      lock: '教室門都沒鎖。',
      layout: '這棟 ' + (B.F - B.bf) + ' 層，樓梯在走廊兩頭。',
    }[k];
  if (sc === 'chem')
    return {
      who: '還有同事在' + tacNm(B, 0, B.oc) + '附近沒出來！',
      fire: '沒有起火，是' + tacNm(B, 0, B.oc) + '在漏。',
      gas: rng() < 0.6 ? '那邊放的是' + B.chem.n + '，安全資料表在辦公室。' : '我不確定是哪一槽，味道很嗆。',
      lock: '廠區大門開著。',
      layout: '儲槽在中間，辦公室和裝卸區在下面那排，外面就是民宅。',
    }[k];
  if (sc === 'mvc')
    return {
      who: '有好幾台車撞在一起，' + (B.cells.some((x) => x.pin > 0) ? '有人被卡在車裡出不來！' : '大家好像都有出來。'),
      fire: B.chem ? '有車在漏油，地上一攤！' : '沒有起火。',
      gas: B.chem ? '油一直流出來。' : '沒有聞到怪味。',
      lock: '車門變形打不開。',
      layout: '後面的車還一直開過來，很危險！',
    }[k];
  return {
    who: '還有人被壓在下面！',
    fire: '沒有起火。',
    gas: B.chem ? '管線斷掉，有東西在漏。' : '沒有聞到怪味。',
    lock: '工區門開著。',
    layout: '吊臂倒在工區中間，旁邊的鷹架也歪了。',
  }[k];
}
const tacIndusDone = (B) =>
  ({
    chem: '化學品止漏、受污染人員除污完畢',
    lab: '實驗室藥劑已處理、受污染學生都已除污送醫',
    mvc: '受困者都已救出、傷患後送完畢',
    crane: '受困工人都已救出、傷患後送完畢',
  })[B.sc && B.sc.k] || '';
// ===== 繪製 =====
function tacIndusDraw(g, G, B, n, x, r, k, dark) {
  const t = G.t;
  if (k === 'wharf') {
    g.fillStyle = dark ? '#1e1c19' : '#5a5a58';
    g.fillRect(r[0], r[1], r[2], r[3] * 0.7);
    g.fillStyle = '#16384e';
    g.fillRect(r[0], r[1] + r[3] * 0.7, r[2], r[3] * 0.3);
    g.fillStyle = '#c8b48a';
    for (let xx = r[0] + 8; xx < r[0] + r[2] - 4; xx += r[2] / 4) {
      g.beginPath();
      g.arc(xx, r[1] + r[3] * 0.66, 3, 0, TAU);
      g.fill();
    }
    return true;
  }
  if (k === 'tankc') {
    for (let i = 0; i < 2; i++) {
      const cx = r[0] + r[2] * (0.28 + i * 0.44),
        cy = r[1] + r[3] * 0.5,
        R = Math.min(r[2] * 0.2, r[3] * 0.38);
      g.fillStyle = dark ? '#1e1c19' : '#8a8f96';
      g.beginPath();
      g.arc(cx, cy, R, 0, TAU);
      g.fill();
      g.strokeStyle = '#5a5e64';
      g.lineWidth = 2;
      g.stroke();
    }
    return true;
  }
  if (k === 'rackp') {
    g.strokeStyle = dark ? '#2a2622' : '#8a7a5a';
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const y = r[1] + r[3] * (0.2 + i * 0.2);
      g.beginPath();
      g.moveTo(r[0] + 4, y);
      g.lineTo(r[0] + r[2] - 4, y);
      g.stroke();
    }
    return true;
  }
  if (k === 'proc') {
    g.fillStyle = dark ? '#1a1816' : '#4a4e54';
    g.fillRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    g.strokeStyle = '#8a857a';
    g.lineWidth = 3;
    g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    return true;
  }
  if (k === 'crane') {
    g.strokeStyle = '#e9a13b';
    g.lineWidth = Math.max(3, t * 0.06);
    g.beginPath();
    g.moveTo(r[0] + 4, r[1] + r[3] * 0.8);
    g.lineTo(r[0] + r[2] - 4, r[1] + r[3] * 0.25);
    g.stroke();
    g.strokeStyle = 'rgba(233,161,59,.5)';
    g.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const u = i / 8;
      g.beginPath();
      g.moveTo(r[0] + 4 + (r[2] - 8) * u, r[1] + r[3] * (0.8 - 0.55 * u) - 5);
      g.lineTo(r[0] + 4 + (r[2] - 8) * u, r[1] + r[3] * (0.8 - 0.55 * u) + 5);
      g.stroke();
    }
  }
  if (k === 'debris' || k === 'crane') {
    for (let i = 0; i < 10; i++) {
      const a = ((n.c * 17 + i * 31) % 97) / 97,
        b = ((n.c * 7 + i * 13) % 89) / 89,
        sz = 6 + ((i * 7) % 8);
      g.fillStyle = i % 3 ? '#5a5048' : '#6e6258';
      g.save();
      g.translate(r[0] + r[2] * (0.1 + 0.8 * a), r[1] + r[3] * (0.15 + 0.7 * b));
      g.rotate(i);
      g.fillRect(-sz / 2, -sz / 3, sz, sz * 0.66);
      g.restore();
    }
  }
  if (k === 'scaf') {
    g.strokeStyle = '#9a958a';
    g.lineWidth = 1.5;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo(r[0] + (r[2] * i) / 4, r[1] + 4);
      g.lineTo(r[0] + (r[2] * i) / 4 + 6, r[1] + r[3] - 4);
      g.stroke();
    }
    for (let j = 1; j < 4; j++) {
      g.beginPath();
      g.moveTo(r[0] + 2, r[1] + (r[3] * j) / 4);
      g.lineTo(r[0] + r[2] - 2, r[1] + (r[3] * j) / 4 + 4);
      g.stroke();
    }
  }
  return k === 'tankc' || k === 'rackp' || k === 'proc';
}
// 被夾住的受困者與穩固、支撐狀態（畫在車輛、瓦礫之上）
function tacIndusPin(g, B, x, r) {
  if (x.pin > 0) {
    g.fillStyle = 'rgba(226,86,79,.92)';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    const tx = '夾住 ' + x.pin + (x.rub ? (x.shore ? '・已支撐' : '・未支撐') : x.stab ? '・已穩固' : '・未穩固'),
      w = g.measureText(tx).width + 8,
      cx = r[0] + r[2] / 2,
      cy = r[1] + 16;
    g.fillStyle = 'rgba(20,18,16,.85)';
    g.fillRect(cx - w / 2, cy, w, 14);
    g.fillStyle = x.stab || x.shore ? '#e9a13b' : '#ff6a5a';
    g.textBaseline = 'top';
    g.fillText(tx, cx, cy + 1);
  }
}

registerTacScenario({
  id: 'indus',
  priority: 30,
  lay: tacIndusLay,
  init: tacIndusInit,
  post: tacIndusPost,
  can: tacIndusCan,
  task: (inc, B, q, k, cl, dt) => {
    if (k === 'stab' || k === 'extr' || k === 'cvl') {
      tacIndusTask(inc, B, q, k, cl, dt);
      return true;
    }
    return false;
  },
  ai: tacIndusAI,
  civ: tacIndusCiv,
  done: tacIndusDone,
  draw: tacIndusDraw,
  postDraw: tacIndusPin,
});
