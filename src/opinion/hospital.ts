// 輿情系統：各醫院急診的現況變成新聞與貼文（滿床、急救室滿、拒收改送、救護車排隊、Doctor Car 出動、緊急心導管、分流協調員、離峰）
// 只讀現況，全部以 opHash 決定，不耗用模擬 rng

import { opHash, opPickUserForCat } from './helpers';
import {
  opRuntime,
  type OpComment,
  type OpHeadline,
  type OpHospState,
  type OpMood,
  type OpNewsLevel,
  type OpUserPair,
} from './types';

/** 醫護自己的帳號（虛構） */
const STAFF: readonly OpUserPair[] = [
  ['Threads', '急診大夜第三天'],
  ['Dcard 護理板', '匿名・檢傷站'],
  ['Threads', '花上衣護理師'],
  ['Instagram', '白袍口袋破洞'],
];

type Kind = 'full' | 'resus' | 'ref' | 'queue' | 'dc' | 'cath' | 'coord' | 'quiet';
interface Topic {
  k: Kind;
  h: string;
  to?: string;
}

/** 急的先報：這幾種會搶版面，其餘只在平靜時段出現 */
const URGENT: ReadonlySet<Kind> = new Set<Kind>(['full', 'resus', 'ref', 'queue']);

const NEWS: Readonly<Record<Kind, readonly [string, OpNewsLevel, readonly string[]]>> = {
  full: [
    '醫療動態',
    'warn',
    ['{h}急診接近滿床，走廊加床應變，衛生局籲輕症先到診所', '{h}急診候診時間拉長，院方：依檢傷分級看診，重症優先'],
  ],
  resus: ['醫療動態', 'warn', ['{h}急救室滿床，EMOC 協調重症分流，非緊急請先避開']],
  ref: [
    '地方關切',
    'warn',
    ['{h}量能吃緊，救護車改送{to}，家屬盼床位資訊更透明', '救護車由{h}改送{to}，衛生局：將檢討重症分流'],
  ],
  queue: ['醫療動態', 'warn', ['{h}急診外救護車排隊交接，救護員在走廊等床']],
  dc: ['醫療動態', 'good', ['{h} Doctor Car 出動，醫師帶著器材直接到現場救人']],
  cath: ['醫療動態', 'good', ['胸痛患者送抵{h}緊急做心導管，醫師：胸痛冒冷汗別忍，快打 119']],
  coord: ['市政', 'good', ['急診分流協調員上線，救護車在醫院等床的時間縮短']],
  quiet: ['醫療動態', 'info', ['各醫院急診目前量能充裕，衛生局：有需要的民眾不必硬撐']],
};

/** who：staff 醫護自己的帳號，其餘為話題類別 */
const POSTS: Readonly<Record<Kind, ReadonlyArray<readonly [string, OpMood, string]>>> = {
  full: [
    ['life', 'neu', '在{h}急診坐了三小時，看著比我嚴重的一床一床推進去，突然覺得自己還好'],
    ['life', 'neu', '{h}急診走廊都是床，護理師用小跑步在走路，真的辛苦'],
    ['livelihood', 'neu', '感冒別跑{h}急診了，剛問櫃檯說前面還有三十幾個，我改去巷口診所'],
    ['staff', 'neu', '今天急診滿到我找不到地方放我的便當。沒關係，反正也沒空吃'],
    ['staff', 'neu', '拜託，檢傷分級不是抽號碼牌。被罵第七次了，下一位請進'],
  ],
  resus: [
    ['staff', 'neu', '急救室每一床都在忙，外面又有警笛聲。深呼吸，手套再戴一雙'],
    ['life', 'neu', '陪家人在{h}，廣播一直叫醫師去急救室，大家都安靜下來了'],
  ],
  ref: [
    ['fire', 'neg', '救護車到了{h}門口又改送{to}，是滿到什麼程度，床位不能先講好嗎'],
    ['staff', 'neu', '不收不是不想救，是真的沒有床也沒有人手了。改送出去的那台，我會一直想到下班'],
    ['fire', 'neu', '剛看到救護車從{h}開出來又鳴笛往{to}去，希望車上的人沒事'],
  ],
  queue: [
    ['fire', 'neu', '{h}門口停了一整排救護車，救護員扶著擔架在走廊等床'],
    ['traffic', 'neu', '經過{h}，救護車從急診門口排到外面，大家記得讓一下'],
  ],
  dc: [
    ['fire', 'pos', '剛剛看到{h}自己的醫師車鳴笛衝出去，醫師直接去現場，好帥'],
    ['life', 'pos', '原來{h}有醫師會坐車去現場救人，第一次看到，肅然起敬'],
  ],
  cath: [
    ['staff', 'pos', '救護車上就先做好心電圖，人一到直接推心導管室，今天這班值得'],
    ['life', 'pos', '提醒爸媽：胸口悶、冒冷汗、痛到左手，不要洗澡睡一覺，直接叫 119'],
  ],
  coord: [['staff', 'pos', '多了分流協調員之後，救護車不會全擠到同一家，終於有空上廁所']],
  quiet: [
    ['staff', 'neu', '今天急診有點安靜。我什麼都沒說，你們什麼都沒看到'],
    ['staff', 'pos', '難得準時吃到熱的午餐，謝謝今天大家都平安'],
  ],
};

