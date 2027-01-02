// 輿情系統：近期各系統的現況變成新聞與貼文（保養廠、派遣台負荷、議會週報、複合災害、因公殉職、火災調查、
// 例行外出、消防役男、救護車新塗裝、分隊日常）。只讀存檔，全部以 opHash 決定，不耗用模擬 rng

import { opHash, opPickUserForCat } from './helpers';
import {
  opRuntime,
  type OpComment,
  type OpGameStateLike,
  type OpHeadline,
  type OpMood,
  type OpNewsLevel,
  type OpUserPair,
} from './types';

type News = readonly [tag: string, lv: OpNewsLevel, text: string];
/** who：ff 隊員自己的帳號，其餘為話題類別 */
type Post = readonly [who: string, mood: OpMood, text: string];

const FF: readonly OpUserPair[] = [
  ['Threads', '水箱車駕駛阿德'],
  ['Dcard 消防板', '分隊小隊員'],
  ['Threads', '水帶捲不完'],
  ['Instagram', '分隊廚房今天煮什麼'],
  ['Dcard 消防板', '役男倒數中'],
];

const stnName = (si: number | undefined): string => {
  const n = si == null ? '' : opRuntime().SPOT?.[si]?.n || '';
  return n ? opRuntime().ST_FULL?.[n] || `${n}分隊` : '分隊';
};

/** 等保養廠車位的車數 */
function depotQueue(S: OpGameStateLike): number {
  const n = (S.units || []).filter((u) => u.st === 'oos' && u.dq !== undefined && !u.gone).length;
  return Math.max(0, n - ([3, 5, 7, 10][S.depotLv || 0] || 10));
}

/** 近兩天內有同仁因公殉職 */
export function opMourning(): boolean {
  const S = opRuntime().S;
  const day = S?.day || 1;
  const L = S?.lod;
  return [...(L?.cases || []), ...(L?.hist || [])].some(
    (c) => (c.kind === 'lodd' || c.kind === 'death') && typeof c.day === 'number' && day - c.day <= 1,
  );
}

const MOURN_NEWS: readonly News[] = [
  ['悼念', 'info', '消防同仁因公殉職，各分隊降半旗致哀，市民自發到分隊門口獻花'],
  ['悼念', 'info', '消防局成立關懷小組陪伴殉職同仁家屬，並請外界給予家屬安靜的空間'],
];
const MOURN_POSTS: readonly Post[] = [
  ['life', 'neu', '分隊門口放了好多花，路過的人都停下來鞠躬。謝謝你們，一路好走'],
  ['life', 'neu', '小孩問為什麼消防隊的旗子只升一半，我想了很久才開口'],
  ['ff', 'neu', '今天出勤前大家站了一分鐘。沒有人說話，然後警鈴響了，我們照樣上車'],
  ['ff', 'neu', '你的裝備還掛在原本的位置，學長說先不要動'],
];

const COMP: Readonly<Record<string, { news: string; posts: readonly string[] }>> = {
  storm: {
    news: '颱風、淹水、停電接連而來，應變中心：風雨變小也請留在室內，下一波隨時會到',
    posts: ['颱風還沒走就開始淹水，現在連電都停了，這是連續劇嗎', '手機剩兩成電，先跟家人報平安，大家省著用'],
  },
  quake: {
    news: '強震後工業區管線受損，餘震仍可能發生，受損建物請勿進入',
    posts: ['剛搖完，工業區那邊又冒煙了，瓦斯記得先關', '包包放在門口、鞋子穿著睡，餘震真的不要賭'],
  },
  heat: {
    news: '焚風助長山火並波及輸電線路，之後若遇豪雨須防土石流，山區住戶留意撤離通知',
    posts: ['山上在燒、山下停電，風還是熱的，體感像在烤箱裡', '聽說等一下會下雨，但山坡都燒光了，住山邊的先撤吧'],
  },
};

const RT_POSTS: Readonly<Record<string, readonly string[]>> = {
  water: [
    '看到消防隊一支一支消防栓打開來測，原來平常都有人在顧這個',
    '家門口的消防栓剛剛被測試，順便提醒大家不要停車擋住',
  ],
  edu: ['消防員來教小火快逃、濃煙關門，阿公聽完馬上回家檢查房門', '里民大會來了消防員，講解比里長有趣'],
  insp: ['消防隊來檢查安全門，老闆默默把紙箱搬走了', '今天有消防安檢，逃生梯終於看得到地板'],
  show: [
    '消防車開到學校展示，小朋友排隊按喇叭，全校都聽到了',
    '小孩摸到真的消防車，回家宣布長大要當消防車（不是消防員）',
  ],
  port: ['消防隊在碼頭檢查，漁船阿伯說滅火器終於派上用場——拿來被檢查'],
  mtnw: ['山上看到消防車停在水池邊量水位，山火季前先做功課，安心'],
  farm: ['廟埕今天有消防員宣導不要燒稻草，講完被阿嬤塞了一袋芭樂'],
};

