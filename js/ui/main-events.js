// @ts-check
// 指揮中心面板按鈕事件路由器（依領域拆分為局本部／名冊訓練／案件派遣，與主迴圈解耦）
'use strict';

// 指揮中心面板的按鈕：點擊時依 data-* 屬性分派。新增按鈕屬性時要加進 MAIN_CLICK（tests/regress.js lint 會檢查）
const MAIN_CLICK = [
  'wsp',
  'fold',
  'mrsend',
  'mrno',
  'ma',
  'wfpri',
  'wfu',
  'wfauto',
  'wfheli',
  'wfcrew',
  'wfhs',
  'wfcs',
  'sel',
  'u',
  'uc',
  'oos',
  'ret',
  'duty',
  'pkg',
  'note',
  'auto',
  'rc',
  'send',
  'req',
  'ext',
  'inspexp',
  'inspclr',
  'hzdlg',
  'fiinv',
  'fiact',
  'fievt',
  'prevsub',
  'civsub',
  'civsec',
  'civtr',
  'civact',
  'civcr',
  'civproj',
  'civmode',
  'civres',
  'civchief',
  'inspsub',
  'lodstart',
  'loddec',
  'dai',
  'defl',
  'ntriage',
  'cb',
  'shend',
  'lang',
  'stand',
  'abdrill',
  'tac',
  'buy',
  'hrplan',
  'pubspk',
  'sectip',
  'stage',
  'syncdrill',
  'flt',
  'stnv',
  'tctab',
  'depotx',
  'depotauto',
  'cert',
  'emsx',
  'newst',
  'cwk',
  'spbud',
  'cc',
  'cctog',
  'hqtab',
  'hqgear',
  'donopen',
  'doncfg',
  'donrej',
  'arrgrp',
  'arred',
  'arrsend',
  'rosterclose',
  'gosch',
  'gomtn',
  'train',
  'trainstop',
  'trainskip',
  'trbrief',
  'dtab',
  'stnhq',
  'rf',
  'ru',
  'ruc',
  'ucenter',
  'garage',
  'save',
  'mgmtrun',
  'sdprep',
  'sdgo',
  'hlaunch',
  'stfilt',
  'strep',
  'stfocus',
  'stloc',
  'mapheat',
  'mobtab',
  'optog',
  'opfocus',
  'emstab',
  'emstree',
  'emsnode',
  'emsunlock',
  'emstrain',
  'hrpol',
  'emsevalf',
  'emsfu',
  'geartab',
  'resctab',
];
const MAIN_CLICK_SEL = MAIN_CLICK.map((k) => '[data-' + k + ']').join(',') + ',#rs';

/**
 * 處理局本部、統計、預防、民力、督察、存檔、特殊日、購車與人資操作
 * @param {DOMStringMap} D
 * @returns {boolean} 是否已消費該點擊事件
 */
