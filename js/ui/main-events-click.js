// 主畫面點擊：名冊改隸、名冊與案件點選、點擊路由
// 由 main-events.js 拆出：載入順序緊接在 main-events.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

/** 名冊移撥（拖曳或選單）：成功後重繪，失敗顯示原因 @param {number} id @param {number} si */
function rosterRehome(id, si) {
  const u = findUnit(id);
  if (!u) return;
  const why = unitRehome(u, si);
  if (why) msg = (u.cs || '') + ' 無法移撥：' + why;
  rsh = '';
  dirty();
  ui();
}

/** 名冊、車輛保養／歸隊、互助支援、消防學校訓練與公務派遣；b 為按鈕元素 @type {Record<string, (v: any, b: any, D: any) => any>} */
const UNIT_CLICK = {
  rf(v) {
    rosterFilter = v;
    rsh = '';
  },
  ru(v) {
    const id = +v;
    rosterSelU = rosterSelU === id ? null : id;
    rsh = '';
  },
  ruc() {
    rosterSelU = null;
    rsh = '';
  },
  ucenter(v) {
    const u = findUnit(+v);
    rosterOn = false;
    rsh = '';
    if (u) {
      selU = u.id;
      if (isMob()) setMobTab('map');
      center(u);
    }
  },
  mrsend(v) {
    const r = (S.mr || []).find((x) => x.id === +v);
    if (r) mrSend(r);
  },
  mrno(v) {
    const r = (S.mr || []).find((x) => x.id === +v);
    if (r) mrDecline(r);
  },
  mrtog(v) {
    const [rid, id] = v.split(':').map(Number),
      r = (S.mr || []).find((x) => x.id === rid);
    if (r) mrToggle(r, id);
  },
  rosterclose() {
    rosterOn = false;
    rsh = '';
    return CLICK_OWN;
  },
  uc() {
    selU = null;
  },
  oos(v) {
    const u = findUnit(+v);
    if (u && u.st === 'idle') {
      u.st = 'oos';
      u.oosT = 60;
      u.oosReason = '例行保養';
    }
  },
  cert(v) {
    certClick(v);
  },
  emsx(v) {
    const [k, to] = String(v).split(':');
    emsXSet(k, to);
  },
  hospact(v) {
    const [act, hi] = String(v).split(':');
    hospAct(act, +hi);
  },
  stnv(v) {
    const [act, si, arg, code] = String(v).split(':');
    stnAct(act, +si, arg, code);
  },
  stnpage(v) {
    stnPage = v === 'cars' ? 'cars' : 'visit';
    stnStepOpen = -1;
  },
  flt(v) {
    const [act, id] = String(v).split(':');
    fleetPress(act, +id);
  },
  ret(v) {
    const u = findUnit(+v);
    if (u && oosCanReturn(u)) {
      u.st = 'idle';
      u.oosT = 0;
      u.oosReason = '';
    }
  },
  sel(v, b) {
    if (!b.closest('#calls')) {
      selInc(+v);
      if (isMob()) setMobTab('detail');
    }
    return CLICK_OWN;
  },
  // 消防學校
  gosch() {
    sel = SCHOOL_ID;
    selU = null;
    if (SCHOOL) center({ x: SCHOOL.p[0], y: SCHOOL.p[1] });
    if (isMob()) setMobTab('detail');
  },
  // 市政府、市議會、警察局局本部與大型場所；警察局訓練中心
  goplace(v) {
    placeGo(v);
    if (isMob()) setMobTab('detail');
  },
  venchk(v) {
    venueQueue(v);
  },
  mallchk() {
    mallCheck();
  },
  gopoltc() {
    sel = POL_TC_ID;
    selU = null;
    if (POL_TC) center({ x: POL_TC.p[0], y: POL_TC.p[1] });
    if (isMob()) setMobTab('detail');
  },
  // 田埔山域訓練場
  gomtn() {
    sel = MTN_TC_ID;
    selU = null;
    if (MTN_TC) center({ x: MTN_TC.p[0], y: MTN_TC.p[1] });
    if (isMob()) setMobTab('detail');
  },
  train(v) {
    trainStart(+v);
    return CLICK_OWN;
  },
  trainstop() {
    trainEnd('已放棄訓練。');
    return CLICK_OWN;
  },
  trainskip() {
    trainSkip();
    return CLICK_OWN;
  },
  trbrief(v, b) {
    // 戰術側欄的同一按鈕由 tac-click.js 處理；那邊重畫後按鈕可能已經被換掉（不在頁面上），不能再切一次
    if (b.isConnected && !b.closest('#tac')) {
      trainFold(v);
      ui();
    }
    return CLICK_OWN;
  },
  duty(v) {
    const u = findUnit(+v),
      d0 = S.duties.find((x) => x.id === sel),
      d = d0 && dutyMates(d0).find((x) => !x.unit);
    if (u && d && !dutySend(d, u)) msg = u.cs + ' 無法抵達勤務地點';
  },
  dutyall() {
    const d = S.duties.find((x) => x.id === sel);
    if (d && !dutySendAll(d)) msg = '目前沒有能抵達的待命車';
  },
};

