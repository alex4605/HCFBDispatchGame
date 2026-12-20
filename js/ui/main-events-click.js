// 主畫面點擊：名冊改隸、名冊與案件點選、點擊路由
// 由 main-events.js 拆出：載入順序緊接在 main-events.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

/**
 * 處理名冊、車輛保養／歸隊、互助支援、消防學校訓練與公務派遣
 * @param {DOMStringMap} D
 * @param {HTMLElement} b
 * @returns {boolean} 是否已消費該點擊事件
 */
/** 名冊移撥（拖曳或選單）：成功後重繪，失敗顯示原因 @param {number} id @param {number} si */
function rosterRehome(id, si) {
  const u = S.units.find((x) => x.id === id);
  if (!u) return;
  const why = unitRehome(u, si);
  if (why) msg = (u.cs || '') + ' 無法移撥：' + why;
  rsh = '';
  dirty();
  ui();
}
function handleRosterUnitClick(D, b) {
  if (D.rf) {
    rosterFilter = D.rf;
    rsh = '';
    ui();
    return true;
  }
  if (D.ru) {
    const id = +D.ru;
    rosterSelU = rosterSelU === id ? null : id;
    rsh = '';
    ui();
    return true;
  }
  if (D.ruc) {
    rosterSelU = null;
    rsh = '';
    ui();
    return true;
  }
  if (D.ucenter) {
    const uid2 = +D.ucenter;
    const u = S.units.find((x) => x.id === uid2);
    rosterOn = false;
    rsh = '';
    if (u) {
      selU = u.id;
      if (isMob()) setMobTab('map');
      center(u);
    }
    dirty();
    ui();
    return true;
  }
  if (D.mrsend) {
    const mrId = +D.mrsend;
    const r = (S.mr || []).find((x) => x.id === mrId);
    if (r) mrSend(r);
    dirty();
    return true;
  }
  if (D.mrno) {
    const mrId = +D.mrno;
    S.mr = (S.mr || []).filter((x) => x.id !== mrId);
    sel = null;
    msg = '已婉拒支援請求';
    dirty();
    return true;
  }
  if (D.rosterclose) {
    rosterOn = false;
    rsh = '';
    return true;
  }
  if (D.uc) {
    selU = null;
    dirty();
    return true;
  }
  if (D.oos) {
    const uid2 = +D.oos;
    const u = S.units.find((x) => x.id === uid2);
    if (u && u.st === 'idle') {
      u.st = 'oos';
      u.oosT = 60;
      u.oosReason = '例行保養';
    }
    dirty();
    return true;
  }
  if (D.cert) {
    certClick(D.cert);
    dirty();
    ui();
    return true;
  }
  if (D.emsx) {
    const [k, v] = String(D.emsx).split(':');
    if (typeof emsXSet === 'function') emsXSet(k, v);
    dirty();
    ui();
    return true;
  }
  if (D.stnv) {
    const [act, si, arg] = String(D.stnv).split(':');
    if (typeof stnAct === 'function') stnAct(act, +si, arg);
    dirty();
    ui();
    return true;
  }
  if (D.flt) {
    const [act, id] = String(D.flt).split(':');
    if (typeof fleetAct === 'function') fleetAct(act, +id);
    dirty();
    ui();
    return true;
  }
  if (D.ret) {
    const uid2 = +D.ret;
    const u = S.units.find((x) => x.id === uid2);
    if (u && u.st === 'oos' && !u.gone && (!u.oosReason || u.oosReason === '例行保養')) {
      u.st = 'idle';
      u.oosT = 0;
      u.oosReason = '';
    }
    dirty();
    return true;
  }
  if (D.sel) {
    if (!b.closest('#calls')) {
      selInc(+D.sel);
      if (isMob()) setMobTab('detail');
    }
    return true;
  }
  // 消防學校
  if (D.gosch) {
    sel = SCHOOL_ID;
    selU = null;
    if (SCHOOL) center({ x: SCHOOL.p[0], y: SCHOOL.p[1] });
    if (isMob()) setMobTab('detail');
    dirty();
    return true;
  }
  // 田埔山域訓練場
  if (D.gomtn) {
    sel = MTN_TC_ID;
    selU = null;
    if (typeof MTN_TC !== 'undefined' && MTN_TC) center({ x: MTN_TC.p[0], y: MTN_TC.p[1] });
    if (isMob()) setMobTab('detail');
    dirty();
    return true;
  }
  if (D.train) {
    trainStart(+D.train);
    return true;
  }
  if (D.trainstop) {
    trainEnd('已放棄訓練。');
    return true;
  }
  if (D.trainskip) {
    trainSkip();
    return true;
  }
  if (D.trbrief !== undefined) {
    if (!b.closest('#tac')) {
      trainFold(D.trbrief);
      ui();
    }
    return true; // 戰術側欄的同一按鈕由 tac-view.js 處理
  }
  if (D.duty) {
    const uid2 = +D.duty;
    const u = S.units.find((x) => x.id === uid2),
      d = S.duties.find((x) => x.id === sel);
    if (u && d && !d.unit && !dutySend(d, u)) msg = u.cs + ' 無法抵達勤務地點';
    dirty();
    return true;
  }
  return false;
}

