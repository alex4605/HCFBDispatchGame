// 每幀模擬更新 step()：時間、進線、車輛移動與狀態、公務勤務
'use strict';
// 模擬步進中（分區指揮的 onScene 只在戰術畫面互動時依「目前檢視分區」過濾）
let simStepping = false;
/** @param {number} dt */
function step(dt) {
  simStepping = true;
  try {
    // 上一輪派遣的出勤指令先播報，維持「出勤 → 途中回報」的通聯順序
    if (RADIO_DQ.size) radioFlushDispatch();
    stepCore(dt);
  } finally {
    simStepping = false;
  }
}
/** 評鑑歸零即去職：全程式只在這裡判斷，扣分的地方只管扣 */
function repCheck() {
  if (S.rep > 0) return;
  S.rep = 0;
  S.over = true;
}
/** @param {number} dt */
function stepCore(dt) {
  if (S.over) return;
  rbStep();
  reindex();
  S.t += dt;
  if (S.t > DAY_LEN * S.day) {
    S.day++;
    // 到場時間 KPI 先結算（影響評鑑與議會關係，進而影響當天撥入的預算）
    kpiDaily();
    councilDaily();
    rbDaily();
    termDaily();
    traitDaily();
    syncDaily();
    depotDaily();
    econDailyTick();
    sdayDaily();
    pubDaily();
    hazDaily();
    venueDaily();
    fiDaily();
    civDaily();
    lodDaily();
    lodRiskDaily();
    emsSkillDaily();
    emsDohDaily();
    emsFuDaily();
    hrDaily();
    certDaily();
    emsXDaily();
    fleetDaily();
    statsDaily();
    stageDaily();
    dayRepDaily();
    repCheck(); // 先判斷再自動存檔，不把已去職的局面存進去
    saveAuto();
  }
  mallStep(dt);
  if (!TRAIN.inc) {
    if (S.crashCd > 0) S.crashCd = Math.max(0, S.crashCd - dt);
    S.donT = (S.donT === undefined ? 105 : S.donT) - dt;
    if (S.donT <= 0) {
      S.donT = 135 + rng() * 75;
      econTryDonate(false, false);
    }
  }
  if (!TRAIN.inc) S.spawn -= dt;
  if (S.spawn <= 0) {
    if (!traitSpawn()) spawn();
    S.spawn = spawnGap();
  }
  if (!TRAIN.inc) S.dspawn -= dt;
  if (S.dspawn <= 0) {
    spawnDuty();
    S.dspawn = 130 + rng() * 80;
  }
  sdayStep(dt);
  caseXStep();
  hrStep(dt);
  fleetStep(dt);
  trafficStep(dt);
  depotTick();
  depotAutoStep(dt);
  for (const u of S.units) stepUnit(u, dt);
  if (S.units.some((u) => u.gone)) {
    S.units = S.units.filter((u) => !u.gone);
    if (selU && !S.units.some((u) => u.id === selU)) selU = null;
    reindex();
  }
  stepDuties(dt);
  hazAuto();
  stnRtAuto();
  stnDrillTick();
  if (!TRAIN.inc) mrStep(dt);
  // 玩家在戰術畫面時，由戰略 AI 代理指揮中心；平時若有增聘派遣員／護理師則由指揮中心人力協助
  if (TAC.open) stratAI(dt);
  else stepCC(dt);
  for (let i = S.inc.length - 1; i >= 0; i--) stepIncident(i, dt);
  repCheck();
}
// 指揮中心增聘人力（派遣員自動派遣、分流護理師線上急救分流）
/** @param {number} dt */
function stepCC(dt) {
  const cc = S.cc;
  if (!cc || (!cc.disp && !cc.nurse)) return;
  cc.t = (cc.t || 0) - dt;
  if (cc.t > 0) return;
  cc.t = cc.disp >= 6 ? 1.6 : cc.disp >= 5 ? 2.1 : cc.disp >= 4 ? 2.8 : cc.disp >= 3 ? 4.5 : cc.disp === 2 ? 7 : 10;
  // 派遣員士氣：倦怠時派遣變慢、只派最低限度；熱忱時較快、預先加派
  const ccm = ccMorale();
  cc.t *= ccPaceMult(ccm);
  // 每席派出一件後要忙一段時間（js/sim/cc-load.js）；滿線時案件排隊，嚴重的先派
  let free = ccFree();
  for (const inc of ccOrder()) {
    if (inc.train || !addrKnown(inc) || guideHold(inc)) continue;
    const d = KIND[inc.k];
    // 分流護理師：自動判斷 OHCA 啟動 DA-CPR＋推播急救先鋒，以及生產／外傷線上指導
    if (cc.nurse > 0 && cc.nurseOn) {
      const deadCase = inc.pm.cc !== undefined && MED[inc.pm.cc] && MED[inc.pm.cc].dead;
      if (inc.pm.ohca && !inc.dai) emsDaCpr(inc, '（分流護理師）確認無呼吸，');
      if (inc.pm.ohca && !inc.pio) callPioneer(inc);
      if (inc.k === 'birth' && !inc.dai) {
        inc.dai = 'birth';
        inc.log.push({
          w: '台',
          s: '（分流護理師）讓產婦側躺深呼吸不要用力，準備乾淨毛巾等候救護車。',
          t: S.t - inc.t0,
        });
      }
      if (d.cls === '救助' && !deadCase && !inc.dai && inc.pm.trap > 0) {
        inc.dai = 'bleed';
        inc.log.push({ w: '台', s: '（分流護理師）請先以乾淨布料直接加壓止血，切勿任意搬動傷患。', t: S.t - inc.t0 });
      }
    }
    // 增聘派遣員：自動為已確認位置的進線案件派遣／補派、通報台電斷電／警方／化災隊，並回覆一般現場請求（同時能派幾件看空席）
    // 已交給轄區分隊善後、進入收整階段或指揮官剛手動撤回車輛之案件，不重複派車回場
    const noAuto = incNoAutoDisp(inc) || inc.rcHold > S.t;
    const notifyOk = ccNotifyReady(inc, ccm);
    if (cc.disp > 0 && cc.dispOn && !noAuto && notifyOk) {
      if (d.pow && inc.pow === 0) {
        inc.pow = 1;
        inc.powT = 30 + rng() * 30;
        radio(inc, '受理', '（增聘派遣員）已自動通報電力公司，預估 ' + Math.ceil(inc.powT) + ' 秒完成斷電。');
      }
      if ((d.pol || polNeedsAuto(inc)) && inc.pol === POL_ST.none) callPol(inc);
      if (EPA_K(inc.k) && inc.k !== 'gasstn' && !inc.epa && inc.rev) epaCall(inc, 1);
    }
    if (cc.disp > 0 && cc.dispOn && !noAuto) {
      if (inc.req) answer(inc, true, false);
      if (!onScene(inc).length) {
        const waitTriage = inc.nurseTriage && inc.nurseTriage.nonUrgent && !inc.nurseTriage.action && S.t - inc.t0 < 18;
        const n0 = ccUnits(inc);
        if (n0) delete inc.ccHold;
        if (!waitTriage && free <= 0) {
          if (!n0 && inc.ccHold === undefined) inc.ccHold = S.t;
        } else if (!waitTriage) {
          // 玩家自訂過此案類 ARR：自動派遣改依 ARR 初派
          if (arrCustom(arrKey(inc))) {
            arrSend(inc);
            reindex();
          } else if (d.cls === '火警' && !d.wild && !d.road && !(inc.al | 0)) {
            sendLv(inc, ccFireLv(inc, ccm));
            reindex();
          }
          auto(inc);
          reindex();
          // 有派出車才佔席（車還在路上的案件不重複計）；沒有車可派就換下一件
          if (ccUnits(inc) > n0) {
            ccNoteWait(inc);
            ccTake(n0 ? CC_JOB_REFILL : ccJobT(), ccm);
            free--;
          }
        }
      } else if (free > 0 && inc.rev && cc.disp >= 2 && ccRefillOk(ccm)) {
        const fw = fill(inc, 0);
        if (inc.need.some((g, idx) => fw[idx] < g.n)) {
          const n0 = ccUnits(inc);
          auto(inc);
          reindex();
          if (ccUnits(inc) > n0) {
            ccTake(CC_JOB_REFILL, ccm);
            free--;
          }
        }
      }
    }
  }
  // 有案件在排隊：席位一空就接，不等下一輪
  if (S.inc.some((x) => x.ccHold !== undefined)) cc.t = Math.min(cc.t, 1.5);
  // 公務勤務：增聘派遣員在案件之後代為指派（保留各分隊應變量，時限將到才不保留）
  if (cc.disp > 0 && cc.dispOn)
    for (const dd of S.duties) {
      if (free <= 0) break;
      if (!dd.unit && dutyAutoSend(dd, true)) {
        msg = '（增聘派遣員）已指派公務：' + dd.n;
        ccTake(CC_JOB_DUTY, ccm);
        free--;
      }
    }
}
// 單一車輛：報停計時、整裝、補水、公務、沿路徑移動與抵達後的狀態轉換
/** @param {Unit} u @param {number} dt */
function stepUnit(u, dt) {
  // 支援外縣市：派出期間不在轄區，時間到返回分隊待命
  if (u.st === 'away') {
    // 有行程階段的支援車隊：整裝、開往邊界、外縣市、返隊（mutual-road.js）
    if (u.awPh && mrAwayStep(u, dt)) return;
    u.awayT -= dt;
    if (u.awayT <= 0) {
      u.st = 'idle';
      u.awayTo = null;
      crewDown(u);
    }
    return;
  }
  if (u.st === 'oos') {
    // 保養廠車位滿：排隊中的車報停計時不動（depot.js）
    if (depotWaiting(u)) return;
    // 分隊重建中：換日才會換好（rebuild.js）
    if (rbHeld(u)) return;
    u.oosT -= dt;
    if (u.oosT <= 0) {
      if (u.oosReason === '例行保養') fleetService(u);
      u.st = 'idle';
      u.oosT = 0;
      u.oosReason = '';
    }
    return;
  }
  if (u.st === 'tx') {
    u.txT = (u.txT || 0) + dt;
    if (!u.path.length || u.txT > 150) {
      u.wait = emsHandoverWait(u);
      u.st = 'give';
      u.clean = 1;
      u.txT = 0;
      return;
    }
  }
  // 被拖車拖著走的救生艇：跟著拖車移動
  if ((u.towBy || u.towId) && boatTowStep(u)) return;
  if (u.turn > 0) {
    u.turn -= dt;
    return;
  }
  if (u.docT > 0 && u.st === 'go') {
    medLoad(u, dt);
    return;
  }
  if (u.wait > 0) {
    u.wait -= dt;
    if (u.wait <= 0) {
      if (u.clean) {
        u.clean = 0;
        u.st = 'clean';
        u.wait = HAND_CLEAN;
      } else {
        if (u.st === 'clean' && u.inc != null) {
          const ic = findInc(u.inc);
          if (ic && ic.ph >= ic.phs.length - 2) ic.work = ic.dur;
          u.inc = null;
        }
        if (u.trainee && u.trInc && TRAIN.inc === u.trInc) {
          const tic = findInc(u.trInc);
          if (tic) {
            const p = pathTo(u, tic);
            u.inc = tic.id;
            u.st = 'go';
            u.parked = 0;
            u.turn = 0;
            u.path = p && p.length ? p : [[tic.ax, tic.ay]];
            reindex();
            radio(tic, u.cs, '醫院交接清消完成，返回演訓現場支援後送。');
            return;
          }
        }
        // 戰術畫面指定「完成後返回現場」：清消完直接回到原案件
        if (u.st === 'clean' && u.retInc) {
          const ric = findInc(u.retInc);
          u.retInc = 0;
          const p = ric && !ric.wrap && pathTo(u, ric);
          if (p && p.length) {
            u.inc = ric.id;
            u.st = 'go';
            u.parked = 0;
            u.turn = 0;
            u.path = p;
            reindex();
            radio(ric, u.cs, '醫院交接、清消完成，返回現場支援。');
            return;
          }
        }
        home(u);
        unitBackFuel(u, null);
      }
    }
    return;
  }
  if (u.st === 'filling') {
    const cap = CODE[u.code].cap;
    u.tank = Math.min(cap, u.tank + FILLRATE * dt);
    if (u.tank >= cap) {
      const inc2 = findInc(u.back);
      if (inc2) {
        const p = pathTo(u, inc2);
        if (p) {
          u.path = p;
          u.st = 'go';
          u.inc = inc2.id;
          u.parked = 0;
          u.back = null;
          radio(inc2, u.cs, '補水完成，滿載返回現場。');
        } else {
          u.back = null;
          home(u);
        }
      } else {
        u.back = null;
        home(u);
      }
    }
    return;
  }
  if (u.st === 'duty') {
    const d = S.duties.find((x) => x.id === u.duty);
    if (!d) {
      home(u);
      u.duty = null;
    } else {
      d.run -= dt;
      if (d.run <= 0) {
        const g = repGain(d.rep || 2, '公務完成');
        S.score += d.sc || 50;
        msg = '公務完成：' + d.n + '（評鑑 +' + g.toFixed(1) + '）';
        if (d.haz) hazInspDone(d);
        if (d.fi) fiDutyDone(d);
        // 駐點期間低機率轉成真實案件（煙火灼傷觀眾等），就近成案待派
        if (d.ev && rng() < d.ev[1]) {
          const ni = spawn({
            k: d.ev[0],
            where: (x, y) => Math.abs(x - d.x) + Math.abs(y - d.y) <= 6,
            ov: d.ev[2]
              ? {
                  nm: d.ev[2],
                  sc: ['我們在看煙火，有火花掉下來燒到觀眾', '手臂和臉都燙傷了，起水泡', medIdxByImp('二度燙傷')],
                  pm: { cc: medIdxByImp('二度燙傷') },
                }
              : null,
          });
          if (ni) msg += '；駐點期間現場有人受傷，已成立「' + (ni.nm || KIND[ni.k].n) + '」案件待派';
        }
        S.duties.splice(S.duties.indexOf(d), 1);
        u.duty = null;
        home(u);
      }
    }
    return;
  }
  if (u.path.length) {
    const t = u.path[0],
      tk = K(t[0], t[1]),
      tc = t[2] ? 4 : kcls(tk, modeOf(u.code)) || (HWL[tk] ? 4 : 2);
    const sdMul = sdayUnitSlow(u, tk);
    const trfMul = trafficUnitSlow(u, tk) * cxRoadSlow(tk) * tacRdApproachM(u);
    const sigMul = trafficStepSignal(u, tk, dt);
    if (sigMul > 0 && econStepCrash(u, dt)) return;
    if (u.jam === 2) trafficTryReroute(u);
    const sp = CODE[u.code].s * MULT[tc] * (u.vstats ? u.vstats.speedMult : 1) * sdMul * trfMul * sigMul * dt;
    const dx = t[0] - u.x,
      dy = t[1] - u.y,
      d = Math.hypot(dx, dy);
    if (d > 1e-4) {
      u.hd = Math.atan2(dy, dx);
    } else if (u.path.length > 1) {
      const nt = u.path[1],
        ndx = nt[0] - u.x,
        ndy = nt[1] - u.y;
      if (Math.hypot(ndx, ndy) > 1e-4) u.hd = Math.atan2(ndy, ndx);
    }
    if (sp > 0) {
      if (d <= sp) {
        u.x = t[0];
        u.y = t[1];
        u.path.shift();
        if (u.path.length) {
          const nt = u.path[0],
            ndx = nt[0] - u.x,
            ndy = nt[1] - u.y;
          if (Math.hypot(ndx, ndy) > 1e-4) u.hd = Math.atan2(ndy, ndx);
        }
      } else {
        u.x += (dx / d) * sp;
        u.y += (dy / d) * sp;
      }
    }
    if (!u.path.length) {
      u.jam = 0;
      u.sigWait = 0;
      u.evp = 0;
      u._sigStopT = 0;
      u._sigKey = undefined;
      if (u.st === 'go') {
        if (medStop(u)) return;
        if (!u.parked && stagePark(u)) u.parked = 1;
        else {
          u.parked = 1;
          arrive(u);
        }
      } else if (u.st === 'fill') u.st = 'filling';
      else if (u.st === 'dgo') {
        const d2 = S.duties.find((x) => x.id === u.duty);
        if (d2) {
          u.st = 'duty';
          d2.run = d2.dur;
        } else {
          u.duty = null;
          home(u);
        }
      } else if (u.st === 'hosp') {
        if (emsHospRefuse(u)) return;
        u.wait = emsHandoverWait(u);
        u.st = 'give';
      } else if (u.st === 'tx') {
        u.wait = emsHandoverWait(u);
        u.st = 'give';
        u.clean = 1;
      } else {
        u.st = 'idle';
        crewDown(u);
        u.tank = CODE[u.code].cap || 0;
        // 戰術現場有隊員受傷或殉職：返隊後報停
        if (u.oosAfter) {
          u.st = 'oos';
          u.oosT = u.oosAfter;
          u.oosAfter = 0;
          return;
        }
        if (unitGoreOos(u)) return;
        if (rng() < 0.04) {
          u.st = 'oos';
          u.oosT = 45 + rng() * 45;
        }
      }
    }
  } else {
    u.jam = 0;
    u.sigWait = 0;
    u.evp = 0;
    u._sigStopT = 0;
    u._sigKey = undefined;
    if (u.st === 'go') {
      if (medStop(u)) return;
      if (!u.parked && stagePark(u)) u.parked = 1;
      else {
        u.parked = 1;
        arrive(u);
      }
    } else if (u.st === 'dgo') {
      const d2 = S.duties.find((x) => x.id === u.duty);
      if (d2) {
        u.st = 'duty';
        d2.run = d2.dur;
      } else {
        u.duty = null;
        home(u);
      }
    } else if (u.st === 'fill') {
      u.st = 'filling';
    } else if (u.st === 'back') {
      u.st = 'idle';
      crewDown(u);
      u.tank = CODE[u.code].cap || 0;
      unitGoreOos(u);
    } else if (u.st === 'hosp') {
      if (emsHospRefuse(u)) return;
      u.wait = emsHandoverWait(u);
      u.st = 'give';
    } else if (u.st === 'tx') {
      u.wait = emsHandoverWait(u);
      u.st = 'give';
      u.clean = 1;
    }
  }
}
// 公務勤務：逾時未派遣扣評鑑
function stepDuties(dt) {
  for (let i = S.duties.length - 1; i >= 0; i--) {
    const d = S.duties[i];
    if (d.unit) continue;
    if (d.civ) {
      civCarRetry(d);
      if (d.unit) continue;
    }
    if (!TAC.open) d.left -= dt; // 戰術畫面開著時公務時限暫停
    if (d.left <= 0 && d.civ) {
      msg = '沒有警備車可派，「' + d.n + '」改由義消自行調車';
      S.duties.splice(i, 1);
      if (sel === d.id) sel = null;
    } else if (d.left <= 0) {
      repLose(3, '公務未派遣');
      msg = '公務未派遣：' + d.n + '（評鑑 -3）';
      S.duties.splice(i, 1);
      if (sel === d.id) sel = null;
    }
  }
}