const STN_LIFE: readonly Post[] = [
  ['life', 'pos', '社區消防演練，廣播說「火層以外的住戶請留在屋內關門」，阿公第一次知道不是全部往樓下衝'],
  ['life', 'pos', '分隊晾水帶的架子好高，小孩以為那是消防員的溜滑梯'],
  ['life', 'pos', '小貓卡在鐵捲門上，消防員還沒架好梯子，牠自己走下來了，全場鼓掌（給貓）'],
  ['ff', 'neu', '宣導帶了行動電源去，投影機終於不用跟里長家借插座'],
  ['ff', 'neu', '熱顯像儀拿來檢查配電箱，第一個發現的是老闆藏在後面的熱水瓶'],
  ['ff', 'neu', '空拍機一起飛，本來在看消防檢查的小朋友全部轉頭看天空'],
  ['ff', 'neu', '電話響了大家都站起來，結果是家人問幾點下班。大家又坐下'],
  ['ff', 'pos', '阿嬤出院特地拿橘子來分隊，說那天是我扶她下樓的。其實那天是學弟，但橘子我們一起吃了'],
  ['life', 'pos', '路過分隊看到媽媽帶小孩去找值班的爸爸，小孩把畫塞給他就跑，好可愛'],
  ['life', 'pos', '分隊那隻貓又睡在消防車輪子旁邊，出勤前隊員還要先請牠起床'],
  ['ff', 'neu', '交誼廳的遊戲機打到一半警鈴響，回來發現角色被學長選走了'],
  ['ff', 'neu', '學弟問熱顯像儀看不看得到放屁。我們沒有做這個實驗，真的沒有'],
  ['ff', 'neu', '學長說當年他一次抱兩個小孩衝出火場。當年的學長說，他是被拖出來的那個'],
  ['ff', 'neu', '清消完刷車廂刷到膝蓋痛，但一想到下一個病人，就再刷一次'],
  ['ff', 'neu', '役男日記：今天接了十一通電話，其中六通是問便當'],
  ['ff', 'pos', '第一次跟救護車出勤，阿嬤一直說我是她孫子，下車才放開我的手 #消防役男'],
  ['life', 'pos', '分隊旁邊住久了，聽鐵捲門的聲音就知道是救護車還是消防車'],
];

function newsCands(S: OpGameStateLike): News[] {
  const o: News[] = [];
  const day = S.day || 1;
  const q = depotQueue(S);
  if (S.depotBuild) o.push(['市政', 'info', '消防局保養廠擴建動工，完工後可同時維修更多救災車輛']);
  else if (q >= 3)
    o.push(['地方關切', 'warn', `消防車輛送修大排長龍，${q} 輛在保養廠外等車位，部分勤務由鄰近分隊支援`]);
  else if ((S.depotLv || 0) >= 1) o.push(['市政', 'good', '消防局保養廠擴建後維修車位增加，救災車輛送修等待時間縮短']);
  const late = S.cc && S.cc.lateD === day ? S.cc.lateN || 0 : 0;
  if (late >= 2)
    o.push(['地方關切', 'warn', `119 派遣台滿線，今日已有 ${late} 件報案排隊等候派遣，消防局：會優先派遣危急案件`]);
  else if ((S.cc?.disp || 1) >= 4)
    o.push(['市政', 'good', `勤務指揮中心同時有 ${S.cc?.disp} 席派遣員值勤，尖峰時段接線更順`]);
  const W = S.council?.cur;
  if (W && day - W.day <= 2) {
    if (W.good) o.push(['議會', 'good', `消防局上週到場達標率 ${W.rate}%，議員在質詢台上難得開口稱讚`]);
    else if (W.ans === 'st') o.push(['議會', 'info', '消防局長答詢承諾增設分隊，議員：會盯著進度']);
    else
      o.push([
        '議會',
        'warn',
        `上週 ${W.late} 件首車到場過慢，議員追問${W.worst ? stnName(W.worst.si) : '部分轄區'}人車配置`,
      ]);
  }
  const fi = (S.fi?.cases || []).find((c) => c.st && c.st !== 'done' && typeof c.day === 'number' && day - c.day <= 3);
  if (fi) o.push(['後續', 'info', `「${fi.n || '火警'}」起火原因調查中，火災預防科已派員採證，請勿自行臆測`]);
  const nw = (S.fi?.news || []).find((e) => !e.a && day - e.day <= 3);
  if (nw)
    o.push(['防災', 'info', `「${nw.n}」新聞播出後，不少市民回家檢查延長線與瓦斯爐，消防局：習慣比新聞更久才有用`]);
  const newU = (S.units || []).filter((u) => !u.gone && (u.code === '91' || u.code === '95')).length;
  if (newU >= 40) o.push(['市政', 'good', `港都線上救護車達 ${newU} 輛，消防局：車多了，還是請留給真正需要的人`]);
  if ((S.nst || 0) >= 45) o.push(['專題', 'good', `港都消防分隊已達 ${S.nst} 隊，偏鄉與沿海到場時間明顯縮短`]);
  return o;
}

