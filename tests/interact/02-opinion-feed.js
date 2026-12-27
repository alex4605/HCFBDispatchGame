// 互動回歸測試 8：輿情面板的留言串（跨天後續、每週回顧、派遣缺口、組合留言）、貼文類型與回文適配、面板收合
'use strict';

const { check, createAppSandbox } = require('./harness');

const feedCheck = createAppSandbox({ seed: 23 }).run(`(() => {
    S.spawn = 9e9;
    S.sday = S.sday || { cur: null, sched: null };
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
      ok: feedOk && crossDayOk && dispatchGapOk && seriousKaoOk && composeOk && postStyleOk && replyMatchOk && toggledOff && toggledOn,
      feedOk, followOk, weeklyNews, crossDayOk, dispatchGapOk, seriousKaoOk, composeOk, postStyleOk, replyMatchOk, toggledOff, toggledOn,
    };
  })()`);
check(
  '8b. 輿情留言串與回文（跨天後續、每週回顧、派遣缺口、嚴肅案件去顏文字、貼文類型、回文適配、收合）',
  feedCheck.ok,
  feedCheck,
);
