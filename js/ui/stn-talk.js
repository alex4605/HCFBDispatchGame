// 分隊平面圖的閒聊：依房間、時段與實際狀況選句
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

/** 這個分隊此刻各類人會聊的話 @param {number} si @param {any} life @param {string} tag @returns {string[][]} */
function stnTalkLines(si, life, tag) {
  const meal = stnMealHour(life);
  const T = {
    rollB: [['人員到齊，開始交接。', '收到！'], ['昨天的勤務先報一下。', '紀錄都簽好了。'], ['手機收起來，點名。']],
    roll: [['車輛都正常，鑰匙交給你了。'], ['氣瓶都灌滿了。'], ['救護耗材有補，單子在桌上。']],
    briefB: [
      ['今天巷弄窄的地方，水帶多帶一條。', '好。'],
      ['出勤先想退路，再想進攻。', '收到。'],
      ['救護上車前，口罩手套都戴好。', '知道了！'],
    ],
    brief: [
      ['學長，這題會考嗎？', '出勤就會考。'],
      ['咖啡借我喝一口。', '自己去泡。'],
    ],
    aarB: [
      ['昨天那場，我們先講做得好的。', '水線出得蠻快的。'],
      ['下次誰負責看後面？', '我來。'],
    ],
    aar: [
      ['我那時候沒聽到無線電。', '下次複誦一次。'],
      ['梯子可以再早一點架。', '對，記下來。'],
    ],
    case: [
      ['這張心電圖，誰看得出來？', '…VF？'],
      ['到院前這段花了幾分鐘？', '六分半。'],
      ['下次可以早一點打線。', '記下來。'],
    ],
    suit: [
      ['拉鍊檢查，互相看一下。', '你後面沒貼好。'],
      ['好熱…', '真的出勤更熱。'],
      ['脫的順序不要搞錯。', '手套最後，對吧？'],
    ],
    drill: [
      ['再來一次，這次計時。', '好！'],
      ['手套戴好再碰。', '戴了戴了。'],
      ['慢就是穩，穩就是快。'],
      ['這個角度比較省力。', '真的耶。'],
    ],
    clean: [['地板滑，走路小心。', '好喔。'], ['輪胎縫的泥巴最難洗。'], ['你拖過的地方我又踩到了…', '你給我回來。']],
    check: [
      ['油水電，正常。'],
      ['撐開器試一下。', '有動，收回來。'],
      ['這支手電筒沒電了。', '換一顆，記一下。'],
      ['氣瓶壓力夠，下一支。'],
    ],
    gym: [
      ['再兩下！撐住！', '啊——'],
      ['背裝爬樓梯比這個累。', '廢話。'],
      ['今天跑五公里就好。', '昨天也這樣說。'],
    ],
    game: [
      ['補我補我！', '我沒血了！'],
      ['小聲一點，隔壁在睡。', '喔。'],
      ['這局打完就睡。', '你上一局也這樣講。'],
    ],
    pc: [['救護紀錄還差三張…'], ['系統又轉圈圈了。', '按重新整理。'], ['這個欄位要填什麼？', '抄上一份的格式。']],
    cook: [['鹽巴放哪裡？', '你左手邊。'], ['飯好了沒？', '再五分鐘，拜託不要響。'], ['蔥不要放太多。']],
    dine: meal
      ? [
          ['快吃，等一下又要響了。', '不要亂講！'],
          ['今天的湯不錯。', '我煮的。'],
          ['誰把雞腿拿走了？', '……'],
          ['幫救護那台留兩份。', '有留。'],
        ]
      : [
          ['等一下誰要去買飲料？', '猜拳啦。'],
          ['晚餐吃什麼？', '你決定就好。'],
          ['休假要去哪裡？', '睡覺。'],
          ['我女兒今天開學。', '這麼快！'],
        ],
    sofa: [
      ['電視轉一下。', '遙控器在你旁邊。'],
      ['今天好像特別安靜。', '噓！不要講出來！'],
      ['冷氣是不是又壞了？', '你坐到出風口了。'],
      ['你看，新聞又在播車禍。', '希望人沒事。'],
      ['學弟，考試準備得怎樣？', '…有在看啦。'],
    ],
    con: stnConLines(si, life.con),
    vol: [['我上禮拜剛複訓完。', '辛苦了大哥！'], ['我店裡先讓我兒子顧。'], ['以前沒有這種撐開器喔。', '那怎麼辦？']],
    duty:
      life.mode === 'night'
        ? [['凌晨最怕電話突然響。'], ['再喝一杯咖啡好了。'], ['外面好安靜。'], ['無線電測試，聽得清楚嗎？']]
        : [['分隊你好，請說。'], ['您要洽公嗎？這邊請。'], ['出入登記簿填一下。'], ['無線電測試，收訊正常。']],
  }[tag];
  if (!T) return [];
  const o = T.concat(STN_TALK_ADD[tag] || [], STN_DAILY[tag] || [], stnTalkCtx(si, life, tag));
  // 依實際狀態加話題
  if (tag === 'sofa' || tag === 'dine' || tag === 'duty') {
    const mor = S.hr && typeof S.hr.morale === 'number' ? S.hr.morale : 70;
    if (tag !== 'duty') {
      if (mor < 45) o.push(['最近真的好累。', '再撐一下，快休假了。'], ['又有人想調走了。', '唉。']);
      if (mor >= 75) o.push(['最近隊上氣氛不錯。', '有人請飲料當然不錯。']);
      if (life.afterFire)
        o.push(['昨天那場火，衣服洗了還有味道。', '再洗一次啦。'], ['昨天火場你有看到我嗎？', '全黑，誰看得到。']);
      if (stnMealInfo(si).today) o.push(['局長請的那頓真的好吃。', '希望他常來。']);
    }
    const w = stnWorstVeh(si);
    if (w && fleetCond(w) < 50) o.push([w.cs + '開起來怪怪的。', '該送廠了吧。']);
    const ev = S.sday && (S.sday.cur || (S.sday.sched && !S.sday.sched.hide ? S.sday.sched : null));
    if (ev && ev.k !== 'resilience')
      o.push([sdayName(ev.k, ev.lv) + (S.sday.cur ? '還沒結束，裝備放手邊。' : '要來了，裝備先檢查。'), '收到。']);
  }
  return o;
}

