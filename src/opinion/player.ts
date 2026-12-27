// 輿情系統：跟玩家經營直接連動的貼文與新聞
// 義消年輕人多 → #義消生活；開辦新課程／結訓 → 隊員分享；士氣高低與勤休現況 → 隊員貼文與匿名板抱怨（duty.ts）；
// 火場救出受困者、OHCA 救回（ROSC）→ 新聞與網友開心留言。全部以 opHash 決定，不耗用模擬 rng。

import { dutyComplaints, dutyFreshNews, dutyNews, dutyPosts, type DutyPost } from './duty';
import { opHash as opHashRaw, opPickUserForCat } from './helpers';
import { opPlayerMoreNews } from './player-more';
import {
  opRuntime,
  type OpComment,
  type OpHeadline,
  type OpHistEntry,
  type OpStateAnalysis,
  type OpUserPair,
} from './types';

/** opHash 再做一次位元混合：FNV-1a 取 % 2 只反映字元低位元的奇偶，相近字串的結果會綁在一起 */
function opHash(s: string): number {
  let h = opHashRaw(s);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** 隊員自己的帳號（虛構） */
const CREW_USERS: readonly OpUserPair[] = [
  ['Instagram', 'firefighter.daily_tw'],
  ['Instagram', '小隊員的值班日記'],
  ['Threads', '水帶捲不完'],
  ['Threads', '91 後車廂的人'],
  ['Instagram', '分隊廚房今天煮什麼'],
  ['Facebook', '消防小弟阿哲'],
];
/** 匿名抱怨板（虛構帳號） */
const ANON_USERS: readonly OpUserPair[] = [
  ['Dcard 消防板', '匿名・某分隊'],
  ['PTT 消防版', 'tired_119'],
  ['Threads', '匿名基層'],
  ['Dcard 消防板', '匿名・救護組'],
];
/** 年輕義消帳號（虛構） */
const VOL_YOUNG_USERS: readonly OpUserPair[] = [
  ['Instagram', '下班後的義消'],
  ['Threads', '大學生兼義消'],
  ['Instagram', 'vol.ff_kao'],
  ['TikTok', '義消小隊長的日常'],
];

const VOL_LIFE = [
  '下班換上義消背心，今天又跟著出勤一趟，回家才想起晚餐還沒吃 #義消生活',
  '分隊學長教我們捲水帶，捲了二十條手還在抖，但很爽 #義消生活 #消防日常',
  '週末訓練：繩結考核過了！晚上大家一起吃鹹酥雞慶祝 #義消生活',
  '朋友問我假日去哪，我說去分隊洗車擦器材，他們覺得我瘋了 #義消生活',
  '第一次跟車協勤，看到正職學長處理現場的樣子，真的很想變得跟他們一樣 #義消生活',
  '分隊冰箱貼著「義消請自取」的布丁，這就是愛吧 #義消生活',
  '大學社團招新我都在推義消，有興趣的私訊，不用怕，學長很照顧人 #義消生活',
  '颱風前幫忙堆沙包，腰快斷了，但看到里長阿伯一直說謝謝就值得了 #義消生活',
];
const VOL_YOUNG_NEWS = [
  '年輕人投入義消人數成長，社群「#義消生活」話題帶動報名潮',
  '大學生假日當義消，分隊：年輕人手腳快，學東西也快',
];

function pickUser(pool: readonly OpUserPair[], seed: string, usedUsers?: Set<string>): OpUserPair {
  const base = opHash(seed) % pool.length;
  for (let i = 0; i < pool.length; i++) {
    const p = pool[(base + i) % pool.length];
    if (!usedUsers || !usedUsers.has(p[1])) {
      if (usedUsers) usedUsers.add(p[1]);
      return p;
    }
  }
  return pool[base];
}

/** 義消平均年輕比例（各板塊 youth 平均，0～100） */
function volYouth(): number {
  const secs = opRuntime().S?.civ?.sectors;
  if (!secs) return 0;
  let sum = 0;
  let n = 0;
  for (const k of Object.keys(secs)) {
    const y = secs[k]?.youth;
    if (typeof y === 'number') {
      sum += y;
      n++;
    }
  }
  return n ? sum / n : 0;
}

/** 最近一筆符合條件的結案紀錄 */
function recentHist(st: OpStateAnalysis, hist: readonly OpHistEntry[], fn: (h: OpHistEntry) => boolean, win: number) {
  void st;
  const now = opRuntime().S?.t || 0;
  return hist.find((h) => h.type === 'close' && fn(h) && now - h.t <= win) || null;
}

const isFireRescue = (h: OpHistEntry) => h.kind === 'fire' && h.trap > 0 && !h.pen;

/** 依玩家經營狀態產生一則社群貼文（沒有符合條件時回傳 null） */
export function opPlayerComment(
  st: OpStateAnalysis,
  hist: readonly OpHistEntry[],
  slot: number,
  usedUsers?: Set<string>,
): OpComment | null {
  const S = opRuntime().S;
  if (!S) return null;
  const day = S.day || 1;
  const cands: OpComment[] = [];
  const mk = (pair: OpUserPair, mood: OpComment['mood'], text: string): OpComment => ({
    src: pair[0],
    user: pair[1],
    mood,
    text,
    incId: 0,
  });

  // ROSC：有人救回來，網友開心
  const rosc = recentHist(st, hist, (h) => h.rosc, 300);
  if (rosc) {
    const pool = [
      `${rosc.addr}那位倒地的阿伯聽說救回來了！！有心跳了，太好了 QQ`,
      `剛剛${rosc.addr}有人 OHCA，鄰居說救護員壓到有心跳才上車，雞皮疙瘩都起來了`,
      '今天在急診外面看到家屬一直跟救護員鞠躬，聽說病人恢復心跳了，好想哭',
      '學過 CPR 真的有用，旁邊路人先壓、救護車到再電擊，人救回來了 (´▽｀)',
    ];
    cands.push(
      mk(
        opPickUserForCat('fire', `prosc_u|${rosc.t}|${slot}`, usedUsers),
        'pos',
        pool[opHash(`prosc|${rosc.t}|${slot}`) % pool.length],
      ),
    );
  }
  // 火場救出受困者
  const fr = recentHist(st, hist, isFireRescue, 300);
  if (fr) {
    const pool = [
      `${fr.addr}火警有人被消防員從煙裡背出來，現場大家都在拍手`,
      `住${fr.addr}附近，剛剛看到消防員從窗口把人救出來，帥到不行`,
      `${fr.addr}那場火，受困的 ${fr.trap} 個人都救出來了，消防員辛苦了！`,
    ];
    cands.push(
      mk(
        opPickUserForCat('fire', `pfr_u|${fr.t}|${slot}`, usedUsers),
        'pos',
        pool[opHash(`pfr|${fr.t}|${slot}`) % pool.length],
      ),
    );
  }
  // 義消年輕人多 → #義消生活
  const youth = volYouth();
  if (youth >= 52 && opHash(`pvy|${day}|${slot}`) % (youth >= 60 ? 2 : 4) === 0) {
    cands.push(
      mk(
        pickUser(VOL_YOUNG_USERS, `pvy_u|${day}|${slot}`, usedUsers),
        'pos',
        VOL_LIFE[opHash(`pvyt|${day}|${slot}`) % VOL_LIFE.length],
      ),
    );
  }
  // 開辦新課程 → 隊員分享
  const lo = S.cert?.lastOpen;
  if (lo && lo.n && typeof lo.day === 'number' && day - lo.day <= 2) {
    const pool = [
      `局裡開了「${lo.n}」的課，我們分隊抽到第一梯，終於等到了！ #在職訓練`,
      `被排去上「${lo.n}」，教官說考不過要重來，這週下班都在背書 QQ`,
      `「${lo.n}」開課第一天，同梯都是各分隊的學長，壓力好大但很期待`,
    ];
    cands.push(
      mk(
        pickUser(CREW_USERS, `plo_u|${day}|${slot}`, usedUsers),
        'pos',
        pool[opHash(`plo|${day}|${slot}`) % pool.length],
      ),
    );
  }
  // 家屬要求遠送：答應的有人道謝，拒絕的有人抱怨（低機率，同一筆最多被挑中一次）
  const farL = (S.emsFar || []).filter((e) => typeof e.day === 'number' && day - e.day <= 1);
  const far = farL.length ? farL[opHash(`pfar_i|${day}|${slot}`) % farL.length] : null;
  if (far && opHash(`pfar|${far.t}|${slot}`) % 3 === 0) {
    const R = opRuntime();
    const spot = R.SPOT && R.SPOT[far.si];
    const stN = (spot && ((R.ST_FULL && R.ST_FULL[spot.n]) || `${spot.n}分隊`)) || '分隊';
    const pos = [
      `感謝${stN}的救護員願意幫忙把我媽送到${far.h}，病歷都在那邊，醫生一看就知道狀況 🙏`,
      `本來以為只能送最近的，${stN}的學長聽完我們的狀況就說好，直接送${far.h}，真的很感謝`,
      `昨天阿公不舒服，救護員二話不說幫忙送${far.h}，一路上還一直安撫他，謝謝你們`,
    ];
    const neg = [
      `家人一直在${far.h}看診，拜託救護車送過去也不肯，只說規定要送最近的，有點沒同理心`,
      `${stN}的救護員態度很硬，我們只是想送${far.h}而已，差沒幾公里也不行？`,
      `救護車不願意遠送到${far.h}，到了最近的醫院還是要轉院，家屬多跑一趟 😩`,
    ];
    const def = [
      `看到有人抱怨救護車不肯遠送……救護車送遠了，轄區就少一台車，下一個 OHCA 誰去？`,
      `救護車不是計程車，送最近適當醫院是為了大家，請體諒一下`,
    ];
    if (far.ok) {
      cands.push(
        mk(
          opPickUserForCat('life', `pfar_u|${far.t}|${slot}`, usedUsers),
          'pos',
          pos[opHash(`pfart|${far.t}|${slot}`) % pos.length],
        ),
      );
    } else if (opHash(`pfar_d|${far.t}|${slot}`) % 4 === 0) {
      cands.push(
        mk(
          pickUser(CREW_USERS, `pfar_c|${far.t}|${slot}`, usedUsers),
          'neu',
          def[opHash(`pfard|${far.t}|${slot}`) % def.length],
        ),
      );
    } else {
      cands.push(
        mk(
          opPickUserForCat('life', `pfar_u|${far.t}|${slot}`, usedUsers),
          'neg',
          neg[opHash(`pfarn|${far.t}|${slot}`) % neg.length],
        ),
      );
    }
  }
  // 新車交車／新分隊開幕：隊員與居民打卡
  const nw = S.opNew;
  if (nw && typeof nw.day === 'number' && day - nw.day <= 1) {
    const stN = (opRuntime().ST_FULL && opRuntime().ST_FULL?.[nw.st]) || `${nw.st}分隊`;
    if (nw.k === 'veh') {
      const crew = [
        `新車交車！${stN}的 ${nw.cs}（${nw.n}）今天正式加入，學長說新車的味道要好好記住 #交車日`,
        `${nw.cs} 到隊了，整個下午都在熟悉器材位置，晚上還要跑一次全車檢查 #消防日常`,
        `新的${nw.n}停進車庫那一刻全分隊都跑出來拍照 XD`,
      ];
      const resi = [
        `今天經過${stN}，看到一台全新的${nw.n}在洗車，亮到會反光欸`,
        `我家巷口的${stN}好像換新車了，車號 ${nw.cs}，看起來好威`,
      ];
      const useCrew = opHash(`pnw_w|${nw.t}|${slot}`) % 2 === 0;
      const pool = useCrew ? crew : resi;
      const pair = useCrew
        ? pickUser(CREW_USERS, `pnw_u|${nw.t}|${slot}`, usedUsers)
        : opPickUserForCat('life', `pnw_r|${nw.t}|${slot}`, usedUsers);
      cands.push(mk(pair, 'pos', pool[opHash(`pnwt|${nw.t}|${slot}`) % pool.length]));
    } else if (nw.k === 'stn') {
      const crew = [
        `${stN}開幕第一天打卡！宿舍還有油漆味，但車庫終於是我們的了 #新分隊`,
        `被調到新成立的${stN}，從整理器材到排勤務表都要從零開始，衝了`,
      ];
      const resi = [
        `${stN}今天開幕，里長還辦了茶會，以後救護車終於不用從很遠的地方過來了`,
        `我家附近的${stN}開了！帶小孩去看消防車，隊員還讓他坐駕駛座拍照 (´▽｀)`,
        `打卡${stN}開幕～這區終於有自己的消防隊了`,
      ];
      const useCrew = opHash(`pns_w|${nw.t}|${slot}`) % 3 === 0;
      const pool = useCrew ? crew : resi;
      const pair = useCrew
        ? pickUser(CREW_USERS, `pns_u|${nw.t}|${slot}`, usedUsers)
        : opPickUserForCat('life', `pns_r|${nw.t}|${slot}`, usedUsers);
      cands.push(mk(pair, 'pos', pool[opHash(`pnst|${nw.t}|${slot}`) % pool.length]));
    }
  }
  // 結訓
  const last = S.cert?.last;
  if (last && last.day === day && (last.grad || 0) > 0) {
    const pool = [
      '今天結訓拿到證照了！感謝教官跟同梯，回分隊要請學長喝飲料 #結訓',
      '訓練結束回到分隊，第一件事是被抓去洗車，熟悉的感覺回來了 XD',
    ];
    cands.push(
      mk(
        pickUser(CREW_USERS, `pgr_u|${day}|${slot}`, usedUsers),
        'pos',
        pool[opHash(`pgr|${day}|${slot}`) % pool.length],
      ),
    );
  }
  // 士氣與勤休現況
  const duty = (pool: DutyPost[], k: string): OpComment => {
    const p = pool[opHash(`${k}t|${day}|${slot}`) % pool.length],
      seed = `${k}_u|${day}|${slot}`;
    return mk(
      p.who === 'res'
        ? opPickUserForCat('life', seed, usedUsers)
        : pickUser(p.who === 'anon' ? ANON_USERS : CREW_USERS, seed, usedUsers),
      p.mood,
      p.text,
    );
  };
  const mor = S.hr?.morale;
  if (typeof mor === 'number') {
    if (mor >= 82 && opHash(`pmh|${day}|${slot}`) % 3 === 0) {
      const pool = [
        '今天分隊長請大家吃飯，出完勤回來大家一起收器材，這種團隊真的很難得',
        '值班一整天跑了八趟，但學長們一直互相 cover，累歸累心是暖的',
        '新來的學弟問我為什麼還留在消防，我說因為這群人啊 #消防日常',
      ];
      cands.push(
        mk(
          pickUser(CREW_USERS, `pmh_u|${day}|${slot}`, usedUsers),
          'pos',
          pool[opHash(`pmht|${day}|${slot}`) % pool.length],
        ),
      );
    } else if (mor <= 50 && opHash(`pml|${day}|${slot}`) % 2 === 0) {
      cands.push(duty(dutyComplaints(), 'pml'));
    }
    const posts = dutyPosts();
    if (posts.length && opHash(`pdt|${day}|${slot}`) % 4 === 0) cands.push(duty(posts, 'pdt'));
  }
  if (!cands.length) return null;
  return cands[opHash(`pcpick|${day}|${slot}`) % cands.length];
}

/** 依玩家經營狀態產生一則新聞（沒有符合條件時回傳 null）；hot 代表剛發生的事件，優先刊出 */
export function opPlayerNews(
  st: OpStateAnalysis,
  hist: readonly OpHistEntry[],
  newsSlot: number,
): (OpHeadline & { hot?: boolean }) | null {
  const S = opRuntime().S;
  if (!S) return null;
  const day = S.day || 1;
  const rosc = recentHist(st, hist, (h) => h.rosc, 240);
  if (rosc && opHash(`pnr|${rosc.t}|${newsSlot}`) % 2 === 0) {
    return {
      tag: '暖新聞',
      lv: 'good',
      text: `${rosc.addr}民眾倒地失去心跳，救護員急救後恢復心跳送醫`,
      hot: true,
    };
  }
  const fr = recentHist(st, hist, isFireRescue, 240);
  if (fr && opHash(`pnf|${fr.t}|${newsSlot}`) % 2 === 0) {
    return {
      tag: '火警',
      lv: 'good',
      text: `${fr.addr}火警，消防員入室救出 ${fr.trap} 名受困民眾`,
      hot: true,
    };
  }
  const farP = (S.emsFar || []).find((e) => e.pol && typeof e.day === 'number' && day - e.day <= 1);
  if (farP && opHash(`pnfar|${farP.t}|${newsSlot}`) % 2 === 0) {
    return farP.ok
      ? { tag: '地方', lv: 'good', text: `議員服務處協調，救護車破例遠送病患至${farP.h}` }
      : {
          tag: '地方焦點',
          lv: 'warn',
          text: `家屬控救護車拒送${farP.h}，議員要求消防局說明遠送規定`,
        };
  }
  const lo = S.cert?.lastOpen;
  if (lo && lo.n && typeof lo.day === 'number' && day - lo.day <= 1 && opHash(`pnl|${day}|${newsSlot}`) % 3 === 0) {
    return { tag: '地方', lv: 'good', text: `消防局新開「${lo.n}」訓練課程，首梯學員本週進訓` };
  }
  const nw = S.opNew;
  if (
    nw &&
    nw.k === 'veh' &&
    typeof nw.day === 'number' &&
    day - nw.day <= 1 &&
    opHash(`pnn|${day}|${newsSlot}`) % 3 === 0
  ) {
    return { tag: '地方', lv: 'good', text: `${nw.st}分隊新增${nw.n}一輛，今日起投入勤務` };
  }
  const mor = S.hr?.morale;
  // 局裡剛做的勤休、待遇決定；其次是持續的現況
  const fresh = S.hr ? dutyFreshNews() : [];
  if (fresh.length && opHash(`pnp|${day}|${newsSlot}`) % 3 === 0)
    return fresh[opHash(`pnpt|${day}|${newsSlot}`) % fresh.length];
  const now = typeof mor === 'number' ? dutyNews(mor) : [];
  if (now.length && opHash(`pnm|${day}|${newsSlot}`) % (mor && mor <= 45 ? 3 : 5) === 0)
    return now[opHash(`pnmt|${day}|${newsSlot}`) % now.length];
  if (volYouth() >= 58 && opHash(`pnv|${day}|${newsSlot}`) % 4 === 0) {
    return {
      tag: '地方',
      lv: 'good',
      text: VOL_YOUNG_NEWS[opHash(`pnvt|${day}`) % VOL_YOUNG_NEWS.length],
    };
  }
  return opPlayerMoreNews(newsSlot, hist);
}
