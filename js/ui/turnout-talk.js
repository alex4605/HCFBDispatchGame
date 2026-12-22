// 收到派遣與出勤整裝時的對話泡泡（純畫面：只讀狀態，用現實時間與雜湊，不用模擬亂數）
// 1. 收到派遣：值班台報「收到派遣」→ 隊員問什麼案件 → 值班台唸案件內容 → 隊員說好；119 指揮中心由派遣席向科長報告
// 2. 整裝碎碎念：士氣低時抱怨特別多，士氣高時多是玩笑與打氣，平穩時偶爾一兩句；重大傷病案件不開玩笑
'use strict';

const TURN_LO = 50; // 低於此值：碎碎念
const TURN_HI = 70; // 高於此值：玩笑與熱血
const TURN_SLOT = 2.6; // 整裝時一句話的長度（秒）
const DISP_LEN = [1.4, 1.2, 2.6, 1.3]; // 收到派遣四句各自的長度（秒）
/** 各畫面進行中的派遣對話與已經報過的案件 @type {Map<string, any>} */
const DISP_CHAT = new Map();
/** 整裝碎碎念目前的句子 @type {Map<string, any>} */
const TURN_CUR = new Map();

/** 士氣分級：lo 低落／mid 平穩／hi 高昂 */
function turnMood(m) {
  return m < TURN_LO ? 'lo' : m >= TURN_HI ? 'hi' : 'mid';
}

/** 分隊此刻的士氣：全局士氣加上分隊事件偏移 */
function turnMorale(si) {
  return (S.hr && typeof S.hr.morale === 'number' ? S.hr.morale : 70) + stnMorOff(si);
}

/** 唸給大家聽的案件內容：與畫面上的廣播同樣只講已知資訊 */
function dispCaseTxt(inc) {
  const n = KIND[inc.k] ? caseNm(inc) : '出勤';
  const known = addrKnown(inc);
  const a = known ? String(inc.addr || '') : '位置還在確認';
  return n + (a ? '，' + (a.length > 18 ? a.slice(0, 17) + '…' : a) : '') + '！';
}

/**
 * 收到派遣的四句對話；同一案只報一次，一段講完才接下一案（中間累積的只報最新一件）
 * @param {string} key 畫面代號
 * @param {number} t 秒
 * @param {any[]} incs 正在整裝出勤的案件
 * @param {(inc: any) => { l: string[], data?: any, fast?: number }} mk 產生對話
 * @returns {{ who: number, s: string, a: number, data: any } | null} who：0 報告的人、1 回話的人
 */
function dispChatNow(key, t, incs, mk) {
  let c = DISP_CHAT.get(key);
  if (!c) DISP_CHAT.set(key, (c = { told: new Set(), cur: null }));
  if (c.told.size > 300) c.told = new Set(incs.map((i) => i.id).filter((id) => c.told.has(id)));
  if (!c.cur) {
    const fresh = incs.filter((i) => !c.told.has(i.id));
    if (!fresh.length) return null;
    for (const i of fresh) c.told.add(i.id);
    c.cur = { t0: t, ...mk(fresh.reduce((a, b) => (b.id > a.id ? b : a))) };
  }
  const q = c.cur,
    f = q.fast || 1;
  let e = t - q.t0;
  for (let k = 0; k < 4; k++) {
    const len = DISP_LEN[k] * f;
    if (e < len)
      return { who: k % 2, s: q.l[k], a: Math.max(0, Math.min(1, e / 0.12, (len - e) / 0.15)), data: q.data };
    e -= len;
  }
  c.cur = null;
  return null;
}

/** 分隊收到派遣的四句 */
function dispStnLines(inc, mood) {
  const h = talkHash('disp|' + inc.id);
  const pick = (a) => a[h % a.length];
  return [
    '我們收到派遣了！',
    mood === 'lo' ? pick(['又來了…什麼案件？', '才剛坐下…什麼案件？']) : pick(['什麼案件？', '來了！什麼案件？']),
    dispCaseTxt(inc),
    mood === 'lo'
      ? pick(['好…走吧。', '好的…'])
      : mood === 'hi'
        ? pick(['好的，出發！', '好的！大家動作快！'])
        : '好的。',
  ];
}

