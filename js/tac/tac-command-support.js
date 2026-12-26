// 戰術指揮的指揮支援：事件時間軸與事件暫停、結案報告、幕僚建議、戰術畫面請求增援、
// 結構穩定度與坍塌、消防專用升降機、前進指揮所
'use strict';
// 記錄事件；pause=1 時若玩家正在這個案件的戰術畫面，且開啟事件暫停，就暫停遊戲
/**
 * @param {Incident} inc @param {TacticalState} B @param {string} ty @param {string} s @param {number|boolean} [pause]
 * @param {number[]} [at] 發生位置 [樓層, 格]，給爆炸與倒塌的畫面用
 */
function tacEvt(inc, B, ty, s, pause, at) {
  B.ev = B.ev || [];
  B.ev.push({ t: S.t - (B.t0 || S.t), ty, s });
  if (TAC.open && TAC.id === inc.id) {
    const boom = tacFxEvt(B, ty, s, at); // 爆炸與倒塌有自己的聲音，不再疊警示音
    if (ty === 'danger' && !boom && !/^殉職/.test(s)) sfxAlert('danger');
    else if (ty === 'warn') sfxAlert('warn');
    else if (ty === 'milestone') sfxRadio(1);
  }
  if (pause && TAC.open && TAC.id === inc.id && TAC.autoPause !== false) {
    paused = true;
    TAC.pmsg = s;
    const b = document.getElementById('btnPause');
    if (b) b.textContent = '繼續';
  }
}
// 一次性事件（同類只記第一次）
function tacOnce(inc, B, k, s) {
  B.once = B.once || {};
  if (B.once[k]) return;
  B.once[k] = 1;
  tacEvt(inc, B, 'milestone', s);
}
// ===== 結構穩定度 =====
// 穩定度：數值越大越耐燒（鋼筋混凝土幾乎不會坍塌，低穩定度的鐵皮或老舊建物長時間猛燒才會）
const TAC_STAB = { 高: 3, 中: 1.2, 低: 0.6 };
function tacStruct(inc, B, dt) {
  if (B.hoax) return;
  let load = 0;
  for (const x of B.cells) if (x.ty === 'room' && x.h > 0.5) load += x.h - 0.5;
  B.dmg = Math.min(1.2, (B.dmg || 0) + (dt * 0.00012 * load) / B.stab);
  const warn = (k, lv, s) => {
    if (B.dmg >= lv && !B[k]) {
      B[k] = 1;
      radio(inc, '安全官', s);
      tacEvt(inc, B, 'struct', s, 1);
    }
  };
  warn('sw1', 0.5, '結構出現裂縫、樓板下陷，請各組注意撤退路線。');
  if (B.sw2) B.sw2T = (B.sw2T || 0) + tacWall(dt);
  warn('sw2', 0.8, '結構嚴重受損，有坍塌危險！建議起火樓層以上全員撤出，改採外部防禦。');
  // 從警告到坍塌至少留給玩家幾秒，不論開幾倍速
  if (B.dmg >= 1 && B.sw2T >= TAC_LEAD && !B.cz) {
    B.cz = new Set();
    // 燒得最嚴重的樓層坍塌（該層至少兩間房燃料燒掉六成以上）
    // 坍塌：燒得最嚴重的一到兩層（該層至少兩間房燃料燒掉六成以上）
    // 坍塌只會發生在起火層以上（燒得最久的樓層），不會讓下方樓梯中斷而困住上方小組
    const cand = [];
    for (let f = Math.max(B.bf, B.of); f < B.F; f++) {
      const n = B.cells.filter((x) => x.f === f && x.ty === 'room' && x.fu < 0.4).length;
      if (n >= 2) cand.push([n, f]);
    }
    cand.sort((a, b) => b[0] - a[0]);
    for (const x of cand.slice(0, 2)) B.cz.add(x[1]);
    if (!B.cz.size) B.cz.add(B.of);
    const fl = [...B.cz].map((f) => tacFlr(B, f)).join('、');
    radio(inc, '受理', fl + ' 樓板坍塌！該樓層禁止進入。');
    tacEvt(inc, B, 'collapse', fl + ' 樓板坍塌', 1);
    for (const q of B.sq)
      if (tacIn(q) && B.cz.has(q.f) && !q.down && q.ty !== 'robot') {
        const hm = tacHelmetDmgMult(q);
        q.hp = Math.max(0.05, q.hp - 0.6 * hm);
        tacDown(inc, B, q, '遭坍塌壓困');
      }
    for (const x of B.cells)
      if (B.cz.has(x.f) && x.vic) {
        B.lost += x.vic;
        repLose(3 * x.vic, '受困者罹難', inc);
        radio(inc, '受理', tacNm(B, x.f, x.c) + '受困者 ' + x.vic + ' 名遭坍塌罹難（評鑑 -' + 3 * x.vic + '）。');
        x.vic = 0;
      }
    for (const x of B.cells)
      if (B.cz.has(x.f) && x.hid) {
        B.lost += x.hid;
        x.hid = 0;
      }
  }
}
// ===== 消防專用升降機：消防模式下往返起火層下兩層以下的樓層 =====
// 升降機可到的最高樓層：起火層下兩層；火在地下室時可到頂樓
const tacElevTop = (B) => (B.of < B.bf ? B.F - 1 : B.of - 2);
function tacElevOK(B, a, b) {
  return B.elOn && Math.max(a, b) <= tacElevTop(B) && Math.min(a, b) >= B.bf;
}
function tacElevStep(inc, B, dt) {
  if (!B.elev) return;
  if (B.elT > 0) {
    B.elT -= dt;
    if (B.elT <= 0) {
      B.elOn = 1;
      radio(
        inc,
        '受理',
        '消防專用升降機已切換消防模式，可運送人員至' + tacFlr(B, Math.max(B.bf, tacElevTop(B))) + '。',
      );
      tacEvt(inc, B, 'milestone', '啟用消防專用升降機');
    }
  }
  if (B.elOn) {
    for (let f = B.bf; f <= tacElevTop(B); f++)
      if (tacCel(B, f, 0).s > 0.6) {
        B.elOn = 0;
        radio(inc, '安全官', '升降機井道進煙，消防專用升降機停用！');
        tacEvt(inc, B, 'warn', '升降機井道進煙停用');
        break;
      }
  }
}
// ===== 前進指揮所：高樓於起火層下兩層換瓶休息 =====
const tacFwdOK = (B) => !!(B.fwd && B.sq.some((q) => q.task === 'station' && q.stn === 'fwd' && q.f === B.fwd.f));
// ===== 幕僚建議：有開設指揮站（有幕僚）時才提供 =====
function tacHints(inc, B) {
  if (!B.st.icp) return null;
  const H = [],
    add = (p, s) => H.push([p, s]);
  const inside = B.sq.filter((q) => tacIn(q) && !q.down),
    nf = tacNoFire(B),
    needAir = tacNeedSCBA(B),
    hasRub = B.cells.some((x) => x.rub);
  if (B.mayday) add(0, 'MAYDAY 進行中：確認 RIT 已出動' + (nf ? '。' : '，其他小組維持水線掩護。'));
  if (needAir && !B.st.air && !onScene(inc).some((u) => u.code === '71'))
    add(1, '現場沒有救助器材車，無法開設氣瓶充填區：幫浦車備用瓶（每車 3 支）用完就不能換瓶，請求救助車增援。');
  if (B.dmg >= 0.5)
    add(
      1,
      '結構受損 ' +
        Math.round(B.dmg * 100) +
        '%：' +
        (tacNoFire(B)
          ? '注意撤退路線，不要在受損的結構下停留。'
          : B.dmg >= 0.8
            ? '立即撤出起火樓層以上小組，改外部防禦。'
            : '注意撤退路線，避免深入起火樓層。'),
    );
  if (
    (needAir || hasRub) &&
    inside.length &&
    !B.sq.some((q) => q.task === 'rit' || q.task === 'ritgo') &&
    !tacRitDone(B)
  )
    add(1, (B.out ? '已有小組進入危險區' : '已有小組入室') + '，但還沒編成 RIT（救援受困隊員的備援小組）。');
  if ((needAir || hasRub) && !tacAcc(B)) add(2, '尚未設置人員管制板，建議指派安全官。');
  for (const x of B.cells)
    if (x.ty === 'room' && x.o2 < 13 && x.h > 0.35 && !x.v && !x.wet) {
      add(1, tacNm(B, x.f, x.c) + '缺氧悶燒：勿直接開窗或破窗，先射水降溫再開口。');
      break;
    }
  if ((!nf || (B.chem && !B.chem.nochem)) && B.hyd && !tacHydOK(inc, B))
    add(
      2,
      tacHydN(B) +
        '在' +
        TAC_SDN[B.hyd.side] +
        '側尚未' +
        (B.hyd.draft ? '架設吸水' : '佔水') +
        '，建議移一輛幫浦車過去。',
    );
  if (!nf && B.sp && !B.sp.on && B.of - B.bf >= 2) add(2, '高樓起火，建議送水口加壓，改由各樓層出水口接線。');
  if (!nf && needAir && B.F - B.bf >= 5 && B.of - B.bf >= 3 && !B.st.fwd)
    add(3, '建議於' + tacFlr(B, Math.max(B.bf + 1, B.of - 2)) + '設置前進指揮所，就近換瓶休息。');
  if (!nf && B.elev && !B.elOn && !(B.elT > 0) && (B.of - B.bf >= 3 || B.of < B.bf))
    add(3, '可啟用消防專用升降機，運送人員到' + tacFlr(B, tacElevTop(B)) + '。');
  if (!nf) {
    const wh = tacWallHint(B);
    if (wh) add(3, wh);
  }
  const ask = tacAskList(inc, B).filter((p) => tacAskLeft(p).length && !tacAskBy(B, p));
  if (ask.length)
    add(
      2,
      ask.map((p) => tacAskAt(inc, B, p)).join('、') + '可以詢問' + (B.out ? '現場' : '屋內') + '狀況，請派一組去問。',
    );
  const rep = B.cells.find((x) => x.rep && x.srch < 1);
  if (rep) add(2, tacNm(B, rep.f, rep.c) + '民眾指稱有人，尚未搜索。');
  for (const s of Object.keys(B.exp))
    if (B.exp[s] > 0.35 && !B.expL[s] && !B.sq.some((q) => q.task === 'cover' && q.cside === s))
      add(2, TAC_SDN[s] + '側鄰棟受熱 ' + Math.round(B.exp[s] * 100) + '%，建議周界防護。');
  if (B.pts.length > tacAmbFree(inc, B)) add(2, '傷患 ' + B.pts.length + ' 名待送醫，救護車不足，建議請求救護車。');
  const em = B.cells.filter((x) => x.emb).length;
  if (em && !B.cells.some((x) => x.h > 0.05))
    add(3, '火勢已滅，仍有 ' + em + (B.out ? ' 處' : ' 間房') + '有餘燼，建議殘火處理。');
  const lowB = B.sq.filter((q) => tacIn(q) && q.air < 0.4 && q.task !== 'exit').length;
  if (lowB && tacAcc(B)) add(2, '管制板顯示 ' + lowB + ' 組氣量偏低，注意撤出時機。');
  {
    const gl = B.cells
      .filter((x) => x.gm && x.gm.lel >= 10 && S.t - x.gm.t < 180)
      .sort((a, b) => b.gm.lel - a.gm.lel)[0];
    if (gl)
      add(
        0,
        tacNm(B, gl.f, gl.c) +
          '量到 LEL ' +
          gl.gm.lel +
          '%：禁止任何火源與會產生火花的器材；悶燒空間開口前先射水冷卻、門控控制進氣，瓦斯外洩則先關斷氣源再通風排除。',
      );
  }
  if (B.gasL && B.gasL.t > 0)
    add(1, '瓦斯管線持續供氣：起火點撲滅後仍會再燒，先防護周邊與搜救瓦礫，待欣高關閥後再撲滅。');
  if (B.gas !== undefined && B.gasK && !B.gasX && !B.gasOut) {
    const gx = tacCel(B, B.gasF, B.gas),
      hot = gx.h >= 0.25 || (gx.gh || 0) >= 0.3 || (gx.h >= 0.12 && !gx.wet);
    add(
      hot ? 1 : 2,
      tacNm(B, B.gasF, B.gas) +
        '有桶裝瓦斯：' +
        (hot
          ? '空間過熱，先以水線射水降溫後再下令「搬離瓦斯桶」移出。'
          : '建議下令「搬離瓦斯桶」移出屋外，永久解除爆炸風險。'),
    );
  }
  if (B.cells.some((x) => x.rub && x.vic))
    add(1, (B.out ? '' : '1F ') + '瓦礫堆中有受困者：派救助組搜救，瓦礫搜索很慢，注意結構。');
  if (B.rf && B.rf.h > 0)
    add(
      1,
      '屋頂光電板起火' +
        (inc.pow >= 2
          ? '，電力公司已斷電，可派雲梯射水撲滅。'
          : '，仍帶電：只能以雲梯水霧遠距射水，等待電力公司斷電。'),
    );
  if (B.ext && B.ext.h > 0)
    add(1, tacNm(B, B.ext.f, B.ext.c) + '窗外室外機起火：派雲梯射水或入室由窗口射水，並檢查上一層同位置住戶。');
  if (B.T && B.T.away && B.cells.some((x) => x.o2 < 13 && x.h > 0.2))
    add(1, '起火戶門窗緊閉悶燒：破門前先備妥水線，開門後立即射水，防範爆燃。');
  if (B.cells.some((x) => x.li && (x.emb || x.h > 0.05)))
    add(2, '鋰電池火災：撲滅後仍會熱失控復燃，需持續灌水冷卻並做殘火處理。');
  tacHazHints(inc, B, add);
  tacScHints(inc, B, add);
  if (!nf && B.spk && !B.spk.ok && B.cells.some((x) => x.h > 0.3))
    add(1, '自動撒水設備未動作：火勢會快速擴大，請優先壓制起火層並防止往上層延燒。');
  if (!nf && B.spk && B.spk.ok && B.sp && !B.sp.on && Object.keys(B.spk.fl).length)
    add(2, '撒水頭已動作：送水口加壓可增強撒水效果。');
  // 防火門：已知被拆除或卡住、或被水帶卡住，樓梯間會進煙
  if (!nf) {
    const bad = [...B.fd.values()].filter(
      (d) => B.fdK.has(d.f) && (d.t === 'gone' || d.t === 'wedge') && d.f >= B.of - 1,
    );
    if (bad.length) {
      const d = bad[0];
      add(
        1,
        tacFlr(B, d.f) +
          '樓梯間防火門' +
          TAC_FDN[d.t] +
          (d.t === 'wedge' ? '：建議派員到樓梯間門控，把門關上。' : '：樓梯會進煙，受困者避難與搜索改走另一座樓梯。'),
      );
    }
    const st = B.L.N.filter((n) => n.ty === 'stair');
    if (st.length > 1 && B.of > B.bf && B.atkS && B.atkS.size && B.atkS.size < st.length) {
      const ev = st.find((n) => !B.atkS.has(n.c));
      add(
        3,
        '水線走' +
          (st.findIndex((n) => B.atkS.has(n.c)) + 1) +
          '號梯（攻擊梯，防火門被水帶卡住會進煙），' +
          (st.indexOf(ev) + 1) +
          '號梯維持關門作為避難梯。',
      );
    }
  }
  H.sort((a, b) => a[0] - b[0]);
  return H.slice(0, 5).map((h) => h[1]);
}
// ===== 戰術畫面請求增援 =====
const TAC_REQ = [
  ['pump', '幫浦車', ['11', '16', '機']],
  ['ladder', '雲梯車', ['21', '31']],
  ['resc', '救助車', ['71', '搜']],
  ['vent', '排煙車', ['75']],
  ['hazmat', '化災車', ['51', '機']],
  ['foam', '泡沫車', ['機', '57']],
  ['boat', '救生艇', ['艇']],
  ['amb', '救護車', ['91', '95']],
  ['cmd', '指揮車', ['41']],
  ['mcv', '行動指揮車', ['指']],
  ['tank', '水庫車', ['61']],
];
function tacReinf(inc, B, k) {
  if (incNoAutoDisp(inc)) return;
  if (inc.train) {
    msg = '訓練關卡僅使用消防學校訓中編組，不派遣外勤分隊';
    return;
  }
  const r = TAC_REQ.find((x) => x[0] === k);
  if (!r) return;
  const codes = /** @type {string[]} */ (r[2]);
  // AI 代叫：玩家讓同型車走過就不補；玩家自己叫就重新開放
  if (tacAIRun) {
    if (relBlock(inc, codes)) return;
  } else relClear(inc, codes);
  const wantA = k === 'amb' && B.pts.some((p) => p.sev === 'red');
  const u = nearest(inc, r[2], wantA) || nearest(inc, r[2], false);
  // 沒有待命的：打開調車清單，從別的案件、休假人員、義消或鄰縣挑
  if (!u) {
    // AI 代叫時不要自己跳出視窗，用無線電提醒一次
    if (tacAIRun) {
      if (!(B.noU || (B.noU = {}))[k]) radio(inc, '受理', r[1] + '都不在隊，要用的話請按「現場車輛」逐台挑車。');
      B.noU[k] = 1;
      return;
    }
    borrowOpen(inc, k);
    return;
  }
  const canAls = tpFree(u.si) > 0 || civHasPhoenix(u.si);
  if (send(inc, u, k === 'amb' ? (wantA && canAls ? 'ALS' : 'BLS') : null)) {
    reindex();
    const cs = sentAs(inc, u).cs;
    radio(inc, '受理', '現場請求增援' + r[1] + '，' + cs + ' 出動。');
    tacEvt(inc, B, 'milestone', '請求增援 ' + cs);
  }
}
// 戰術畫面火警分級升級（直接升至二級或三級火警）
function tacLvStart(inc) {
  const al = inc.al | 0;
  // 手動單派進入戰術畫面時若已有 >=3 車（現場＋途中），視為具一級規模，避免升級二級時重複派發一級編組
  if (al < 1 && S.units.filter((u) => u.inc === inc.id).length >= 3) return 1;
  return al;
}
function tacLvAvail(inc, to) {
  const from = tacLvStart(inc);
  if (!inc || inc.train || to <= from || to > 3) return [0, 0];
  let got = 0,
    need = 0;
  const used = new Set();
  for (let L = from + 1; L <= to; L++) {
    if (!PKG[L - 1]) continue;
    const [g, n] = pkgAvail(inc, PKG[L - 1], used);
    got += g;
    need += n;
  }
  return [got, need];
}
function tacUpgradeLv(inc, B, to) {
  if (!inc || inc.train) {
    msg = '訓練關卡僅使用消防學校訓中編組，不派遣外勤火警編組';
    return false;
  }
  const al = inc.al | 0;
  if (to <= al) {
    msg = '目前已達' + LVN[al] + '火警編組';
    return false;
  }
  if (to > 3) return false;
  const start = tacLvStart(inc);
  if (al < 1 && start >= 1) inc.al = 1;
  const sent = sendLv(inc, to);
  if (!sent) {
    msg = '目前無可用或可進場的車輛可升級至' + LVN[to] + '火警';
    return false;
  }
  reindex();
  tacEvt(inc, B, 'milestone', '火警升級至' + LVN[inc.al] + '（加派 ' + sent + ' 車）');
  msg = '已升級至' + LVN[inc.al] + '火警（出動 ' + sent + ' 車）';
  return true;
}
// ===== 戰略因素：預防宣導、列管、車輛改裝與個人裝備在本案的實際作用 =====
const tacPct = (m) => (m >= 1 ? '+' : '−') + Math.round(Math.abs(m - 1) * 100) + '%';
function tacStrat(inc, B) {
  const sq = B.sq || [];
  const key = sq.length + '|' + (B.fiEsc || 0) + '|' + (B.chemK || 0);
  if (B.strat && B.stratK === key) return B.strat;
  /** @type {Array<{g: string, n: string, fx: string}>} */
  const L = [];
  const fx = inc.fiFx || [];
  // 預防科
  if (B.fiAlarm) L.push({ g: '預防', n: '🔔 住警器宣導', fx: '提早發現：起始火勢與煙層較小' });
  if (B.fiEsc)
    L.push({
      g: '預防',
      n: inc.hzDemo && !fx.includes('escape') ? '🏅 自主管理示範場所' : '🏃 火場逃生宣導',
      fx: B.fiEsc + ' 人已自行避難，受困人數減少',
    });
  if (B.hzFx && B.hzFx.length) {
    for (const h of B.hzFx) L.push({ g: '預防', n: h.n, fx: h.fx });
  } else if (inc.hzInfo && B.chem && B.chemK)
    L.push({ g: '預防', n: '📋 列管資料（檢查合格）', fx: '化學品已辨識，免化物辨識' });
  else if (inc.hzSite && !inc.hzInfo) L.push({ g: '預防', n: '⚠ 列管資料逾期／不良', fx: '危險物品種類需到場確認' });
  // 車輛改裝（到場車輛）
  for (const q of sq) {
    const v = q.vcfg;
    if (!v) continue;
    const t = [];
    if (v.cmdBonus > 1) t.push('指揮效率 ' + tacPct(v.cmdBonus));
    if (v.repeater >= 2 || v.satcom) t.push(v.satcom ? '衛星通訊' : '無線電中繼');
    if (v.airFatBonus > 0) t.push('現場充填，疲勞恢復 +' + Math.round(v.airFatBonus * 100) + '%');
    if (v.ritSpd > 1) t.push('RIT 拖救 ' + tacPct(v.ritSpd));
    if (v.scbaTele) t.push('SCBA 遙測');
    if (v.rtfArmor > 0) t.push('RTF 防護 −' + Math.round(v.rtfArmor * 100) + '% 傷害');
    if (t.length) L.push({ g: '車輛', n: '🚒 ' + q.cs, fx: t.join('、') });
  }
  // 個人裝備（依到場小組類型）
  const gs = hqGearStats();
  if (gs) {
    const has = (ty) =>
      sq.some((q) => (ty === 'fire' ? q.ty !== 'ems' && q.ty !== 'resc' && q.ty !== 'robot' : q.ty === ty));
    const f = gs.fire,
      r = gs.rescue,
      e = gs.ems;
    if (has('fire')) {
      const t = [];
      if (f.cmdMult > 1) t.push('指揮 ' + tacPct(f.cmdMult));
      if (f.fireDmgMult < 1) t.push('熱傷害 ' + tacPct(f.fireDmgMult));
      if (f.fatMult < 1) t.push('疲勞 ' + tacPct(f.fatMult));
      if (f.ritDragMult > 1) t.push('拖救 ' + tacPct(f.ritDragMult));
      if (f.telePass) t.push('遙測 PASS');
      if (f.maskTime < 3) t.push('著面罩 ' + f.maskTime + ' 秒');
      if (f.airMult > 1) t.push('氣量 ' + tacPct(f.airMult));
      if (t.length) L.push({ g: '裝備', n: '🧑‍🚒 消防衣帽', fx: t.join('、') });
    }
    if (has('resc')) {
      const t = [];
      if (r.workMult > 1) t.push('作業 ' + tacPct(r.workMult));
      if (r.dmgMult < 1) t.push('傷害 ' + tacPct(r.dmgMult));
      if (r.fatMult < 1) t.push('疲勞 ' + tacPct(r.fatMult));
      if (t.length) L.push({ g: '裝備', n: '⛑ 救助裝備', fx: t.join('、') });
    }
    if (has('ems')) {
      const t = [];
      if (e.spdMult > 1) t.push('救護作業 ' + tacPct(e.spdMult));
      if (e.stabVest) t.push('防刺背心');
      if (e.helmetDmgMult < 1) t.push('頭部傷害 ' + tacPct(e.helmetDmgMult));
      if (t.length) L.push({ g: '裝備', n: '🩺 救護裝備', fx: t.join('、') });
    }
  }
  B.stratK = key;
  return (B.strat = L);
}
// 戰術側欄：戰略因素（預設收合，只顯示項數）
function tacStratHTML(inc, B) {
  const L = tacStrat(inc, B);
  if (!L.length) return '';
  const op = !!TAC.stratOp;
  return (
    '<div class="note strat-box"><button class="trfold" data-tstrat="1" style="float:right">' +
    (op ? '▴ 收合' : '▾ 展開') +
    '</button><b>⚙ 戰略因素 ' +
    L.length +
    ' 項</b>' +
    (op
      ? L.map((x) => '<div class="strat-row"><span>' + x.n + '</span><i>' + esc(x.fx) + '</i></div>').join('')
      : '<span class="sub"> ' + [...new Set(L.map((x) => x.g))].join('・') + '</span>') +
    '</div>'
  );
}
// ===== 結案報告 =====
function tacReport(inc, B) {
  const T0 = B.t0 || 0,
    tm = (t) => (t === undefined ? '—' : tacRF(t));
  const tw = B.tWater,
    tc = B.tCtrl,
    dur = S.t - T0;
  const sc = {};
  const fired = B.peak > 0; // 現場真的起過火：沒有火就不評時效與燒毀
  // 時效：首次出水 30 秒內、火勢控制在 tacCtrlPar 內滿分，之後逐秒扣分；誤報看查證完成時間；外部火源（屋頂、外牆）也計入
  sc.time = B.hoax
    ? Math.max(0, Math.min(100, 100 - Math.max(0, dur - 120) * 0.25))
    : !B.peak
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            100 -
              Math.max(0, (tw === undefined ? dur : tw) - 30) * 0.8 -
              Math.max(0, (tc === undefined ? dur : tc) - tacCtrlPar(B)) * 0.3,
          ),
        );
  // 救援：送醫與安全疏散比例，罹難大扣
  const handled = (B.tx || 0) + (B.noTx || 0);
  sc.resc = B.vtot ? Math.max(0, Math.min(100, (handled / B.vtot) * 100 - B.lost * 15)) : 100;
  // 安全
  const v = B.viol || {};
  sc.safe = Math.max(
    0,
    100 -
      (B.mdN || 0) * 20 -
      B.lodd * 60 -
      (v.noRit ? 15 : 0) -
      (v.noAcc ? 10 : 0) -
      (v.earlyV ? 5 : 0) -
      (v.traf ? 10 : 0) -
      (B.bdN || 0) * 15 -
      (B.foN || 0) * 8,
  );
  // 財損：燒毀比例、延燒鄰棟、復燃
  const rooms = B.cells.filter((x) => x.ty === 'room').length,
    burnt = B.cells.filter((x) => x.ty === 'room' && x.fu < 0.3).length;
  sc.loss = Math.max(
    0,
    100 -
      (fired ? (burnt / Math.max(1, rooms)) * 120 : 0) -
      Object.keys(B.expL).length * 25 -
      (B.rkN || 0) * 5 -
      (B.cz ? 25 : 0),
  );
  const notes = [];
  tacCbRep(B, sc, notes);
  tacRescRep(B, sc, notes);
  tacGradeKind(B, sc, dur, notes);
  const recSum = tacRecRep(inc, B, sc, notes);
  const histAar = inc && inc.hist ? tacHistReport(inc, B, sc, notes) : null;
  // 本案用不到的項目不列入評等（誤報的時效看查證完成時間，仍要計）
  const na = [];
  if (!fired && !B.hoax) na.push('time');
  if (!B.vtot && !B.lost) na.push('resc');
  if (!fired && sc.loss >= 100) na.push('loss');
  const { avg, grade, cap } = tacGrade(sc, na, B.lost || 0, B.lodd || 0, (B.vtot || 0) + (B.lost || 0));
  if (v.noRit) notes.push('有小組入室時尚未編成 RIT');
  if (v.noAcc) notes.push('入室時尚未設置人員管制板，無法掌握氣量');
  if (B.bdN) notes.push('發生爆燃 ' + B.bdN + ' 次：悶燒缺氧的空間應採門控進入、先射水降溫再開口');
  if (v.earlyV) notes.push('過早排煙：火點還沒有水線壓制就開口或送風，火勢因進氣變大');
  if (B.traf && B.traf.rd && B.traf.rd.hit) notes.push('後方來車撞入作業區，傷及隊員：上游要有屏障車與足夠的預警距離');
  if (B.foN) notes.push('有小組在閃燃現場 ' + B.foN + ' 次');
  if (B.rkN) notes.push('殘火復燃 ' + B.rkN + ' 次');
  if (Object.keys(B.expL).length) notes.push('火勢延燒至鄰棟');
  if (B.dws) notes.push('傷患在現場等待後送時死亡 ' + B.dws + ' 名');
  if (B.cz) notes.push('發生樓板坍塌');
  if (B.rtf && B.rtf.hz && B.rtf.hz.lit)
    notes.push('事後鑑識：嫌犯在' + tacNm(B, B.rtf.hz.lit.f, B.rtf.hz.lit.c) + '蓄意縱火');
  for (const x of inc.lgRn || []) notes.push(x.cs + ' 穿消防衣進入化學污染區，' + x.why + '，' + x.n + ' 套衣帽鞋報廢');
  if (!notes.length) notes.push('無明顯缺失');
  const nf = tacNoFire(B);
  const rescTxt = B.resc + ' / ' + B.tx + (B.noTx ? '（免送醫 ' + B.noTx + '）' : '');
  const baseSum = nf
    ? [
        ['處置時間', tacRF(dur)],
        ['救出／送醫', rescTxt],
        ['罹難', B.lost],
        ['MAYDAY', B.mdN || 0],
        ['殉職', B.lodd],
      ]
    : [
        ['首次出水', tm(tw)],
        ['火勢控制', tm(tc)],
        ['救出／送醫', rescTxt],
        ['罹難', B.lost],
        ['燒毀', burnt + ' / ' + rooms + ' 室'],
        ['MAYDAY', B.mdN || 0],
        ['殉職', B.lodd],
      ];
  return {
    nm: (inc.nm || KIND[inc.k].n) + ' · ' + inc.addr,
    hist: !!histAar,
    dur,
    grade,
    avg: Math.round(avg),
    cap,
    na,
    lost: B.lost || 0,
    lodd: B.lodd || 0,
    sc,
    notes,
    sum: baseSum
      .concat(recSum)
      .concat(histAar && histAar.sum ? histAar.sum : [])
      .concat(
        B.played
          ? [
              [
                '親自指揮',
                Object.keys(B.pcU || {}).length +
                  ' / ' +
                  B.sq.length +
                  ' 組（獎勵 ' +
                  Math.round(tacPlayF(B) * 100) +
                  '%）',
              ],
            ]
          : [],
      )
      .concat(
        incWet(inc) && inc.wsp && wspHooks(inc)
          ? [
              ['供水中斷', Math.round(inc.wsp.out || 0) + ' 秒'],
              ['水源組長介入', (inc.wsp.ivN || 0) + ' 次' + (B.role && B.role.water ? '' : '（未指派）')],
            ]
          : [],
      )
      .concat(
        inc.fo
          ? [
              [
                '泡沫原液',
                ['A', 'B']
                  .filter((k) => inc.fo[k] >= 1)
                  .map((k) => k + ' 類 ' + Math.round(inc.fo[k]) + ' L（' + lgWan(inc.fo[k.toLowerCase()]) + '）')
                  .join('、') || '不到 1 L',
              ],
            ]
          : [],
      )
      .concat(B.bonus ? [['指揮專案獎金', fmtMoney(B.bonus)]] : []),
    ev: (B.ev || []).slice(),
    strat: tacStrat(inc, B).slice(),
  };
}
function tacShowRep(r) {
  const el = document.getElementById('tacRep');
  if (!el) return;
  const na = r.na || [];
  const bar = (k, n, key) =>
    na.includes(key)
      ? '<div class="rrow"><span>' + k + '</span><span class="sub">本案不計</span><b>—</b></div>'
      : '<div class="rrow"><span>' +
        k +
        '</span><span class="tbar"><i style="width:' +
        Math.round(n) +
        '%;background:' +
        (n >= 80 ? 'var(--grn)' : n >= 60 ? 'var(--amb)' : 'var(--red)') +
        '"></i></span><b>' +
        Math.round(n) +
        '</b></div>';
  const col = {
    milestone: 'var(--blu)',
    mayday: 'var(--red)',
    struct: 'var(--amb)',
    collapse: 'var(--red)',
    danger: 'var(--red)',
    victim: 'var(--grn)',
    warn: 'var(--amb)',
  };
  el.innerHTML =
    '<div class="rbox"><div class="row" style="padding:0"><b style="font-size:16px">' +
    (r.hist ? '🏛 歷史性案件・戰區總指揮結案報告' : '結案報告') +
    '</b><button data-rclose="1">關閉</button></div>' +
    '<div class="sub" style="margin:4px 0 10px">' +
    esc(r.nm) +
    ' · 戰術指揮 ' +
    tacRF(r.dur) +
    '（現場時間）</div>' +
    '<div class="rgrade' +
    (S.side === 'quick' ? ' qg-' + r.grade : '') +
    '">' +
    r.grade +
    '<span>' +
    r.avg +
    ' 分</span></div>' +
    (r.cap ? '<div class="sub" style="margin-top:2px;color:var(--amb)">' + esc(r.cap) + '</div>' : '') +
    quickRepHTML(r) +
    '<div class="rgrid"><div>' +
    bar('時效', r.sc.time, 'time') +
    bar('救援', r.sc.resc, 'resc') +
    bar('安全', r.sc.safe) +
    bar('財損控制', r.sc.loss, 'loss') +
    (r.sc.traf !== undefined ? bar('交通恢復', r.sc.traf) : '') +
    (r.sc.cit !== undefined ? bar('溝通降階', r.sc.cit) : '') +
    (r.sc.rtf !== undefined ? bar('傷患處置時效', r.sc.rtf) : '') +
    (r.sc.hist !== undefined ? bar('總指揮調度', r.sc.hist) : '') +
    '</div>' +
    '<div class="kv" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
    r.sum.map((s) => '<div><b>' + s[0] + '</b>' + s[1] + '</div>').join('') +
    '</div></div>' +
    '<div class="hd mt">檢討</div>' +
    r.notes.map((n) => '<div class="sub">・' + esc(n) + '</div>').join('') +
    (r.strat && r.strat.length
      ? '<div class="hd mt">本案戰略因素</div>' +
        r.strat.map((x) => '<div class="sub">・<b>' + x.g + '</b> ' + x.n + '：' + esc(x.fx) + '</div>').join('')
      : '') +
    '<div class="hd mt">時間軸</div><div class="rev">' +
    r.ev
      .map(
        (e) =>
          '<div><span class="mono">' +
          tacRF(e.t) +
          '</span><span style="color:' +
          (col[e.ty] || 'var(--fg2)') +
          '">' +
          esc(e.s) +
          '</span></div>',
      )
      .join('') +
    '</div>' +
    quickNextHTML() +
    '</div>';
  el.hidden = false;
}
/** 關閉結案報告；這個現場已經全部處理完就直接回指揮中心，不必等收整倒數（多分區要每一區都完成，訓練由教官流程收尾） */
function tacRepClose() {
  document.getElementById('tacRep').hidden = true;
  const inc = TAC.open ? findInc(TAC.id) : null;
  if (!inc || !inc.tac || inc.train) return;
  if ((inc.tacS || [inc.tac]).every((b) => b.done)) tacClose(tacDoneTxt(inc.tac));
}
document.addEventListener('click', (e) => {
  if (evEl(e).closest('[data-rclose]')) {
    tacRepClose();
  }
});
