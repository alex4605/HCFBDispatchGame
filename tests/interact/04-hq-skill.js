// 核心互動測試：升級預估、存檔、受訓意願、零星持證與秘書室
'use strict';
const { check, createAppSandbox } = require('./harness');

// 15. 升級前效果預估、評鑑追蹤後續、四格存檔、新手引導、醫囑樹分層清單
const newCheck15 = (() => {
  const s6 = createAppSandbox({ seed: 45 });
  return s6.run(`(() => {
    // 1) 以假評鑑紀錄驗證效果預估：OHCA 未恢復、可逆病因未處理 → 對因醫囑有預估多救回
    const ev = emsEvalEnsure();
    const base = { day: S.day, ok: true, diverted: false, grade: 'norm', label: '普通', score: 70, hosp: 'H', orders: [], ids: [], lv: 2, sc: 300 };
    ev.log.unshift(Object.assign({}, base, { id: 90001, name: 'OHCA', ohca: true, rosc: false, sv: 0.4, ht: 'hyperk', htFix: false, tags: ['ohca', 'hyperk', 'crit'] }));
    ev.log.unshift(Object.assign({}, base, { id: 90002, name: '胸痛', tags: ['acs', 'crit'], lv: 1, sc: 200 }));
    const pv = emsProtoPreview('calcium_gluconate');
    const pvOk = pv.n >= 1 && pv.ht === 1 && pv.rosc > 0 && emsPreviewText(pv, '本項').includes('可逆病因');
    const pvNone = emsProtoPreview('alteplase').n === 0;
    // 2) 追蹤後續：加入、到期回報、結果固定（雜湊決定，不耗 rng）
    // 危急四類自動列管；非危急、分流與現場終止急救不列
    S.emsFu = null;
    emsWkEnsure().d0 = S.day - 5;
    ev.log[1].crit = ev.log[0].crit = true;
    ev.log[1].cz = ['late', 'noCpr'];
    ev.log[1].arr = 40;
    for (const x of [{ tor: true }, { diverted: true }, { crit: false }, { tags: ['pain'], ohca: false }]) emsFuAuto(Object.assign({}, ev.log[1], x));
    const skipOk = !S.emsFu.q.length && !emsWkEnsure().cur.n;
    emsFuAuto(Object.assign({}, ev.log[1], { ok: false }));
    const overOk = !S.emsFu.q.length && emsWkEnsure().cur.bad === 1 && emsWkEnsure().cur.cz.over === 1;
    emsWkEnsure().cur = emsWkNew();
    emsFuAuto(ev.log[1]);
    const q = S.emsFu.q[0];
    const o1 = JSON.stringify(emsFuOutcome(ev.log[1]));
    const o2 = JSON.stringify(emsFuOutcome(ev.log[1]));
    while (S.day < q.due) { S.day++; emsFuDaily(); }
    const r = emsFuRec(90001);
    const fuOk = skipOk && overOk && o1 === o2 && !!r.fu && S.emsFu.q.length === 0 && S.emsFu.log.length === 1 && /死亡/.test(r.fu.txt);
    // 每週檢討：滿 7 天結算、原因與連結、和上週比較
    const K = emsWkEnsure();
    K.list.push({ d0: 0, d1: 0, n: 4, good: 3, part: 1, bad: 0, arr: 80, arrN: 4, cz: { late: 1 } });
    while (!(K.cur.n === 0 && K.list.length > 1)) { S.day++; emsFuDaily(); }
    const w = K.list[0];
    const wkOk = w.n === 1 && w.bad === 1 && w.cz.late === 1 && w.cz.noCpr === 1 && emsWkTop(w)[0][0] === 'late' && emsWkFresh() === w;
    const evHtml = hqEmsEvalHTML();
    const fuUi = wkOk && evHtml.includes('每週救護品質檢討') && evHtml.includes('data-hqtab="ems:ops"') && evHtml.includes('上週 75%，退步') && !evHtml.includes('data-emsfu');
    // 3) 四格存檔：各格獨立、讀檔後自動存檔改到該格、刪除只刪該格
    for (const k of [SAVE_KEY, SAVE_KEY + ".2", SAVE_KEY + ".3"]) localStorage.removeItem(k);
    saveAction('save:2');
    S.money += 321;
    saveAction('save:3');
    const m2a = saveRead(2).s.money, m3a = saveRead(3).s.money;
    saveAction('load:3');
    saveAction('confirm');
    const slotOk = m3a - m2a === 321 && saveSlot === 3 && !saveRead(1) && saveNewest().slot === 3;
    saveAction('del:2');
    saveAction('confirm');
    const delOk = !saveRead(2) && !!saveRead(3);
    hqTab = 'sec'; sel = HQ_ID;
    const sv = saveHTML();
    const saveUi = (sv.match(/class="save-slot/g) || []).length === 4 && sv.includes('data-save="auto:1"');
    // 4) 新手引導：步驟完成條件依實際狀態
    guideRestart();
    const g0 = GUIDE.i;
    sel = S.inc.length ? S.inc[0].id : sel;
    guideTick();
    const guideOk = g0 === 0 && GUIDE_STEPS.length === 9 && (S.inc.length ? GUIDE.i >= 1 : true);
    guideAct('skip');
    // 5) 醫囑樹分層清單：篩選與展開
    emsTreeView = 'list';
    emsTreeOpen('amio_arr');
    emsTreeAct('f:on');
    const htm = $('emsTreeModal').innerHTML;
    const listOk = htm.includes('ems-list') && htm.includes('data-emsnode="acls_recert"') && !htm.includes('ems-canvas"') && htm.includes('data-emstree="view:tree"');
    emsTreeClose();
    emsTreeView = 'auto';
    return { ok: pvOk && pvNone && fuOk && fuUi && slotOk && delOk && saveUi && guideOk && listOk, pvOk, pv, pvNone, fuOk, skipOk, wkOk, w, fu: r.fu, fuUi, slotOk, delOk, saveUi, guideOk, listOk };
  })()`);
})();
check('15. 升級前效果預估、評鑑追蹤後續、四格存檔、新手引導、醫囑樹分層清單', newCheck15.ok, newCheck15);