/** 整裝時的句子：lo 士氣低、mid 平穩、hot 熱血、joke 玩笑；後面接的字是額外條件 @type {Record<string, string[]>} */
const TURN_LINES = {
  lo: [
    '又是我們…',
    '今天第幾趟了？',
    '腰好痛…',
    '我的假到底什麼時候准？',
    '人就這麼少，還一直派。',
    '先走再說啦…',
    '靴子還是濕的…',
    '水還沒喝到一口…',
    '我昨天也沒睡…',
    '這個月第幾次了…',
    '回來再抱怨，走。',
    '拜託不要是誤報…',
    '我膝蓋又在叫了…',
    '下次換別隊好不好…',
  ],
  loNight: ['我才剛睡著…', '這個時間還來…', '眼睛睜不開…'],
  loMeal: ['飯又不用吃了…', '泡麵又要爛掉了…'],
  loAmb: ['上一趟的紀錄還沒打完…', '擔架我來推，你去拿包包…'],
  loFire: ['上次的衣服都還沒洗…', '這套好重…'],
  loGrave: ['唉…先救人再說。', '再累也得去。', '快點，這件不能等。'],
  mid: [
    '安全帶繫好。',
    '路線我看一下。',
    '無線電開了沒？',
    '手套帶了沒？',
    '走了走了。',
    '導航開好了。',
    '頭燈有電。',
    '拉鍊拉到底。',
    '我坐後面。',
    '人齊了，關門！',
    '瓦斯爐關了沒？',
    '後面的坐好。',
  ],
  midMeal: ['飯先蓋著。'],
  hot: [
    '走走走！',
    '交給我們！',
    '安全回來，一個都不能少！',
    '互相看一下裝備！',
    '動作快，有人在等我們！',
    '深呼吸，照平常練的做！',
    '後面坐好，出發！',
    '我先看水源，你看建物！',
    '今天也一起去、一起回！',
  ],
  hotFire: ['水線我來拉！', '面罩檢查好，上！', '今天也要把人帶出來！', '空氣瓶滿的，走！', '到場先看煙，再看人！'],
  hotEms: ['AED 帶了，走！', '撐住，我們馬上到！', '氧氣、擔架、包包，都有！', '家屬在門口等，看到人就停！'],
  hotResc: ['撐開器上車了，走！', '等我們，馬上把人救出來！'],
  joke: [
    '最後上車的請飲料！',
    '你的帽子戴反了啦！',
    '誰的鞋子？這是左腳！',
    '我剛說今天很安靜，對不起！',
    '等我一下，腿短！',
    '司機大哥，今天溫柔一點！',
    '回來那局繼續，不准偷看牌！',
    '我的襪子是誰穿走了！',
    '剛泡好的麵，幫我說聲再見！',
    '你跑這麼快，常訓怎麼不這樣跑！',
    '帥氣的留到最後上車！',
    '我頭髮才剛洗好欸！',
    '誰把我的扣子扣到你的外套上！',
  ],
  jokeMeal: ['雞腿幫我留著！', '誰都不准動我的便當！'],
  jokeNight: ['夢到一半，剛要中樂透！', '我睡衣還穿在裡面！'],
  rain: ['路滑，開慢一點！', '雨刷開最快！'],
};
/** 整裝時各種心情會講的話；重大傷病不開玩笑 @param {string} mood @param {any} inc @param {boolean} amb @param {number} hr @returns {string[]} */
function turnLines(mood, inc, amb, hr) {
  const cls = inc && KIND[inc.k] ? KIND[inc.k].cls : '',
    grave = !!inc && (KIND_SET.grave.has(inc.k) || !!(inc.pm && inc.pm.ohca)),
    night = hr >= 23 || hr < 6,
    meal = stnMealHour({ hr }),
    fire = cls === '火警';
  /** @type {[string, any][]} */
  const use =
    mood === 'lo'
      ? grave
        ? [['loGrave', 1]]
        : [
            ['lo', 1],
            ['loNight', night],
            ['loMeal', meal],
            ['loAmb', amb],
            ['loFire', fire],
          ]
      : mood === 'mid' && !grave
        ? [
            ['mid', 1],
            ['midMeal', meal],
          ]
        : [
            ['hot', 1],
            ['hotFire', fire],
            ['hotEms', cls === '救護'],
            ['hotResc', cls === '救助'],
            ['joke', !grave],
            ['jokeMeal', !grave && meal],
            ['jokeNight', !grave && night],
          ];
  use.push(['rain', sirenWx()]);
  return use.flatMap(([k, on]) => (on ? TURN_LINES[k] : []));
}

