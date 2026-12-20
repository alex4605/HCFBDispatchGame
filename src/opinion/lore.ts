// 背景故事連動的新聞與貼文（見 docs/lore.md）：老局長退休、勤指中心缺人螺旋、證照送訓停滯、義消入室訓練
// 上任頭兩週較常出現（仍以日常閒聊為主）；之後依遊戲狀態（增聘派遣員、證照開班、EMT-P 政策、義消戰力）切換說法。純展示，不消耗模擬 rng

import { opHash, opPickUserForCat, opVolStrength } from './helpers';
import { opRuntime } from './types';
import type { OpComment, OpHeadline, OpMood } from './types';

interface LoreState {
  day: number;
  disp: number;
  certOpen: boolean;
  emtpPush: boolean;
  volTier: number;
}

function loreState(): LoreState | null {
  const S = opRuntime().S;
  if (!S) return null;
  return {
    day: S.day || 1,
    disp: S.cc?.disp ?? 1,
    certOpen: Boolean(S.cert?.lastOpen),
    emtpPush: Boolean(S.hr?.emtp && S.hr.emtp !== 'keep'),
    volTier: opVolStrength().tier,
  };
}

/** 出現頻率：上任頭兩週較常（新聞 1/2、貼文 1/3），之後偶爾（新聞 1/4、貼文 1/5），不擠掉日常閒聊 */
function loreGate(L: LoreState, seed: string, early: number, late: number): boolean {
  return opHash(seed) % (L.day <= 14 ? early : late) === 0;
}

function loreNewsCands(L: LoreState): OpHeadline[] {
  const o: OpHeadline[] = [];
  if (L.day <= 5)
    o.push({ tag: '人事', lv: 'info', text: '市府局處改組，消防局新任局長上任，市長：第一要務是把 119 派遣顧好' });
  if (L.day <= 10) {
    o.push({ tag: '人物', lv: 'info', text: '前消防局長低調退休，各分隊自發列隊送行，不少隊員紅了眼眶' });
    o.push({ tag: '議會', lv: 'warn', text: '議會持續追問前局長任內派遣延誤案，新局長表示先坐鎮勤務指揮中心' });
  }
  if (L.day <= 21)
    o.push({ tag: '專題', lv: 'info', text: '勤務指揮中心派遣員出缺多年難補，學者：24 小時輪班、最累的內勤沒人想去' });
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
  return c.length ? c[opHash(`lore_ni|${L.day}|${slot}`) % c.length] : null;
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
  if (L.day <= 10) {
    o.push(['livelihood', 'neu', '新局長上任了，希望不要再有那種等很久才有車的事 🙏']);
    o.push(['ff', 'pos', '老局長退休那天我們整個分隊站在門口，他一個一個拍肩膀，好幾個學長都哭了 QQ']);
    o.push(['livelihood', 'neu', '聽說新局長是外地調來的，不知道熟不熟港都的巷子 🤔']);
    o.push(['livelihood', 'neu', '議會又在問延誤案了，拜託先讓新局長做事啦']);
  }
  if (L.day <= 21) {
    o.push(['livelihood', 'pos', '我家巷口那場火，老局長本人有來，戴著白帽站在最前面，鄰居到現在還在講']);
    o.push(['ff', 'neu', '老局長真的很照顧外勤，這點沒人能說什麼。只是勤指中心那邊……大家懂的']);
  }
  if (L.disp >= 2) o.push(['ff', 'pos', '家人在勤指中心，說終於來了新同事，今天可以準時回家吃飯了 😭']);
  else if (L.day >= 4) o.push(['livelihood', 'neg', '昨天打 119 響好幾聲才接，聽說勤指中心一班只開得出一席……']);
  if (L.certOpen || L.emtpPush) o.push(['ff', 'pos', '學長終於被送去受訓了，分隊這陣子會比較硬，但大家都支持']);
  else if (L.day >= 16) o.push(['ff', 'neu', '同學想考 EMT-P 好幾年了，每次都說人不夠、放不了人']);
  if (L.volTier >= 1) o.push(['vol', 'pos', '義消入室訓練終於開了！總隊長在群組發了超長一段話 😂']);
  else if (L.day >= 20) {
    o.push(['vol', 'neu', '當義消三年了，火場還是只能在外面拉水帶，有點想進去幫忙 QQ']);
    o.push(['vol', 'neu', '老局長每年義消大會都來每一桌敬酒，人真的超好。只是我們的人還是進不去']);
  }
  return o;
}

/** 背景故事貼文：平靜時段的貼文候選之一 */
export function opLoreComment(slot: number, usedUsers?: Set<string>): OpComment | null {
  const L = loreState();
  if (!L || !loreGate(L, `lore_c|${L.day}|${slot}`, 3, 5)) return null;
  const c = lorePostCands(L);
  if (!c.length) return null;
  const [cat, mood, text] = c[opHash(`lore_ci|${L.day}|${slot}`) % c.length];
  const uSeed = `lore_u|${L.day}|${slot}`;
  const [src, user] =
    cat === 'ff' ? LORE_FF_USERS[opHash(uSeed) % LORE_FF_USERS.length] : opPickUserForCat(cat, uSeed, usedUsers);
  return { src, user, mood, text, incId: 0, ...(cat === 'vol' ? { volPost: 1 as const } : {}) };
}