// 16. 受訓意願上限與戰略模式受訓不足請求支援
const skillCheck16 = (() => {
  const s7 = createAppSandbox({ seed: 46 });
  return s7.run(`(() => {
    const C = certEnsure();
    // 1) 受訓意願：教官／師資班遠低於基礎班；士氣越高越多人願意
    const H = hrEnsure();
    H.morale = 90;
    const wHi = certWill('mtn2');
    H.morale = 20;
    const wLo = certWill('mtn2');
    H.morale = 70;
    const willOk = certWill('rinst') < 0.25 && certWill('mtn') > 0.5 && wHi > wLo && certWill('ff1') === 1;
    // 2) 送訓只送到意願上限：前置山難搜救訓練全員持有，教官訓目標 85%
    S.money = 1e8;
    C.open.mtn = 1;
    C.open.mtn2 = 1;
    C.cnt.mtn = [];
    for (let si = 0; si < S.nst; si++) C.cnt.mtn[si] = certStaff(si);
    C.tgt.mtn2 = 3;
    for (let d = 0; d < 60; d++) { S.day++; certDaily(); }
    const capFrac = certCityFrac('mtn2');
    const capOk = capFrac > 0 && capFrac <= certWill('mtn2') + 0.06;
    // 3) 戰略模式：侷限空間救援（Lv.2）現場人員未受訓、全市也沒人受訓 → 基本技術處置
    S.spawn = 999;
    const inc = spawnK({ k: 'confined' });
    auto(inc);
    reindex();
    const us = onScene(inc);
    for (const u of us) u.st = 'work';
    inc.ph = 1;
    const log0 = inc.log.length;
    certSkillCheck(inc, 20, us[0]);
    const basicOk = !inc.req && inc.log.slice(log0).some((l) => /以基本技術處置/.test(l.s));
    // 4) 有分隊受過訓：改為請求該分隊支援，同意後派出該分隊車輛
    const onSi = new Set(us.map((u) => u.si));
    const tu = S.units.find((u) => u.code === '71' && u.st === 'idle' && !onSi.has(u.si) && limOK(u, ['71'], null, inc) && etaTo(u, inc) !== null);
    C.open.conf = 1;
    C.cnt.conf = [];
    C.cnt.conf[tu.si] = certStaff(tu.si);
    certDirty();
    inc.fl.sk = 0;
    inc.skT = 0;
    certSkillCheck(inc, 20, us[0]);
    const req = inc.req;
    const reqOk = !!req && req.cert === 'conf' && req.s.includes(SPOT[tu.si].n);
    answer(inc, true, false);
    reindex();
    const sentOk = onScene(inc).some((u) => u.si === tu.si && u.code === '71');
    // 5) 低複雜度案件不觸發
    const inc2 = spawnK({ k: 'rtc' });
    auto(inc2);
    reindex();
    for (const u of onScene(inc2)) u.st = 'work';
    inc2.ph = 1;
    certSkillCheck(inc2, 20, onScene(inc2)[0]);
    const lowOk = !inc2.req && !inc2.fl.sk;
    // 6) 介面：送訓目標超過意願時提示
    CERT_SEL = 'mtn2';
    tcOpen();
    const ui = schoolHTML();
    const uiOk = ui.includes('受訓意願') && ui.includes('目前目標超過意願');
    return { ok: willOk && capOk && basicOk && reqOk && sentOk && lowOk && uiOk, willOk, wHi, wLo, capOk, capFrac, basicOk, reqOk, req: req && req.s, sentOk, lowOk, uiOk };
  })()`);
})();
check('16. 受訓意願上限、戰略模式高複雜度救助受訓不足請求支援', skillCheck16.ok, skillCheck16);

