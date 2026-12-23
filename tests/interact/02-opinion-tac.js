// 互動回歸測試 8～9：輿情與新聞跑馬燈、戰術耗時校正與歷史性案件介面
'use strict';

const { check, createAppSandbox } = require('./harness');

// ============================================================
// 測試 8：輿情與新聞跑馬燈（無俚頭日常＋戰南北字庫、零政治擦邊、平時約 8 成日常、車輛目擊貼文、特殊日、短址、爆裂物）
// ============================================================
const opinionCheck = (() => {
  const sOp = createAppSandbox({ seed: 23 });
  return sOp.run(`(() => {
    const cats = ['debate', 'econ', 'livelihood', 'traffic', 'life', 'culture', 'tech'];
    const newsCats = new Set(OP_CIVIC_NEWS.map((x) => x.cat));
    const cmtCats = new Set(OP_CIVIC_COMMENTS.map((x) => x.cat));
    const allCivicText =
      OP_CIVIC_NEWS.map((x) => x.text).join('\\n') + '\\n' + OP_CIVIC_COMMENTS.map((x) => x.text).join('\\n');
    const noPoliticsOk = !/議會|立院|政論|選舉|朝野|議員|官員|政見/.test(allCivicText);
    const noBlameOk = !/主計|房東|薪資面議|共體時艱/.test(allCivicText);
    const noNamedGameOk = !/Steam|PS5|Switch|iPhone|GTA|原神|英雄聯盟|RTX|薩爾達|寶可夢/i.test(allCivicText);
    const kaomojiCnt = OP_CIVIC_COMMENTS.filter((x) => /= =|QQ|XD|orz|><|T_T|QAQ|ˊ_>ˋ|´|Σ|ヽ/.test(x.text)).length;
    const debateTopicsOk =
      allCivicText.includes('3D') &&
      allCivicText.includes('芋頭') &&
      allCivicText.includes('香菜') &&
      allCivicText.includes('三色豆') &&
      allCivicText.includes('40k') &&
      allCivicText.includes('9 萬 1') &&
      allCivicText.includes('45 塊') &&
      allCivicText.includes('大作') &&
      allCivicText.includes('隱藏版') &&
      allCivicText.includes('臭豆腐') &&
      allCivicText.includes('美乃滋') &&
      allCivicText.includes('邪教') &&
      allCivicText.includes('崩潰日記') &&
      allCivicText.includes('吐司') &&
      /濕度|自然捲|瀏海/.test(allCivicText) &&
      /協尋|失物招領|藍白拖/.test(allCivicText) &&
      kaomojiCnt >= 115;
    const corpusOk =
      OP_CIVIC_NEWS.length >= 165 &&
      OP_CIVIC_COMMENTS.length >= 190 &&
      cats.every((c) => newsCats.has(c) && cmtCats.has(c)) &&
      noPoliticsOk &&
      noBlameOk &&
      noNamedGameOk &&
      debateTopicsOk;

    // 1) 平靜與日常小案狀態：多時段抽樣確認無關日常占比約 8 成以上、同槽不重複帳號且零 rng 消耗
    S.inc = [];
    S.rep = 82;
    OPINION.hist.length = 0;
    if (S.sday) { S.sday.cur = null; S.sday.sched = null; }
    let calmNewsTot = 0, calmNewsCivic = 0, calmCmtTot = 0, calmCmtCivic = 0;
    let uniqueUsersOk = true;
    const rngBefore = rng();
    const detA = opinionHeadlines().map((x) => x.text).join('|') + '||' + opinionComments().map((x) => x.text).join('|');
    const detB = opinionHeadlines().map((x) => x.text).join('|') + '||' + opinionComments().map((x) => x.text).join('|');
    const deterministicOk = detA === detB && typeof rngBefore === 'number';
    for (let s = 0; s < 12; s++) {
      S.t = s * 35;
      const hl = opinionHeadlines();
      const cm = opinionComments();
      for (const h of hl) { calmNewsTot++; if (h.civic) calmNewsCivic++; }
      const uSet = new Set(cm.map((c) => c.user));
      if (uSet.size !== cm.length) uniqueUsersOk = false;
      for (const c of cm) { calmCmtTot++; if (c.civic) calmCmtCivic++; }
    }
    const calmRatioOk =
      calmNewsCivic / calmNewsTot >= 0.78 &&
      calmCmtCivic / calmCmtTot >= 0.78 &&
      opinionStatusLevel() === 'ok';

    // 2) 短址淨化：不殘留未閉合左括號，且口語留言不出現生硬電桿代碼
    const a1 = opShortAddr('電桿 H9859 FB53（靠海側轉彎處）', false);
    const a2 = opShortAddr('電桿 H9859 FB53（靠海側轉彎處）', true);
    const a3 = opShortAddr('港都國際機場 滑行道／停機坪（北側）', true);
    const addrOk =
      !a1.includes('（') &&
      !a2.includes('（') &&
      !a3.includes('（') &&
      a2 === '附近路段' &&
      a1.length > 0 &&
      a3.length > 0;

    // 3) 爆裂物查處（hazmat）與案類專屬直擊（異味破門 odor、情侶家暴 dv、火災看到煙）
    S.inc = [{ id: 88001, k: 'hazmat', nm: '爆裂物查處', addr: '四季路380號', al: 0, pm: {}, left: 150, max: 200, log: [] }];
    const eodHl = opinionHeadlines();
    const eodCm = opinionComments();
    const eodOk =
      opinionStatusLevel() === 'crit' &&
      eodHl.some((h) => h.tag === '防爆警戒' && h.text.includes('防爆小組')) &&
      eodCm.some((c) => c.incId === 88001 && !c.text.includes('救護車'));
    const odorCmt = opIncidentComment(
      { inc: { id: 88010, k: 'odor', nm: '異味破門', addr: '中正路50號', al: 0, pm: {} }, Kd: KIND.odor || { n: '異味破門', cls: '救助', lv: 0 }, kind: 'rescue', urg: 0, major: false },
      1, 0, new Set(),
    );
    const dvCmt = opIncidentComment(
      { inc: { id: 88011, k: 'dv', nm: '家暴／親密關係衝突', addr: '中山路12號', al: 0, pm: {} }, Kd: KIND.dv || { n: '家暴／親密關係衝突', cls: '救護', lv: 0 }, kind: 'ems', urg: 0, major: false },
      1, 0, new Set(),
    );
    let fireSmokeOk = true;
    for (let sl = 0; sl < 6; sl++) {
      const fc0 = opIncidentComment(
        { inc: { id: 88012 + sl, k: 'mfire', nm: '雜物火警', addr: '民權路30號', al: 0, pm: {} }, Kd: KIND.mfire || { n: '雜物火警', cls: '火警', lv: 0, w: 1 }, kind: 'fire', urg: 0, major: false },
        sl, 0, new Set(),
      );
      const fc2 = opIncidentComment(
        { inc: { id: 88022 + sl, k: 'house', nm: '住宅火警', addr: '民生路88號', al: 2, pm: {} }, Kd: KIND.house || { n: '住宅火警', cls: '火警', lv: 1, w: 1 }, kind: 'fire', urg: 2, major: true },
        sl, 0, new Set(),
      );
      if (!/煙/.test(fc0.text) || !/煙/.test(fc2.text)) fireSmokeOk = false;
    }
    const linkedWitnessOk =
      /阿伯|怪味|異味/.test(odorCmt.text) &&
      /吵架|摔東西|砸東西|報警/.test(dvCmt.text) &&
      fireSmokeOk;

    // 4) 媒體關係連動：關係佳偶爾出現消防局正面報導與口碑，關係差時降為 0
    S.inc = [];
    S.rep = 85;
    // 輿情是民意的可見版本：民意 75 時正面口碑才會出現
    pubEnsure().v = 75;
    S.hz = S.hz || { rel: {} };
    S.hz.rel = S.hz.rel || {};
    S.hz.rel.med = 90;
    let goodMedNews = 0, goodMedCmt = 0;
    for (let s = 0; s < 20; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.mediaGood)) goodMedNews++;
      if (opinionComments().some((c) => c.mediaGood)) goodMedCmt++;
    }
    S.hz.rel.med = 35;
    let badMedGoodNews = 0, badMedGoodCmt = 0;
    for (let s = 0; s < 20; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.mediaGood)) badMedGoodNews++;
      if (opinionComments().some((c) => c.mediaGood)) badMedGoodCmt++;
    }
    S.hz.rel.med = 60;
    const mediaRelOk = goodMedNews > 0 && goodMedCmt > 0 && badMedGoodNews === 0 && badMedGoodCmt === 0;

    // 4.5) 義消規模提升：基線不出現，擴編義消後偶爾出現義消分享日常與知名義消人物專訪
    let baseVolNews = 0, baseVolCmt = 0;
    for (let s = 0; s < 20; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.volPost)) baseVolNews++;
      if (opinionComments().some((c) => c.volPost)) baseVolCmt++;
    }
    const savedUrbanSpecs = S.civ && S.civ.sectors && S.civ.sectors.urban ? { ...S.civ.sectors.urban.specs } : null;
    if (S.civ && S.civ.sectors && S.civ.sectors.urban) {
      S.civ.sectors.urban.specs = { ems: 3, resc: 2, log: 2 };
    }
    let highVolNews = 0, highVolCmt = 0;
    for (let s = 0; s < 24; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.volPost)) highVolNews++;
      if (opinionComments().some((c) => c.volPost)) highVolCmt++;
    }
    if (savedUrbanSpecs && S.civ && S.civ.sectors && S.civ.sectors.urban) {
      S.civ.sectors.urban.specs = savedUrbanSpecs;
    }
    const volOpinionOk = baseVolNews === 0 && baseVolCmt === 0 && highVolNews > 0 && highVolCmt > 0;

    // 5) 路上移動車輛即時目擊貼文＋過度誇張派車回饋＋急救先鋒持 AED 狂奔＋結案家屬感謝貼文
    const sampleRoute = (ROUTES || []).find((r) => r && r.cells && r.cells.length > 2 && !/^國|^台/.test(r.n || ''));
    const samplePt = sampleRoute ? sampleRoute.cells[Math.floor(sampleRoute.cells.length / 2)] : [30, 30];
    const savedUnits = S.units;
    S.inc = [{ id: 88002, k: 'house', nm: '住宅火警', addr: '中正一路12號', al: 1, pm: {}, left: 140, max: 180, log: [] }];
    S.units = [
      { id: 'test_lad_1', code: '21', st: 'go', x: samplePt[0], y: samplePt[1], inc: 88002, path: [[samplePt[0], samplePt[1], 0]] },
    ];
    const emgSight = opVehicleSightingComment(7, new Set(), false);
    const expectedRoad = opUnitRoad(S.units[0]);
    const emgSightOk =
      !!emgSight &&
      emgSight.sighting === 1 &&
      emgSight.incId === 88002 &&
      emgSight.text.includes('雲梯車') &&
      emgSight.text.includes(expectedRoad) &&
      /發生什麼事|怎麼了|狀況/.test(emgSight.text);
    S.inc = [];
    S.units = [
      { id: 'test_eng_2', code: '11', st: 'back', x: samplePt[0], y: samplePt[1], inc: null, path: [[samplePt[0], samplePt[1], 0]] },
    ];
    const calmSight = opVehicleSightingComment(8, new Set(), true);
    const calmSightOk =
      !!calmSight &&
      calmSight.sighting === 1 &&
      calmSight.incId === 0 &&
      calmSight.text.includes('消防車') &&
      /沒鳴笛|沒開警笛|停紅燈|沒閃燈/.test(calmSight.text);

    // 5.2) 過度誇張派遣（小案捕蜂派了 5 台車含雲梯車）
    S.inc = [{ id: 88050, k: 'bee', nm: '摘除蜂窩', addr: '成功一路5號', al: 0, pm: {}, left: 150, max: 180, log: [] }];
    S.units = [
      { id: 'od1', code: '11', st: 'work', x: samplePt[0], y: samplePt[1], inc: 88050, path: [] },
      { id: 'od2', code: '11', st: 'work', x: samplePt[0], y: samplePt[1], inc: 88050, path: [] },
      { id: 'od3', code: '21', st: 'work', x: samplePt[0], y: samplePt[1], inc: 88050, path: [] },
      { id: 'od4', code: '61', st: 'go', x: samplePt[0], y: samplePt[1], inc: 88050, path: [] },
      { id: 'od5', code: '71', st: 'go', x: samplePt[0], y: samplePt[1], inc: 88050, path: [] },
    ];
    const odHl = opinionHeadlines();
    const odCm = opinionComments();
    const overdispatchOk =
      odHl.some((h) => h.overdispatch === 1 && h.text.includes('5 輛')) &&
      odCm.some((c) => c.overdispatch === 1 && c.incId === 88050 && /停了|排滿|來了/.test(c.text));

    // 5.3) 通報急救先鋒（有人抱著 AED 狂奔）
    S.inc = [{ id: 88060, k: 'ohca', nm: 'OHCA 倒地', addr: '五福三路20號', al: 0, pm: { ohca: 1 }, pio: 1, pioAed: 1, left: 120, max: 150, log: [] }];
    S.units = [];
    const pioCm = opinionComments();
    const pioneerOk = pioCm.some((c) => c.pioneerPost === 1 && c.incId === 88060 && c.text.includes('AED') && /跑|奔|衝/.test(c.text));

    // 5.4) 處理妥善結案後觸發家屬感謝貼文
    S.inc = [];
    S.t = 500;
    OPINION.hist.length = 0;
    opinionEvent('close', { id: 88070, k: 'ohca', nm: 'OHCA 倒地', addr: '建國二路66號', pm: { ohca: 1 }, left: 80, max: 150 }, { rg: 3.6 });
    const thxCm = opinionComments();
    const familyThanksOk = thxCm.some((c) => c.familyThanks === 1 && /家屬|家人/.test(c.text) && /謝謝|感謝|感激/.test(c.text));
    OPINION.hist.length = 0;

    // 5.5) 民間捐車交車、跨縣市支援、罕見特種裝備現場作業、急診救護排隊、分隊連軸轉、新分隊開幕與四季換季
    S.inc = [];
    S.units = [];
    S.donDone = [{ day: S.day, donor: '港都慈愛宮', cs: '成功91', code: '91', st: '成功分隊' }];
    const donOk =
      opinionHeadlines().some((h) => h.donPost === 1 && h.text.includes('港都慈愛宮')) &&
      opinionComments().some((c) => c.donPost === 1 && c.text.includes('港都慈愛宮'));
    S.donDone = [];

    S.mr = [{ sent: 1, from: '府城', n: '建物倒塌', need: [{ c: 'usar', n: 2 }], us: [] }];
    const maOutOk =
      opinionHeadlines().some((h) => h.mutualPost === 1 && h.usarPost === 1 && h.text.includes('府城') && /特搜|搜救隊/.test(h.text)) &&
      opinionComments().some((c) => c.mutualPost === 1 && c.usarPost === 1 && c.text.includes('府城') && /特搜|搜救隊/.test(c.text));
    S.mr = [];
    S.units = [{ id: 'ma_1', code: '搜', st: 'work', ma: 'nfa', stn: '署特搜', gone: 0, x: samplePt[0], y: samplePt[1], inc: null, path: [] }];
    const maInOk =
      opinionHeadlines().some((h) => h.mutualPost === 1 && h.usarPost === 1 && /消防署特種搜救隊|特搜/.test(h.text)) &&
      opinionComments().some((c) => c.mutualPost === 1 && c.usarPost === 1 && /消防署特種搜救隊|特搜|搜救隊/.test(c.text));
    const mutualOk = maOutOk && maInOk;

    S.inc = [{ id: 88081, k: 'house', nm: '住宅火警', addr: '中華三路10號', al: 1, pm: {}, left: 120, max: 180, log: [] }];
    S.units = [{ id: 'rob_1', code: '履', st: 'work', x: samplePt[0], y: samplePt[1], inc: 88081, path: [] }];
    const rareWorkOk = opinionComments().some((c) => c.rareWorkPost === 1 && c.incId === 88081 && c.text.includes('消防機器人'));

    S.inc = [];
    S.units = [
      { id: 'hb1', code: '91', st: 'hosp', si: 0, x: 10, y: 10, inc: null, path: [] },
      { id: 'hb2', code: '91', st: 'hosp', si: 1, x: 10, y: 10, inc: null, path: [] },
      { id: 'hb3', code: '91', st: 'tx', si: 2, x: 10, y: 10, inc: null, path: [] },
      { id: 'hb4', code: '91', st: 'hosp', si: 3, x: 10, y: 10, inc: null, path: [] },
    ];
    const hospBusyOk =
      opinionHeadlines().some((h) => h.hospBusyPost === 1 && /急診/.test(h.text)) &&
      opinionComments().some((c) => c.hospBusyPost === 1 && /急診|救護車/.test(c.text));

    S.units = Array.from({ length: 9 }, (_, i) => ({
      id: 'bc' + i, code: '11', st: 'work', si: i < 5 ? 0 : 1, x: 10, y: 10, inc: null, path: [],
    }));
    const busyCrewOk = opinionComments().some((c) => c.busyCrewPost === 1 && /便當|捲門|警鈴/.test(c.text));

    S.units = [];
    const savedNst = S.nst;
    S.nst = Math.min(SPOT.length, 15);
    let newStnNews = 0, newStnCmt = 0;
    for (let s = 0; s < 16; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.newStnPost === 1)) newStnNews++;
      if (opinionComments().some((c) => c.newStnPost === 1)) newStnCmt++;
    }
    S.nst = savedNst;
    const newStnOk = newStnNews > 0 && newStnCmt > 0;

    const savedDay = S.day;
    S.day = 22; // 第 4 週 -> winter
    let winNews = 0, winCmt = 0;
    for (let s = 0; s < 12; s++) {
      S.t = s * 32;
      if (opinionHeadlines().some((h) => h.season === 'winter' && h.civic === 1)) winNews++;
      if (opinionComments().some((c) => c.season === 'winter' && c.civic === 1)) winCmt++;
    }
    const seasonOk = opSeasonKey() === 'winter' && winNews > 0 && winCmt > 0;
    S.day = savedDay;
    S.units = savedUnits;

    // 6) 特殊日 S.sday.cur（地震文、颱風假文、淹水咕嚕文、演習被手機嚇到文）
    S.inc = [];
    S.sday = S.sday || {};
    const sdTests = [
      ['quake', /地震|搖|吊燈|晃/],
      ['typhoon', /颱風假|全聯|衣架|招牌/],
      ['rain', /咕嚕|泳池|臉盆|地下道/],
      ['resilience', /警報|手機|演習|嚇/],
    ];
    let sdayOk = true;
    for (const [sk, re] of sdTests) {
      S.sday.cur = { k: sk, lv: 0 };
      const cm = opinionComments();
      const hl = opinionHeadlines();
      if (opinionStatusLevel() !== 'crit' || !hl.some((h) => h.lv === 'crit') || !cm.some((c) => c.sdayPost && re.test(c.text))) {
        sdayOk = false;
      }
    }
    S.sday.cur = null;

    // 6.5) 特殊日整備連動（開設應變中心、預置機具新聞；義消待命、細胞廣播嚇到貼文）＋颱風逼近討論熱度漸進升溫
    S.sday.cur = null;
    S.t = 400;
    S.sday.sched = {
      k: 'typhoon',
      lv: 1,
      ann: 200,
      at: 440,
      hide: false,
      prep: { eoc: 1, boat: 1, vol: 1, warn: 1 },
    };
    const prepHl = opinionHeadlines();
    const prepCm = opinionComments();
    const sdayPrepOk =
      prepHl.some((h) => h.sdayPrepPost === 1 && /應變中心/.test(h.text)) &&
      prepHl.some((h) => h.sdayPrepPost === 1 && /救生艇|抽水機|預置/.test(h.text)) &&
      prepCm.some((c) => c.sdayPrepPost === 1 && /細胞廣播|防災警報|嚇|彈起來/.test(c.text)) &&
      prepCm.some((c) => c.sdayPrepPost === 1 && c.volPost === 1 && /義消|待命/.test(c.text));

    // 颱風遠距 vs 迫近討論數對比
    let farTyphoonCmt = 0, nearTyphoonCmt = 0;
    for (let s = 0; s < 8; s++) {
      S.t = 600 + s * 16;
      S.sday.sched = { k: 'typhoon', lv: 1, ann: S.t, at: S.t + 220, hide: false, prep: {} };
      farTyphoonCmt += opinionComments().filter((c) => c.sdayPost === 1).length;
      S.sday.sched = { k: 'typhoon', lv: 1, ann: S.t - 220, at: S.t + 20, hide: false, prep: {} };
      nearTyphoonCmt += opinionComments().filter((c) => c.sdayPost === 1).length;
    }
    const sdayApproachOk = nearTyphoonCmt > farTyphoonCmt;
    S.sday.sched = null;

    // 6.6) 城鎮韌性演習專屬驗證：含教召／國軍動態新聞／防空警報未停車／街頭見國軍驚訝／裝備帥氣與辛苦了，且即使演習大傷也不出現捐款文
    S.sday.sched = null;
    S.sday.cur = { k: 'resilience', lv: 1, t0: 700 };
    S.inc = [
      { id: 88088, k: 'collapse', nm: '演習建物倒塌', addr: '中山路1號', al: 3, pm: { trap: 6, mci: 8 }, left: 160, max: 220, log: [] },
    ];
    let resNoDonateOk = true;
    let resMilNewsOk = false;
    let resAllTexts = '';
    for (let s = 0; s < 12; s++) {
      S.t = 700 + s * 16;
      const rhl = opinionHeadlines();
      const rcm = opinionComments();
      if (rhl.some((h) => /捐款/.test(h.text)) || rcm.some((c) => c.severePost || /捐款/.test(c.text))) {
        resNoDonateOk = false;
      }
      if (rhl.some((h) => h.resiliencePost === 1 && /國軍|教召/.test(h.text))) resMilNewsOk = true;
      resAllTexts += ' | ' + rcm.map((c) => c.text).join(' | ');
    }
    const resilienceOk =
      resNoDonateOk &&
      resMilNewsOk &&
      /教召/.test(resAllTexts) &&
      /沒停車|沒在停車/.test(resAllTexts) &&
      /電影現場|裝甲軍車|國軍機動/.test(resAllTexts) &&
      /帥|專業/.test(resAllTexts) &&
      /辛苦了/.test(resAllTexts);

    // 6.7) 地震剛發生瞬間（45 秒內）全版 4 卡洗版「地震！」，過後恢復震後災情與報平安討論
    S.inc = [];
    S.t = 910;
    S.sday.cur = { k: 'quake', lv: 1, t0: 900 };
    const qfCm = opinionComments();
    const qfHl = opinionHeadlines();
    const quakeFloodNowOk =
      qfCm.length === 4 &&
      qfCm.every((c) => c.quakeFlood === 1 && /^地震/.test(c.text)) &&
      qfHl.some((h) => h.tag === '地震快訊');
    S.t = 970; // 超過 45 秒後解除洗版
    const qAfterCm = opinionComments();
    const quakeFloodAfterOk = !qAfterCm.some((c) => c.quakeFlood === 1);
    const quakeFloodOk = quakeFloodNowOk && quakeFloodAfterOk;
    S.sday.cur = null;

    // 6.8) 台灣網路迷因與玩梗語料覆蓋確認
    const memeCmtTexts = OP_CIVIC_COMMENTS.map((c) => c.text).join(' | ');
    const memeOk =
      /已購買，小孩愛吃/.test(memeCmtTexts) &&
      /小孩子才做選擇/.test(memeCmtTexts) &&
      /真香/.test(memeCmtTexts) &&
      /第五層|大氣層/.test(memeCmtTexts) &&
      /我就爛/.test(memeCmtTexts) &&
      /大意了沒有閃/.test(memeCmtTexts) &&
      /我的超人/.test(memeCmtTexts) &&
      /歸剛欸/.test(memeCmtTexts);

    // 7) 嚴重災害門檻驗證：二級資源回收場火警不可誤觸發捐款文，達建物倒塌多人受困才湧現報平安與捐款文
    S.inc = [
      { id: 88089, k: 'majorind', nm: '資源回收場火警', addr: '大寮路99號', al: 2, pm: {}, left: 160, max: 220, log: [] },
    ];
    const yardHl = opinionHeadlines();
    const yardCm = opinionComments();
    const noEarlyDonationOk =
      !yardHl.some((h) => h.tag === '災情匯整' || /捐款/.test(h.text)) &&
      !yardCm.some((c) => c.severePost || /捐款/.test(c.text));

    S.inc = [
      { id: 88090, k: 'collapse', nm: '建物倒塌', addr: '中山二路88號', al: 2, pm: { trap: 4 }, left: 160, max: 220, log: [] },
    ];
    const sevHl = opinionHeadlines();
    const sevCm = opinionComments();
    const severeOk =
      noEarlyDonationOk &&
      sevHl.some((h) => h.tag === '災情匯整' && /捐款/.test(h.text)) &&
      sevCm.filter((c) => c.severePost).length >= 2 &&
      sevCm.some((c) => /報平安|確認平安|還好嗎|安全嗎/.test(c.text)) &&
      sevCm.some((c) => /捐款|物資|災情回報/.test(c.text));

    // 7.5) 滾動留言、跨天後續／每週回顧、派遣缺口、組合留言與嚴肅案件去顏文字
    const KAO = /(QQ|QAQ|T_T|><|= =|XD|orz|ˊ_>ˋ|Σ\\(|ヽ\\(|\\(´|\\(ง|\\(・|\\(ﾟ)\\s*$/;
    opinionReset();
    S.inc = [];
    if (S.sday) { S.sday.cur = null; S.sday.sched = null; }
    S.day = 3;
    S.t = DAY_LEN * 2 + 20;
    const feed0 = opinionFeedTick().map((c) => c.fid);
    let pushedNew = false, replied = false, feedUniqOk = true;
    for (let i = 0; i < 24; i++) {
      S.t += 8;
      const f = opinionFeedTick();
      if (f.length !== 4 || new Set(f.map((c) => c.user)).size !== 4) feedUniqOk = false;
      if (f[0].fid > Math.max(...feed0) && f[0].fid === Math.max(...f.map((c) => c.fid))) pushedNew = true;
      if (f.some((c) => c.replies.length > 0)) replied = true;
    }
    const feedOk = feed0.length === 4 && pushedNew && replied && feedUniqOk;

    opinionReset();
    S.day = 5;
    S.t = DAY_LEN * 4 + 100;
    opinionEvent('close', { id: 88101, k: 'mfire', nm: '住宅火警', addr: '自由路18號', al: 1, pm: {}, left: 30, max: 200 }, { rg: 1 });
    opinionEvent('timeout', { id: 88102, k: 'ems', nm: '路倒', addr: '博愛路99號', pm: {}, left: 0, max: 120 }, { pen: 4 });
    S.day = 6;
    let followFire = false, followTimeout = false;
    for (let i = 0; i < 6; i++) {
      S.t = DAY_LEN * 5 + 4 + i * 32;
      for (const h of opinionHeadlines()) {
        if (h.followUp && /昨天/.test(h.text) && /初步研判/.test(h.text)) followFire = true;
        if (h.followUp && /延誤/.test(h.text)) followTimeout = true;
      }
    }
    const followOk = (followFire || followTimeout);
    opinionReset();
    for (let d = 1; d <= 7; d++) {
      S.day = d;
      S.t = DAY_LEN * (d - 1) + 50;
      opinionEvent('close', { id: 88200 + d, k: 'mfire', nm: '住宅火警', addr: '中華路' + d + '號', al: 1, pm: {}, left: 30, max: 200 }, { rg: 1 });
    }
    S.day = 8;
    let weeklyNews = false;
    for (let i = 0; i < 6; i++) {
      S.t = DAY_LEN * 7 + 4 + i * 32;
      if (opinionHeadlines().some((h) => h.weekly && /上週/.test(h.text) && /火警 7 起/.test(h.text))) weeklyNews = true;
    }
    const crossDayOk = followOk && weeklyNews;

    opinionReset();
    S.day = 9;
    S.t = DAY_LEN * 8 + 30;
    S.inc = [{ id: 88301, k: 'mfire', nm: '住宅火警', addr: '七賢路5號', al: 1, pm: {}, left: 120, max: 200, log: [], ph: 1, phs: ['佈線', '攻擊'], fl: { g1: 1 }, need: [{ k: 'stage', item: '雲梯', l: '雲梯' }] }];
    const gapHl = opinionHeadlines();
    const gapCm = opinionComments();
    const gapNow = gapHl.some((h) => h.dispatchIssue && h.text.includes('雲梯')) && gapCm.some((c) => c.dispatchIssue && c.text.includes('雲梯'));
    S.t += 60;
    const gapExpired = !opinionHeadlines().some((h) => h.dispatchIssue);
    const dispatchGapOk = gapNow && gapExpired;

    let seriousKaoOk = true;
    const composed = new Set();
    for (let sl = 0; sl < 30; sl++) {
      for (const [k, nm, kind] of [['dv', '家暴／親密關係衝突', 'ems'], ['odor', '異味破門', 'rescue'], ['ohca', 'OHCA 倒地', 'ohca'], ['hazmat', '爆裂物查處', 'eod']]) {
        const c = opIncidentComment({ inc: { id: 88400 + sl, k, nm, addr: '中山路12號', al: 0, pm: {} }, Kd: { n: nm, cls: '救護', lv: 0 }, kind, urg: 0, major: false }, sl, 0, new Set());
        if (KAO.test(c.text)) seriousKaoOk = false;
      }
      const fc = opIncidentComment({ inc: { id: 88500 + sl, k: 'mfire', nm: '雜物火警', addr: '民權路30號', al: 0, pm: {} }, Kd: { n: '雜物火警', cls: '火警', lv: 0, w: 1 }, kind: 'fire', urg: 0, major: false }, sl, 0, new Set());
      if (/^(早上出門|上班路上|送小孩上學|買早餐的時候|中午買便當|午休出來|下午跑外務|剛去郵局辦事|下班路上|去接小孩|出來買晚餐|傍晚騎車|半夜買宵夜|剛下小夜班|深夜騎車回家|睡前下樓倒垃圾)經過/.test(fc.text)) composed.add(fc.text);
    }
    const composeOk = composed.size >= 3;
    S.inc = [];

    // 7.6) 多樣化貼文類型（祭品／做夢／創作／業配／通靈／裝備讚嘆）與回文適配性驗證（含平台隔離與嚴肅貼文不刷梗）
    const styleCnt = {};
    for (const c of OP_CIVIC_COMMENTS) {
      if (c.style) styleCnt[c.style] = (styleCnt[c.style] || 0) + 1;
    }
    const postStyleOk =
      (styleCnt.offering || 0) >= 4 &&
      (styleCnt.dream || 0) >= 4 &&
      (styleCnt.fiction || 0) >= 4 &&
      (styleCnt.ad || 0) >= 4 &&
      (styleCnt.psychic || 0) >= 4 &&
      (styleCnt.sighting || 0) >= 2;

    const sampleReplies = (tgt, activeIds, n = 40) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push(opPickReply(tgt, activeIds, 'rm|' + i));
      return out;
    };
    const emptyAct = new Set();
    const oneAct = new Set([99001]);
    const JOKE_RE = /創作文|業配|葉佩雯|電梯向下|雀食|推簽名檔|專業五樓|笑死|媽我在這|雞排/;
    const seriousReplies = [
      ...sampleReplies({ src: 'PTT 港都板', user: 'a', mood: 'pos', text: '謝謝救護員把家人救回來', incId: 0, familyThanks: 1 }, emptyAct),
      ...sampleReplies({ src: 'Threads', user: 'b', mood: 'urg', text: '剛剛報平安了大家還好嗎', incId: 0, severePost: 1 }, emptyAct),
      ...sampleReplies({ src: 'PTT 港都板', user: 'c', mood: 'neg', text: '現場好像少了雲梯車', incId: 99001, dispatchIssue: 1 }, oneAct),
      ...sampleReplies({ src: 'PTT 港都板', user: 'd', mood: 'urg', text: '中山路有人 OHCA 倒地救護員在壓胸', incId: 99001, style: 'serious' }, oneAct),
    ];
    const seriousGuardOk = seriousReplies.every((r) => !JOKE_RE.test(r));

    const pttReps = sampleReplies({ src: 'PTT 八卦板', user: 'u1', mood: 'neu', text: '南部粽才是王道', incId: 0 }, emptyAct);
    const threadsReps = sampleReplies({ src: 'Threads', user: 'u2', mood: 'neu', text: '南部粽才是王道', incId: 0 }, emptyAct);
    const bahaReps = sampleReplies({ src: '巴哈場外', user: 'u3', mood: 'neu', text: '南部粽才是王道', incId: 0 }, emptyAct);
    const platformMatchOk =
      pttReps.some((r) => /專業五樓|推簽名檔|低調推|專業推/.test(r)) &&
      threadsReps.every((r) => !/專業五樓|推簽名檔|電梯向下/.test(r)) &&
      bahaReps.some((r) => /電梯向下|神串留名|朝聖/.test(r)) &&
      threadsReps.some((r) => /確實|雀食\\.jpg|同感|留友看|鴿子封包/.test(r));

    const offReps = sampleReplies({ src: 'PTT 棒球板', user: 'u4', mood: 'pos', text: '祭品紅茶', incId: 0, style: 'offering' }, emptyAct);
    const drmReps = sampleReplies({ src: 'PTT 八卦板', user: 'u5', mood: 'neu', text: '夢到內幕', incId: 0, style: 'dream' }, emptyAct);
    const ficReps = sampleReplies({ src: 'Dcard 閒聊', user: 'u6', mood: 'neu', text: '超扯故事', incId: 0, style: 'fiction' }, emptyAct);
    const adReps = sampleReplies({ src: 'Threads', user: 'u7', mood: 'pos', text: '非業配分享', incId: 0, style: 'ad' }, emptyAct);
    const psySongReps = sampleReplies({ src: 'PTT 港都板', user: 'u8', mood: 'neu', text: '有一首歌副歌一直喵喵喵', incId: 0, style: 'psychic' }, emptyAct);
    const psyShopReps = sampleReplies({ src: 'Threads', user: 'u8b', mood: 'neu', text: '港都有一間紅色招牌的麵線', incId: 0, style: 'psychic' }, emptyAct);
    const sgtReps = sampleReplies({ src: 'Threads', user: 'u9', mood: 'pos', text: '裝備超帥', incId: 0, style: 'sighting' }, emptyAct);
    const liveIncReps = sampleReplies({ src: '港都爆料公社', user: 'u10', mood: 'neu', text: '中山路消防車停路邊', incId: 99001 }, oneAct);
    const styleReplyOk =
      offReps.some((r) => /卡祭品/.test(r)) &&
      offReps.every((r) => !/雞排/.test(r)) &&
      drmReps.some((r) => /低調推|記者快來抄|夢/.test(r)) &&
      ficReps.some((r) => /這是創作文吧|沒圖沒真相|圖勒/.test(r)) &&
      adReps.some((r) => /被燒到/.test(r)) &&
      adReps.some((r) => /業配|葉佩雯|留友看/.test(r)) &&
      psySongReps.some((r) => /你是要我通靈嗎，太多歌都這樣了/.test(r)) &&
      psyShopReps.some((r) => /你是要我通靈嗎/.test(r)) &&
      psyShopReps.every((r) => !/太多歌/.test(r)) &&
      sgtReps.some((r) => /同感|確實|雀食\\.jpg|圖勒|沒圖沒真相|專業推/.test(r)) &&
      liveIncReps.some((r) => /查報案系統/.test(r));

    // 地震不可出現「提早進駐」「來襲前」「預置」「提早準備」「提早防備」
    S.sday.cur = { k: 'quake', lv: 1, t0: S.t - 60, prep: { eoc: 1, usar: 1, vol: 1, warn: 1 } };
    const qPrepHl = opinionHeadlines();
    const qPrepCm = opinionComments();
    const qPrepAll = qPrepHl.map((h) => h.text).concat(qPrepCm.map((c) => c.text)).join(' | ');
    const quakeNoPreDeployOk = !/提早進駐|提早準備|提早防備|來襲前|預置|預先部署/.test(qPrepAll);
    S.sday.cur = null;

    const replyMatchOk = seriousGuardOk && platformMatchOk && styleReplyOk && quakeNoPreDeployOk;

    // 8) DOM 更新與收合展開正常無錯
    // 預設收合：按一次展開、再按一次收回
    opinionUpdate();
    const defColl = OPINION.collapsed === true;
    opinionToggle();
    const toggledOn = OPINION.collapsed === false;
    opinionToggle();
    const toggledOff = defColl && OPINION.collapsed === true;

    return {
      ok:
        corpusOk &&
        deterministicOk &&
        uniqueUsersOk &&
        calmRatioOk &&
        addrOk &&
        eodOk &&
        linkedWitnessOk &&
        mediaRelOk &&
        volOpinionOk &&
        emgSightOk &&
        calmSightOk &&
        overdispatchOk &&
        pioneerOk &&
        familyThanksOk &&
        donOk &&
        mutualOk &&
        rareWorkOk &&
        hospBusyOk &&
        busyCrewOk &&
        newStnOk &&
        seasonOk &&
        sdayOk &&
        sdayPrepOk &&
        sdayApproachOk &&
        resilienceOk &&
        quakeFloodOk &&
        memeOk &&
        severeOk &&
        feedOk &&
        crossDayOk &&
        dispatchGapOk &&
        seriousKaoOk &&
        composeOk &&
        postStyleOk &&
        replyMatchOk &&
        toggledOff &&
        toggledOn,
      newsPool: OP_CIVIC_NEWS.length,
      cmtPool: OP_CIVIC_COMMENTS.length,
      kaomojiCnt,
      calmNewsPct: Math.round((calmNewsCivic / calmNewsTot) * 100),
      calmCmtPct: Math.round((calmCmtCivic / calmCmtTot) * 100),
      noPoliticsOk,
      noBlameOk,
      noNamedGameOk,
      debateTopicsOk,
      corpusOk,
      deterministicOk,
      uniqueUsersOk,
      calmRatioOk,
      addrOk,
      eodOk,
      fireSmokeOk,
      linkedWitnessOk,
      mediaRelOk,
      volOpinionOk,
      emgSightOk,
      calmSightOk,
      overdispatchOk,
      pioneerOk,
      familyThanksOk,
      donOk,
      mutualOk,
      rareWorkOk,
      hospBusyOk,
      busyCrewOk,
      newStnOk,
      seasonOk,
      sdayOk,
      sdayPrepOk,
      sdayApproachOk,
      farTyphoonCmt,
      nearTyphoonCmt,
      resilienceOk,
      quakeFloodOk,
      memeOk,
      severeOk,
      feedOk,
      followOk,
      weeklyNews,
      dispatchGapOk,
      seriousKaoOk,
      composeOk,
      postStyleOk,
      replyMatchOk,
      toggledOff,
      toggledOn,
    };
  })()`);
})();
check(
  '8. 輿情與新聞跑馬燈（迷因玩梗、跨縣特搜、特殊日整備與逼近升溫、捐車、特種裝備、急診塞車、新分隊與四季）',
  opinionCheck.ok,
  opinionCheck,
);

