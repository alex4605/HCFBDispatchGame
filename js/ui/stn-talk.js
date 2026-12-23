// 分隊平面圖的閒聊：依房間、時段與實際狀況選句；台詞在 talk-lines-stn.js
'use strict';

/** 房間與姿勢 → 說話的類別 */
function stnTalkTag(s, k, life) {
  const pose = s[3],
    room = s[4];
  if (life.mode === 'roll') return k ? 'roll' : 'rollB';
  if (life.mode === 'brief' || life.mode === 'aar') return room !== 'brief' ? '' : k ? life.mode : life.mode + 'B';
  if (life.mode === 'drill')
    return life.drill === 'case' ? 'case' : ['haz', 'cppe'].includes(life.drill) ? 'suit' : 'drill';
  if (pose === 'mop' || pose === 'wash') return life.mode === 'check' ? 'check' : 'clean';
  if (pose === 'board' || pose === 'fill') return 'check';
  if (pose === 'run' || pose === 'lift' || pose === 'stretch') return 'gym';
  if (pose === 'game') return 'game';
  if (pose === 'pc') return 'pc';
  if (pose === 'cook') return 'cook';
  if (pose === 'shower' || s[5]) return '';
  if (life.mode === 'night') return 'game';
  return room === 'dine' ? 'dine' : 'sofa';
}

/** 這個分隊固定的兩種老梗 @param {number} si @returns {string[][]} */
function stnGags(si) {
  const n = STN_LINES_GAG.length,
    h = talkHash('gag' + si),
    a = h % n;
  return [...STN_LINES_GAG[a], ...STN_LINES_GAG[(a + 1 + ((h >>> 8) % (n - 1))) % n]];
}

/** 今天隊上在聊的三個話題：每隊不同，隔天換一批 @param {number} si @returns {string[][]} */
function stnTopics(si) {
  const n = STN_TOPICS.length,
    h = talkHash('topic' + si);
  return [0, 1, 2].flatMap((i) => STN_TOPICS[(h + (S.day || 1) * 3 + i) % n]);
}

/** 轄區四小時內剛結束的案件有什麼好聊的；火警要真的打過火才講 @param {number} si @returns {string[][]} */
function stnAfterLines(si) {
  const h = S.stats && S.stats.hist && S.stats.hist[0];
  if (!h || S.t - h.t > DAY_LEN / 6 || stnNearest(h.x || 0, h.y || 0) !== si) return [];
  if (!h.ok) return STN_LINES_AFTER.bad;
  const e = stnMemOf(si)[0];
  if (e && e.f === 'dead') return [];
  if (KIND_SET.grave.has(h.k) || (h.ck === 'fire' && !h.repObj)) return [];
  return STN_LINES_AFTER[h.ck] || [];
}

/** 轄區剛有結果不好的案件：大家安靜一點，不開玩笑也不打電動 @param {number} si */
const stnQuiet = (si) => stnAfterLines(si) === STN_LINES_AFTER.bad;

