// 特殊構造場景的每幀更新、拒絕、AI、民眾與繪製（版面與初始化見 tac-struct.js）
'use strict';

// 每幀：船體熱傳導、二次崩塌、危險品貨櫃、電梯內不適
function tacStructStep(inc, B, dt) {
  const sc = B.sc.k;
  if (sc === 'ship')
    for (const x of B.cells) {
      if (x.f >= B.F - 1 || x.h < 0.5) continue;
      const y = B.cells[(x.f + 1) * B.W + x.c];
      if (y && y.fu > 0 && y.ty === 'room') y.h = Math.min(1, Math.max(y.h, 0.01) + dt * 0.004 * (x.h - 0.5));
    }
  if (sc === 'lift' && B.lift) {
    const x = tacCel(B, B.lift.f, B.lift.c);
    if (x.vic > 0) x.vh -= dt * 0.0004;
  }
  if (sc === 'odor' && B.chk) {
    const x = tacCel(B, B.chk.f, B.chk.c);
    if (x && x.sl >= 1) {
      if (!x.doa) {
        x.doa = 1;
        if (inc.pol === POL_ST.none) callPol(inc);
        radio(
          inc,
          '現場',
          tacNm(B, B.chk.f, B.chk.c) +
            '確認住戶已明顯死亡，依規定不予急救，維持現場原狀' +
            (inc.pol === POL_ST.here ? '，已交由警方封鎖保全與相驗。' : '，等候警方到場封鎖保全。'),
        );
      }
      B.chk.pol = inc.pol >= POL_ST.here ? 1 : 0;
    }
  }
  B.sc2T = (B.sc2T || 0) - dt;
  if (B.sc2T > 0) return;
  B.sc2T = 1;
  if (sc === 'collapse' || sc === 'crane' || sc === 'sink')
    for (const q of B.sq) {
      if (!tacIn(q) || q.down || q.ty === 'robot') continue;
      const x = tacCel(B, q.f, q.c);
      if (x.rub && !x.shore && rng() < 0.004) {
        const hm = tacHelmetDmgMult(q);
        q.hp -= 0.35 * hm;
        radio(
          inc,
          '安全官',
          tacNm(B, q.f, q.c) +
            '二次崩塌，' +
            q.cs +
            ' 遭落下物擊中' +
            (hm < 1 ? '（頭盔緩衝部分衝擊）' : '') +
            '！先架設支撐再進入。',
        );
        tacEvt(inc, B, 'danger', '二次崩塌（' + q.cs + '）', 1, [q.f, q.c]);
        if (x.vic) x.vh -= 0.1;
        if (q.hp < 0.3) tacDown(inc, B, q, '二次崩塌');
      }
    }
  if (B.dg && !B.dg.on) {
    const x = tacCel(B, 0, B.dg.c);
    if (x.h > 0.35) {
      B.dg.on = 1;
      B.chem = Object.assign({}, B.dg.chem);
      B.chemK = 0;
      B.leak = { f: 0, c: B.dg.c, on: 1 };
      radio(inc, '安全官', tacNm(B, 0, B.dg.c) + '是危險品貨櫃，受熱破裂洩漏不明化學品！劃設危害區、化物辨識。');
      tacEvt(inc, B, 'danger', '危險品貨櫃洩漏', 1);
    }
  }
}
// 拒絕命令：機艙 CO₂ 放射後、電梯未斷電
function tacStructRefuse(B, q, k, f, c, rt) {
  const sc = B.sc.k;
  if (
    sc === 'ship' &&
    B.sys &&
    B.sys.co2 &&
    B.sys.co2.on &&
    S.t - B.sys.co2.t0 < 120 &&
    k !== 'exit' &&
    rt.some((p) => p[0] < B.bf)
  )
    return '拒絕：機艙剛放射 CO₂，要等溫度下降、量測含氧後才能進入（約 2 分鐘）';
  if (
    sc === 'lift' &&
    B.lift &&
    B.leak &&
    B.leak.on &&
    k !== 'exit' &&
    (rt.some((p) => p[0] === B.lift.f && p[1] === B.lift.c) ||
      ((k === 'force' || k === 'dctrl') && f === B.lift.f && B.L.N[c].nb.includes(B.lift.c)))
  )
    return '拒絕：電梯還沒斷電，強行開門可能被夾或墜落，先到頂樓機房切斷電源（止漏）';
  return '';
}
// 能力：支撐
function tacShoreCan(B, q, f, c) {
  if (q.ty !== 'resc' && !q.usar) return '架設支撐需要救助組或特搜的支撐器材';
  if (!tacCel(B, f, c).rub) return '只有瓦礫空間需要架設支撐';
  return '';
}
// 戰術 AI：倒塌先支撐再搜救
function tacStructAI(inc, B, free, take) {
  if (B.sc.k === 'collapse' || B.sc.k === 'dust') {
    const tg = B.cells.filter(
      (x) =>
        x.rub &&
        !x.shore &&
        (x.vic > 0 || x.rep) &&
        !B.sq.some((q) => q.task === 'shore' && q.tf === x.f && q.tc === x.c),
    )[0];
    const r = tg && free.find((q) => (q.ty === 'resc' || q.usar) && q.air > 0.6);
    if (r && tacOrder(inc, r, 'shore', tg.f, tg.c, 1)) {
      take(r);
      radio(inc, r.cs, '前往' + tacNm(B, tg.f, tg.c) + '架設支撐。');
    }
  }
}
// 現場民眾（回傳 undefined 表示交給一般情境處理）
function tacStructCiv(inc, B, k) {
  const sc = B.sc.k,
    vr = B.cells.filter((x) => x.vic > 0),
    nm = (x) => tacNm(B, x.f, x.c);
  if (!['tunnel', 'cargo', 'ship', 'collapse', 'forced', 'odor', 'lift'].includes(sc)) return undefined;
  if (k === 'open')
    return sc === 'tunnel'
      ? ['前面有車在燒，煙一下子就整個灌過來，我們倒車出來的。', '後面還有車卡在裡面，有些人跑進避難通道了。']
      : sc === 'cargo'
        ? ['那個櫃子門縫一直冒黑煙，櫃門很燙，我們不敢開。', '旁邊的櫃子裝什麼不知道，要問船公司。']
        : sc === 'ship'
          ? [
              '機艙先冒煙，接著就整個黑掉了，我們從舷梯跑上岸。',
              B.vtot ? '還有人在下面艙間，沒有出來！' : '人應該都上岸了。',
            ]
          : sc === 'collapse'
            ? [
                '整面牆一下子垮下來，灰塵很大。',
                B.vtot ? '裡面有人在喊救命，聲音從瓦礫下面傳出來！' : '不確定裡面有沒有人。',
              ]
            : sc === 'forced'
              ? ['我爸一個人住，兩天都聯絡不上，門反鎖。', '從門縫看燈是開著的，叫他都沒回應。']
              : sc === 'odor'
                ? ['這幾天走廊味道越來越重，那戶都沒人出來。', '敲門都沒有回應，管理員也聯絡不到家屬。']
                : ['電梯卡在樓層中間，裡面的人按對講機沒人接。', '他們說裡面有點悶。'];
  if (k === 'who') {
    for (const x of vr) if (rng() < 0.85) x.rep = 1;
    const r = vr.filter((x) => x.rep);
    return r.length
      ? '還有人在' + [...new Set(r.map(nm))].join('、') + '！'
      : sc === 'odor'
        ? '那戶是獨居的伯伯。'
        : '其他人應該都出來了。';
  }
  if (k === 'fire')
    return sc === 'tunnel' || sc === 'cargo' || sc === 'ship'
      ? '是從' + tacNm(B, B.of, B.oc) + '開始燒的。'
      : sc === 'lift'
        ? '電梯停在' + tacFlr(B, B.lift.f) + '附近，機房在頂樓。'
        : '就是那戶，' + tacNm(B, B.of, B.oc) + '。';
  if (k === 'gas')
    return sc === 'ship'
      ? '機艙裡有柴油櫃跟潤滑油。'
      : sc === 'cargo'
        ? B.dg
          ? '附近好像有貼危險品標示的櫃子。'
          : '應該都是一般貨。'
        : sc === 'tunnel'
          ? '燒的那台車我不知道載什麼。'
          : '應該沒有。';
  if (k === 'lock')
    return sc === 'forced' || sc === 'odor'
      ? '門反鎖，沒有備用鑰匙。'
      : sc === 'cargo'
        ? '櫃門有封條，要剪開。'
        : sc === 'lift'
          ? '電梯鑰匙在管理室。'
          : '沒有門鎖的問題。';
  if (k === 'layout')
    return sc === 'tunnel'
      ? '隧道上面有避難坑道，中間有連絡通道。'
      : sc === 'ship'
        ? '機艙在最下面，往上是船員艙間，只有碼頭這邊的舷梯可以上下。'
        : B.out
          ? '場內道路都可以進來。'
          : '這棟' + (B.F - B.bf) + '層，樓梯在旁邊。';
  return '';
}
const tacStructDone = (B) =>
  ({
    tunnel: '隧道內火勢撲滅、受困民眾都已救出',
    cargo: '貨櫃火勢撲滅、殘火處理完成',
    ship: '機艙火勢撲滅、殘火處理完成',
    collapse: '瓦礫中受困者都已救出',
    forced: '已破門救出住戶送醫',
    odor: '已破門進入，住戶已明顯死亡，現場保留交警方處理',
    lift: '已斷電開門，受困民眾全部救出',
  })[B.sc.k];