// ===== 9. 戰術平均耗時校正、歷史性案件電腦自動耗時大幅拉長與歷史性案件介面升級 =====
const histCalCheck = (() => {
  const sb = createAppSandbox({ seed: 13 });
  return sb.run(`(() => {
    const tacKeys = Object.keys(KIND).filter((k) => !!TACK[k]);
    const calCovered = tacKeys.every((k) => typeof STRAT_TAC_CAL[k] === 'number' && STRAT_TAC_CAL[k] > 0);
    // 找市區可進大型車的格位生成各類案件
    let cPos = null;
    for (const c of SPAWNC) {
      if (!inCity(c[0], c[1])) continue;
      for (const d of DIR) {
        const ax = c[0] + d[0], ay = c[1] + d[1];
        if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; }
      }
      if (cPos) break;
    }
    const probe = { ax: cPos.a[0], ay: cPos.a[1], F: {} };
    const collapseInc = makeInc('collapse', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    const terrorInc = makeInc('terror', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    const marketInc = makeInc('market', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
    const trainCollapse = makeInc('collapse', cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} }, { train: true });
    const normalFire = makeInc('hospfire', cPos.c, cPos.a, 'city', true, probe);
    const histDurOk =
      collapseInc.histAuto === 1 &&
      collapseInc.dur >= HIST_AUTO_MIN_DUR &&
      collapseInc.dur >= trainCollapse.dur * 2.5 &&
      collapseInc.left >= 220 &&
      terrorInc.dur >= 1000 &&
      marketInc.histAuto === 1 &&
      marketInc.dur >= HIST_AUTO_MIN_DUR &&
      normalFire.histAuto === 0 &&
      normalFire.dur >= 180;

    // 進入歷史性案件總指揮並檢查升級後 UI 結構
    S.inc = [collapseInc];
    collapseInc.rev = 1;
    for (const u of S.units.slice(0, 6)) {
      u.inc = collapseInc.id; u.st = 'work'; u.x = collapseInc.ax; u.y = collapseInc.ay;
    }
    reindex();
    tacInit(collapseInc);
    tacHistDeclare(collapseInc, true);
    tacHistAutoUpwind(collapseInc);
    tacHistFinishAll(collapseInc);
    const tabsH = tacHistTabsHTML(collapseInc);
    const cmdH = tacHistSideHTML(collapseInc);
    collapseInc.hist.ovTab = 'site';
    collapseInc.hist.map.selStn = 'icp';
    const siteH = tacHistSideHTML(collapseInc);
    collapseInc.hist.map.selStn = null;
    collapseInc.hist.ovTab = 'med';
    collapseInc.hist.med.queue.push({ id: 901, sev: 'red', hp: 0.42, fromNm: 'A區', reg: false, pri: 0, hospIdx: 0 });
    const medH = tacHistSideHTML(collapseInc);
    collapseInc.hist.view = 'stn';
    collapseInc.hist.stnView = 'treat';
    const stnH = tacHistStnSideHTML(collapseInc);

    const uiOk =
      tabsH.includes('th-tsep') &&
      tabsH.includes('th-tbar') &&
      cmdH.includes('th-hero') &&
      cmdH.includes('th-ready') &&
      cmdH.includes('th-sbar') &&
      cmdH.includes('data-thdep') &&
      siteH.includes('th-modebar') &&
      siteH.includes('th-palette') &&
      medH.includes('sev-red') &&
      medH.includes('th-hpbar') &&
      stnH.includes('th-stn-title') &&
      stnH.includes('th-hpbar');

    return {
      ok: calCovered && histDurOk && uiOk,
      tacKeysN: tacKeys.length,
      calCovered,
      collapseDur: collapseInc.dur,
      trainCollapseDur: trainCollapse.dur,
      terrorDur: terrorInc.dur,
      marketDur: marketInc.dur,
      hospfireDur: normalFire.dur,
      histDurOk,
      uiOk,
    };
  })()`);
})();
check('9. 戰術平均耗時校正、歷史性案件電腦自動耗時大幅拉長與歷史性案件介面升級', histCalCheck.ok, histCalCheck);