/** 免派車、在勤指中心就結案：記統計並移出案件清單 @param {any} inc @param {number} g 得到的評鑑分數 */
/** 選中案件的勤務派遣、線上指導（DAI）、跨單位協調與接管現場指揮 @type {Record<string, (v: any, inc: any, D: any) => any>} */
const INC_CLICK = {
  tac(v, inc) {
    if (tacUnlocked() || inc.train) tacOpen(inc);
    else msg = '需先通過消防學校三關訓練，才能接管現場指揮權';
  },
  note(v, inc) {
    const el = $('note'),
      er = $('nerr');
    if (!el.value.trim()) {
      if (er) er.textContent = '輸入內容後再儲存';
      return CLICK_OWN;
    }
    inc.note = el.value.trim().slice(0, 30);
    return undefined;
  },
  defl(v, inc) {
    if (inc.defl) return CLICK_OWN;
    const ag = KIND[inc.k].defl;
    if (inc.pm.special) {
      inc.defl = 1;
      repLose(4, '轉報被退回', inc);
      msg = ag + '回覆：現場有人受傷或危及安全，仍應由消防處理（評鑑 -4）';
      radio(inc, '受理', ag + '回覆本案涉及人員受傷，不予受理，請消防隊續處。');
    } else referOut(inc);
    return undefined;
  },
  keep(v, inc) {
    if (!referDue(inc)) return CLICK_OWN;
    inc.pm.keep = 1;
    inc.log.push({ w: '台', s: '這件改由本局出勤，我們會派人過去。', t: S.t - inc.t0 });
    msg = '已留下由本局出勤：' + KIND[inc.k].n + ' ' + inc.addr + '，請派車';
    return undefined;
  },
  wye(v, inc) {
    msg = wyeClick(inc);
  },
  wsp(v, inc) {
    msg = wspClick(inc, v) || '供水鏈已調整';
  },
  lang(v, inc) {
    msg = langInterp(inc, false) || msg;
  },
  shend(v, inc) {
    if (shoreQuit(inc) && sel === inc.id) sel = null;
  },
  chm(v, inc) {
    chPick(inc, v);
  },
  ffm(v, inc) {
    ffPick(inc, v);
  },
  sfh(v, inc) {
    if (v === 'stay') sfStay(inc);
    else if (sfHand(inc)) msg = '搜索已交接，消防人車歸隊：' + inc.addr;
    else msg = sfHandWhy(inc);
  },
  cb(v, inc) {
    if (!unclearCanCallback(inc)) return CLICK_OWN;
    const r = unclearCallback(inc);
    msg = r.msg;
    if (r.closePrank) {
      // 證實惡作劇：免派車結案
      const g = repGain(0.6, '查證惡作劇', inc);
      S.score += 20;
      S.solved++;
      inc.nm = KIND[inc.k].n;
      incCloseByDesk(inc, g);
      msg += '（評鑑 +' + g.toFixed(1) + '）';
    }
    return undefined;
  },
  ntriage(v, inc) {
    if (!(inc.nurseTriage && inc.nurseTriage.nonUrgent && !inc.rev)) return CLICK_OWN;
    const nt = inc.nurseTriage;
    const T = S.t - inc.t0;
    if (v === 'advise') {
      if (nt.hiddenCrit) {
        nt.nonUrgent = 0;
        nt.action = 'escalated';
        inc.pm.als = true;
        repLose(3, '分流後病況惡化', inc);
        // 藏著的危急病況浮現（例如頭暈其實是小腦中風）：改判主訴
        const M0 = inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
        const hi = M0 && M0.hidTo ? medIdxByImp(M0.hidTo) : -1;
        if (hi >= 0) {
          inc.pm.cc = hi;
          // 已量過的生命徵象跟著惡化，避免「過敏性休克」卻 BP 150
          if (inc.pm.vs1) inc.pm.vs1 = ptmMeasure(inc, vsOf(MED[hi]));
          if (inc.pm.vs2) inc.pm.vs2 = ptmMeasure(inc, vsOf(MED[hi]));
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
        const g = repGain(0.9, '護理師分流', inc);
        S.score += 45;
        S.solved++;
        S.nurseSaved = (S.nurseSaved || 0) + 1;
        pubOnRefer('nonemg');
        msg =
          '分流護理師衛教結案：' +
          (inc.nm || KIND[inc.k].n) +
          ' ' +
          inc.addr +
          '（免派救護車，評鑑 +' +
          g.toFixed(1) +
          '）';
        emsEvaluateCase(inc, 1, { diverted: true });
        incCloseByDesk(inc, g);
      }
    } else if (v === 'defer' && nt.action !== 'defer') {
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
    return undefined;
  },
  dai(v, inc) {
    if (inc.dai) return CLICK_OWN;
    const m = v,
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
    return undefined;
  },
  borrow(v, inc) {
    borrowOpen(inc);
  },
  ma(v, inc) {
    maCall(inc, v);
    sfxPtt('disp');
  },
  ext(v, inc) {
    if (v === 'pol') callPol(inc);
    if (v === 'epa') epaCall(inc);
    if (v === 'cga') cgaCall(inc);
    if (v.startsWith('cga:')) cgaModeSet(inc, v.slice(4));
    if (v === 'pio') {
      achPioneer(inc);
      callPioneer(inc);
    }
    if (v === 'pow') powCall(inc, '');
    sfxPtt('disp');
  },
  req(v, inc) {
    answer(inc, v === '1', false);
    sfxPtt('disp');
  },
  stand(v, inc) {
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
      if (!keep.has(u.id) && !ambBusy(u)) {
        u.inc = null;
        crewDown(u);
        home(u);
        n2++;
      }
    msg = n2 ? '已解除 ' + n2 + ' 輛多餘車輛返隊' : '現場沒有多餘車輛';
    if (n2) {
      radio(inc, '受理', '現場多餘車輛 ' + n2 + ' 輛解除任務返隊。');
      sfxPtt('disp');
    }
  },
  abdrill(v, inc) {
    sdayAbortDrill(inc);
    sfxPtt('disp');
  },
  arrsend(v, inc) {
    if (!arrSend(inc) && !msg) msg = '此案類 ARR 目前沒有可派遣的車輛';
    sfxPtt('disp');
  },
  pkg(v, inc) {
    const pi = +v;
    if (pi < 3) {
      if (!sendLv(inc, pi + 1) && !msg) msg = '已派遣' + LVN[(inc.al || 0) | 0] + '火警編組';
    } else sendPkg(inc, PKG[pi]);
    sfxPtt('disp');
  },
  auto(v, inc) {
    inc.rcHold = 0;
    relClear(inc);
    auto(inc);
    sfxPtt('disp');
  },
  rc(v, inc) {
    const u = findUnit(+v);
    if (u && ambBusy(u)) {
      msg = u.cs + ' 車上有傷患，送醫交接完才能返隊';
    } else if (u) {
      u.inc = null;
      crewDown(u);
      home(u);
      if (inc.rev) inc.rcHold = S.t + 60;
      sfxPtt('disp');
    }
  },
  send(v, inc, D) {
    const u = findUnit(+v);
    if (u && u.st === 'idle') {
      relDel(inc, u);
      send(inc, u, D.mode || null);
      sfxPtt('disp');
    }
  },
};
/** @param {any} inc @param {any} D */
const handleIncidentClick = (inc, D) => clickRun(INC_CLICK, D, inc, dirty);

/** 山林火災的按鈕由 wfClick（wildfire-view.js）處理 */
const WF_CLICK = ['wfpri', 'wfu', 'wfauto', 'wfheli', 'wfcrew', 'wfhs', 'wfcs'];
const MAIN_CLICK_SEL =
  clickSel(HQ_CLICK, UNIT_CLICK, INC_CLICK) + WF_CLICK.map((k) => ',[data-' + k + ']').join('') + ',#rs';

/** 掛載指揮中心全域點擊與表單事件分派 */
function bindMainClickRouter() {
  document.body.addEventListener('click', (e) => {
    if (TITLE.on) return; // 遊戲選單開著：由 title.js 處理
    const el = evEl(e);
    if (el.id === 'emsTreeModal') {
      emsTreeClose();
      return;
    }
    const appEl = $('app');
    if (appEl && appEl.classList.contains('mob-menu-open') && !el.closest('#btnMobMenu,.hdr-extra')) {
      appEl.classList.remove('mob-menu-open');
    }

    if (el.closest('[data-hqoffice]')) {
      hqOfficeToggle();
      dirty();
      ui();
      return;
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
      const incUp = findInc(sel);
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
    if (clickRun(UNIT_CLICK, D, b, clickRedraw)) return;

    const wi = findInc(sel);
    if (wi && wfClick(wi, D)) {
      dirty();
      return;
    }
    if (b.id === 'rs') {
      titleOpen('new');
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