// 繪製：貨櫃、避難連絡通道
function tacStructDraw(g, G, B, n, x, r, k, dark) {
  const t = G.t;
  if (k === 'cont') {
    const col = dark ? '#1e1c19' : ['#9a4a3a', '#3a6a9a', '#4a7a4a', '#a08a3a'][n.c % 4];
    g.fillStyle = col;
    g.fillRect(r[0] + 3, r[1] + 4, r[2] - 6, r[3] - 8);
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      g.beginPath();
      g.moveTo(r[0] + 3 + ((r[2] - 6) * i) / 6, r[1] + 4);
      g.lineTo(r[0] + 3 + ((r[2] - 6) * i) / 6, r[1] + r[3] - 4);
      g.stroke();
    }
    if (B.dg && B.dg.c === n.c) {
      g.save();
      g.translate(r[0] + r[2] / 2, r[1] + r[3] / 2);
      g.rotate(Math.PI / 4);
      g.fillStyle = '#e9a13b';
      g.fillRect(-t * 0.07, -t * 0.07, t * 0.14, t * 0.14);
      g.restore();
    }
  } else if (k === 'bus')
    tacLongVeh(g, B, n, r, 12, '#d8a83a', dark, (x, y, l, w) => {
      g.fillStyle = 'rgba(20,24,30,.6)';
      g.fillRect(x + l - 8, y + w * 0.1, 5, w * 0.8);
      g.fillStyle = 'rgba(255,255,255,.18)';
      g.fillRect(x + 6, y + w * 0.15, l - 18, w * 0.7);
    });
  else if (k === 'cfs') {
    g.fillStyle = dark ? '#1e1c19' : '#3a3e44';
    g.fillRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6);
    g.strokeStyle = 'rgba(255,255,255,.08)';
    g.lineWidth = 1;
    for (let q = r[0] + 6; q < r[0] + r[2] - 4; q += 5) {
      g.beginPath();
      g.moveTo(q, r[1] + 4);
      g.lineTo(q, r[1] + r[3] - 4);
      g.stroke();
    }
    g.strokeStyle = '#8a857a';
    g.lineWidth = 2;
    g.strokeRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6);
  } else if (k === 'xp') {
    g.fillStyle = '#22332a';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.strokeStyle = 'rgba(226,86,79,.8)';
    g.lineWidth = 3;
    g.setLineDash([7, 4]);
    g.strokeRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4);
    g.setLineDash([]);
    g.fillStyle = '#5dcaa5';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('逃生通道', r[0] + r[2] / 2, r[1] + r[3] * 0.42);
    g.fillStyle = '#ff8a7a';
    g.font = '9px ' + FONT;
    g.fillText('防火區劃', r[0] + r[2] / 2, r[1] + r[3] * 0.72);
  }
  if (n.ty === 'hall' && n.safe) {
    g.fillStyle = 'rgba(93,202,165,.08)';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.fillStyle = 'rgba(93,202,165,.6)';
    g.font = '10px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(n.twin ? '對向隧道（避難）' : '避難坑道', r[0] + 4, r[1] + 3);
  }
  if (n.ty === 'hall' && n.tube && !n.portal) {
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(r[0], r[1], r[2], r[3]);
  }
}

