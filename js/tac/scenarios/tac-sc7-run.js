// 擴充成熟機制場景的能力、拒絕、下令、執行、SOP／AI、面板與繪製
// 由 tac-sc7.js 拆出：載入順序緊接在 tac-sc7.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// ===== 能力／拒絕／下令／執行 =====
function tacSc7Can(B, q, k, f, c) {
  if (k === 'drain') {
    if (!B.water || B.water.mode !== 'flood') return '此現場非積水抽水勤務';
    if (q.ty !== 'pump') return '需要幫浦車／水庫車或移動式幫浦執行抽水排水';
    if (tacIn(q)) return '人員在積水區內，請先撤至道路側架設抽水幫浦';
    return '';
  }
  if (k === 'ident' && B.eod) {
    if (B.eod.found) return '可疑包裹已完成偵檢，防爆小組處理中';
    if (q.ty !== 'hazmat' && !q.epa && q.ty !== 'robot')
      return '爆裂物偵檢需由消防機器人（履）、化災組（51）或毒化災應變隊執行';
    if (f !== undefined && f >= 0 && c !== B.eod.c) return '請點選可疑包裹所在位置（' + tacNm(B, 0, B.eod.c) + '）';
    return '';
  }
  if (k === 'zone' && B.eod) {
    if (B.zone) return '現場管制區已劃設完成';
    if (q.ty === 'robot' || q.ty === 'ladder' || q.ty === 'boat') return '此組無法劃設管制區';
    if (tacIn(q)) return '人員在現場內，請於外圍劃設管制區';
    return '';
  }
  if (k === 'locate' && B.sar) {
    if (q.ty === 'robot' || q.ty === 'ladder' || q.ty === 'boat') return '此組無法執行生命探測';
    if (f === undefined || f < 0) return '請點選欲探測的山林區域';
    const x = tacCel(B, f, c);
    if (x.loc) return '此區已探測過';
    if (q.ty !== 'resc' && !q.usar) return '生命探測需要救助組（探測器材）或特搜（搜救犬）';
    return '';
  }
  return null;
}

function tacSc7Refuse(B, q, k, f, c, rt) {
  if (B.eod && !B.eod.disarmed && k !== 'exit' && k !== 'ident' && k !== 'clear' && k !== 'zone' && q.ty !== 'robot') {
    if (c === B.eod.c || rt.some((p) => p[1] === B.eod.c))
      return '拒絕：可疑爆裂物尚未由防爆小組拆解排除，人員不可貿然靠近（請先派機器人或化災組偵檢並淨空人潮）';
  }
  if (B.bess && B.pwOn && k === 'attack' && B.L.N[c] && B.L.N[c].kind === 'bess' && q.ty !== 'robot') {
    return '拒絕：儲能貨櫃高壓電尚未切斷，近距離射水有感電危險；請先通知電力公司斷電（側欄）或派消防機器人／車頂砲塔遠距降溫';
  }
  return '';
}

function tacSc7Order(inc, B, q, k, f, c, quiet) {
  if (k === 'drain') {
    q.prev = null;
    q.wk = 0;
    q.task = 'drain';
    q.tf = -1;
    q.tc = 0;
    q.ent = null;
    const dm = tacFloodDrainMult(inc, q);
    if (!quiet)
      radio(
        inc,
        q.cs,
        '收到，於道路側架設' +
          (dm >= 1.3
            ? '高流量電動抽水幫浦（效率 ×' + dm.toFixed(2) + '）'
            : dm > 1.05
              ? '車載抽水幫浦（效率 ×' + dm.toFixed(2) + '）'
              : '抽水幫浦') +
          '對積水地下道執行抽水排水！',
      );
    return true;
  }
  if (k === 'zone' && B.eod) {
    q.prev = null;
    q.wk = 0;
    q.task = 'zone';
    q.tf = -1;
    q.tc = 0;
    q.ent = null;
    if (!quiet) radio(inc, q.cs, '收到，建立爆裂物安全警戒線與人員管制區。');
    return true;
  }
  return null;
}