/**
 * 處理選中案件的勤務派遣、線上指導（DAI）、跨單位協調與接管現場指揮
 * @param {Incident} inc
 * @param {DOMStringMap} D
 */
function handleIncidentClick(inc, D) {
  if (D.tac) {
    if (tacUnlocked() || inc.train) tacOpen(inc);
    else msg = '需先通過消防學校三關訓練，才能接管現場指揮權';
    dirty();
    return;
  }
  if (D.note) {
    const el = $('note'),
      er = $('nerr');
    if (!el.value.trim()) {
      if (er) er.textContent = '輸入內容後再儲存';
      return;
    }
    inc.note = el.value.trim().slice(0, 30);
    dirty();
    return;
  }
  if (D.defl && !inc.defl) {
    const ag = KIND[inc.k].defl;
    if (inc.pm.special) {
      inc.defl = 1;
      S.rep -= 4;
      msg = ag + '回覆：現場有人受傷或危及安全，仍應由消防處理（評鑑 -4）';
      radio(inc, '受理', ag + '回覆本案涉及人員受傷，不予受理，請消防隊續處。');
    } else {
      const g = repGain(0.8);
      S.score += 30;
      S.solved++;
      msg = '已轉報' + ag + '受理：' + KIND[inc.k].n + ' ' + inc.addr + '（評鑑 +' + g.toFixed(1) + '）';
      if (typeof pubOnRefer === 'function') pubOnRefer(/動保|農業/.test(ag) ? 'animal' : 'nonemg');
      if (typeof statsRecord === 'function') statsRecord(inc, 1, g);
      release(inc, 0);
      S.inc.splice(S.inc.indexOf(inc), 1);
      if (sel === inc.id) sel = null;
    }
    dirty();
    return;
  }
  if (D.wsp) {
    msg = wspClick(inc, D.wsp) || '供水鏈已調整';
    dirty();
    return;
  }
  if (D.lang && typeof langInterp === 'function') {
    const r = langInterp(inc, false);
    if (r) msg = r;
    dirty();
    return;
  }
  if (D.shend && typeof shoreQuit === 'function') {
    if (shoreQuit(inc) && sel === inc.id) sel = null;
    dirty();
    return;
  }
  if (D.cb && typeof unclearCanCallback === 'function' && unclearCanCallback(inc)) {
    const r = unclearCallback(inc);
    msg = r.msg;
    if (r.closePrank) {
      // 證實惡作劇：免派車結案
      const g = repGain(0.6);
      S.score += 20;
      S.solved++;
      if (typeof statsRecord === 'function') statsRecord(inc, 1, g);
      release(inc, 0);
      S.inc.splice(S.inc.indexOf(inc), 1);
      if (sel === inc.id) sel = null;
      msg += '（評鑑 +' + g.toFixed(1) + '）';
    }
    dirty();
    return;
  }
  if (D.ntriage && inc.nurseTriage && inc.nurseTriage.nonUrgent && !inc.rev) {
    const nt = inc.nurseTriage;
    const T = S.t - inc.t0;
    if (D.ntriage === 'advise') {
      if (nt.hiddenCrit) {
        nt.nonUrgent = 0;
        nt.action = 'escalated';
        inc.pm.als = true;
        S.rep -= 3;
        // 藏著的危急病況浮現（例如頭暈其實是小腦中風）：改判主訴
        const M0 = inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
        const hi = M0 && M0.hidTo && typeof medIdxByImp === 'function' ? medIdxByImp(M0.hidTo) : -1;
        if (hi >= 0) {
          inc.pm.cc = hi;
          // 已量過的生命徵象跟著惡化，避免「過敏性休克」卻 BP 150
          if (inc.pm.vs1) inc.pm.vs1 = vsOf(MED[hi], 0, 0);
          if (inc.pm.vs2) inc.pm.vs2 = vsOf(MED[hi], 1, 0);
        }
        const hidTxt = hi >= 0 ? '，疑似' + MED[hi].imp.replace(/^疑似/, '') : '';
        inc.log.push({
          w: '台',
          s:
            '（分流護理師）複評時病患症狀加劇' +
            (hidTxt || '且伴隨胸悶頭暈') +
            '，已立即中止勸導並請求儘速派遣救護車！',
          t: T,
        });
        msg = '分流複評警示：' + (inc.nm || KIND[inc.k].n) + ' 症狀惡化' + hidTxt + '，仍須派遣救護車！（評鑑 -3）';
      } else {
        const g = repGain(0.9);
        S.score += 45;
        S.solved++;
        S.nurseSaved = (S.nurseSaved || 0) + 1;
        if (typeof pubOnRefer === 'function') pubOnRefer('nonemg');
        msg =
          '分流護理師衛教結案：' +
          (inc.nm || KIND[inc.k].n) +
          ' ' +
          inc.addr +
          '（免派救護車，評鑑 +' +
          g.toFixed(1) +
          '）';
        if (typeof emsEvaluateCase === 'function') emsEvaluateCase(inc, 1, { diverted: true });
        if (typeof statsRecord === 'function') statsRecord(inc, 1, g);
        release(inc, 0);
        S.inc.splice(S.inc.indexOf(inc), 1);
        if (sel === inc.id) sel = null;
      }
    } else if (D.ntriage === 'defer' && nt.action !== 'defer') {
      nt.action = 'defer';
      inc.left += 120;
      inc.max = Math.max(inc.max, inc.left);
      inc.log.push({
        w: '台',
        s: '（分流護理師）已向報案人衛教並說明列為次優先緩派，如有惡化請立即再次撥打 119。',
        t: T,
      });
      msg = '已列為次優先緩派：' + (inc.nm || KIND[inc.k].n) + '（應派時限 +120 秒）';
    }
    dirty();
    return;
  }
  if (D.dai && !inc.dai) {
    const m = D.dai,
      T = S.t - inc.t0;
    if (m === 'dead') {
      inc.dai = 'none';
      const L2 = [
        ['台', '我知道這很難受，我需要問你幾個問題，好嗎？'],
        ['民', '……好。'],
        ['台', '請問他的身體摸起來是冰冷、僵硬的嗎？'],
        ['民', '是……已經冷掉了，手臂也彎不動。'],
        ['台', '皮膚上有沒有出現暗紫色的斑塊？'],
        ['民', '有，背後那邊顏色很深。'],
        ['台', '好，這樣的情況不需要進行心肺復甦術。請不要移動他，也不要碰觸現場其他東西。'],
        ['台', '你先到屋外或門口等候，救護與警方都在路上，你不是一個人。'],
      ];
      L2.forEach((x, i) => inc.log.push({ w: x[0], s: x[1], t: T + i * 2.2 }));
    } else if (m === 'cpr') {
      if (inc.pm.ohca) {
        emsDaCpr(inc, '');
      } else {
        inc.dai = 'none';
        inc.log.push({ w: '台', s: '請確認一下他有沒有呼吸？', t: T });
        inc.log.push({ w: '民', s: '有，他會喘也叫得動，只是很不舒服。', t: T + 2 });
        inc.log.push({ w: '台', s: '那先不用壓胸，讓他採舒適姿勢，救護車馬上到。', t: T + 4 });
      }
    } else {
      inc.dai = m;
      const line =
        m === 'birth'
          ? '讓產婦側躺、深呼吸不要用力，準備乾淨毛巾，我在線上陪您到救護車抵達。'
          : m === 'bleed'
            ? '拿乾淨的布直接壓住傷口，用力壓不要放開，不要綁緊肢體。'
            : '請所有人往樓下或上風處疏散，低姿勢用濕毛巾摀住口鼻，不要搭電梯。';
      inc.log.push({ w: '台', s: line, t: T });
      inc.log.push({ w: '民', s: '好，我照做。', t: T + 2 });
    }
    dirty();
    return;
  }
  if (D.ma) {
    maCall(inc, D.ma);
    if (typeof sfxPtt === 'function') sfxPtt('disp');
    dirty();
    return;
  }
  if (D.ext) {
    if (D.ext === 'pol') callPol(inc);
    if (D.ext === 'epa') epaCall(inc);
    if (D.ext === 'pio') callPioneer(inc);
    if (D.ext === 'pow' && inc.pow === 0) {
      inc.pow = 1;
      inc.powT = 30 + rng() * 30;
      radio(inc, '受理', '已通報電力公司，預估 ' + Math.ceil(inc.powT) + ' 秒完成斷電。');
    }
    if (typeof sfxPtt === 'function') sfxPtt('disp');
    dirty();
    return;
  }
  if (D.req) {
    answer(inc, D.req === '1', false);
    if (typeof sfxPtt === 'function') sfxPtt('disp');
    dirty();
    return;
  }
  if (D.stand) {
    const keep = new Set();
    const cnt = inc.need.map(() => 0);
    for (const u of onScene(inc)) {
      let used = 0;
      for (let i2 = 0; i2 < inc.need.length; i2++)
        if (cnt[i2] < inc.need[i2].n && match(inc.need[i2], u)) {
          cnt[i2]++;
          used = 1;
        }
      if (used) keep.add(u.id);
    }
    let n2 = 0;
    for (const u of onScene(inc).slice())
      if (!keep.has(u.id)) {
        u.inc = null;
        crewDown(u);
        home(u);
        n2++;
      }
    msg = n2 ? '已解除 ' + n2 + ' 輛多餘車輛返隊' : '現場沒有多餘車輛';
    if (n2) {
      radio(inc, '受理', '現場多餘車輛 ' + n2 + ' 輛解除任務返隊。');
      if (typeof sfxPtt === 'function') sfxPtt('disp');
    }
    dirty();
    return;
  }
  if (D.abdrill) {
    if (typeof sdayAbortDrill === 'function') sdayAbortDrill(inc);
    if (typeof sfxPtt === 'function') sfxPtt('disp');
    dirty();
    return;
  }
  if (D.arrsend) {
    if (!arrSend(inc) && !msg) msg = '此案類 ARR 目前沒有可派遣的車輛';
    if (typeof sfxPtt === 'function') sfxPtt('disp');
    dirty();
    return;
  }
  if (D.pkg) {
    const pi = +D.pkg;
    if (pi < 3) {
      if (!sendLv(inc, pi + 1) && !msg) msg = '已派遣' + LVN[(inc.al || 0) | 0] + '火警編組';
    } else sendPkg(inc, PKG[pi]);
    if (typeof sfxPtt === 'function') sfxPtt('disp');
    dirty();
    return;
  }
  if (D.auto) {
    inc.rcHold = 0;
    auto(inc);
    if (typeof sfxPtt === 'function') sfxPtt('disp');
    dirty();
    return;
  }
  if (D.rc) {
    const uid2 = +D.rc;
    const u = S.units.find((x) => x.id === uid2);
    if (u) {
      u.inc = null;
      crewDown(u);
      home(u);
      if (inc.rev) inc.rcHold = S.t + 60;
      if (typeof sfxPtt === 'function') sfxPtt('disp');
    }
    dirty();
    return;
  }
  if (D.send) {
    const uid2 = +D.send;
    const u = S.units.find((x) => x.id === uid2);
    if (u && u.st === 'idle') {
      send(inc, u, D.mode || null);
      if (typeof sfxPtt === 'function') sfxPtt('disp');
    }
    dirty();
  }
}