// 格局後處理（所有建物）：天井、露天作業區不燃、不需搜索、露天；透天與住商混合 1F 騎樓店面打通與捲門配置
function tacLayPost(inc, B) {
  const L = B.L;
  for (const x of B.cells)
    if (L.N[x.c].court) {
      x.fu = 0;
      x.v = L.N[x.c].ev ? 0 : 1; // 電梯井道不通外氣
      x.srch = 1;
      x.sl = 2;
      x.fk = 0;
    }
  if (B.out || B.sc) return;
  const roads = TAC_SIDES.filter((s) => B.sd && B.sd[s] && B.sd[s].road).sort(
    (a, b) => B.sd[b].road - B.sd[a].road || (a === B.arr ? -1 : 1),
  );
  if (!roads.length) return;
  const isHouse = inc.k === 'mfire' && (L.hv === 'wide' || rng() < 0.62);
  const isMixed =
    B.F - B.bf >= 3 &&
    B.T &&
    (B.T.unit || TAC_UNIT[inc.k]) &&
    !(B.T && B.T.blast) &&
    inc.k !== 'skyscraper' &&
    rng() < 0.6;
  if (!isHouse && !isMixed) return;
  // 挑選最寬臨路側作為騎樓店面立面（優先有前廳／店面房間的那側）
  const pickS =
    roads.find((s) =>
      L.N.some(
        (n) =>
          n.ty === 'room' &&
          !n.court &&
          n.kind !== 'bath' &&
          n.edge.includes(s) &&
          (isHouse ? n.kind === 'living' || n.kind === 'shop' : tacCel(B, B.bf, n.c).k === 'shop' || n.uent),
      ),
    ) || roads[0];
  const front = L.N.filter((n) => n.ty === 'room' && !n.court && n.kind !== 'bath' && n.edge.includes(pickS));
  if (!front.length) return;
  L.arcade = pickS;
  if (isHouse)
    L.nm =
      L.hv === 'deep'
        ? '騎樓街屋'
        : L.hv === 'wide'
          ? '寬面騎樓店住'
          : L.hv === 'studio_house'
            ? '騎樓套房透天'
            : '騎樓透天';
  const shopSet = new Set();
  for (const n of front) {
    const x = tacCel(B, B.bf, n.c);
    if (isHouse || x.k === 'shop' || n.uent || !n.small) {
      x.k = 'shop';
      x.fk = TAC_RK.shop.fk;
      shopSet.add(n.c);
      if (!B.ents.some((e) => e.c === n.c && e.side === pickS && tacEF(B, e) === B.bf))
        B.ents.push({ side: pickS, c: n.c, shop: 1, lock: rng() < 0.75 ? 1 : 0, pt: tacEntPt(L, n, pickS) });
    }
  }
  // 1F 相鄰店面區打通成開放式營業空間（無隔牆、無門洞門楣；2F 以上維持原隔間牆）
  const open1 = (a, b) => {
    L.op1 = L.op1 || new Set();
    L.op1.add(Math.min(a.c, b.c) * 1000 + Math.max(a.c, b.c));
    if (!a.nb1) a.nb1 = a.nb.slice();
    if (!b.nb1) b.nb1 = b.nb.slice();
    if (!a.nb1.includes(b.c)) a.nb1.push(b.c);
    if (!b.nb1.includes(a.c)) b.nb1.push(a.c);
    B.cd.delete(tacDK(B, B.bf, a.c, b.c));
    B.lk.delete(tacDK(B, B.bf, a.c, b.c));
  };
  for (const c of shopSet) {
    const a = L.N[c];
    for (const o of a.wl.concat(a.nb)) {
      if (o <= c || !shopSet.has(o)) continue;
      open1(a, L.N[o]);
    }
  }
}

registerTacScenario({
  id: 'struct',
  priority: 20,
  lay: tacStructLay,
  init: tacStructInit,
  step: tacStructStep,
  refuse: tacStructRefuse,
  ai: tacStructAI,
  civ: tacStructCiv,
  done: tacStructDone,
  draw: tacStructDraw,
});