// 地下道抽水倍率：採用本組車輛抽水幫浦（subpump）與在場 61 水庫車抽水幫浦（subpump61）之最佳供水倍率；61 同場支援並聯再額外加成
function tacFloodDrainMult(inc, q) {
  let m = q && q.vcfg && q.vcfg.supplyMult ? q.vcfg.supplyMult : 1;
  let tank61 = 1;
  for (const u of onScene(inc)) {
    if (u.st !== 'work' || !u.vstats) continue;
    const sm = u.vstats.supplyMult || 1;
    if (u.code === '61' && sm > tank61) tank61 = sm;
    if (sm > m) m = sm;
  }
  // 61 水庫車在場並聯移動式抽水幫浦額外 +12% 排量；豪雨／颱風特殊日改裝高流量抽水幫浦發揮額外優勢
  if (tank61 > 1) m *= 1.12;
  if (m > 1.05 && S.sday && S.sday.cur && (S.sday.cur.k === 'rain' || S.sday.cur.k === 'typhoon')) m *= 1.1;
  return +m.toFixed(2);
}

function tacSc7Task(inc, B, q, k, cl, dt) {
  // 抽水排水（屋外）
  if (k === 'drain') {
    if (!B.water || B.water.mode !== 'flood') {
      q.task = 'idle';
      return true;
    }
    if (B.pwOn) {
      if (!(q._pwWarn > S.t)) {
        q._pwWarn = S.t + 18;
        radio(inc, q.cs, '積水地下道配電箱仍帶電，抽水作業暫緩，等待電力公司斷電（側欄）！');
      }
      return true;
    }
    const supM = tacFloodDrainMult(inc, q);
    const prev = B.water.floodLv;
    B.water.floodLv = Math.max(0, B.water.floodLv - dt * 0.018 * supM);
    if (prev > 0.25 && B.water.floodLv <= 0.25) {
      radio(inc, q.cs, '地下道積水已抽降至安全深度，人員可直接涉水進入車道搶救受困車輛！');
      tacEvt(inc, B, 'milestone', '積水抽降至安全水位');
    }
    if (B.water.floodLv <= 0.02) {
      B.water.floodLv = 0;
      q.task = 'idle';
      radio(inc, q.cs, '積水已全數抽排完畢，停止抽水作業。');
    }
    return true;
  }
  // 爆裂物偵檢（ident on B.eod）
  if (k === 'ident' && B.eod) {
    const E = B.eod;
    if (E.found) {
      q.task = 'idle';
      return true;
    }
    if (q.c !== E.c) {
      q.tf = 0;
      q.tc = E.c;
      return true;
    }
    const need = q.ty === 'robot' && q.vcfg && q.vcfg.roboSens ? 3 : q.epa ? 5 : 9;
    q.wk += dt;
    if (q.wk >= need) {
      q.wk = 0;
      E.found = 1;
      q.task = 'idle';
      const tool =
        q.ty === 'robot' ? '消防機器人遠距影像與感測器' : q.epa ? '毒化隊光譜與爆裂物偵檢器' : '化災組偵檢儀';
      radio(inc, q.cs, tool + '偵檢完成：確認為疑似土製爆裂物（無毒氣洩漏），已回報刑事局防爆小組進場拆解！');
      tacEvt(inc, B, 'milestone', '爆裂物偵檢完成・防爆小組接手');
      if (q.ty !== 'robot') {
        q.task = 'exit';
        q.tf = -1;
        q.tc = 0;
      }
    }
    return true;
  }
  // 山區生命探測（locate on B.sar）
  if (k === 'locate' && B.sar) {
    q.wk += dt * (q.vcfg ? q.vcfg.srchMult || 1 : 1);
    if (q.wk >= (q.usar ? 8 : 16)) {
      q.wk = 0;
      cl.loc = 1;
      q.task = 'idle';
      let found = 0;
      for (const cc of [cl.c].concat(B.L.N[cl.c].nb)) {
        const y = tacCel(B, 0, cc);
        if (y && y.hid > 0) {
          y.vic += y.hid;
          found += y.hid;
          y.hid = 0;
          y.rep = 1;
          y.srch = 1;
          y.sl = Math.max(y.sl || 0, 1);
        }
      }
      if (found)
        radio(
          inc,
          q.cs,
          (q.usar ? '搜救犬尋獲目標！' : '生命探測與聲響回報：') +
            '於' +
            tacNm(B, 0, cl.c) +
            '周邊發現 ' +
            found +
            ' 名失聯民眾！',
        );
      else radio(inc, q.cs, tacNm(B, 0, cl.c) + '周邊探測無生命訊號，續往鄰區搜索。');
    }
    return true;
  }
  return false;
}

