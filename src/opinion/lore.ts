// 背景故事連動的新聞與貼文（見 docs/lore.md）：老局長退休、勤指中心缺人螺旋、證照送訓停滯、義消入室訓練
// 上任頭兩週較常出現（仍以日常閒聊為主）；之後依遊戲狀態（增聘派遣員、證照開班、EMT-P 政策、義消戰力）切換說法。純展示，不消耗模擬 rng

import { legacyActs, legacyBack, legacyNew, legacyRescue, legacyShift, rescueActs } from '../ui/legacy';
import type { LegacyActs } from '../ui/legacy';
import { opHash, opPickUserForCat } from './helpers';
import { opRuntime } from './types';
import type { OpComment, OpHeadline, OpMood } from './types';

interface LoreState {
  day: number;
  disp: number;
  certOpen: boolean;
  emtpPush: boolean;
  volTier: number;
  /** 交接漣漪：0 還在談老局長，1 說到局長就是玩家 */
  shift: number;
  acts: LegacyActs;
  /** 續任模式：局長是回鍋的老面孔 */
  back: boolean;
}

function loreState(): LoreState | null {
  if (!opRuntime().S) return null;
  const a = legacyActs();
  return {
    day: a.day,
    disp: a.disp,
    certOpen: a.cert,
    emtpPush: a.emtp,
    volTier: a.volTier,
    shift: legacyShift(a),
    acts: a,
    back: legacyBack(),
  };
}

/** 老局長時代的話題：隨交接漣漪淡出 */
function oldEra(L: LoreState, k: string): boolean {
  return !legacyNew(L.shift, k + '|' + L.day);
}
/** 現任局長時代的話題：隨交接漣漪浮現 */
function newEra(L: LoreState, k: string): boolean {
  return legacyNew(L.shift, k + '|' + L.day);
}

/** 出現頻率：上任頭兩週較常（新聞 1/2、貼文 1/3），之後偶爾（新聞 1/4、貼文 1/5），不擠掉日常閒聊 */
function loreGate(L: LoreState, seed: string, early: number, late: number): boolean {
  return opHash(seed) % (L.day <= 14 ? early : late) === 0;
}

/** 從 n 則中選一則：取雜湊的高位元，低位元和 loreGate 有關聯，直接取餘數會有一半永遠選不到 */
const lorePick = (seed: string, n: number): number => (opHash(seed) >>> 12) % n;

/** 臨危受命的開局話題：商場大火之後（寫得克制，不寫傷亡數字） */
const RESCUE_NEWS: readonly OpHeadline[] = [
  { tag: '人事', lv: 'info', text: '消防局長懸缺多年終於補實，市長：商場大火的教訓不能再等' },
  { tag: '議會', lv: 'warn', text: '凱歌路商場大火後，議員追問消防車輛逾齡問題：「公文為什麼一緩再緩？」' },
  { tag: '專題', lv: 'info', text: '老車、老系統、老公文：一個沒有局長的消防局怎麼撐過這些年' },
];
const RESCUE_POSTS: readonly LorePost[] = [
  ['livelihood', 'neu', '消防局終於有局長了，希望這次是真的要改 🙏'],
  ['livelihood', 'neg', '凱歌路那邊到現在晚上經過還是會安靜下來'],
  ['ff', 'neu', '新局長來了。先不說別的，能不能先看一下我們的水箱車'],
  ['ff', 'neg', '有人留言說我們動作慢。我們真的很想快，是車不想'],
];