/** 洽公民眾與值班的對話 */
const STN_VISIT_TALK = {
  ems: ['我要申請救護紀錄。', '身分證借我看一下。'],
  alarm: ['聽說可以申請住警器？', '可以，填這張就好。'],
  plan: ['消防防護計畫來交件。', '我看一下，缺一個章。'],
  way: ['請問火車站怎麼走？', '前面路口右轉就到。'],
  fire: ['我來做火災筆錄。', '這邊坐，慢慢講。'],
  snack: ['一點點心，謝謝你們！', '心意收到，太客氣了！'],
  kids: ['哇！好大的消防車！', '想看警示燈嗎？'],
};

/** 沒出勤時的對話泡泡：值班台一組、隊上一組 */
function stnDrawTalk(g, L, si, life, ready, vols, visitor, C, t, bays, famIn) {
  const px = L.desk.x + 20,
    py = L.desk.y + 40;
  const duty = C.deskN ? [{ x: px, y: py, tag: 'duty' }] : [];
  const fam = visitor && visitor.k === 'fam';
  if (visitor && visitor.k !== 'kids' && !fam && duty.length)
    duty.unshift({ x: L.desk.x + 10, y: L.desk.y + 20, tag: 'visit' });
  const vt = visitor && STN_VISIT_TALK[visitor.k];
  const spk = ready
    .map((s, k) => ({ x: s[0], y: s[1], tag: life.con && stnConSeat(L, s) ? 'con' : stnTalkTag(s, k, life), rm: s[4] }))
    .concat(vols)
    .filter((s) => s.tag);
  const a = talkNow('stn' + si, t, spk, (tag) => stnTalkLines(si, life, tag), 0.85);
  // 值班台錯開半段，不和隊上同時開口
  const b = talkNow(
    'duty' + si + (visitor ? visitor.k : ''),
    t + TALK_PER / 2,
    duty.slice(0, vt && duty.length > 1 ? 2 : 1),
    (tag) => (tag === 'visit' ? [vt] : vt && duty.length > 1 ? [] : stnTalkLines(si, life, tag)),
    vt ? 0.9 : 0.4,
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
  talkDraw(g, b, L.W, 8.5, 6, used);
  talkDraw(g, a, L.W, 8.5, 6, used);
  stnSvcTalk(g, L, si, bays, t, used);
  talkDraw(g, c, L.W, 8, 6, used);
}
