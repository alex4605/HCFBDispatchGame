// @ts-check
// 指揮中心面板的按鈕：每個 data-xxx 屬性對應表裡一個同名的處理函式。新增按鈕只要在表裡加一項，不用另外登記
// 本檔是局本部各科室的按鈕；車輛、名冊與案件的按鈕，以及點擊事件的掛載在 main-events-click.js
'use strict';

/** 處理函式回傳這個值：畫面已經自己處理好，不用再重畫 */
const CLICK_OWN = 1;
/** 值可以是空字串的按鈕（空值也有意義） */
const CLICK_BLANK = new Set(['emstrain', 'pubspk', 'trbrief']);

/**
 * 依按鈕的 data-* 屬性找到對應的處理函式並執行；同一顆按鈕有兩個屬性時，表裡排前面的優先
 * @param {Record<string, (v: any, x: any, D: any) => any>} T
 * @param {any} D 按鈕的 dataset
 * @param {any} x 按鈕元素，或目前選取的案件
 * @param {() => void} redraw
 * @returns {boolean} 是否有對應的按鈕
 */
function clickRun(T, D, x, redraw) {
  const k = Object.keys(T).find((n) => D[n] || (D[n] !== undefined && CLICK_BLANK.has(n)));
  if (!k) return false;
  if (T[k](D[k], x, D) !== CLICK_OWN) redraw();
  return true;
}
function clickRedraw() {
  dirty();
  ui();
}