// ===== SOP / AI =====
function tacSc7AI(inc, B, free, take, M) {
  if (B.water && B.water.mode === 'flood') {
    if (B.pwOn && !inc.pow && typeof tacPowReq === 'function') {
      tacPowReq(inc, B, 1);
    }
    if (B.water.floodLv > 0.05 && !B.sq.some((q) => q.task === 'drain')) {
      const p = free.find((q) => q.ty === 'pump' && !tacIn(q));
      if (p && tacOrder(inc, p, 'drain', -1, 0, 1)) take(p);
    }
    if (B.water.floodLv <= 0.25) {
      for (const x of B.cells)
        if (x.vic > 0) {
          if (x.pin > 0 && !B.sq.some((q) => q.task === 'extr' && q.tc === x.c)) {
            const r = free.find((q) => q.ty === 'resc' || q.usar || q.ty === 'pump');
            if (r && tacOrder(inc, r, 'extr', 0, x.c, 1)) take(r);
          } else if (!x.pin && !B.sq.some((q) => q.task === 'search' && q.tc === x.c)) {
            const r = free.find((q) => q.ty !== 'boat' && q.ty !== 'robot' && q.ty !== 'ladder');
            if (r && tacOrder(inc, r, 'search', 0, x.c, 1)) take(r);
          }
        }
    }
    return;
  }
  if (B.eod) {
    const E = B.eod;
    if (!B.zone && !B.sq.some((q) => q.task === 'zone')) {
      const r = free.find((q) => !tacIn(q) && q.ty !== 'robot' && q.ty !== 'ladder');
      if (r && tacOrder(inc, r, 'zone', -1, 0, 1)) take(r);
    }
    for (const x of B.cells)
      if ((x.crowd || 0) > 0.3 && !B.sq.some((q) => q.task === 'clear' && q.tc === x.c)) {
        const r = free.find((q) => q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'hazmat');
        if (r && tacOrder(inc, r, 'clear', 0, x.c, 1)) take(r);
      }
    // 現場沒有機器人／化災組／毒化隊：請求化災車（含機器人）並通報毒化災應變隊，避免停在「等待專業小組」
    if (
      !E.found &&
      !B.reqEod &&
      !B.sq.some((q) => !q.gone && (q.ty === 'robot' || q.ty === 'hazmat' || q.epa)) &&
      !S.units.some((u) => u.inc === inc.id && u.st === 'go' && (u.code === '51' || u.code === '機'))
    ) {
      B.reqEod = 1;
      tacReinf(inc, B, 'hazmat');
      if (!inc.epa && typeof epaCall === 'function') epaCall(inc, 1);
    }
    if (!E.found && !B.sq.some((q) => q.task === 'ident')) {
      const r = free.find((q) => q.ty === 'robot') || free.find((q) => q.ty === 'hazmat' || q.epa);
      if (r && tacOrder(inc, r, 'ident', 0, E.c, 1)) take(r);
    }
    return;
  }
  if (B.sar) {
    for (const x of B.cells) {
      if (x.ledge && x.vic > 0 && !B.sq.some((q) => q.task === 'rope' && q.rT && q.rT.c === x.c)) {
        const r = free.find((q) => q.ty === 'resc' || q.usar);
        if (r && tacOrder(inc, r, 'rope', 0, x.c, 1)) {
          take(r);
          continue;
        }
      }
      if (x.hypo && x.vic > 0 && x.vh < 0.68 && !B.sq.some((q) => q.task === 'care' && q.tc === x.c)) {
        const r = free.find((q) => q.ty === 'med') || free.find((q) => q.ty === 'pump' || q.ty === 'resc');
        if (r && tacOrder(inc, r, 'care', 0, x.c, 1)) {
          take(r);
          continue;
        }
      }
    }
    const uns = B.cells.filter(
      (x) =>
        x.ty === 'room' && x.sl < 1 && !B.sq.some((q) => (q.task === 'search' || q.task === 'locate') && q.tc === x.c),
    );
    for (const x of uns) {
      const r = free.find((q) => q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat');
      if (!r) break;
      if (tacOrder(inc, r, 'search', 0, x.c, 1)) take(r);
    }
    // 初搜完仍有失聯者（hid）：救助組／特搜做生命探測，其餘各組次級搜索（初搜找不到藏在密林深谷的人）
    if (!uns.length && B.cells.some((x) => x.hid > 0)) {
      const busy = (x) => B.sq.some((q) => (q.task === 'search2' || q.task === 'locate') && q.tc === x.c);
      const tgt = B.cells.filter((x) => x.ty === 'room' && !busy(x)).sort((a, b) => (b.rep ? 1 : 0) - (a.rep ? 1 : 0));
      for (const x of tgt) {
        if (!x.loc) {
          const r = free.find((q) => q.usar) || free.find((q) => q.ty === 'resc');
          if (r && tacOrder(inc, r, 'locate', 0, x.c, 1)) {
            take(r);
            continue;
          }
        }
        if (x.sl < 2) {
          const r = free.find((q) => q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat' && q.ty !== 'ems');
          if (r && tacOrder(inc, r, 'search2', 0, x.c, 1)) take(r);
        }
      }
    }
    return;
  }
  if (B.bess && B.pwOn && !inc.pow && typeof tacPowReq === 'function') tacPowReq(inc, B, 1);
}

// ===== 結案條件、進度、提示、民眾問答 =====
function tacSc7ReadyDone(B) {
  if (B.eod && !B.eod.disarmed) return false;
  if (B.water && B.water.mode === 'flood' && B.water.floodLv > 0.25) return false;
  return true;
}

function tacSc7Prog(B) {
  if (B.eod) {
    const z = B.zone ? 0.2 : 0,
      cl = B.cells.some((x) => (x.crowd || 0) > 0.3) ? 0 : 0.2,
      fd = B.eod.found ? 0.25 : 0,
      ds = (B.eod.disarm || 0) * 0.35;
    return Math.min(0.98, z + cl + fd + ds);
  }
  if (B.water && B.water.mode === 'flood') {
    const dr = 1 - (B.water.floodLv || 0);
    const vp = B.vtot ? Math.min(1, (B.resc + (B.tx || 0) + (B.noTx || 0)) / (B.vtot * 2)) : 1;
    return Math.min(0.98, 0.5 * dr + 0.5 * vp);
  }
  return null;
}

function tacSc7Done(B) {
  if (B.eod) return '可疑爆裂物已由防爆小組安全拆解排除，現場警戒解除';
  if (B.water && B.water.mode === 'flood') return '地下道積水抽排完成，受困車輛與民眾全數安全脫困';
  if (B.sar) return B.sc.done || '山區搜救完成，受困與失聯人員全數尋獲撤出';
  return '';
}

function tacSc7Hints(inc, B, add) {
  if (B.water && B.water.mode === 'flood') {
    if (B.pwOn) add(0, '地下道配電箱帶電中：請先於側欄通知電力公司斷電，方可安全啟動抽水！');
    if (B.water.floodLv > 0.25 && !B.sq.some((q) => q.task === 'drain'))
      add(1, '積水深度 ' + Math.round(B.water.floodLv * 100) + '%，請派幫浦車執行「抽水排水」降低水位。');
    else if (B.water.floodLv <= 0.25 && B.cells.some((x) => x.vic > 0))
      add(2, '積水已降至安全水位，人員可直接進入車道破壞／救出受困駕駛。');
    return;
  }
  if (B.eod) {
    if (!B.zone) add(0, '可疑爆裂物尚未劃設安全警戒區：請派組執行「劃設管制區」。');
    if (B.cells.some((x) => (x.crowd || 0) > 0.3)) add(1, '現場仍有圍觀群眾，請執行「人潮疏導」淨空區域。');
    if (!B.eod.found) add(1, '請派消防機器人（履）或化災組（51）對可疑包裹執行「化物辨識」偵檢。');
    else if (!B.eod.disarmed && !(B.eod.pol >= 2))
      add(0, '爆裂物拆解須由刑事局防爆小組執行：請轉報 110，警方與防爆小組到場前任何人不得接近包裹。');
    else if (!B.eod.disarmed) add(2, '防爆小組拆解作業中（' + Math.round(B.eod.disarm * 100) + '%），請維持封鎖警戒。');
    return;
  }
  if (B.sar) {
    if (B.sar.mode === 'hypo' && B.cells.some((x) => x.hypo && x.vic > 0))
      add(0, '高海拔低溫（' + B.sar.temp + '°C）：失溫患者體溫快速流失，請優先「醫療處置」復溫穩定！');
    if (B.cells.some((x) => x.ledge && x.vic > 0)) add(1, '斷崖處有受困登山客，請派救助組或特搜執行「繩索救援」。');
    if (B.cells.some((x) => x.hid > 0))
      add(2, '尚有未定位失聯者，請分區執行「初期搜索」或「生命探測」（搜救犬／無人機可加速）。');
    return;
  }
  if (B.bess) {
    if (B.pwOn) add(0, '儲能貨櫃高壓電未切斷：請先於側欄通知電力公司斷電，或由機器人／砲塔遠距冷卻！');
    add(2, '鋰電池熱失控易復燃：請以多線持續冷卻降溫並警戒相鄰電池櫃。');
  }
}

function tacSc7Civ(inc, B, k) {
  if (B.eod) {
    if (k === 'open')
      return ['廣場那邊有個沒人認領的紙箱跟提袋，剛剛好像聽到滴答聲！', '大家還在圍觀拍照，拜託趕快把人疏散開來！'];
    if (k === 'who') return '沒有看到有人受傷，但周圍還有很多圍觀民眾沒離開！';
    if (k === 'fire') {
      B.ocKnown = 1;
      return '那個可疑包裹就放在' + tacNm(B, 0, B.eod.c) + '中央！';
    }
    if (k === 'gas') return '沒聞到瓦斯味，主要是怕裡面裝爆裂物！';
    if (k === 'lock') return '開放廣場，四周道路都可以進出。';
    if (k === 'layout') return '四面都是幹道，方便拉警戒線封鎖。';
    return '';
  }
  if (B.sar) {
    const sm = B.sar.mode;
    if (k === 'open')
      return sm === 'hypo'
        ? ['山上突然起霧降溫，我們裝備淋濕了，同伴發抖講不出話！', '他在上面稜線山屋附近，我們不敢亂移動他！']
        : sm === 'search'
          ? ['家人一早來爬這條步道，傍晚還沒下山，手機完全沒訊號！', '最後有人在步道口看過他往林區方向走。']
          : ['同伴踩滑摔到斷崖邊抓著樹根，另外一個人去求救結果在霧裡走散了！', '山區訊號很差，拜託快點派人上來！'];
    if (k === 'who')
      return '估計還有 ' + B.cells.reduce((a, x) => a + (x.vic || 0) + (x.hid || 0), 0) + ' 名待尋／受困人員！';
    if (k === 'fire') {
      B.ocKnown = 1;
      return '最後通報位置在' + tacNm(B, 0, B.oc) + '一帶。';
    }
    if (k === 'gas') return '山林現場沒有毒氣或火災，主要是低溫失溫與地形陡峭。';
    if (k === 'lock') return '北側就是登山口產業道路，大型車不易進入。';
    if (k === 'layout') return '順著步道進去會通往密林、溪溝與稜線斷崖。';
    return '';
  }
  return undefined;
}

// ===== 側欄狀態區塊 & 懸停資訊 =====
function tacSc7HTML(inc, B) {
  if (B.water && B.water.mode === 'flood') {
    const lv = Math.round((B.water.floodLv || 0) * 100);
    const drainQs = B.sq.filter((q) => q.task === 'drain' && !q.down);
    const bestM = drainQs.length
      ? Math.max(...drainQs.map((q) => tacFloodDrainMult(inc, q)))
      : tacFloodDrainMult(inc, null);
    let h =
      '<div class="tac-box" style="border-color:#0284c7"><div class="tac-bh" style="color:#7dd3fc">🌊 積水抽水態勢</div>';
    h +=
      '<div class="sub">地下道積水深度：<b style="color:' +
      (lv > 25 ? '#fbbf24' : '#86efac') +
      '">' +
      lv +
      '%</b>' +
      (lv <= 25 ? '（已達人員可涉水救援深度）' : '（水位過深，須先抽水）') +
      '</div>';
    if (B.pwOn) h += '<div class="sub" style="color:#fca5a5">⚡ 配電箱帶電中（抽水暫停，請通知電力公司斷電）</div>';
    else if (drainQs.length)
      h +=
        '<div class="sub" style="color:#86efac">🌀 抽水幫浦運轉中（' +
        drainQs.length +
        ' 組' +
        (bestM > 1.05 ? ' · 排量 ×' + bestM.toFixed(2) : '') +
        '）</div>';
    h += '</div>';
    return h;
  }
  if (B.eod) {
    const E = B.eod,
      cLeft = B.cells.filter((x) => (x.crowd || 0) > 0.3).length;
    let h =
      '<div class="tac-box" style="border-color:' +
      (E.disarmed ? '#2e7d57' : '#d97706') +
      '"><div class="tac-bh" style="color:' +
      (E.disarmed ? '#86efac' : '#fcd34d') +
      '">💣 爆裂物／防爆查處</div>';
    if (typeof portraitEodHTML === 'function') h += portraitEodHTML(inc, B, { compact: 1 });
    h +=
      '<div class="sub">管制警戒：' +
      (B.zone ? '<b style="color:#86efac">已封鎖</b>' : '<b style="color:#fbbf24">未劃設</b>') +
      '｜圍觀未清：<b>' +
      cLeft +
      '</b> 區</div>';
    h +=
      '<div class="sub">遠距偵檢：' +
      (E.found ? '<b style="color:#86efac">已完成</b>' : '<b style="color:#fbbf24">待機器人／化災組偵檢</b>') +
      '</div>';
    if (E.found)
      h +=
        '<div class="sub" style="color:' +
        (E.disarmed ? '#86efac' : '#93c5fd') +
        '">防爆拆解：<b>' +
        (E.disarmed ? '已完成安全排除' : Math.round(E.disarm * 100) + '%') +
        '</b></div>';
    h += '</div>';
    return h;
  }
  if (B.sar) {
    const hid = B.cells.reduce((a, x) => a + (x.hid || 0), 0),
      vis = B.cells.reduce((a, x) => a + (x.vic || 0), 0);
    let h =
      '<div class="tac-box" style="border-color:#2f855a"><div class="tac-bh" style="color:#86efac">⛰️ 山域搜救態勢</div>';
    h +=
      '<div class="sub">氣溫：<b>' +
      B.sar.temp +
      '°C</b>｜已定位待救：<b>' +
      vis +
      '</b> 名｜未定位失聯：<b>' +
      hid +
      '</b> 名</div>';
    if (B.sar.droneBonus) h += '<div class="sub" style="color:#7dd3fc">🛸 無人機熱顯像空拍已標記疑似熱源</div>';
    h += '</div>';
    return h;
  }
  if (B.bess) {
    let h =
      '<div class="tac-box" style="border-color:#dc2626"><div class="tac-bh" style="color:#fca5a5">🔋 儲能鋰電池熱失控</div>';
    h +=
      '<div class="sub">高壓電源：' +
      (B.pwOn
        ? '<b style="color:#fbbf24">帶電中（限遠距射水／機器人）</b>'
        : '<b style="color:#86efac">電力公司已斷電</b>') +
      '</div>';
    h += '<div class="sub" style="color:#cbd5e1">鋰電池櫃極易復燃，請持續大水量降溫並防範鄰櫃延燒。</div></div>';
    return h;
  }
  return '';
}

function tacSc7Rows(B, x) {
  const out = [];
  if (B.eod && x.c === B.eod.c) {
    out.push([
      '可疑包裹　' +
        (B.eod.disarmed
          ? '✓ 防爆小組已安全拆解'
          : B.eod.found
            ? '💣 已偵檢確認・防爆拆解 ' + Math.round(B.eod.disarm * 100) + '%'
            : '⚠ 待機器人／化災組偵檢'),
      B.eod.disarmed ? '#86efac' : '#fbbf24',
    ]);
  }
  if (B.water && B.water.mode === 'flood' && B.L.N[x.c] && B.L.N[x.c].flood) {
    const lv = Math.round((B.water.floodLv || 0) * 100);
    out.push([
      '積水深度　' + lv + '%' + (lv <= 25 ? '（人員可涉水進入）' : '（水位過深・須先抽水）'),
      lv <= 25 ? '#86efac' : '#38bdf8',
    ]);
  }
  if (x.hypo && x.vic > 0) out.push(['⚠ 登山失溫　體溫持續流失，請立即「醫療處置」復溫', '#7dd3fc']);
  if (B.L.N[x.c] && B.L.N[x.c].kind === 'bess')
    out.push(['🔋 儲能鋰電池櫃　熱失控高復燃風險' + (B.pwOn ? '・⚡帶電' : ''), '#fca5a5']);
  return out;
}

// ===== 2D 畫面繪製 =====
function tacSc7Draw(g, G, B, n, x, r, k, dark, rnd) {
  if (k === 'eodbox') {
    g.fillStyle = dark ? '#181816' : '#33363b';
    g.fillRect(r[0], r[1], r[2], r[3]);
    const cx = r[0] + r[2] / 2,
      cy = r[1] + r[3] / 2;
    g.strokeStyle = B.eod && B.eod.disarmed ? '#4ade80' : 'rgba(251,191,36,.85)';
    g.lineWidth = 2;
    g.setLineDash([5, 4]);
    g.beginPath();
    g.arc(cx, cy, Math.min(r[2], r[3]) * 0.34, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#92400e';
    g.fillRect(cx - 8, cy - 6, 16, 12);
    g.strokeStyle = '#facc15';
    g.lineWidth = 1.2;
    g.strokeRect(cx - 8, cy - 6, 16, 12);
    g.fillStyle = B.eod && B.eod.disarmed ? '#86efac' : '#fde047';
    g.font = '600 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText(B.eod && B.eod.disarmed ? '已拆解' : '💣 可疑包裹', cx, r[1] + r[3] - 3);
    return true;
  }
  if (/^(trail|woods|ravine|cliff|hut|ridge)$/.test(k)) {
    const cm = {
      trail: '#4a4638',
      woods: '#1f3a26',
      ravine: '#1b313a',
      cliff: '#4a423c',
      hut: '#5c4938',
      ridge: '#354038',
    };
    g.fillStyle = dark ? '#141916' : cm[k];
    g.fillRect(r[0], r[1], r[2], r[3]);
    if (k === 'trail') {
      g.strokeStyle = 'rgba(214,199,165,.45)';
      g.lineWidth = 3;
      g.setLineDash([7, 5]);
      g.beginPath();
      g.moveTo(r[0] + r[2] / 2, r[1] + 3);
      g.lineTo(r[0] + r[2] / 2, r[1] + r[3] - 3);
      g.stroke();
      g.setLineDash([]);
    } else if (k === 'woods') {
      g.fillStyle = 'rgba(34,90,48,.65)';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.arc(
          r[0] + r[2] * (0.18 + ((i * 37) % 64) / 100),
          r[1] + r[3] * (0.22 + ((i * 53) % 58) / 100),
          Math.min(r[2], r[3]) * 0.12,
          0,
          TAU,
        );
        g.fill();
      }
    } else if (k === 'cliff') {
      g.strokeStyle = 'rgba(209,213,219,.45)';
      g.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const yy = r[1] + r[3] * (0.25 + i * 0.25);
        g.beginPath();
        g.moveTo(r[0] + 6, yy);
        g.lineTo(r[0] + r[2] - 6, yy + 4);
        g.stroke();
      }
    } else if (k === 'hut') {
      g.fillStyle = '#8b5a2b';
      g.fillRect(r[0] + r[2] * 0.25, r[1] + r[3] * 0.28, r[2] * 0.5, r[3] * 0.44);
      g.strokeStyle = '#e2c091';
      g.lineWidth = 1.5;
      g.strokeRect(r[0] + r[2] * 0.25, r[1] + r[3] * 0.28, r[2] * 0.5, r[3] * 0.44);
    } else if (k === 'ravine') {
      g.strokeStyle = 'rgba(125,211,252,.35)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(r[0] + 4, r[1] + r[3] * 0.5);
      g.quadraticCurveTo(r[0] + r[2] / 2, r[1] + r[3] * 0.3, r[0] + r[2] - 4, r[1] + r[3] * 0.55);
      g.stroke();
    }
    return true;
  }
  if (k === 'stall' || k === 'stallr') {
    g.fillStyle = dark ? '#1c1816' : k === 'stallr' ? '#4a2822' : '#38332c';
    g.fillRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4);
    const cols = ['#c2410c', '#1d4ed8', '#15803d', '#b45309'];
    g.fillStyle = dark ? '#26201c' : cols[n.c % cols.length];
    g.fillRect(r[0] + 5, r[1] + 5, r[2] - 10, Math.max(8, r[3] * 0.28));
    g.strokeStyle = 'rgba(255,255,255,.18)';
    g.lineWidth = 1;
    g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    return true;
  }
  if (k === 'bess') {
    g.fillStyle = dark ? '#181a1e' : '#334155';
    g.fillRect(r[0] + 3, r[1] + 4, r[2] - 6, r[3] - 8);
    g.strokeStyle = x.h > 0.05 ? '#f97316' : '#38bdf8';
    g.lineWidth = 1.8;
    g.strokeRect(r[0] + 3, r[1] + 4, r[2] - 6, r[3] - 8);
    g.fillStyle = x.h > 0.05 ? '#fb923c' : '#7dd3fc';
    g.font = '700 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('⚡BESS', r[0] + r[2] / 2, r[1] + r[3] / 2);
    return true;
  }
  return false;
}

