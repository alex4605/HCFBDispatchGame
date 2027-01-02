// 戰術指揮的現場後勤：站點每步更新與傷病患後送
'use strict';

// 人員管制板：安全官就位約 10 秒後設好，或指揮站具備「遙測管制站／指揮螢幕牆」時自動啟用電子管制
const tacAcc = (B) => !!((B.role.safety && B.accT >= 10) || (B.st.icp && B._teleBoard));
// 每幀：站點人員仍在場、聯訪處、集結區增援、人員管制板
function tacStnStep(inc, B, dt) {
  B._teleBoard =
    B.st.icp &&
    onScene(inc).some((u) => u.st === 'work' && (u.code === '41' || u.code === '指') && u.vstats && u.vstats.teleBoard)
      ? 1
      : 0;
  if (B.role.safety) {
    const was = B.accT || 0;
    B.accT = was + dt;
    if (was < 10 && B.accT >= 10) {
      const e = B.ents.find((x) => x.side === B.arr) || B.ents[0];
      radio(
        inc,
        '安全官',
        '已於' + (e ? TAC_SDN[e.side] + '側' : '') + '入口設置人員管制板，開始登錄各組入室時間與氣量。',
      );
      tacEvt(inc, B, 'milestone', '設置人員管制板');
    }
  } else B.accT = 0;
  // 安全官無線電：偶爾詢問入室小組的入室時間與殘餘氣量（不影響遊戲，增加臨場感）
  if (tacAcc(B) && !B.done) {
    if (B.chat && S.t >= B.chat.t) {
      const q = B.sq.find((x) => x.u === B.chat.u);
      B.chat = null;
      if (q && tacIn(q) && !q.down) {
        const p = Math.max(5, Math.round((q.air * 100) / 5) * 5),
          bar = Math.round((q.air * 300) / 10) * 10;
        radio(
          inc,
          q.cs,
          '收到，' +
            q.cs +
            ' 在' +
            tacNm(B, q.f, q.c) +
            '，殘餘氣量約 ' +
            bar +
            ' bar（' +
            p +
            '%）' +
            (q.air < 0.5
              ? '，準備撤出換瓶。'
              : q.air > 0.98
                ? '，這裡沒有煙，面罩還沒接上，繼續作業。'
                : '，繼續作業。'),
        );
      }
    }
    B.chatT = (B.chatT === undefined ? 45 : B.chatT) - dt;
    // 戶外、沒有火也沒有毒化物的現場沒有人在用氣瓶，不問氣量
    if (B.chatT <= 0 && !B.chat && !(B.out && tacNoFire(B) && !B.chem)) {
      B.chatT = 50 + rng() * 50;
      const qs = B.sq.filter(
        (q) =>
          tacIn(q) &&
          !q.down &&
          q.inT &&
          S.t - q.inT > 60 &&
          q.ty !== 'robot' &&
          q.ty !== 'ems' &&
          (!q.chatAt || S.t - q.chatAt > 120),
      );
      if (qs.length) {
        const q = qs[Math.floor(rng() * qs.length)],
          m = Math.floor(((S.t - q.inT) * TAC_RT) / 60),
          sec = 0;
        q.chatAt = S.t;
        radio(
          inc,
          '安全官',
          q.cs + '，你們已入室 ' + m + ' 分' + (sec ? ' ' + sec + ' 秒' : '') + '，請回報殘餘氣量。',
        );
        B.chat = { t: S.t + 3 + rng() * 3, u: q.u };
      }
    }
  }
  // 氣瓶充填區：任一輛救助器材車到場即由司機自動開設（指揮官手動撤除後不再自動開設）
  if (!B.st.air && !B.airOff && !B.psych && onScene(inc).some((u) => u.code === '71' && u.st === 'work'))
    tacStnOpen(inc, B, 'air', 1);
  // ROE 自動開設指揮站（41／行動指揮車到場）與依幕僚優先序自動分派
  if (!B.done) {
    const roe = tacRoe(B);
    if (
      roe.autoIcp &&
      !B.st.icp &&
      !B.icpOff &&
      onScene(inc).some((u) => (u.code === '41' || u.code === '指') && u.st === 'work')
    )
      tacStnOpen(inc, B, 'icp', 1);
    if (B.st.icp && tacStaffUsed(B) < tacRoleSlots(inc, B)) {
      // 無火煙的場景不需要水源組長；醫療大傷場把救護組長排第一
      const noW = tacNoFire(B) && !B.chem,
        medF = tacEmsKind(inc.k) === 'full';
      const ord = roe.staffOrder
        .filter((k) => !(noW && k === 'water'))
        .sort((a, b) => (medF ? +(b === 'ems') - +(a === 'ems') : 0));
      for (const k of ord) {
        if (tacStaffUsed(B) >= tacRoleSlots(inc, B)) break;
        if (roe.staffEn && roe.staffEn[k] === false) continue;
        if (B.staffOff && B.staffOff[k]) continue;
        if (k === 'stage') {
          if (!B.st.stage) tacStnOpen(inc, B, 'stage', 1);
        } else if (!B.role[k]) tacRoleSet(inc, B, k, true);
      }
    }
  }
  for (const k of Object.keys(B.st)) {
    const s = B.st[k];
    if (!s || s.histOv) continue;
    if (s.staff) {
      if (!B.st.icp) tacStnClose(inc, B, k, '指揮站撤除，幕僚撤離');
      continue;
    }
    if (s.u !== null && !B.sq.some((q) => (q.epa || q.vol || q.sdb || q.tcert) && q.u === s.u)) {
      const u = findUnit(s.u);
      if (!u || u.inc !== inc.id || u.st !== 'work') tacStnClose(inc, B, k, '人員離場，站點關閉');
    } else if (k === 'media' && inc.pol !== POL_ST.here) tacStnClose(inc, B, k, '警方離場，關閉');
  }
  // 沒有聯訪處：有受困者的案件，媒體與家屬聚集，第 90 秒起每 90 秒扣評鑑（最多 4 次）
  // 警方到場：由警方協助自動開設聯訪處（不必先開設指揮站；結案評鑑只 +1，自己開設的 +2）
  if (inc.pol === POL_ST.here && !B.st.media && !B.done && B.vtot) {
    B.st.media = { u: null, side: B.arr, t: S.t, staff: 0, auto: 1 };
    tacEvt(inc, B, 'milestone', '警方協助開設聯訪處');
    // 前後棟等多個作業區只報一次
    if (tacSayGap(inc, 'media', 600))
      radio(inc, '110', '警方協助於' + TAC_SDN[B.arr] + '側封鎖線外開設聯訪處，統一對媒體與家屬發布。');
  }
  if (B.vtot && !B.st.media && !B.done) {
    B.mediaT = (B.mediaT || 90) - dt;
    if (B.mediaT <= 0) {
      B.mediaT = 90;
      if ((B.mediaN || 0) < 4) {
        B.mediaN = (B.mediaN || 0) + 1;
        repLose(1, '現場沒有統一發布', inc);
        radio(inc, '受理', '媒體與家屬在封鎖線外聚集詢問，現場沒有聯訪處統一發布（評鑑 -1）。');
      }
    }
  }
  // 集結區：沒有屋外待命的幫浦組又還有火點，請求增派一輛幫浦車
  if (B.st.stage) {
    B.stgT = (B.stgT || 20) - dt;
    if (B.stgT <= 0) {
      B.stgT = 60;
      const burning = B.cells.filter((x) => x.ty === 'room' && x.h > 0.3).length >= 3 && S.t - B.st.stage.t > 60,
        spare = B.sq.some((q) => q.ty === 'pump' && !tacIn(q) && q.task === 'idle' && !q.tmv);
      if (burning && !spare && !inc.req) {
        inc.req = { t: 'need', s: '集結區已無待命幫浦組，請求增派幫浦車一輛。', c: '11', als: 0, cs: '集結區' };
        inc.reqT = 22;
        radio(inc, '集結區', '集結區已無待命幫浦組，請求增派幫浦車一輛。');
      }
    }
  }
}
// 救出的受困者：依受困時的狀況檢傷（紅、黃、綠），在傷患集結處等待救護車後送
// 若為可自行行走且無化災污染、生命徵象穩定之民眾（opt.walk），僅低機率需要救護車；不需送醫者直接安全疏散、不佔用現場救護車需求
/** 同一類回報隔幾秒才再講一次，中間的併成一句 */
const TAC_SAYM_T = 15;
/** 短時間內會連續發生的回報：第一次馬上講，之後累計人數再一起講 @type {Record<string, (n: number) => string>} */
const TAC_SAYM = {
  walk: (n) => '已引導可行動民眾 ' + n + ' 名安全撤出，經現場評估無明顯傷勢、免送醫（不佔用救護車）。',
  cont: (n) => (n > 1 ? '又救出 ' + n + ' 名' : '救出的') + '受困者受化學品污染，要先除污才能後送。',
};
/** @param {Incident} inc @param {TacticalState} B @param {string} k TAC_SAYM 的項目 @param {string} who */
function tacSayMerge(inc, B, k, who) {
  const M = B.sayM || (B.sayM = {}),
    m = M[k];
  if (m && S.t - m.t < TAC_SAYM_T) {
    m.n++;
    m.who = who;
    return;
  }
  M[k] = { t: S.t, n: 0, who };
  radio(inc, who, TAC_SAYM[k](1));
}
/** 累計的回報時間到了就講；all 為結案前全部講完 @param {Incident} inc @param {TacticalState} B @param {boolean} [all] */
function tacSayFlush(inc, B, all) {
  for (const k in B.sayM) {
    const m = B.sayM[k];
    if (!m.n || (!all && S.t - m.t < TAC_SAYM_T)) continue;
    radio(inc, m.who, TAC_SAYM[k](m.n));
    m.n = 0;
    m.t = S.t;
  }
}
function tacPatient(inc, B, vh, who, cont, opt) {
  const v = vh === undefined ? 0.75 : vh;
  if (B.chem && B.chem.util) cont = 0; // 瓦斯、一氧化碳、硫化氫不沾在身上，不用除污
  const safe = KIND_SET.farmCar.has(inc.k); // 車上的人一定沒有受傷
  if (safe || (opt && opt.walk && !cont && !inc.train && v >= 0.55)) {
    const pAmb = v >= 0.85 ? 0.15 : v >= 0.7 ? 0.25 : 0.38;
    if (safe || rng() >= pAmb) {
      B.resc++;
      B.noTx = (B.noTx || 0) + 1;
      if (TAC.open && TAC.id === inc.id) sfxRescue();
      tacEvt(inc, B, 'victim', '安全疏散可行動民眾 1 名（無明顯傷勢，免送醫）');
      tacSayMerge(inc, B, 'walk', who || '現場');
      return false;
    }
  }
  const sev = v < 0.45 ? 'red' : v < 0.8 ? 'yellow' : 'green';
  if (inc && inc.hist) {
    tacHistMedPush(inc, B, { sev, hp: Math.min(1, v + 0.15), cont: cont || 0 });
  } else {
    B.pts.push({ id: (B.pid = (B.pid || 0) + 1), sev, hp: Math.min(1, v + 0.15), t: S.t, cont: cont || 0 });
  }
  B.resc++;
  if (!cont) tacEmsReadyTake(inc, B);
  if (TAC.open && TAC.id === inc.id) sfxRescue();
  if (cont) tacSayMerge(inc, B, 'cont', '救護組');
  tacEvt(inc, B, 'victim', (opt && opt.walk ? '疏散民眾 1 名需送醫（' : '救出受困者 1 名（') + TAC_SEVN[sev] + '）');
  radio(
    inc,
    who || '現場',
    (opt && opt.walk
      ? '引導可行動民眾 1 名撤出，有輕微不適／嗆傷需救護車評估（'
      : B.psych
        ? '當事人已送到屋外（'
        : '救出受困者 1 名（') +
      { red: '紅色・危急', yellow: '黃色・嚴重', green: '綠色・輕傷' }[sev] +
      (inc && inc.hist ? '），已轉送至總覽醫療站進行後送登記。' : '），送至傷患集結處。'),
  );
  return true;
}
const TAC_SEVN = { red: '紅', yellow: '黃', green: '綠' },
  TAC_SEVP = { red: 0, yellow: 1, green: 2 };