/**
 * 整裝碎碎念：最多兩句同時冒；說話的人走動、上車時泡泡跟著
 * @param {Array<{ id: string, uid: any, x: number, y: number }>} spk
 * @param {(p: any) => string[]} lines
 * @param {string} [skip] 正在講派遣對話的人
 * @param {{ spk: any[], pairs: (p: any) => Array<{ first: string, l: string[] }> }} [stay] 留守的人，和出勤的人一來一往
 */
function turnTalkNow(key, t, spk, mood, lines, skip, stay) {
  const rate = mood === 'lo' ? [0.95, 0.75] : mood === 'hi' ? [0.9, 0.6] : [0.4, 0],
    out = [];
  for (let k = 0; k < 2; k++) {
    const tt = t + (k * TURN_SLOT) / 2,
      slot = Math.floor(tt / TURN_SLOT),
      e = tt - slot * TURN_SLOT,
      ck = key + '|' + k;
    let c = TURN_CUR.get(ck);
    if (!c || c.slot !== slot) {
      const h = talkHash(ck + '|' + slot),
        other = TURN_CUR.get(key + '|' + (1 - k));
      const old = c ? c.s : '';
      c = { slot, s: '', id: '', uid: null };
      // 上一句是對著別人講的：換對方回話
      if (k && other && other.re) {
        c = { slot, s: other.re, id: other.to.id, uid: other.to.uid };
        other.re = '';
        TURN_CUR.set(ck, c);
      }
      const pool = c.s ? [] : spk.filter((p) => p.id !== skip && !(other && other.s && other.id === p.id));
      if (pool.length && (h % 1000) / 1000 < rate[k]) {
        const p = pool[(h >>> 10) % pool.length];
        const h2 = talkHash(ck + '&' + slot);
        const q = !k && stay && stay.spk.length && h2 % 10 < 5 ? turnPairPick(p, stay, h2 >>> 4, t) : null;
        if (q) {
          c = { slot, ...q };
          TURN_CUR.set(ck, c);
          k--; // 重新走一次，畫出剛選好的這句
          continue;
        }
        const l = lines(p).filter((s) => s !== old && !(other && other.s === s));
        const s = talkPick(
          l.map((x) => [x]),
          talkHash(ck + '#' + slot),
          t,
        );
        if (s) c = { slot, s: s[0], id: p.id, uid: p.uid };
      }
      TURN_CUR.set(ck, c);
    }
    if (!c.s) continue;
    // 上車後改由車頭冒出泡泡
    const p = spk.concat(stay ? stay.spk : []).find((q) => q.id === c.id) || spk.find((q) => q.id === 'cab' + c.uid);
    if (p) out.push({ x: p.x, y: p.y, s: c.s, a: Math.max(0, Math.min(1, e / 0.15, (TURN_SLOT - 0.2 - e) / 0.25)) });
  }
  return out;
}

/** 出勤的人與留守的人配成一段：回傳先講的那句與等一下的回話 */
function turnPairPick(p, stay, h, t) {
  const all = stay.pairs(p);
  const l = talkPick(
    all.map((x) => x.l),
    h,
    t,
  );
  if (!l) return null;
  const q = stay.spk[(h >>> 8) % stay.spk.length],
    go = (all.find((x) => x.l === l) || all[0]).first === 'go',
    a = go ? p : q;
  return { s: l[0], id: a.id, uid: a.uid, re: l[1], to: go ? q : p };
}