/** 臨危受命：跟著重建進度走的新聞 */
function rescueNews(L: LoreState): OpHeadline[] {
  const R = rescueActs();
  const o: OpHeadline[] = L.day <= 14 ? [...RESCUE_NEWS] : [];
  if (R.mallDay && L.day - R.mallDay <= 5)
    o.push(
      R.mallLost
        ? { tag: '專題', lv: 'warn', text: '富安商場火警有人罹難，市民獻花；消防局：檢討報告會公開' }
        : { tag: '專題', lv: 'good', text: '老商場深夜大火全員平安，專家：凱歌路之後，改變看得見' },
    );
  if (R.allDay) {
    if (L.day - R.allDay <= 6) {
      o.push({
        tag: '市政',
        lv: 'good',
        text: '港都消防重建完成：全市分隊老車全數汰換，市長：這是該做的事，只是做晚了',
      });
      o.push({ tag: '人物', lv: 'good', text: '主任秘書交還代理職章，多年「代理局長」正式走入歷史' });
    }
    return o;
  }
  if (R.stn && L.day - R.lastDay <= 2)
    o.push({ tag: '市政', lv: 'good', text: `${R.lastName}重建完工，老車全數換新，全市已完成 ${R.stn} 隊` });
  else if (R.stn)
    o.push({
      tag: '專題',
      lv: 'info',
      text: `消防重建進度追蹤：目前完成 ${R.stn} 隊，記者走訪還在等新車的${R.waitName || '分隊'}`,
    });
  if (!R.stn && L.day >= 8)
    o.push({ tag: '議會', lv: 'warn', text: '新局長上任多日，仍沒有任何分隊完成重建，議員：「不要又是下一份公文」' });
  if (R.ccDay && L.day - R.ccDay <= 4)
    o.push({ tag: '市政', lv: 'good', text: '119 派遣系統更新上線，用了十多年的舊系統退役' });
  if (L.day >= 20) o.push({ tag: '專題', lv: 'info', text: '凱歌路商場大火後，市民開始問：我家附近的老商場安全嗎？' });
  return o;
}

/** 臨危受命：跟著重建進度走的貼文 */
function rescuePosts(L: LoreState): LorePost[] {
  const R = rescueActs();
  const o: LorePost[] = L.day <= 14 ? [...RESCUE_POSTS] : [];
  if (R.stn && L.day - R.lastDay <= 2) {
    o.push(['livelihood', 'pos', `${R.lastName}門口停了一整排新車，小孩在那邊站了二十分鐘不肯走 😂`]);
    o.push(['ff', 'pos', '新車第一天，鑰匙一轉就動。全隊安靜了兩秒，然後有人開始鼓掌']);
  }
  if (R.waitName && R.stn >= 2) o.push(['ff', 'neu', '隔壁隊換新車了，我們還在等。羨慕是有的，但至少知道真的會輪到']);
  if (!R.stn && L.day >= 6) o.push(['ff', 'neg', '新局長來了幾天，我們的車還是那台車。先不下結論，再看看']);
  if (R.ccDay && L.day - R.ccDay <= 5)
    o.push(['livelihood', 'pos', '剛剛打 119，兩聲就接了，地址講一半對方就說看到了']);
  if (R.mallDay && L.day - R.mallDay <= 4) {
    if (R.mallLost) o.push(['livelihood', 'neg', '經過富安商場，門口有花。希望這是最後一次']);
    else {
      o.push(['livelihood', 'pos', '我爸在富安商場上夜班，昨天他自己走出來的。謝謝消防局']);
      o.push(['ff', 'pos', '回隊之後沒有人說話，學長把車又發動了一次，聽了一下，說好了，去睡吧']);
    }
  }
  if (R.allDay) o.push(['livelihood', 'pos', '晚上經過凱歌路，圍籬上有人掛了一張小卡，寫著「車都換好了」']);
  return o;
}