function postCands(S: OpGameStateLike, slot: number): Post[] {
  const o: Post[] = [];
  const day = S.day || 1;
  const q = depotQueue(S);
  if (q >= 3) o.push(['ff', 'neg', `車送保養廠排第 ${q} 位，學長說拿號碼牌的感覺很像在看牙醫`]);
  if (S.cc && S.cc.lateD === day && (S.cc.lateN || 0) >= 2)
    o.push(['livelihood', 'neg', '打 119 說派遣台滿線要等一下，那一下真的好漫長，派遣員是不是太少了']);
  const amb = (S.units || []).find((u) => (u.code === '91' || u.code === '95') && (u.cfg?.body?.chassis || 0) >= 2);
  if (amb) {
    o.push(['traffic', 'pos', '新的救護車側邊有紅黃格子，晚上被車燈照到超亮，遠遠就知道要讓']);
    if (amb.code === '91' && (amb.cfg?.body?.chassis || 0) >= 3)
      o.push(['life', 'pos', '救護車引擎蓋上印了大大的 119，小孩說這樣車子才不會忘記自己的電話']);
  }
  // 正在外面執行的例行勤務
  const rts = (S.duties || []).filter((d) => d.rt && d.unit != null && RT_POSTS[d.rt]);
  if (rts.length) {
    const p = RT_POSTS[rts[slot % rts.length].rt as string];
    const t = p[opHash(`rtp|${day}|${slot}`) % p.length];
    o.push(['life', 'pos', t], ['livelihood', 'pos', t]);
  }
  for (let i = 0; i < 2; i++) o.push(STN_LIFE[opHash(`sl${i}|${day}|${slot}`) % STN_LIFE.length]);
  return o;
}

const toNews = (n: News): OpHeadline => ({ tag: n[0], lv: n[1], text: n[2] });
function toPost(p: Post, seed: string, used?: Set<string>): OpComment {
  const [src, user] = p[0] === 'ff' ? FF[opHash(seed) % FF.length] : opPickUserForCat(p[0], seed, used);
  return { src, user, mood: p[1], text: p[2], incId: 0 };
}

/** 平靜時段的現況新聞 */
export function opCityNews(slot: number): OpHeadline | null {
  const S = opRuntime().S;
  if (!S) return null;
  const c = newsCands(S);
  const day = S.day || 1;
  return c.length && opHash(`cn|${day}|${slot}`) % 2 === 0 ? toNews(c[opHash(`cni|${day}|${slot}`) % c.length]) : null;
}

/** 平靜時段的現況貼文 */
export function opCityComment(slot: number, used?: Set<string>): OpComment | null {
  const S = opRuntime().S;
  const day = S?.day || 1;
  if (!S) return null;
  const c = postCands(S, slot);
  // 沒有新鮮事、只剩分隊日常時少講一點，版面留給市民自己的生活
  if ((opHash(`cg|${day}|${slot}`) >>> 5) % (c[0][1] === 'neg' ? 3 : 8) !== 0) return null;
  return c.length ? toPost(c[opHash(`cc|${day}|${slot}`) % c.length], `ccu|${day}|${slot}`, used) : null;
}

/** 悼念期間的新聞與貼文：優先於其他內容 */
export function opMournNews(slot: number): OpHeadline | null {
  return opMourning() ? toNews(MOURN_NEWS[slot % MOURN_NEWS.length]) : null;
}
export function opMournComment(slot: number, used?: Set<string>): OpComment | null {
  if (!opMourning()) return null;
  return toPost(MOURN_POSTS[opHash(`mc|${slot}`) % MOURN_POSTS.length], `mcu|${slot}`, used);
}

/** 複合災害進行中的新聞與貼文（各波之間的空檔也算） */
export function opCompNews(): OpHeadline | null {
  const cur = opRuntime().S?.sday?.cur;
  const C = cur?.comp ? COMP[cur.comp] : null;
  return C ? { tag: '複合災害', lv: 'crit', text: `第 ${(cur?.ci || 0) + 1} 波：${C.news}` } : null;
}
export function opCompComment(slot: number, used?: Set<string>): OpComment | null {
  const cur = opRuntime().S?.sday?.cur;
  const C = cur?.comp ? COMP[cur.comp] : null;
  return C ? toPost(['fire', 'urg', C.posts[slot % C.posts.length]], `cmpu|${slot}`, used) : null;
}