function tacEMS(inc, B, dt) {
  if (B.sayM) tacSayFlush(inc, B);
  // 等待中惡化：醫療站處置可大幅減緩，檢傷官也能減緩紅色；對症的救護器材與 99 醫療帳篷進一步穩固傷患
  const emsG = hqGearStats().ems;
  // 惡化速度：器材對得上這類災害的傷情才抑制得住，缺關鍵器材反而較快（ems-gear.js）
  const medU = onScene(inc).filter((u) => u.st === 'work');
  let stab = (emsG ? emsG.stabMult : 1) / emsGearFor(emsSceneTags(inc), medU, true).mult;
  if (medU.some((u) => u.code === '95' && u.vstats && u.vstats.negPress)) stab *= 0.9;
  let bestTri = 1,
    bestTent = 1,
    bestStair = emsG ? emsG.stairMult : 1,
    bestBed = 1;
  for (const u of onScene(inc)) {
    if (u.st === 'work' && u.vstats) {
      if (u.vstats.triSpd > bestTri) bestTri = u.vstats.triSpd;
      const stStair = (u.vstats.stairMult || 1) * (emsG ? emsG.stairMult : 1);
      if (stStair < bestStair) bestStair = stStair;
      if (u.vstats.bedSlowMult && u.vstats.bedSlowMult < bestBed) bestBed = u.vstats.bedSlowMult;
      if (u.code === '99' && u.vstats.tentMult > bestTent)
        bestTent = u.vstats.tentMult * (u.vstats.negPress ? 1.15 : 1);
    }
  }
  B._stairMult = bestStair;
  B._bedSlowMult = bestBed;
  const has99 =
    B.sq.some((q) => q.ty === 'med' && !tacIn(q)) || onScene(inc).some((u) => u.code === '99' && u.st === 'work');
  const hmTreat = tacHistTreatMult(inc, B),
    ccp1 = tacEmsMateCcp(B), // 救護組拆一個人在集結處照顧
    rdy = tacEmsReadyOn(B); // 救護組帶著擔架與器材在入口外待命
  for (const p of B.pts.slice()) {
    let r = p.sev === 'red' ? 0.006 : p.sev === 'yellow' ? 0.0018 : 0;
    if (B.st.treat) r *= 0.3 * hmTreat;
    else if (ccp1 || rdy) r *= EMT_CCP;
    else if (B.st.triage && p.sev === 'red') r *= 0.75 * Math.min(1.2, Math.max(0.9, hmTreat));
    r *= stab;
    if (has99) r *= 0.42 / bestTent; // 特搜醫療組（大傷包＋醫療帳篷／負壓帳）在場：現場醫療處置與帳篷收治
    p.hp -= dt * r;
    if (p.sev === 'yellow' && p.hp < 0.4) {
      p.sev = 'red';
      radio(inc, '救護組', '一名黃色傷患惡化為紅色。');
    }
    if (p.hp <= 0) {
      B.pts.splice(B.pts.indexOf(p), 1);
      B.lost++;
      B.dws = (B.dws || 0) + 1;
      repLose(3, '傷患等待後送死亡', inc);
      radio(inc, '救護組', '一名傷患在現場等待後送期間死亡（評鑑 -3）。');
      tacEvt(inc, B, 'danger', '傷患等待後送期間死亡');
    }
  }
  // 歷史性案件由總覽集中醫療站（tacHistMedStep）統一裝載後送；作業區僅於無集中佇列時才處理舊有路邊載運
  if (inc && inc.hist && !B.pts.length) {
    B.ambT = (B.ambT || 0) - dt;
    return;
  }
  // 救護車／大傷巴士裝載與後送（95 大傷巴士一次可載運 6 名傷患）
  const evM = tacHistEvacMult(inc);
  for (const u of onScene(inc)) {
    if (!isAmb(u) || u.st !== 'work' || tacStnBusy(B, u.id)) continue;
    if (u.load && u.load > 0) {
      u.load -= dt;
      if (u.load <= 0) {
        u.load = 0;
        const th = toHosp(u);
        if (th.p) {
          const n = u.carryP.length,
            red = u.carryP.some((p) => p.sev === 'red');
          tacSfx(B, 'ambClose');
          u.path = th.p;
          u.st = 'tx';
          u.txT = 0;
          hospBoard(u, inc, true, u.carryP);
          unpark(u);
          if (inc.train && u.trainee) u.trInc = inc.id;
          u.inc = null;
          // CIT 的當事人離場時已經算過一次送醫，這裡不重複計
          B.txL = (B.txL || 0) + n;
          B.tx = B.psych ? Math.max(B.tx || 0, B.txL) : (B.tx || 0) + n;
          tacEvt(inc, B, 'victim', u.cs + ' 載運傷患 ' + n + ' 名送醫');
          radio(
            inc,
            u.cs,
            '載運傷患 ' + n + ' 名' + (red ? '（含紅色）' : '') + '離開現場，前往' + (th.h ? th.h.n : '醫院') + '。',
          );
        } else {
          B.pts.push(...u.carryP);
        }
        u.carryP = null;
      }
      continue;
    }
    if (!B.pts.length) continue;
    // 有檢傷官才依傷勢排序，否則照救出先後
    const q = (
      B.st.triage ? B.pts.slice().sort((a, b) => TAC_SEVP[a.sev] - TAC_SEVP[b.sev] || a.t - b.t) : B.pts.slice()
    ).filter((p) => !(p.cont > 0));
    // 沒有除污站：受污染傷患等 60 秒後由救護組就地粗除污（脫除外衣、清水沖洗）再後送
    if (!B.st.decon) {
      let g = 0;
      for (const p of B.pts)
        if (p.cont > 0) {
          p.ct = p.ct || S.t;
          if (S.t - p.ct > 60) {
            p.cont = 0;
            g++;
          }
        }
      if (g) radio(inc, u.cs, '沒有除污站，就地為 ' + g + ' 名受污染傷患粗除污（脫除外衣、清水沖洗）後後送。');
    }
    if (!q.length) {
      if (B.pts.some((p) => p.cont > 0) && !B.st.decon && S.t - (B.contW || -99) > 60) {
        B.contW = S.t;
        radio(
          inc,
          u.cs,
          '傷患集結處有受污染的傷患，要先除污才能上救護車：請開設除污站（化災車），否則約 1 分鐘後就地粗除污再後送。',
        );
      }
      continue;
    }
    const rdyU = tacEmsReadyOf(B, u.id);
    if (!tacEmsLoadOK(inc, B, u)) continue; // 救護組還在場內作業，等收隊再裝載
    const take =
      u.code === '95' ? q.slice(0, 6) : q[0].sev !== 'red' && q[1] && q[1].sev !== 'red' ? [q[0], q[1]] : [q[0]];
    for (const p of take) B.pts.splice(B.pts.indexOf(p), 1);
    {
      const cn = take.filter((p) => p.cont > 0).length;
      if (cn) {
        B.ctx = (B.ctx || 0) + cn;
        repLose(cn, '傷患未除污送醫', inc);
        tacEvt(inc, B, 'warn', '受污染傷患未除污即送醫（' + u.cs + '）');
        radio(inc, '受理', u.cs + '載運未除污的受污染傷患，救護車與急診受到污染（評鑑 -' + cn + '）！');
      }
    }
    const lm =
      ((u.vstats ? (u.vstats.loadMult || 1) * (u.vstats.stairMult || 1) : 1) *
        (emsG ? emsG.loadMult * emsG.stairMult : 1) *
        (u.volEms ? 0.72 : 1) *
        (rdyU ? EMR_LOAD : 1) *
        evM *
        tacRoadLoadM(B, u)) /
      bestTri;
    u.carryP = take;
    tacSfx(B, 'ambOpen');
    u.load = (u.code === '95' ? (B.st.triage ? 6 : 9) : B.st.triage ? 4 : 7) * lm;
  }
  B.ambT = (B.ambT || 0) - dt;
}
