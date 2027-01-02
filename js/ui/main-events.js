// @ts-check
// 指揮中心面板的按鈕：每個 data-xxx 屬性對應表裡一個同名的處理函式（見 click-table.js）
// 本檔是局本部各科室的按鈕；車輛、名冊與案件的按鈕，以及點擊事件的掛載在 main-events-click.js
'use strict';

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
    const e = depotExpand(),
      B = S.depotBuild;
    msg = e || !B ? e : '🏗️ 已發包訓練中心保養廠擴建工程，完工後車位增為 ' + DEPOT_TIERS[B.lv].bays + ' 個';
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
    return undefined;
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
    // 改裝、大修、汰換、報廢已移到訓練中心的保養廠
    if (tb === 'depot') {
      if (emsTreeOn) emsTreeClose();
      depotOpen(sub);
      if (isMob()) setMobTab('detail');
      return CLICK_OWN;
    }
    const same = sel === HQ_ID && hqTab === tb;
    hqTab = tb;
    hqSubTab(tb, sub);
    hqLastBuy = null;
    if (emsTreeOn) emsTreeClose();
    hqTop(!!sub, same);
    return undefined;
  },
  rebuild(v) {
    const bad = rbStart(+v),
      n = +v === RB_CC ? '勤指中心' : stnName(+v);
    msg = bad || n + '開始重建，第 ' + (S.day + RB_DAYS) + ' 天完工';
  },
  resctab(v) {
    hqRescTab = /** @type {'buy' | 'gear'} */ (v);
    hqTop(true, true);
  },
  emstab(v) {
    hqEmsTab = /** @type {'emoc' | 'ops' | 'eval'} */ (v);
    hqTop(true, true);
  },
  emsevalf(v) {
    hqEmsEvalFilter = /** @type {'all' | 'exc' | 'good' | 'norm' | 'def' | 'liab'} */ (v);
  },
  geartab(v) {
    hqGearTab = /** @type {'all' | 'fire' | 'rescue' | 'ems'} */ (v);
  },
  emstree(v) {
    if (v === 'open') emsTreeOpen();
    else if (v.startsWith('open:')) emsTreeOpen(v.slice(5));
    else if (!emsTreeAct(v)) emsTreeClose();
    return CLICK_OWN;
  },
  ambc(v) {
    ambcDemoAct(String(v));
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
  hrcare(v) {
    hrCareSet(String(v));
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
    hqTop(true, true);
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
    hqTop(true, true);
  },
  civsub(v) {
    civEnsure().ui.sub = v;
    hqTop(true, true);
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
    saveAction(v, saveLoadShow);
  },
  sdprep(v) {
    sdayPrep(v);
  },
  showprep(v) {
    showPrep(v);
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
  dongear(v) {
    donGearAct(String(v));
  },
  donpick(v) {
    donGearPickUnit(String(v));
  },
  lgset(v) {
    lgSet(v);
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
  rangedrill(v) {
    rangeDrill(v);
  },
  stage(v) {
    stageAct(v);
  },
  chiefnext(v) {
    chiefNext(v);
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
      if (stnFull(shopSt)) {
        msg = stnFullWhy(shopSt) + '，先移撥車輛、擴建或換一個分隊';
        return;
      }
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
        if (gap > 0) msg += '；分隊人力需求超出編制 ' + gap + ' 人，請到市議會提員額案';
      }
    }
  },
  newst() {
    newStGo();
  },
  nspick(v) {
    newStPick(String(v));
  },
  nsall() {
    fit();
    if (isMob()) setMobTab('map');
  },
  nsmap(v) {
    const s = SPOT.find((x) => x.n === v);
    if (!s) return;
    // 施工中的只看位置，不動正在挑的地點
    if (stnWips().some((o) => o.n === v)) flyTo({ x: s.p[0], y: s.p[1] });
    else newStPick(String(v));
    if (isMob()) setMobTab('map');
  },
  nssize(v) {
    if (STN_SIZES[v]) NEWST.z = v;
  },
  nsfac(v) {
    NEWST.fac = STN_FAC[v] ? String(v) : '';
  },
  stngo(v) {
    sel = null;
    selU = null;
    selHosp = null;
    selStn = +v;
    stnPage = 'visit';
    flyTo({ x: SPOT[+v].p[0], y: SPOT[+v].p[1] });
  },
  stnexp() {
    if (selStn === null) return;
    const si = selStn,
      P = stnExpPlan(si);
    // 動工後不能取消：再按一次才發包
    if (P && !stnExpWhy(si) && S.money >= P.total && stnFacArm !== si + ':exp') {
      stnFacArm = si + ':exp';
      msg = stnName(si) + '擴建成' + STN_SIZES[P.z].n + '要 ' + fmtMoney(P.total) + '，動工後不能取消。再按一次就動工';
      return;
    }
    stnFacArm = '';
    const bad = stnExpStart(si),
      e = stnExpWip(si);
    msg = bad || !P || !e ? bad : '🏗️ ' + stnName(si) + '開始擴建，第 ' + e.due + ' 天完工；施工期間照常出勤';
  },
  stnfac(v) {
    if (selStn === null) return;
    const si = selStn,
      k0 = stnFac(si);
    // 拆掉現有設施不能復原：同一個選項再按一次才動工
    if (k0 && stnFacArm !== si + ':' + v) {
      stnFacArm = si + ':' + v;
      msg = '改建會拆掉現有的' + STN_FAC[k0].n + '，不退費。確定要改成' + STN_FAC[v].n + '，再按一次';
      return;
    }
    stnFacArm = '';
    const bad = stnFacBuild(si, String(v));
    msg = bad || stnName(si) + '四樓開始施工：' + STN_FAC[v].n + '，第 ' + (S.day + STN_FAC[v].days) + ' 天完工';
    if (!bad) UI_FOLD.stnFac = false;
  },
};

/** 四樓改建或擴建等著再按一次的「分隊:設施」，擴建是「分隊:exp」 */
let stnFacArm = '';
/** @param {any} D @returns {boolean} 是否已消費該點擊事件 */
const handleHqClick = (D) => clickRun(HQ_CLICK, D, null, clickRedraw);