function topics(L: readonly OpHospState[]): Topic[] {
  const S = opRuntime().S;
  const day = S?.day || 1;
  const o: Topic[] = [];
  const ed = L.filter((h) => h.tier !== 'psych');
  for (const h of ed) {
    if (h.ed >= 90) o.push({ k: 'full', h: h.n });
    if (h.full && h.tier === 'heavy') o.push({ k: 'resus', h: h.n });
    if (h.here >= 3) o.push({ k: 'queue', h: h.n });
    if (h.dc) o.push({ k: 'dc', h: h.n });
    if (h.cath) o.push({ k: 'cath', h: h.n });
  }
  // 當天最近一次改送
  const r = (S?.emsX?.refLog || []).filter((x) => x.day === day).pop();
  if (r) o.push({ k: 'ref', h: r.from, to: r.to });
  if (S?.emsX?.coord) o.push({ k: 'coord', h: '' });
  if (ed.length && ed.every((h) => h.ed < 60)) o.push({ k: 'quiet', h: '' });
  return o;
}

function pickTopic(urgent: boolean, seed: string): Topic | null {
  const L = opRuntime().hospState?.();
  if (!L || !L.length) return null;
  const c = topics(L).filter((x) => URGENT.has(x.k) === urgent);
  return c.length ? c[(opHash(seed) >>> 6) % c.length] : null;
}

const fill = (s: string, x: Topic): string => s.replace(/\{h\}/g, x.h).replace(/\{to\}/g, x.to || '別家醫院');

/** 急診現況新聞；urgent 為會搶版面的壅塞類，否則為平靜時段的醫療新聞 */
export function opHospNews(slot: number, urgent: boolean): OpHeadline | null {
  // 壅塞可能持續很久，隔輪才播，不要整晚都是同一則
  if ((opHash(`hng|${slot}`) >>> 4) % (urgent ? 2 : 3) !== 0) return null;
  const x = pickTopic(urgent, `hn|${slot}`);
  if (!x) return null;
  const [tag, lv, T] = NEWS[x.k];
  const o: OpHeadline = { tag, lv, hospPost: 1, text: fill(T[(opHash(`hnt|${slot}`) >>> 5) % T.length], x) };
  if (x.h) o.hosp = x.h;
  return o;
}

/** 急診現況貼文 */
export function opHospComment(slot: number, urgent: boolean, used?: Set<string>): OpComment | null {
  if ((opHash(`hcg|${slot}`) >>> 4) % 3 !== 0) return null;
  const x = pickTopic(urgent, `hc|${slot}`);
  if (!x) return null;
  const T = POSTS[x.k];
  const [who, mood, text] = T[(opHash(`hct|${slot}`) >>> 5) % T.length];
  const [src, user] =
    who === 'staff' ? STAFF[(opHash(`hcu|${slot}`) >>> 3) % STAFF.length] : opPickUserForCat(who, `hcu|${slot}`, used);
  return { src, user, mood, text: fill(text, x), incId: 0, hospPost: 1 };
}