/** 局本部、統計、預防、民力、督察、存檔、特殊日、購車與人資 @type {Record<string, (v: any, b: any, D: any) => any>} */
const HQ_CLICK = {
  cwk(v) {
    councilAnswer(v, false);
  },
  spbud() {
    spbRequest();
  },
  optog() {
    opinionToggle();
    return CLICK_OWN;
  },
  opfocus(v) {
    const inc = findInc(+v);
    if (inc) {
      selInc(inc.id);
      if (isMob()) setMobTab('detail');
    }
    return CLICK_OWN;
  },
  mobtab(v) {
    setMobTab(v);
    return CLICK_OWN;
  },
  dtab(v) {
    dTab = v;
  },
  depotx() {
    const e = depotExpand();
    msg = e || '🏗️ 已發包訓練中心保養廠擴建工程，完工後車位增為 ' + DEPOT_TIERS[S.depotBuild.lv].bays + ' 個';
  },
  depotauto(v) {
    depotAutoSet(v);
  },
  tctab(v) {
    TC_TAB = v === 'lv' || v === 'depot' ? v : 'cert';
  },
  stnhq(v) {
    // 局本部頁的「成德分隊平面圖」：成德分隊與局本部同址，地圖上點擊會開局本部
    const si = SPOT.findIndex((s) => s.kind === 'hq');
    if (v === 'back') {
      selStn = null;
      hqFocus();
    } else if (si >= 0) {
      sel = null;
      selU = null;
      selStn = si;
      clickRedraw();
    }
    return CLICK_OWN;
  },
  hospv(v) {
    // 緊急救護科的醫院量能看板：開啟該院急診平面圖
    if (v === 'back') {
      selHosp = null;
      hqFocus('ems');
      return CLICK_OWN;
    }
    sel = null;
    selU = null;
    selStn = null;
    selHosp = +v;
    selHospHq = true;
  },
  hqtab(v, b, D) {
    const [tb, sub] = String(v).split(':');
    // 證照與 EMT-P 已移到訓練中心
    if (tb === 'train') {
      if (emsTreeOn) emsTreeClose();
      tcOpen(D.cert);
      if (isMob()) setMobTab('detail');
      return CLICK_OWN;
    }
    if (tb === 'acct' || tb === 'hr') hqAhSub = tb === 'hr' || sub === 'hr' ? 'hr' : 'acct';
    hqTab = tb;
    if (tb === 'insp' && sub) inspSub = sub;
    if (tb === 'ems' && sub) hqEmsTab = /** @type {'emoc' | 'ops' | 'eval'} */ (sub);
    if (tb === 'rescue') hqRescTab = /** @type {'fleet' | 'gear'} */ (sub === 'gear' ? 'gear' : 'fleet');
    hqLastBuy = null;
    if (emsTreeOn) emsTreeClose();
  },
  resctab(v) {
    hqRescTab = /** @type {'fleet' | 'gear'} */ (v);
  },
  emstab(v) {
    hqEmsTab = /** @type {'emoc' | 'ops' | 'eval'} */ (v);
  },
  emsevalf(v) {
    hqEmsEvalFilter = /** @type {'all' | 'exc' | 'good' | 'norm' | 'def' | 'liab'} */ (v);
  },
  geartab(v) {
    hqGearTab = /** @type {'all' | 'fire' | 'rescue' | 'ems'} */ (v);
  },
  emstree(v) {
    if (v === 'open') emsTreeOpen();
    else if (!emsTreeAct(v)) emsTreeClose();
    return CLICK_OWN;
  },
  emsnode(v) {
    emsTreeSel = v;
    emsTreeRender();
    return CLICK_OWN;
  },
  hrpol(v) {
    const [k, to] = String(v).split(':');
    hrSetPolicy(k, to);
  },
  emstrain(v) {
    emsSkillSetTrain(Number(v));
  },
  emsunlock(v) {
    msg = emsProtoUnlock(v) || msg;
    emsTreeRender();
  },
  inspsub(v) {
    inspSub = v;
  },
  lodstart(v) {
    const [id, mode] = String(v).split(':');
    lodStartInv(+id, /** @type {'int' | 'ext'} */ (mode));
  },
  loddec(v) {
    const [id, key] = String(v).split(':');
    lodDecide(+id, key);
  },
  inspexp() {
    inspExport();
    return CLICK_OWN;
  },
  inspclr() {
    inspClear();
  },
  stfilt(v) {
    statsFilter = v;
  },
  strep(v) {
    statsOpenRep(+v);
  },
  stfocus(v) {
    const sp = SPOT[+v];
    if (sp && sp.p) {
      if (isMob()) setMobTab('map');
      if (zoom < 14) setZoom(14);
      center({ x: sp.p[0], y: sp.p[1] });
    }
    return CLICK_OWN;
  },
  stloc(v) {
    const [lx, ly] = v.split(',').map(Number);
    if (Number.isFinite(lx) && Number.isFinite(ly)) {
      if (isMob()) setMobTab('map');
      if (zoom < 14) setZoom(14);
      center({ x: lx, y: ly });
    }
    return CLICK_OWN;
  },
  mapheat() {
    mapHeatOn = !mapHeatOn;
    const zh = $('zHeat');
    if (zh) zh.classList.toggle('on', mapHeatOn);
    msg = mapHeatOn ? '地圖案件熱區與分隊負荷圖層已開啟' : '地圖案件熱區圖層已關閉';
  },
  prevsub(v) {
    prevSub = v;
  },
  civsub(v) {
    civEnsure().ui.sub = v;
  },
  civsec(v) {
    civEnsure().ui.sec = v;
  },
  civtr(v) {
    const [secK, trK] = String(v).split(':');
    msg = civRunTrain(secK, trK) || msg;
  },
  civact(v) {
    const [secK, actK] = String(v).split(':');
    msg = civRunAct(secK, actK) || msg;
  },
  civcr(v) {
    msg = civDecideCrisis(v) || msg;
  },
  civproj(v) {
    msg = civRunProj(v) || msg;
  },
  civmode(v) {
    msg = civChiefSetMode(v) || msg;
  },
  civres(v) {
    msg = civChiefSetReserve(+v) || msg;
  },
  civchief(v) {
    if (v === 'exec') msg = civChiefExec(false) || msg;
    else if (v === 'crisis') civChiefToggleCrisis();
  },
  hzdlg(v) {
    const [id, key] = v.split(':');
    msg = hazDecide(+id, key) || msg;
  },
  fiinv(v) {
    const e2 = fiInvestigate(+v);
    msg = e2 || '已派員前往火場勘查：' + (fiCase(+v) || { n: '' }).n;
  },
  fievt(v) {
    msg = fiEvtDecide(v) || msg;
  },
  fiact(v) {
    const [id, key] = v.split(':');
    msg = fiAct(+id, key) || msg;
  },
  save(v) {
    saveAction(v);
  },
  sdprep(v) {
    sdayPrep(v);
  },
  sdgo(v) {
    const [k2, l2] = String(v).split(':');
    msg = sdaySchedule(k2, l2 === 'c' ? 'c' : +l2, true) || msg;
  },
  hlaunch(v) {
    msg = tacHistLaunchScenario(v) || msg;
  },
  hqgear(v) {
    const [gk, ik, tk] = String(v).split(':');
    hqBuyGear(gk, ik, tk);
  },
  doncfg(v) {
    garageOpen({ mode: 'donate', donId: +v });
    return CLICK_OWN;
  },
  donrej(v) {
    econRejectDonation(+v);
  },
  arrgrp(v) {
    hqArrOpen = hqArrOpen === v ? '' : v;
  },
  arred(v) {
    const [k, op, i] = v.split('|');
    arrEdit(k, op, +i);
  },
  cc(v) {
    const cc = S.cc || (S.cc = { disp: 1, nurse: 0, dispOn: 1, nurseOn: 1, t: 0 });
    if (v === 'disp' && cc.disp < 6 && S.money >= ECON.ccDispHire) {
      S.money -= ECON.ccDispHire;
      acctLog('staff', -ECON.ccDispHire);
      cc.disp++;
      cc.dispOn = 1;
      msg = '已增聘派遣員（在席 ' + cc.disp + '/6，維護費 ' + fmtMoney(ECON.ccDispUpkeep) + '/日）';
    }
    if (v === 'nurse' && cc.nurse < 2 && S.money >= ECON.ccNurseHire) {
      S.money -= ECON.ccNurseHire;
      acctLog('staff', -ECON.ccNurseHire);
      cc.nurse++;
      cc.nurseOn = 1;
      msg = '已增聘分流護理師（在席 ' + cc.nurse + '/2，維護費 ' + fmtMoney(ECON.ccNurseUpkeep) + '/日）';
    }
  },
  cctog(v) {
    const cc = S.cc;
    if (cc) {
      if (v === 'disp') cc.dispOn = cc.dispOn ? 0 : 1;
      if (v === 'nurse') cc.nurseOn = cc.nurseOn ? 0 : 1;
    }
  },
  mgmtrun() {
    mgmtToggle();
    if (garageOn) garageRender();
    dh = '';
  },
  garage(v) {
    hqLastBuy = null;
    if (emsTreeOn) emsTreeClose();
    const [k, x] = String(v).split(':');
    if (k === 'u') garageOpen({ unitId: +x });
    else if (k === 'tpl') garageOpen({ mode: 'tpl', cls: x || '11' });
    else garageOpen();
    return CLICK_OWN;
  },
  syncdrill(v) {
    syncDrill(v);
  },
  stage(v) {
    stageAct(v);
  },
  sectip() {
    secTipNext();
  },
  pubspk(v) {
    pubSetSpk(v);
  },
  hrplan(v) {
    const [k, to] = String(v).split(':');
    hrSetPlan(k, to);
  },
  buy(v) {
    const c = String(v);
    const tplExtra =
      vehSupports(c) && VEH_STORE.autoApply[c] ? vehDiffCost(c, vehFactoryCfg(c, false), vehGetTemplate(c)) : 0;
    const totP = CODE[c].c + tplExtra;
    if (shopOK(shopSt) && shopList(shopSt).some((g) => g[1].includes(c)) && S.money >= totP) {
      S.money -= totP;
      acctLog('veh', -totP);
      const u = addU(shopSt, c, true);
      hqLastBuy = u.id;
      // 輿情用：新車交車打卡文
      S.opNew = { k: 'veh', day: S.day, t: S.t, cs: u.cs, n: CODE[c].n, st: SPOT[shopSt].n };
      hrMoraleEv(1, '新車到位');
      msg = '已增購 ' + u.cs + '（' + CODE[c].n + '，-' + fmtMoney(totP) + '）';
      if (S.hr && S.hr.st[shopSt]) {
        const gap = hrWant(shopSt) - S.hr.st[shopSt].auth;
        if (gap > 0) msg += '；分隊人力需求超出編制 ' + gap + ' 人，請至人事室送議會增員';
      }
    }
  },
  newst() {
    const nc = S.nst < SPOT.length ? econNewStationCost(S.nst) : null;
    if (nc && S.money >= nc.total) {
      S.money -= nc.total;
      acctLog('station', -nc.total);
      const i = S.nst++;
      // 基本配車依車輛模板（開啟自動套用者）交車；鄉間分隊另配越野警備車，其餘車輛由局庫增購或待民間捐贈充實
      for (const c of econNewStationCodes(i)) addU(i, c, true);
      hrOnNewStation(i);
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
  },
};

/** @param {any} D @returns {boolean} 是否已消費該點擊事件 */
const handleHqClick = (D) => clickRun(HQ_CLICK, D, null, clickRedraw);
