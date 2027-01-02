// 車輛與氣體場景：開場的人員、車輛與狀態
'use strict';

// 初始化（sc1 專屬案類）：起火點、氣源、受困者、周邊道路
function tacVehGasInit(inc, B, T, put, seed) {
  const sc = T.sc,
    t = tacTxt(inc),
    R = rng,
    N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court);
  const cel = (f, c) => tacCel(B, f, c),
    pk = (a) => a[Math.floor(R() * a.length)];
  const road = () => {
    // 周邊：車道兩端是道路；另兩側是騎樓店面（市區）或護欄、邊坡（國道）；坑道則只有道路那一側
    const hw = sc === 'truck',
      sd = {};
    if (sc === 'pit' && tacRsStN(B) !== 6) {
      const ln = N.filter((n) => n.lane),
        cy = ln.reduce((a, n) => a + n.gy + n.gh / 2, 0) / ln.length,
        ls = cy < B.L.GH / 2 ? 'n' : 's';
      for (const s of TAC_SIDES)
        sd[s] =
          s === ls
            ? { road: 2, big: true, nm: B.sd[ls] && B.sd[ls].road ? B.sd[ls].nm : '道路' }
            : { road: 0, big: false, nm: '工區圍籬' };
    } else
      for (const s of TAC_SIDES)
        sd[s] =
          s === 'e' || s === 'w'
            ? { road: hw ? 4 : 2, big: true, nm: hw ? '國道車道' : B.sd[s] && B.sd[s].road ? B.sd[s].nm : '道路' }
            : hw
              ? { road: 0, big: false, nm: '護欄外' }
              : { road: 0, big: false, nm: '騎樓店面' };
    B.sd = sd;
    B.exp = {};
    B.sp = null;
    B.ents = TAC_SIDES.filter((s) => sd[s].road && B.L.ent[s] !== undefined).map((s) => ({
      side: s,
      c: B.L.ent[s],
      lock: 0,
    }));
    tacRsPitEnts(B);
    if (!sd[B.arr] || !sd[B.arr].road) B.arr = B.ents[0].side;
    // 變化：高架路段兩側懸空；停車場、巷弄、工業區的兩側；巷弄只有巷口能進大型車
    const V = B.L.var;
    if (hw && /v/.test(V || '')) for (const s of ['n', 's']) sd[s].nm = '高架護欄外';
    if (!hw && sc !== 'pit' && V && V !== 'street')
      for (const s of ['n', 's']) sd[s].nm = { lot: '停車場邊界', alley: '民宅', ind: '廠區' }[V];
    if (V === 'alley') {
      const o = { e: 'w', w: 'e' }[B.arr] || 'w';
      sd[o] = { road: 1, big: false, nm: '巷弄' };
      sd[B.arr] = { road: 2, big: true, nm: '巷口道路' };
    }
    if (hw) B.hyd = null;
    else if (B.hyd && !sd[B.hyd.side].road) B.hyd.side = B.arr;
  };
  if (sc === 'car' || sc === 'truck' || sc === 'tanker' || sc === 'garb' || sc === 'busf') {
    road();
    let o;
    if (sc === 'garb') o = tacGarbInit(inc, B, rooms);
    else if (sc === 'busf') o = tacBusInit(inc, B, rooms);
    else if (sc === 'car') {
      const cs = rooms.filter((n) => n.kind === 'car' || n.kind === 'scoot');
      o = pk(
        /機車/.test(t)
          ? cs
              .filter((n) => n.kind === 'scoot')
              .concat(cs)
              .slice(0, 9)
          : cs,
      );
      const x = cel(0, o.c);
      x.h = 0.4 + R() * 0.2;
      x.s = 0.6;
      if (/電動/.test(t)) x.li = 1;
      // 店面鐵捲門關著：火要燒穿才會進店
      for (const n of rooms)
        if (n.kind === 'shopf' || n.kind === 'home' || n.kind === 'shack')
          for (const m of n.nb) B.cd.add(tacDK(B, 0, n.c, m));
      B.sc.brief =
        '汽機車火警：' +
        tacNm(B, 0, o.c) +
        '起火，' +
        ({
          lot: '停車格裡的車一輛挨著一輛，火會沿車列延燒，車道要留給消防車進出。',
          alley: '巷子窄、只有巷口能停大型車，騎樓停滿機車，火會沿機車列燒進兩側民宅。',
        }[B.L.var] || '兩側騎樓店面與路邊停放車輛有延燒風險；路邊停車是一格格分開的，火會沿車列延燒。');
    } else if (sc === 'truck') {
      const cab = rooms.find((n) => n.kind === 'cab'),
        cg = rooms.find((n) => n.kind === 'cargo');
      o = /車頭/.test(t) || R() < 0.5 ? cab : cg;
      const x = cel(0, o.c);
      x.h = 0.5 + R() * 0.15;
      x.s = 0.7;
      cel(0, cg.c).deep = 1;
      R(); // 以前用來抽車流方向；現在固定（TAC_RD_UP），照舊抽一次
      B.traf = { up: TAC_RD_UP };
      B.sc.cargo = /紙箱/.test(t) ? '紙箱' : pk(['紙箱', '塑膠原料', '輪胎']);
      if (B.sc.cargo !== '紙箱') cel(0, cg.c).fk = 1.4;
      B.sc.brief =
        '國道火燒車：聯結車' +
        (o === cab ? '車頭' : '貨斗') +
        '起火（載運' +
        B.sc.cargo +
        '），內側車道有受阻車輛；國道沒有消防栓，用水靠車上水箱與水庫車。貨物深層悶燒，要殘火處理翻開。';
    } else {
      const cab = rooms.find((n) => n.kind === 'cab'),
        tk = rooms.find((n) => n.kind === 'tankr');
      o = tk;
      const chem = /化學|白煙|菱形|溶劑|刺鼻/.test(t),
        lpg = !chem && (/液化|LPG|瓦斯槽/.test(t) || R() < 0.35);
      if (lpg) {
        B.chem = {
          n: '液化石油氣（LPG）',
          zone: '可燃氣體',
          ppeN: '消防衣＋空氣呼吸器，禁止火源',
          lv: 1,
          fl: 1,
          lelk: 160,
          util: 1,
          plug: '已關閉槽車緊急遮斷閥，LPG 停止外洩。',
        };
        B.chemK = 1;
        const fire = R() < 0.5;
        if (fire) {
          const x = cel(0, tk.c);
          x.h = 0.5;
          x.s = 0.5;
        }
        B.bv = { c: tk.c, f: 0, p: fire ? 0.15 : 0.05, k: 1, n: 'LPG 槽體', r: 2.6, big: 1 };
      } else if (chem) {
        B.chem = Object.assign({}, pk(TAC_CHEM.filter((c) => !c.h2s && tacCP(c).ph !== 's')));
        B.chemK = 0;
      } else {
        B.chem = Object.assign({}, TAC_FUEL);
        B.chemK = 1;
        cel(0, tk.c).fuel = 1;
      }
      B.leak = { f: 0, c: tk.c, on: 1 };
      if (!chem && !lpg && R() < 0.3) {
        const x = cel(0, tk.c);
        x.h = 0.45;
        x.s = 0.6;
      }
      put(0, cab.c, 1, 0.75 + R() * 0.15, 1);
      seed(40);
      B.sc.brief = lpg
        ? 'LPG 槽車翻覆：液化石油氣自閥件外洩' +
          (B.bv.p > 0.2 ? '並已起火，火焰燒烤槽體' : '') +
          '，駕駛受困車頭。槽體受熱會升壓、安全閥起跳，冷卻不足會發生 BLEVE（火球）：至少兩線以上大量射水冷卻槽體，壓力過高就全員撤離。'
        : chem
          ? '化槽車翻覆：槽體破損洩漏不明化學品，駕駛受困車頭。先劃設危害區、化物辨識，著適當防護再救人止漏。'
          : '油罐車翻覆：汽油外洩形成油池，駕駛受困車頭。油池遇火源會引燃：以泡沫覆蓋（泡沫車、CAFS 車對油池防護射水），再關閉緊急遮斷止漏。';
    }
    B.of = 0;
    B.oc = o.c;
    return true;
  }
  if (sc === 'gas') {
    const ks = rooms.filter((n) => n.u !== undefined && n.kind === 'kitchen'),
      o = ks.length ? pk(ks) : pk(rooms),
      f = B.of;
    B.oc = o.c;
    const lpg = /桶裝/.test(t);
    B.chem = Object.assign({}, TAC_SCCHEM[lpg ? 'lpg' : 'gas']);
    B.chemK = 1;
    B.leak = { f, c: o.c, on: 1 };
    // 外洩戶沒人在、戶門上鎖關著
    const en = o.u !== undefined ? N.find((n) => n.u === o.u && n.uent) : o;
    if (en)
      for (const m of en.nb)
        if (N[m].ty !== 'room') {
          B.lk.add(tacDK(B, f, en.c, m));
          B.cd.add(tacDK(B, f, en.c, m));
        }
    // 同層與上一層還沒撤離的住戶
    const oth = rooms.filter((n) => n.u !== o.u && n.kind !== 'bath');
    for (let i = 0, n = tacRint(0, 2); i < n && oth.length; i++) {
      const ff = Math.min(B.F - 1, f + tacRint(0, 1));
      put(ff, pk(oth).c, 1, 0.9, 0);
    }
    seed(150);
    B.sc.brief =
      '瓦斯外洩：' +
      tacNm(B, f, o.c) +
      '（' +
      B.chem.n +
      '）外洩，該戶無人、戶門上鎖。可燃氣體濃度達爆炸範圍時，任何火花都可能引發氣爆：禁止破壞器材與開關電器，改用門控進入，先關斷氣源、開窗通風，並疏散住戶。';
    return true;
  }
  if (sc === 'co') {
    const f = B.of,
      bt = rooms.filter((n) => tacK(B, f, n.c) === 'bath'),
      o = bt.length ? pk(bt) : rooms.find((n) => tacK(B, f, n.c) === 'kitchen') || pk(rooms);
    B.oc = o.c;
    B.chem = Object.assign({}, TAC_SCCHEM.co);
    B.chemK = 1;
    B.leak = { f, c: o.c, on: 1 };
    const bd = [];
    for (let ff = f; ff < Math.min(B.F, f + 2); ff++)
      for (const n of rooms) if (/bed|living/.test(tacK(B, ff, n.c))) bd.push([ff, n.c]);
    for (let i = 0, n = tacRint(2, 3); i < n && bd.length; i++) {
      const p = bd.splice(Math.floor(R() * bd.length), 1)[0];
      put(p[0], p[1], 1, 0.8 + R() * 0.12, 0);
    }
    seed(180);
    B.sc.brief =
      '一氧化碳中毒：' +
      tacNm(B, f, o.c) +
      '熱水器燃燒不完全，屋內一氧化碳濃度高，有人意識不清。全程著空氣呼吸器（C 級濾毒罐擋不住 CO），搜救、關閉熱水器、開窗通風。';
    return true;
  }
  if (sc === 'pit') {
    road();
    const hole = rooms.find((n) => n.hole),
      pipes = rooms.filter((n) => n.pipe).sort((a, b) => tacGd(B, hole.c, b.c) - tacGd(B, hole.c, a.c));
    B.oc = hole.c;
    B.of = 0;
    B.chem = Object.assign({}, TAC_SCCHEM.h2s);
    B.chemK = 1;
    B.leak = { f: 0, c: pipes[0].c, on: 1, np: 1 };
    for (const n of pipes.concat([hole])) {
      const x = cel(0, n.c);
      x.v = 0;
      x.fu = 0;
    }
    const two = /兩個|第二個/.test(t) || R() < 0.3,
      pitN = two ? 2 : 1;
    put(0, pipes[0].c, 1, 0.75, 1);
    if (two) put(0, (pipes[1] || pipes[0]).c, 1, 0.8, 1);
    seed(200, 1);
    for (const x of B.cells) {
      const n = N[x.c];
      if (!n.pipe && !n.hole) x.cz = 0;
    }
    B.sc.brief =
      (inc.k === 'sewer' ? '下水道硫化氫' : '侷限空間救援') +
      '：人孔下方管道有 ' +
      pitN +
      ' 名作業人員倒地，管道內缺氧並有硫化氫。依侷限空間程序：先對人孔氣體偵測、往人孔送風（正壓排煙），再由救助組著空氣呼吸器進入救援；不可貿然下去救人。';
    return true;
  }
  if (sc === 'pool') {
    const sm = rooms.filter((n) => n.small),
      o = sm.length ? pk(sm) : rooms[rooms.length - 1];
    B.oc = o.c;
    B.of = 0;
    for (let f = 0; f < B.F; f++) {
      const x = cel(f, o.c);
      x.k = 'mech';
      x.fk = TAC_RK.mech.fk;
    }
    B.chem = Object.assign(
      {},
      TAC_CHEM.find((c) => c.n === '氯氣'),
      { tox: 1.3, vap: 1 },
    );
    B.chemK = 0;
    B.leak = { f: 0, c: o.c, on: 1 };
    for (const m of o.nb) B.cd.add(tacDK(B, 0, o.c, m)); // 機房門關著：氯氣從門縫慢慢漏到泳池區
    const pr = rooms.filter((n) => n !== o && tacK(B, 0, n.c) === 'pool');
    for (let i = 0, n = tacRint(4, 7); i < n; i++) put(0, pk(pr.length ? pr : rooms).c, 1, 0.75 + R() * 0.2, 0);
    seed(120);
    B.sc.brief =
      '游泳池氯氣外洩：' +
      tacNm(B, 0, o.c) +
      '加氯設備洩漏，泳池區多人咳嗽、倒地。先化物辨識、劃設熱區（氯氣需 A 級），開窗通風降低濃度；救人的小組要著足夠的防護，受污染人員須除污。';
    return true;
  }
  return false;
}