function loreNewsCands(L: LoreState): OpHeadline[] {
  const o: OpHeadline[] = [];
  if (legacyRescue()) {
    o.push(...rescueNews(L));
  } else if (L.day <= 5)
    o.push({
      tag: '人事',
      lv: 'info',
      text: L.back
        ? '曾任港都市消防局高階主管，新局長從外地回鍋接任，市長：熟悉港都，第一要務是把 119 派遣顧好'
        : '市府局處改組，消防局新任局長上任，市長：第一要務是把 119 派遣顧好',
    });
  if (L.day <= 10 && !legacyRescue()) {
    o.push({ tag: '人物', lv: 'info', text: '前消防局長低調退休，各分隊自發列隊送行，不少隊員紅了眼眶' });
    o.push({
      tag: '議會',
      lv: 'warn',
      text: L.back
        ? '議員質疑消防局長用回老面孔：「缺人的問題當年就存在」，新局長：所以我回來補'
        : '議會持續追問前局長任內派遣延誤案，新局長表示先坐鎮勤務指揮中心',
    });
  }
  if (L.day <= 21)
    o.push({ tag: '專題', lv: 'info', text: '勤務指揮中心派遣員出缺多年難補，學者：24 小時輪班、最累的內勤沒人想去' });
  // 現任局長時代：新聞開始以玩家的作為評價消防局
  const A = L.acts;
  if (A.tac >= 3 && newEra(L, 'n_tac'))
    o.push({
      tag: '人物',
      lv: 'good',
      text:
        '消防局長多次親赴火場坐鎮指揮，基層：' +
        (legacyRescue() ? '很多年沒聽到局長的呼號了' : '熟悉的身影又回來了，只是換了一個人'),
    });
  if (A.disp >= 4 && newEra(L, 'n_disp'))
    o.push({
      tag: '議會',
      lv: 'good',
      text: '勤指中心派遣員補到 ' + A.disp + ' 席，議員：' + (legacyRescue() ? '大火' : '延誤案') + '之後最有感的改變',
    });
  if (A.tac <= 0 && L.day >= 25 && newEra(L, 'n_notac'))
    o.push({
      tag: '專題',
      lv: 'info',
      text: (L.back ? '回鍋的' : '新任') + '消防局長少見於火場，改從制度與調度著手，基層看法分歧但多表示「派遣變順了」',
    });
  if (L.disp >= 2) o.push({ tag: '市政', lv: 'good', text: '消防局勤指中心增聘派遣員，空了多年的派遣台陸續有人入座' });
  else if (L.day >= 8)
    o.push({ tag: '議會', lv: 'info', text: '議員質疑消防局勤指中心每班仍只開一席派遣台，尖峰時段恐重演延誤' });
  if (L.certOpen || L.emtpPush)
    o.push({ tag: '救護', lv: 'good', text: '消防局重啟證照與 EMT-P 培訓，分隊短期人力吃緊，局方：換長期救護量能' });
  else if (L.day >= 16)
    o.push({ tag: '救護', lv: 'info', text: '消防證照與 EMT-P 培訓多年停滯，醫療指導委員會盼新局長放人送訓' });
  if (L.volTier >= 1) o.push({ tag: '義消', lv: 'good', text: '義消入室防護訓練上路，義消幹部：等這一天等了很多年' });
  else if (L.day >= 20)
    o.push({ tag: '義消', lv: 'info', text: '義消總隊再提入室防護訓練需求，盼新局長給義消更多上第一線的機會' });
  return o;
}

/** 背景故事新聞：平靜時段的正面／專題新聞候選之一 */
export function opLoreNews(slot: number): OpHeadline | null {
  const L = loreState();
  if (!L || !loreGate(L, `lore_n|${L.day}|${slot}`, 2, 4)) return null;
  const c = loreNewsCands(L);
  return c.length ? c[lorePick(`lore_ni|${L.day}|${slot}`, c.length)] : null;
}

type LorePost = readonly [cat: 'ff' | 'vol' | 'livelihood', mood: OpMood, text: string];

/** 消防人員口吻的貼文帳號（ff：分隊、勤指中心內部視角） */
const LORE_FF_USERS: readonly (readonly [string, string])[] = [
  ['Dcard 消防板', '分隊小隊員'],
  ['PTT 港都板', 'ff_night_shift'],
  ['Threads', '水箱車駕駛阿德'],
  ['Dcard 消防板', '勤指的家屬'],
];