/** 分隊平面圖：收到派遣的對話與整裝碎碎念；回傳是否還在講（講完前不插入平時的閒聊） */
function stnDrawTurnout(g, L, si, preps, walkers, bays, C, t, ready) {
  const key = 'stn' + si,
    mood = turnMood(turnMorale(si)),
    spk = walkers.filter((w) => w.id).map((w) => ({ id: w.id, uid: w.uid, x: w.x, y: w.y }));
  for (const b of bays)
    if (stnPrep(b.u)) spk.push({ id: 'cab' + b.u.id, uid: b.u.id, x: b.cx, y: b.cy - b.sz.L * 0.3 });
  /** @type {any[]} */
  const incs = [];
  for (const u of preps) {
    const inc = stnIncOf(u);
    // 平面圖打開時已經快出門的不補講
    if (inc && !incs.includes(inc) && stnProg(u) < 0.6) incs.push(inc);
  }
  const chat = dispChatNow(key, t, C.deskN || spk.length ? incs : [], (inc) => {
    const u = preps.find((x) => x.inc === inc.id),
      who = spk.find((p) => p.uid === u.id) || spk[0];
    const left = u.turn / getSimSpeed();
    return {
      l: dispStnLines(inc, mood),
      data: who && { id: who.id, uid: who.uid },
      fast: Math.max(0.6, Math.min(1, left / 6.5)),
    };
  });
  /** @type {any[]} */
  const used = [];
  let on = false;
  if (chat) {
    const d = chat.data || {},
      p = chat.who
        ? spk.find((q) => q.id === d.id) || spk.find((q) => q.id === 'cab' + d.uid)
        : { x: L.desk.x + 20, y: L.desk.y + 40 };
    on = true;
    if (p) talkDraw(g, { x: p.x, y: p.y, s: chat.s, a: chat.a }, L.W, 9, 6, used);
  }
  if (!preps.length) return on;
  const hr = Math.floor(gameMinOfDay() / 60);
  // 留守的人：值班台與醒著的隊員
  const stay = (ready || [])
    .filter((s) => s[3] !== 'shower' && !s[5])
    .map((s, k) => ({ id: 'stay' + k, uid: null, x: s[0], y: s[1] }));
  if (C.deskN) stay.push({ id: 'desk', uid: null, x: L.desk.x + 20, y: L.desk.y + 40 });
  const say = turnTalkNow(
    key,
    t,
    spk,
    mood,
    (p) => {
      const u = preps.find((x) => x.id === p.uid);
      return u ? turnLines(mood, stnIncOf(u), isAmb(u), hr) : [];
    },
    chat && chat.data ? chat.data.id : '',
    {
      spk: stay,
      pairs: (p) => turnPairs(stnIncOf(preps.find((x) => x.id === p.uid) || preps[0]), stnMealHour({ hr })),
    },
  );
  for (const b of say) talkDraw(g, b, L.W, 8, 6, used);
  return true;
}

/** 指揮中心：派出車輛時，派遣席向科長報告案件；回傳是否正在講 */
function ccDrawDispatch(g, W, cc, sortedInc, dCols, dRows, midX, t) {
  /** @type {Map<number, any>} */
  const first = new Map();
  for (const u of S.units) if (stnPrep(u) && u.inc != null && !first.has(u.inc)) first.set(u.inc, u);
  const incs = sortedInc.filter((i) => first.has(i.id));
  const seats = Math.max(1, Math.min(6, cc.disp || 1));
  const chat = dispChatNow('cc', t, incs, (inc) => {
    const u = first.get(inc.id),
      tier = ccMoodTier(),
      st = u.si >= 0 && SPOT[u.si] ? stnName(u.si) : '支援車輛';
    return {
      l: [
        st + '接受派遣了。',
        tier === 'burn' ? '又一件…什麼案件？' : '什麼案件？',
        dispCaseTxt(inc),
        tier === 'burn' ? '好…記得回報。' : tier === 'warm' ? '好的，辛苦了，繼續盯著！' : '好的，持續回報。',
      ],
      data: Math.min(seats - 1, sortedInc.indexOf(inc)),
    };
  });
  if (!chat) return false;
  const i = chat.data,
    p = chat.who ? { x: midX, y: 141 } : { x: dCols[i % 2], y: dRows[i >> 1] + 16 };
  talkDraw(g, { ...p, s: chat.s, a: chat.a }, W, 8.5, 9);
  return true;
}