// 17. 開局零星持證、新證照班別、訓練第一關教官提示
const seedCheck17 = (() => {
  const s8 = createAppSandbox({ seed: 47 });
  return s8.run(`(() => {
    // 1) 名稱與新班別
    const nameOk =
      CERT_BY.r1.n === '初級急流救援訓' && CERT_BY.r2.n === '進階急流救援訓' &&
      ['irb', 'irb2', 'irb3', 'dive', 'dive2', 'dive3', 'uas', 'uas2'].every((id) => CERT_BY[id]) &&
      CERT_BY.irb3.pre.includes('irb2') && CERT_BY.dive3.pre.includes('dive2') && CERT_BY.uas2.pre.includes('uas');
    // 2) 未開辦課程也有零星持證，但比例低；特搜分隊無人機持證較多
    const usar = [], gen = [];
    for (let si = 0; si < S.nst; si++) (/^特/.test(SPOT[si].n) ? usar : gen).push(si);
    const avg = (a, id) => a.reduce((t, si) => t + certFrac(id, si), 0) / Math.max(1, a.length);
    const seedOk =
      !certOpened('ff2') && certTotal('ff2') > 0 && certCityFrac('ff2') < 0.1 &&
      certTotal('rinst') <= certTotal('ff2') && certCityFrac('emtp') === certCityFrac('emtp') &&
      (!usar.length || avg(usar, 'uas') > avg(gen, 'uas'));
    // 零星持證不付複訓費
    const feeOk = certRefreshFee('irb') === 0;
    // 3) EMT-P 顯示訓練天數與實際時數
    CERT_SEL = 'emtp';
    tcOpen();
    const hrsOk = schoolHTML().includes(HR_EMTP_HRS + ' 小時');
    // 4) 第一關教官提示依操作前進
    const B = { sq: [{ u: 1, ty: 'pump' }, { u: 2, ty: 'resc' }], vtot: 1, resc: 0, tx: 0, cells: [] };
    const inc = { train: 1 };
    TAC.sq = null; TAC.ord = null;
    const c1 = trainCoach(inc, B);
    TAC.sq = 1;
    const c2 = trainCoach(inc, B);
    TAC.ord = 'attack';
    const c3 = trainCoach(inc, B);
    B.trAtk = 1;
    const c4 = trainCoach(inc, B);
    B.trSrch = 1;
    const c7 = trainCoach(inc, B);
    TAC.sq = null; TAC.ord = null;
    const coachOk = /^①.*數字鍵 1/.test(c1) && /^②/.test(c2) && /^③/.test(c3) && /^④.*數字鍵 2/.test(c4) && /^⑦/.test(c7) && trainCoach({ train: 2 }, B) === '';
    // 5) 新手引導帶到訓練中心第一關
    const gi = GUIDE_STEPS.findIndex((g) => g.t === '完成訓練第一關');
    const guideOk = gi > 0 && GUIDE_STEPS[gi - 1].t === '前往訓練中心' && GUIDE_STEPS.some((g) => g.goTxt === '開啟證照科技樹');
    return { ok: nameOk && seedOk && feeOk && hrsOk && coachOk && guideOk, nameOk, seedOk, ff2: certTotal('ff2'), feeOk, hrsOk, coachOk, c1, c4, guideOk };
  })()`);
})();
check('17. 開局零星持證、急流船艇／公共安全潛水／無人機分級、訓練第一關教官提示', seedCheck17.ok, seedCheck17);