/** 交誼廳、餐桌、值班台依實際狀況多出來的話題 @param {number} si @param {any} life @param {string} tag @returns {string[][]} */
function stnTalkCtx(si, life, tag) {
  const hr = life.hr | 0,
    us = S.units.filter((u) => u.si === si && !u.gone),
    out = us.filter((u) => u.st !== 'idle' && u.st !== 'oos').length,
    wx = sirenWx(),
    o = [...(STN_LINES_KIND[stnKind(si)] || [])];
  for (const [a, b, l] of STN_LINES_HOUR) if ((hr >= a && hr < b) || hr + 24 < b) o.push(...l);
  if (wx) {
    o.push(['雨下成這樣，等一下車禍一定多。', '雨衣先掛門口。'], ['衣服都不會乾了…', '烘衣機在排隊。']);
    if (wx.wind) o.push(['外面招牌一直在響。', '等一下就是我們去拆。'], ['鐵捲門會不會被吹開？', '拿東西頂著。']);
  }
  if (out && out < us.length) o.push(['他們那台還沒回來。', '應該快了，留飯給他們。']);
  if (us.some((u) => u.st === 'oos')) o.push(['少一台車，心裡怪怪的。', '那格先不要堆東西。']);
  if (us.some((u) => stnSvcKind(u) === 'wash')) o.push(['那台血跡很多，兩個人在後面清。', '等一下去幫忙刷擔架。']);
  const w = stnWorstVeh(si);
  if (w && fleetCond(w) < 50) o.push([w.cs + '開起來怪怪的。', '該送廠了吧。']);
  const ev = S.sday && (S.sday.cur || (S.sday.sched && !S.sday.sched.hide ? S.sday.sched : null));
  if (ev && ev.k !== 'resilience')
    o.push([sdayName(ev.k, ev.lv) + (S.sday.cur ? '還沒結束，裝備放手邊。' : '要來了，裝備先檢查。'), '收到。']);
  o.push(...stnOldLines(si));
  o.push(...stnHospLines());
  if (tag === 'duty') return o;
  // 以下是隊員之間才會聊的
  const mor = turnMorale(si),
    cat = stnCatOf(si),
    after = stnAfterLines(si);
  o.push(...stnGags(si), ...stnTopics(si), ...after, ...after);
  if (cat) o.push(...STN_LINES_CAT.map((l) => l.map((s) => s.replace('#', cat.nm))));
  if (stnSubN(si) > stnSubOut(si)) o.push(...STN_LINES_SUB);
  if (stnFamily(si, life)) o.push(...STN_LINES_FAM);
  if (mor < 45) o.push(['最近真的好累。', '再撐一下，快休假了。'], ['又有人想調走了。', '唉。']);
  if (mor >= 75) o.push(['最近隊上氣氛不錯。', '有人請飲料當然不錯。']);
  if (life.afterFire)
    o.push(['昨天那場火，衣服洗了還有味道。', '再洗一次啦。'], ['昨天火場你有看到我嗎？', '全黑，誰看得到。']);
  if (stnMealInfo(si).today) o.push(['局長請的那頓真的好吃。', '希望他常來。']);
  return o;
}

/** 這個分隊此刻各類人會聊的話 @param {number} si @param {any} life @param {string} tag @returns {string[][]} */
function stnTalkLines(si, life, tag) {
  if (tag === 'con') return stnConLines(si, life.con);
  if (tag !== 'duty' && stnQuiet(si)) return STN_LINES_AFTER.bad;
  const o = [...(STN_LINES[tag] || []), ...(STN_LINES_EXTRA[tag] || [])];
  if (tag === 'dine') o.push(...STN_LINES_WHEN[stnMealHour(life) ? 'meal' : 'rest']);
  if (tag === 'duty') o.push(...STN_LINES_WHEN[life.mode === 'night' ? 'dutyNight' : 'dutyDay']);
  return tag === 'sofa' || tag === 'dine' || tag === 'duty' ? o.concat(stnTalkCtx(si, life, tag)) : o;
}

/** 剛發生的事、新聞話題、貓狗正在做的事：優先聊 @param {number} si @param {any} life @param {string} tag @returns {string[][]} */
function stnTalkHot(si, life, tag) {
  if (!['sofa', 'dine', 'duty', 'game', 'cook', 'pc'].includes(tag)) return [];
  const ev = stnHotLines(si);
  if (stnQuiet(si) || (ev.length && talkGrave(stnMemOf(si)[0]))) return ev;
  return [
    ...ev,
    ...hospReviewTalk(si),
    ...stnStandbyLines(si),
    ...(tag === 'sofa' || tag === 'dine' || tag === 'duty' ? talkNews(si) : []),
    ...stnPetLines(si),
  ];
}