// 刑事局防爆小組：防爆衣技術員蹲在包裹旁作業，另一名隊員操作水砲破壞器
function tacEodTeam(g, p, pr, t) {
  const r = 5.2,
    inP = Math.min(1, pr / 0.15),
    tx = p[0] - 34 + 22 * inP,
    ty = p[1] + 4;
  g.save();
  // 水砲破壞器（三腳架＋砲管指向包裹）
  g.strokeStyle = '#334155';
  g.lineWidth = 1.4;
  g.beginPath();
  for (const a of [0.6, 2.6, 4.6]) {
    g.moveTo(p[0] + 20, p[1] - 14);
    g.lineTo(p[0] + 20 + Math.cos(a) * 6, p[1] - 14 + Math.sin(a) * 6);
  }
  g.stroke();
  g.strokeStyle = '#0f172a';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(p[0] + 20, p[1] - 14);
  g.lineTo(p[0] + 8, p[1] - 5);
  g.stroke();
  // 防爆衣技術員（橄欖綠厚重防爆衣＋護頸頭盔與面罩）
  g.translate(tx, ty);
  g.rotate(-0.25);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.beginPath();
  g.ellipse(1, 1.5, r * 1.3, r * 1.15, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#4d5a34';
  g.beginPath();
  g.ellipse(0, 0, r * 1.15, r * 1.3, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#2b3320';
  g.lineWidth = 0.8;
  g.stroke();
  g.fillStyle = '#2b3320';
  g.fillRect(-r * 0.9, -r * 0.2, r * 1.8, r * 0.4);
  g.fillStyle = '#3f4a2a';
  g.beginPath();
  g.arc(r * 0.2, 0, r * 0.62, 0, TAU);
  g.fill();
  g.fillStyle = '#93c5fd';
  g.fillRect(r * 0.55, -r * 0.32, r * 0.22, r * 0.64);
  if (inP >= 1) {
    // 手持工具微動（拆解中）
    const w = Math.sin(t * 6) * 0.15;
    g.fillStyle = '#cbd5e1';
    g.fillRect(r * 1.0, -r * 0.5 + w * r, r * 0.6, r * 0.18);
  }
  g.restore();
}
function tacSc7Overlay(g, G, B, vf, t) {
  if (vf !== 0) return;
  if (B.eod && !B.eod.disarmed) {
    const p = G.ctr(B.eod.c),
      pu = (t * 1.4) % 1;
    g.save();
    g.strokeStyle = 'rgba(251,191,36,' + (1 - pu) * 0.85 + ')';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(p[0], p[1], 10 + pu * 18, 0, TAU);
    g.stroke();
    if (B.eod.found && B.eod.pol >= 2) {
      if (typeof tacK9EodTeam === 'function') tacK9EodTeam(g, p, B.eod.k9 || 0, t);
      tacEodTeam(g, p, B.eod.disarm || 0, t);
    }
    if (B.eod.found) {
      g.fillStyle = 'rgba(15,23,42,.85)';
      g.fillRect(p[0] - 26, p[1] + 12, 52, 8);
      g.fillStyle = '#38bdf8';
      g.fillRect(p[0] - 25, p[1] + 13, 50 * (B.eod.disarm || 0), 6);
    }
    g.restore();
  }
  if (B.water && B.water.mode === 'flood') {
    const lv = B.water.floodLv || 0;
    if (lv > 0.02) {
      for (const n of B.L.N)
        if (n.flood) {
          const r = G.r(n.c);
          g.fillStyle = 'rgba(14,116,144,' + (0.12 + lv * 0.48).toFixed(2) + ')';
          g.fillRect(r[0], r[1], r[2], r[3]);
        }
    }
  }
}

registerTacScenario({
  id: 'sc7',
  priority: 70,
  lay: tacSc7Lay,
  init: tacSc7Init,
  post: tacSc7Post,
  step: tacSc7Step,
  can: tacSc7Can,
  refuse: tacSc7Refuse,
  order: tacSc7Order,
  outTask: (inc, B, q, k, dt) => k === 'drain' && tacSc7Task(inc, B, q, k, null, dt),
  task: tacSc7Task,
  ai: tacSc7AI,
  readyDone: tacSc7ReadyDone,
  prog: tacSc7Prog,
  done: tacSc7Done,
  hints: tacSc7Hints,
  civ: tacSc7Civ,
  sideHTML: tacSc7HTML,
  rows: tacSc7Rows,
  draw: tacSc7Draw,
  overlay: tacSc7Overlay,
});
