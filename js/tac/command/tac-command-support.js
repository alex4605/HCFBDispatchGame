// 戰術指揮的指揮支援：事件時間軸與事件暫停、結案報告、幕僚建議、戰術畫面請求增援、
// 結構穩定度與坍塌、消防專用升降機、前進指揮所
// 接續檔：tac-reinf.js（戰術畫面請求增援、升級警戒與戰術選擇）、tac-report.js（戰術指揮的結案報告）
'use strict';
// 記錄事件；pause=1 時若玩家正在這個案件的戰術畫面，且開啟事件暫停，就暫停遊戲
/**
 * @param {Incident} inc @param {TacticalState} B @param {string} ty @param {string} s @param {number|boolean} [pause]
 * @param {number[]} [at] 發生位置 [樓層, 格]，給爆炸與倒塌的畫面用
 */
function tacEvt(inc, B, ty, s, pause, at) {
  s = tacShipWords(B, s);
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
  if (B.steel) {
    tacSteelStep(inc, B, dt);
    return;
  }
  let load = 0;
  for (const x of B.cells) if (x.ty === 'room' && x.h > 0.5) load += x.h - 0.5;
  B.dmg = Math.min(1.2, (B.dmg || 0) + (dt * 0.00012 * load) / B.stab);
  const warn = (k, lv, s) => {
    if (B.dmg >= lv && !B[k]) {
      B[k] = 1;
      radio(inc, '安全官', s);
      tacEvt(inc, B, 'struct', s, 1);
      if (k === 'sw2') tacDefAsk(inc, B);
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
    tacCollapse(inc, B, '樓板坍塌');
  }
}
/** B.cz 的樓層塌下來：壓到還在裡面的小組與受困者 @param {any} inc @param {any} B @param {string} what 塌了什麼 */
function tacCollapse(inc, B, what) {
  const fl = [...B.cz].map((f) => tacFlr(B, f)).join('、');
  radio(inc, '受理', fl + ' ' + what + '！該樓層禁止進入。');
  tacEvt(inc, B, 'collapse', fl + ' ' + what, 1);
  tacStructHold(B);
  tacDefFall(inc, B);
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
  for (const v of B.civs || [])
    if (B.cz.has(v.f) && v.state !== 'rescued' && v.state !== 'dead') {
      Object.assign(v, { hp: 0, state: 'dead', revealed: 1 });
      B.lost++;
      repLose(3, '受困者罹難', inc);
      radio(inc, '受理', tacNm(B, v.f, v.c) + '一名民眾遭坍塌罹難（評鑑 -3）。');
    }
  for (const x of B.cells)
    if (B.cz.has(x.f) && x.hid) {
      B.lost += x.hid;
      x.hid = 0;
    }
}
// ===== 消防專用升降機：消防模式下往返起火層下兩層以下的樓層 =====
// 升降機可到的最高樓層：起火層下兩層；火在地下室時可到頂樓
const tacElevTop = (B) => (B.of < B.bf ? B.F - 1 : B.of - 2);
function tacElevOK(B, a, b) {
  return B.elOn && Math.max(a, b) <= tacElevTop(B) && Math.min(a, b) >= B.bf;
}
function tacElevStep(inc, B, dt) {
  tacLiftStep(B, dt);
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
    const lob = tacLiftLob(B);
    for (let f = B.bf; f <= tacElevTop(B); f++)
      if (tacCel(B, f, lob < 0 ? 0 : lob).s > 0.6) {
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
      ask.map((p) => tacAskAt(inc, B, p)).join('、') +
        '可以詢問' +
        (B.ship ? '船上' : B.out ? '現場' : '屋內') +
        '狀況，請派一組去問。',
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
  // 火還沒收完，能入室的組卻都在休息或等空瓶灌好
  if (!nf && B.cells.some((x) => x.h > 0.05 || x.emb) && tacNoFresh(inc, B)) {
    const dry = B.sq.filter((q) => q.refill === 'none' && !tacIn(q)).length;
    add(
      1,
      '入室小組都要休息' +
        (dry ? '，其中 ' + dry + ' 組在等氣瓶灌好' : '') +
        '：建議請求加派幫浦車輪替，新到的組自己帶滿瓶。' +
        (dry >= 3 && B.st.air ? '再加一輛救助車，灌瓶快一倍。' : ''),
    );
  }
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
          tacFdWhere(B) +
          '防火門' +
          TAC_FDN[d.t] +
          (d.t === 'wedge'
            ? '：建議派員到' + tacFdWhere(B) + '門控，把門關上。'
            : '：樓梯會進煙，受困者避難與搜索改走另一座樓梯。'),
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