/** 這類人此刻的自言自語 @param {number} si @param {any} life @param {string} tag @returns {string[][]} */
function stnMutter(si, life, tag) {
  if (stnQuiet(si)) return STN_MUTTER_QUIET.map((s) => [s]);
  const o = [...(STN_MUTTER[tag] || []), ...(STN_MUTTER_EXTRA[tag] || [])];
  if (tag === 'sofa' || tag === 'dine') {
    const m = turnMorale(si);
    if (m < 45) o.push(...STN_MUTTER_MOOD.lo, ...STN_MUTTER_MOOD.lo);
    else if (m >= 75) o.push(...STN_MUTTER_MOOD.hi);
    o.push(
      ...stnStandbyLines(si)
        .filter((l) => l.length === 1)
        .map((l) => l[0]),
    );
    if (sirenWx()) o.push('雨聲好催眠…', '襪子又濕了。');
    if (life.hr >= 22 || life.hr < 5) o.push('這麼晚了，家裡都睡了吧。');
    if (S.units.some((u) => u.si === si && stnSvcKind(u) === 'wash')) o.push('消毒水味道飄進來了…', '辛苦清車的了。');
  }
  return o.map((s) => [s]);
}

/** 沒出勤時的對話泡泡：值班台一組、隊上一組 */
function stnDrawTalk(g, L, si, life, ready, vols, visitor, C, t, bays, famIn) {
  const px = L.desk.x + 20,
    py = L.desk.y + 40;
  const duty = C.deskN ? [{ x: px, y: py, tag: 'duty' }] : [];
  const fam = visitor && visitor.k === 'fam';
  // 洽公的人和值班的講話；來看消防車的小朋友在車庫，和帶看的隊員講話
  const kids = visitor && visitor.k === 'kids' ? stnKidsAt(L, bays) : null,
    vt = visitor && !fam ? STN_LINES_VISIT[visitor.k] : null,
    desk = !!vt && !kids && duty.length > 0;
  if (desk) duty.unshift({ x: L.desk.x + 10, y: L.desk.y + 20, tag: 'visit' });
  const spk = ready
    .map((s, k) => ({ x: s[0], y: s[1], tag: life.con && stnConSeat(L, s) ? 'con' : stnTalkTag(s, k, life), rm: s[4] }))
    .concat(vols)
    .filter((s) => s.tag);
  const a = talkNow(
    'stn' + si,
    t,
    spk,
    (tag) => stnTalkLines(si, life, tag),
    0.85,
    (tag) => stnTalkHot(si, life, tag),
  );
  // 值班台錯開半段，不和隊上同時開口
  const b = talkNow(
    'duty' + si + (visitor ? visitor.k : ''),
    t + TALK_PER / 2,
    duty,
    (tag) => (tag === 'visit' ? vt : desk ? [] : stnTalkLines(si, life, tag)),
    desk ? 0.9 : stnStandby(si).homeF + stnStandby(si).homeE ? 0.4 : 0.8, // 車都出去了，值班的人特別愛碎念
    (tag) => (desk ? [] : stnTalkHot(si, life, tag)),
  );
  // 碎碎念：另一個人自言自語，和對話錯開
  const c = talkNow(
    'mut' + si,
    t + TALK_PER * 0.75,
    spk.filter((p) => !a || Math.hypot(p.x - a.x, p.y - a.y) > 30),
    (tag) => stnMutter(si, life, tag),
    0.55,
  );
  /** @type {any[]} */
  const used = [];
  if (fam) stnFamTalk(g, L, si, visitor, life, famIn, t, used);
  if (kids && vt) {
    const [x, y] = kids,
      p = [
        { x: x - 2, y: y - 12, tag: 'kid', rm: 'kids' },
        { x: x - 9, y: y - 16, tag: 'me', rm: 'kids' },
      ];
    talkDraw(
      g,
      talkNow('kids' + si, t, p, (tag) => (tag === 'kid' ? vt : []), 0.9),
      L.W,
      8.5,
      6,
      used,
    );
  }
  talkDraw(g, b, L.W, 8.5, 6, used);
  talkDraw(g, a, L.W, 8.5, 6, used);
  stnSvcTalk(g, L, si, bays, t, used);
  talkDraw(g, c, L.W, 8, 6, used);
}