// 18. 秘書室主任秘書：沒事分享 Tip、可換下一則；有因公傷亡、議會質詢、捐贈待辦時改提醒
const secCheck18 = (() => {
  const s9 = createAppSandbox({ seed: 48 });
  return s9.run(`(() => {
    S.donations = [];
    S.money = Math.max(S.money, 1000);
    const a = secChiefSay();
    secTipNext();
    const b = secChiefSay();
    const tipOk = a.tip && b.tip && b.i === (a.i + 1) % SEC_TIPS.length && SEC_TIPS.length >= 20;
    hqTab = 'sec';
    const html = hqSecHTML();
    const uiOk = html.includes('主任秘書') && html.includes('data-sectip="next"') && html.includes('<svg');
    S.donations = [{ id: 1 }];
    const c = secChiefSay();
    const todoOk = !c.tip && c.h.includes('捐贈');
    // 因公傷亡待裁示、議會質詢待回覆優先於捐贈提醒
    const L = lodEnsure();
    L.cases.push({ id: 999, st: 'report', decDue: S.day + 3 });
    const d = secChiefSay();
    L.cases.pop();
    const C = councilEnsure();
    C.cur = { day: S.day, due: S.day + 2, ans: '', good: 0 };
    const e = secChiefSay();
    C.cur = null;
    const urgentOk = !d.tip && d.h.includes('因公傷亡') && !e.tip && e.h.includes('質詢');
    // 提示內容：20/4、派遣台氣氛、因公死亡、三方通譯；不說發言人要「聘」
    const fresh = ['20/4', '派遣台氣氛', '因公死亡', '三方通譯', '岸際搜索'].every((w) => SEC_TIPS.some((x) => x.includes(w)));
    const stale = SEC_TIPS.some((x) => /聘了新聞發言人/.test(x));
    const freshOk = fresh && !stale;
    S.donations = [];
    return { ok: tipOk && uiOk && todoOk && urgentOk && freshOk, tipOk, uiOk, todoOk, urgentOk, freshOk };
  })()`);
})();
check('18. 秘書室主任秘書立繪與遊戲小提示', secCheck18.ok, secCheck18);