function lorePostCands(L: LoreState): LorePost[] {
  const o: LorePost[] = [];
  const A = L.acts;
  if (legacyRescue()) {
    o.push(...rescuePosts(L));
  } else if (L.day <= 10) {
    o.push(['livelihood', 'neu', '新局長上任了，希望不要再有那種等很久才有車的事 🙏']);
    o.push([
      'livelihood',
      'neu',
      L.back
        ? '新局長以前就在港都消防局當過主管，至少巷子是熟的吧 🤔'
        : '聽說新局長是外地調來的，不知道熟不熟港都的巷子 🤔',
    ]);
    o.push(['livelihood', 'neu', '議會又在問延誤案了，拜託先讓新局長做事啦']);
  }
  if (L.back && L.day <= 20) {
    o.push(['ff', 'pos', '新局長以前在局裡的時候就待過我們大隊，學長說是會把話聽完的那種主管']);
    o.push(['ff', 'neu', '當年調走的主管現在回來當局長，資深學長一臉「我就說吧」，菜鳥完全狀況外']);
    o.push(['livelihood', 'neu', '找以前的人回來當局長，是真的要改，還是換湯不換藥？先看看啦']);
  }
  // 老局長時代的懷念：隨交接漣漪淡出
  if (oldEra(L, 'c_bye') && L.day <= 30)
    o.push(['ff', 'pos', '老局長退休那天我們整個分隊站在門口，他一個一個拍肩膀，好幾個學長都哭了 QQ']);
  if (oldEra(L, 'c_hat'))
    o.push(['livelihood', 'pos', '我家巷口那場火，老局長本人有來，戴著白帽站在最前面，鄰居到現在還在講']);
  if (oldEra(L, 'c_cc')) o.push(['ff', 'neu', '老局長真的很照顧外勤，這點沒人能說什麼。只是勤指中心那邊……大家懂的']);
  if (L.disp >= 2) o.push(['ff', 'pos', '家人在勤指中心，說終於來了新同事，今天可以準時回家吃飯了 😭']);
  else if (L.day >= 4) o.push(['livelihood', 'neg', '昨天打 119 響好幾聲才接，聽說勤指中心一班只開得出一席……']);
  if (L.certOpen || L.emtpPush) o.push(['ff', 'pos', '學長終於被送去受訓了，分隊這陣子會比較硬，但大家都支持']);
  else if (L.day >= 16) o.push(['ff', 'neu', '同學想考 EMT-P 好幾年了，每次都說人不夠、放不了人']);
  if (L.volTier >= 1) o.push(['vol', 'pos', '義消入室訓練終於開了！總隊長在群組發了超長一段話 😂']);
  else if (L.day >= 20) {
    o.push(['vol', 'neu', '當義消三年了，火場還是只能在外面拉水帶，有點想進去幫忙 QQ']);
    if (oldEra(L, 'c_volbar'))
      o.push(['vol', 'neu', '老局長每年義消大會都來每一桌敬酒，人真的超好。只是我們的人還是進不去']);
  }
  // 現任局長時代：大家開始談玩家做過的事（好壞都有）
  if (A.tac >= 1 && newEra(L, 'c_tac1')) o.push(['ff', 'pos', '那場火局長本人在無線電上，聲音超穩，收隊時大家都在講']);
  if (A.tac >= 5 && newEra(L, 'c_tac5'))
    o.push([
      'livelihood',
      'pos',
      legacyRescue()
        ? '我們這區的火場看到局長本人了，原來消防局真的有局長'
        : '我們這區的火場又看到局長本人了，現在這個局長也是會下來的那種',
    ]);
  if (A.tac <= 0 && L.day >= 25 && newEra(L, 'c_notac'))
    o.push(['ff', 'neu', '局長沒下過火場，但勤指中心那邊說派遣變順了。每個局長做法不一樣啦']);
  if (A.morale < 55 && newEra(L, 'c_mor')) o.push(['ff', 'neg', '新局長上任到現在，超勤還是沒少。不是要罵，就是累']);
  if (A.morale >= 82 && newEra(L, 'c_morhi')) o.push(['ff', 'pos', '最近分隊氣氛很好，學長說好久沒這樣了']);
  if (A.newStn && newEra(L, 'c_stn')) o.push(['livelihood', 'pos', '我們這區終於有新分隊了，聽說是現在這個局長拍板的']);
  if (L.shift >= 0.45 && L.shift < 0.85 && newEra(L, 'c_turn'))
    o.push(['livelihood', 'neu', '現在說到「消防局長」，大家講的已經是新的那位了吧？時間過得真快']);
  return o;
}

/** 背景故事貼文：平靜時段的貼文候選之一 */
export function opLoreComment(slot: number, usedUsers?: Set<string>): OpComment | null {
  const L = loreState();
  if (!L || !loreGate(L, `lore_c|${L.day}|${slot}`, 3, 5)) return null;
  const c = lorePostCands(L);
  if (!c.length) return null;
  const [cat, mood, text] = c[lorePick(`lore_ci|${L.day}|${slot}`, c.length)];
  const uSeed = `lore_u|${L.day}|${slot}`;
  const [src, user] =
    cat === 'ff' ? LORE_FF_USERS[opHash(uSeed) % LORE_FF_USERS.length] : opPickUserForCat(cat, uSeed, usedUsers);
  return { src, user, mood, text, incId: 0, ...(cat === 'vol' ? { volPost: 1 as const } : {}) };
}