function handleHqClick(D) {
  if (D.cwk) {
    if (typeof councilAnswer === 'function') councilAnswer(D.cwk, false);
    dirty();
    ui();
    return true;
  }
  if (D.spbud) {
    if (typeof spbRequest === 'function') spbRequest();
    dirty();
    ui();
    return true;
  }
  if (D.optog) {
    if (typeof opinionToggle === 'function') opinionToggle();
    return true;
  }
  if (D.opfocus) {
    const id = +D.opfocus;
    const inc = S.inc.find((x) => x.id === id);
    if (inc) {
      selInc(inc.id);
      if (isMob()) setMobTab('detail');
    }
    return true;
  }
  if (D.mobtab) {
    setMobTab(D.mobtab);
    return true;
  }
  if (D.dtab) {
    dTab = D.dtab;
    dirty();
    ui();
    return true;
  }
  if (D.depotx) {
    const e = depotExpand();
    msg = e || '🏗️ 已發包訓練中心保養廠擴建工程，完工後車位增為 ' + DEPOT_TIERS[S.depotBuild.lv].bays + ' 個';
    dirty();
    ui();
    return true;
  }
  if (D.depotauto) {
    depotAutoSet(D.depotauto);
    dirty();
    ui();
    return true;
  }
  if (D.tctab) {
    TC_TAB = D.tctab === 'lv' || D.tctab === 'depot' ? D.tctab : 'cert';
    dirty();
    ui();
    return true;
  }
  if (D.stnhq) {
    // 局本部頁的「成德分隊平面圖」：成德分隊與局本部同址，地圖上點擊會開局本部
    const si = SPOT.findIndex((s) => s.n === '成德');
    if (D.stnhq === 'back') {
      selStn = null;
      hqFocus();
    } else if (si >= 0) {
      sel = null;
      selU = null;
      selStn = si;
      dirty();
      ui();
    }
    return true;
  }
  if (D.hqtab) {
    const [tb, sub] = String(D.hqtab).split(':');
    // 證照與 EMT-P 已移到訓練中心
    if (tb === 'train') {
      if (typeof emsTreeOn !== 'undefined' && emsTreeOn && typeof emsTreeClose === 'function') emsTreeClose();
      tcOpen(D.cert);
      if (isMob()) setMobTab('detail');
      return true;
    }
    if (tb === 'acct' || tb === 'hr') hqAhSub = tb === 'hr' || sub === 'hr' ? 'hr' : 'acct';
    hqTab = tb;
    if (tb === 'insp' && sub && typeof inspSub !== 'undefined') inspSub = sub;
    if (tb === 'rescue' && typeof hqRescTab !== 'undefined')
      hqRescTab = /** @type {'fleet' | 'gear'} */ (sub === 'gear' ? 'gear' : 'fleet');
    hqLastBuy = null;
    if (typeof emsTreeOn !== 'undefined' && emsTreeOn && typeof emsTreeClose === 'function') emsTreeClose();
    dirty();
    ui();
    return true;
  }
  if (D.resctab) {
    if (typeof hqRescTab !== 'undefined') hqRescTab = /** @type {'fleet' | 'gear'} */ (D.resctab);
    dirty();
    ui();
    return true;
  }
  if (D.emstab) {
    if (typeof hqEmsTab !== 'undefined') hqEmsTab = /** @type {'emoc' | 'ops' | 'eval'} */ (D.emstab);
    dirty();
    ui();
    return true;
  }
  if (D.emsfu) {
    const [op, sid] = D.emsfu.split(':');
    const id = Number(sid);
    if (op === 'add') {
      const m = emsFuAdd(id);
      if (typeof uiToast === 'function') uiToast('個案追蹤', m, 'info');
    } else emsFuDel(id);
    dirty();
    ui();
    return true;
  }
  if (D.emsevalf) {
    if (typeof hqEmsEvalFilter !== 'undefined')
      hqEmsEvalFilter = /** @type {'all' | 'exc' | 'good' | 'norm' | 'def' | 'liab'} */ (D.emsevalf);
    dirty();
    ui();
    return true;
  }
  if (D.geartab) {
    if (typeof hqGearTab !== 'undefined') hqGearTab = /** @type {'all' | 'fire' | 'rescue' | 'ems'} */ (D.geartab);
    dirty();
    ui();
    return true;
  }
  if (D.emstree) {
    if (D.emstree === 'open' && typeof emsTreeOpen === 'function') emsTreeOpen();
    else if (typeof emsTreeAct === 'function' && emsTreeAct(D.emstree)) return true;
    else if (typeof emsTreeClose === 'function') emsTreeClose();
    return true;
  }
  if (D.emsnode) {
    if (typeof emsTreeSel !== 'undefined') emsTreeSel = D.emsnode;
    if (typeof emsTreeRender === 'function') emsTreeRender();
    return true;
  }
  if (D.hrpol) {
    const [k, v] = String(D.hrpol).split(':');
    if (typeof hrSetPolicy === 'function') hrSetPolicy(k, v);
    dirty();
    ui();
    return true;
  }
  if (D.emstrain !== undefined) {
    if (typeof emsSkillSetTrain === 'function') emsSkillSetTrain(Number(D.emstrain));
    dirty();
    ui();
    return true;
  }
  if (D.emsunlock) {
    if (typeof emsProtoUnlock === 'function') {
      const err = emsProtoUnlock(D.emsunlock);
      if (err) msg = err;
    }
    if (typeof emsTreeRender === 'function') emsTreeRender();
    dirty();
    ui();
    return true;
  }
  if (D.inspsub) {
    if (typeof inspSub !== 'undefined') inspSub = D.inspsub;
    dirty();
    ui();
    return true;
  }
  if (D.lodstart) {
    const [id, mode] = String(D.lodstart).split(':');
    if (typeof lodStartInv === 'function') lodStartInv(+id, /** @type {'int' | 'ext'} */ (mode));
    dirty();
    ui();
    return true;
  }
  if (D.loddec) {
    const [id, key] = String(D.loddec).split(':');
    if (typeof lodDecide === 'function') lodDecide(+id, key);
    dirty();
    ui();
    return true;
  }
  if (D.inspexp) {
    inspExport();
    return true;
  }
  if (D.inspclr) {
    inspClear();
    dirty();
    ui();
    return true;
  }
  if (D.stfilt) {
    statsFilter = D.stfilt;
    dirty();
    ui();
    return true;
  }
  if (D.strep) {
    if (typeof statsOpenRep === 'function') statsOpenRep(+D.strep);
    dirty();
    ui();
    return true;
  }
  if (D.stfocus) {
    const sp = SPOT[+D.stfocus];
    if (sp && sp.p) {
      if (isMob()) setMobTab('map');
      if (zoom < 14) setZoom(14);
      center({ x: sp.p[0], y: sp.p[1] });
    }
    return true;
  }
  if (D.stloc) {
    const [lx, ly] = D.stloc.split(',').map(Number);
    if (Number.isFinite(lx) && Number.isFinite(ly)) {
      if (isMob()) setMobTab('map');
      if (zoom < 14) setZoom(14);
      center({ x: lx, y: ly });
    }
    return true;
  }
  if (D.mapheat) {
    mapHeatOn = !mapHeatOn;
    const zh = $('zHeat');
    if (zh) zh.classList.toggle('on', mapHeatOn);
    msg = mapHeatOn ? '地圖案件熱區與分隊負荷圖層已開啟' : '地圖案件熱區圖層已關閉';
    dirty();
    ui();
    return true;
  }
  if (D.fold) {
    UI_FOLD[D.fold] = !UI_FOLD[D.fold];
    dirty();
    ui();
    return true;
  }
  if (D.prevsub) {
    prevSub = D.prevsub;
    dirty();
    ui();
    return true;
  }
  if (D.civsub) {
    if (typeof civEnsure === 'function') civEnsure().ui.sub = D.civsub;
    dirty();
    ui();
    return true;
  }
  if (D.civsec) {
    if (typeof civEnsure === 'function') civEnsure().ui.sec = D.civsec;
    dirty();
    ui();
    return true;
  }
  if (D.civtr) {
    const [secK, trK] = String(D.civtr).split(':');
    if (typeof civRunTrain === 'function') {
      const err = civRunTrain(secK, trK);
      if (err) msg = err;
    }
    dirty();
    ui();
    return true;
  }
  if (D.civact) {
    const [secK, actK] = String(D.civact).split(':');
    if (typeof civRunAct === 'function') {
      const err = civRunAct(secK, actK);
      if (err) msg = err;
    }
    dirty();
    ui();
    return true;
  }
  if (D.civcr) {
    if (typeof civDecideCrisis === 'function') {
      const err = civDecideCrisis(D.civcr);
      if (err) msg = err;
    }
    dirty();
    ui();
    return true;
  }
  if (D.civproj) {
    if (typeof civRunProj === 'function') {
      const err = civRunProj(D.civproj);
      if (err) msg = err;
    }
    dirty();
    ui();
    return true;
  }
  if (D.civmode) {
    if (typeof civChiefSetMode === 'function') {
      const err = civChiefSetMode(D.civmode);
      if (err) msg = err;
    }
    dirty();
    ui();
    return true;
  }
  if (D.civres) {
    if (typeof civChiefSetReserve === 'function') {
      const err = civChiefSetReserve(+D.civres);
      if (err) msg = err;
    }
    dirty();
    ui();
    return true;
  }
  if (D.civchief) {
    if (D.civchief === 'exec' && typeof civChiefExec === 'function') {
      const err = civChiefExec(false);
      if (err) msg = err;
    } else if (D.civchief === 'crisis' && typeof civChiefToggleCrisis === 'function') {
      civChiefToggleCrisis();
    }
    dirty();
    ui();
    return true;
  }
  if (D.hzdlg) {
    const [a, b2] = D.hzdlg.split(':');
    msg = hazDecide(+a, b2) || msg;
    dirty();
    ui();
    return true;
  }
  if (D.fiinv) {
    const e2 = fiInvestigate(+D.fiinv);
    msg = e2 || '已派員前往火場勘查：' + (fiCase(+D.fiinv) || { n: '' }).n;
    dirty();
    ui();
    return true;
  }
  if (D.fievt) {
    msg = fiEvtDecide(D.fievt) || msg;
    dirty();
    ui();
    return true;
  }
  if (D.fiact) {
    const [a, b2] = D.fiact.split(':');
    msg = fiAct(+a, b2) || msg;
    dirty();
    ui();
    return true;
  }
  if (D.save) {
    saveAction(D.save);
    dirty();
    ui();
    return true;
  }
  if (D.sdprep) {
    sdayPrep(D.sdprep);
    dirty();
    ui();
    return true;
  }
  if (D.sdgo) {
    const [k2, l2] = String(D.sdgo).split(':');
    const er = sdaySchedule(k2, l2 === 'c' ? 'c' : +l2, true);
    if (er) msg = er;
    dirty();
    ui();
    return true;
  }
  if (D.hlaunch && typeof tacHistLaunchScenario === 'function') {
    const er = tacHistLaunchScenario(D.hlaunch);
    if (er) msg = er;
    dirty();
    ui();
    return true;
  }
  if (D.hqgear) {
    const [gk, ik, tk] = String(D.hqgear).split(':');
    hqBuyGear(gk, ik, tk);
    dirty();
    ui();
    return true;
  }
  if (D.donopen) {
    const id = +D.donopen;
    hqSecOpenId = hqSecOpenId === id ? null : id;
    dirty();
    ui();
    return true;
  }
  if (D.doncfg) {
    if (typeof garageOpen === 'function') garageOpen({ mode: 'donate', donId: +D.doncfg });
    return true;
  }
  if (D.donrej) {
    if (typeof econRejectDonation === 'function') econRejectDonation(+D.donrej);
    if (hqSecOpenId === +D.donrej) hqSecOpenId = null;
    dirty();
    ui();
    return true;
  }
  if (D.arrgrp) {
    hqArrOpen = hqArrOpen === D.arrgrp ? '' : D.arrgrp;
    dirty();
    ui();
    return true;
  }
  if (D.arred) {
    const [k, op, i] = D.arred.split('|');
    arrEdit(k, op, +i);
    dirty();
    ui();
    return true;
  }
  if (D.cc) {
    const cc = S.cc || (S.cc = { disp: 1, nurse: 0, dispOn: 1, nurseOn: 1, t: 0 });
    if (D.cc === 'disp' && cc.disp < 6 && S.money >= ECON.ccDispHire) {
      S.money -= ECON.ccDispHire;
      acctLog('staff', -ECON.ccDispHire);
      cc.disp++;
      cc.dispOn = 1;
      msg = '已增聘派遣員（在席 ' + cc.disp + '/6，維護費 ' + fmtMoney(ECON.ccDispUpkeep) + '/日）';
    }
    if (D.cc === 'nurse' && cc.nurse < 2 && S.money >= ECON.ccNurseHire) {
      S.money -= ECON.ccNurseHire;
      acctLog('staff', -ECON.ccNurseHire);
      cc.nurse++;
      cc.nurseOn = 1;
      msg = '已增聘分流護理師（在席 ' + cc.nurse + '/2，維護費 ' + fmtMoney(ECON.ccNurseUpkeep) + '/日）';
    }
    dirty();
    ui();
    return true;
  }
  if (D.cctog) {
    const cc = S.cc;
    if (cc) {
      if (D.cctog === 'disp') cc.dispOn = cc.dispOn ? 0 : 1;
      if (D.cctog === 'nurse') cc.nurseOn = cc.nurseOn ? 0 : 1;
    }
    dirty();
    ui();
    return true;
  }
  if (D.mgmtrun) {
    mgmtToggle();
    if (typeof garageOn !== 'undefined' && garageOn) garageRender();
    dh = '';
    ui();
    return true;
  }
  if (D.garage) {
    hqLastBuy = null;
    if (typeof emsTreeOn !== 'undefined' && emsTreeOn && typeof emsTreeClose === 'function') emsTreeClose();
    if (typeof garageOpen === 'function') {
      const [k, v] = String(D.garage).split(':');
      if (k === 'u') garageOpen({ unitId: +v });
      else if (k === 'tpl') garageOpen({ mode: 'tpl', cls: v || '11' });
      else garageOpen();
    }
    return true;
  }
  if (D.syncdrill) {
    if (typeof syncDrill === 'function') syncDrill(D.syncdrill);
    dirty();
    ui();
    return true;
  }
  if (D.stage) {
    if (typeof stageAct === 'function') stageAct(D.stage);
    dirty();
    ui();
    return true;
  }
  if (D.sectip) {
    if (typeof secTipNext === 'function') secTipNext();
    dirty();
    ui();
    return true;
  }
  if (D.pubspk !== undefined) {
    if (typeof pubSetSpk === 'function') pubSetSpk(D.pubspk);
    dirty();
    ui();
    return true;
  }
  if (D.hrplan) {
    const [k, v] = String(D.hrplan).split(':');
    if (typeof hrSetPlan === 'function') hrSetPlan(k, v);
    dirty();
    ui();
    return true;
  }
  if (D.buy) {
    const c = D.buy;
    const tplExtra =
      typeof vehSupports === 'function' && vehSupports(c) && VEH_STORE.autoApply[c]
        ? vehDiffCost(c, vehFactoryCfg(c, false), vehGetTemplate(c))
        : 0;
    const totP = CODE[c].c + tplExtra;
    if (shopOK(shopSt) && shopList(shopSt).some((g) => g[1].includes(c)) && S.money >= totP) {
      S.money -= totP;
      acctLog('veh', -totP);
      const u = addU(shopSt, c, true);
      hqLastBuy = u.id;
      // 輿情用：新車交車打卡文
      S.opNew = { k: 'veh', day: S.day, t: S.t, cs: u.cs, n: CODE[c].n, st: SPOT[shopSt].n };
      if (typeof hrMoraleEv === 'function') hrMoraleEv(1, '新車到位');
      msg = '已增購 ' + u.cs + '（' + CODE[c].n + '，-' + fmtMoney(totP) + '）';
      if (typeof hrWant === 'function' && S.hr && S.hr.st[shopSt]) {
        const gap = hrWant(shopSt) - S.hr.st[shopSt].auth;
        if (gap > 0) msg += '；分隊人力需求超出編制 ' + gap + ' 人，請至人事室送議會增員';
      }
    }
    dirty();
    ui();
    return true;
  }
  if (D.newst) {
    const nc = S.nst < SPOT.length ? econNewStationCost(S.nst) : null;
    if (nc && S.money >= nc.total) {
      S.money -= nc.total;
      acctLog('station', -nc.total);
      const i = S.nst++;
      // 基本配車依車輛模板（開啟自動套用者）交車；鄉間分隊另配越野警備車，其餘車輛由局庫增購或待民間捐贈充實
      for (const c of econNewStationCodes(i)) addU(i, c, true);
      if (typeof hrOnNewStation === 'function') hrOnNewStation(i);
      // 輿情用：新分隊開幕打卡文
      S.opNew = { k: 'stn', day: S.day, t: S.t, cs: '', n: '', st: SPOT[i].n };
      const nb = mcvBrigades();
      msg =
        '已成立 ' +
        SPOT[i].n +
        '分隊（-' +
        fmtMoney(nc.total) +
        (nc.extra ? '，含模板選配 ' + fmtMoney(nc.extra) : '') +
        '，配屬 1 幫浦 1 救護 1 警備' +
        (SABS[SPOT[i].n] || SABSN[SPOT[i].n] ? ' 1 越野警備' : '') +
        '）' +
        (nb && nb.length
          ? '，並新成立 ' + nb.join('、') + '！'
          : '，每日公務預算基本額度 +' + fmtMoney(ECON.stBonus) + '。');
    }
    dirty();
    ui();
    return true;
  }
  return false;
}