/** 掛載指揮中心全域點擊與表單事件分派 */
function bindMainClickRouter() {
  document.body.addEventListener('click', (e) => {
    const el = evEl(e);
    if (el.id === 'emsTreeModal' && typeof emsTreeClose === 'function') {
      emsTreeClose();
      return;
    }
    const appEl = $('app');
    if (appEl && appEl.classList.contains('mob-menu-open') && !el.closest('#btnMobMenu,.hdr-extra')) {
      appEl.classList.remove('mob-menu-open');
    }

    const f = el.closest('[data-fold]');
    if (f && f.dataset.fold) {
      const k = f.dataset.fold;
      FOLD[k] = !FOLD[k];
      UI_FOLD[k] = !UI_FOLD[k];
      dirty();
      ui();
      return;
    }

    const up = el.closest('[data-up]');
    if (up) {
      const incUp = S.inc.find((x) => x.id === sel);
      if (incUp) {
        msg = '';
        const al = (incUp.al || 0) | 0;
        if (al < 1) msg = '請先派遣一級火警';
        else if (al >= 3) msg = '已是三級火警編組';
        else if (!sendLv(incUp, al + 1) && !msg) msg = '無法升級';
        dirty();
        ui();
      }
      return;
    }

    const b = el.closest(MAIN_CLICK_SEL);
    if (!b) return;
    msg = '';
    const D = b.dataset;

    if (handleHqClick(D)) return;
    if (handleRosterUnitClick(D, b)) return;

    const wi = S.inc.find((x) => x.id === sel);
    if (wi && wfClick(wi, D)) {
      dirty();
      return;
    }
    if (b.id === 'rs') {
      reset();
      bgScale = 0;
      dirty();
      return;
    }
    if (!wi) return;
    handleIncidentClick(wi, D);
  });

  document.body.addEventListener('input', (e) => {
    if (evEl(e).id === 'note') {
      const er = $('nerr');
      if (er) er.textContent = '';
    }
  });

  document.body.addEventListener('change', (e) => {
    const t = /** @type {HTMLInputElement} */ (e.target);
    if (t.id === 'selSt') {
      shopSt = +t.value;
      dh = '';
      ui();
    }
    if (t.dataset && t.dataset.rmv && t.value !== '') rosterRehome(+t.dataset.rmv, +t.value);
    if (t.dataset && t.dataset.arradd && t.value) {
      arrEdit(t.dataset.arradd, 'add', t.value);
      dirty();
      ui();
    }
  });
  // 名冊拖曳移撥：把待命車輛拖到其他分隊列
  const rp = $('roster');
  if (rp) {
    rp.addEventListener('dragstart', (e) => {
      const c =
        /** @type {HTMLElement} */ (e.target).closest && /** @type {HTMLElement} */ (e.target).closest('[data-ru]');
      if (!c || !e.dataTransfer) return;
      e.dataTransfer.setData('text/plain', c.getAttribute('data-ru') || '');
      e.dataTransfer.effectAllowed = 'move';
      rp.classList.add('dragging');
    });
    rp.addEventListener('dragend', () => {
      rp.classList.remove('dragging');
      for (const el of rp.querySelectorAll('.rs.dropok')) el.classList.remove('dropok');
    });
    rp.addEventListener('dragover', (e) => {
      const r =
        /** @type {HTMLElement} */ (e.target).closest && /** @type {HTMLElement} */ (e.target).closest('[data-rst]');
      if (!r) return;
      e.preventDefault();
      for (const el of rp.querySelectorAll('.rs.dropok')) if (el !== r) el.classList.remove('dropok');
      r.classList.add('dropok');
    });
    rp.addEventListener('drop', (e) => {
      const r =
        /** @type {HTMLElement} */ (e.target).closest && /** @type {HTMLElement} */ (e.target).closest('[data-rst]');
      if (!r || !e.dataTransfer) return;
      e.preventDefault();
      r.classList.remove('dropok');
      rp.classList.remove('dragging');
      rosterRehome(+e.dataTransfer.getData('text/plain'), +(r.getAttribute('data-rst') || -1));
    });
  }
}
