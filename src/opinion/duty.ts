// 輿情系統：勤休方案、隊員健康與待遇的貼文與新聞（js/sim/hr-voice.js 說明原因，這裡挑台詞）
// 士氣低時先看原因：工時長、領不滿、排不到假、火場太密集，各說各的。以 hash 決定，不耗用模擬 rng。

import type { OpHeadline } from './types';

/** js/sim/hr-voice.js 的 hrVoice() */
export interface DutyVoice {
  plan: string;
  planOld: string;
  planNew: boolean;
  changed: boolean;
  long: boolean;
  low: boolean;
  cap: boolean;
  short: boolean;
  thin: boolean;
  fires: boolean;
  hp: number;
  pay: number;
  payUp: boolean;
  payCut: boolean;
  offReady: boolean;
  noCrew: boolean;
  gearNew: boolean;
  chkNew: boolean;
  chk: boolean;
  anon: boolean;
  anonDays: number;
  anonUp: boolean;
  wash: boolean;
  exh: boolean;
}
declare function hrVoice(): DutyVoice;

/** 誰說的：crew 隊員自己的帳號、anon 匿名板、res 附近居民 */
export interface DutyPost {
  who: 'crew' | 'anon' | 'res';
  mood: 'pos' | 'neu' | 'neg';
  text: string;
}
const anon = (text: string): DutyPost => ({ who: 'anon', mood: 'neg', text });

/** 士氣低時匿名板上的抱怨：依現在的原因 */
export function dutyComplaints(): DutyPost[] {
  const V = hrVoice();
  const o: DutyPost[] = [anon('同梯在討論要不要轉考別的公職，我也開始想了')];
  if (V.long) o.push(anon('連續超勤第三週，回家小孩都睡了，這樣還要撐多久'));
  if (V.short) {
    o.push(anon('請假被打回來，說人力不足。我們也是人啊'), anon('分隊又有人遞辭呈了，人越少案子越多，惡性循環'));
    if (V.thin) o.push(anon('這個月的假又被挪掉了。人不夠，班怎麼排都有洞'));
  }
  if (V.cap) o.push(anon('時數一樣上，超勤只領到一部分，剩下的叫我們自己想辦法休'));
  else if (V.low) o.push(anon('工時是少了，薪水也少了。房貸又不會跟著減班'));
  if (V.fires) o.push(anon('這週第幾場火了？衣服還沒乾，下一趟又響'));
  return o;
}

/** 和士氣高低無關、現況本身就有人會講的貼文 */
export function dutyPosts(): DutyPost[] {
  const V = hrVoice();
  const o: DutyPost[] = [];
  if (V.plan === 'p16') {
    if (V.short) o.push(anon('班表上寫休息八小時，拆成四段。沒睡到，超勤也沒算到'));
    if (V.low) o.push(anon('學長說錢少一點沒差。我時薪低，這個月超勤薪水就沒領滿'));
  }
  if (V.plan === 'less' && V.noCrew)
    o.push({ who: 'res', mood: 'neg', text: '分隊的車都在，人好像比以前少，真的來得及嗎' });
  if (V.plan === 'off2') {
    if (!V.pay) o.push(anon('終於能連休兩天，看到薪資單又笑不出來。這不就是減薪嗎'));
    else if (V.pay >= 10) o.push({ who: 'crew', mood: 'pos', text: '第一次連續兩天接小孩放學，老師還問我是誰' });
  }
  if (V.gearNew) o.push({ who: 'crew', mood: 'pos', text: '新的那套輕很多，跑完一場回來，腿還是自己的' });
  if (V.chk) o.push({ who: 'crew', mood: 'neu', text: '健檢醫生問我一天睡幾小時，我問他要連續的還是加起來的' });
  if (V.wash && V.fires)
    o.push({ who: 'crew', mood: 'pos', text: '跑完火場有乾淨的備用衣可以換，第一次不用穿濕的出門' });
  if (V.exh) o.push({ who: 'crew', mood: 'pos', text: '車庫終於沒有柴油味了，晾在旁邊的毛巾也沒有了' });
  return o;
}

/** 剛換方案的公告新聞 */
const PLAN_NEWS: Readonly<Record<string, OpHeadline>> = {
  p20: { tag: '地方', lv: 'info', text: '消防局外勤改回勤一休一 20/4，工會憂工時再度拉長' },
  p16: { tag: '地方', lv: 'info', text: '消防局調整勤休、增加勤中休息，盼落實同仁健康權' },
  less: { tag: '地方', lv: 'good', text: '消防局增加外勤輪休，工會肯定，也提醒在隊人力要補上' },
  off2: { tag: '議會', lv: 'good', text: '外勤改採勤一休二，議員肯定落實健康權' },
};

/** 局裡剛做的決定：兩天內會見報 */
export function dutyFreshNews(): OpHeadline[] {
  const V = hrVoice();
  const o: OpHeadline[] = [];
  if (V.planNew) o.push(PLAN_NEWS[V.plan]);
  if (V.offReady) o.push({ tag: '地方', lv: 'good', text: '消防編制補足，港都評估外勤改採勤一休二' });
  if (V.payUp) o.push({ tag: '議會', lv: 'info', text: '消防調薪案引討論，議員支持待遇改善，也要求說明財源' });
  if (V.payCut) o.push({ tag: '地方焦點', lv: 'warn', text: '消防局調降待遇，基層反彈，工會要求說明' });
  if (V.chkNew) o.push({ tag: '地方', lv: 'good', text: '消防局全面辦理外勤年度健檢，盼及早發現過勞警訊' });
  return o;
}

/** 持續的現況：士氣低時依原因報導，其他偶爾見報 */
export function dutyNews(mor: number): OpHeadline[] {
  const V = hrVoice();
  const o: OpHeadline[] = [];
  if (mor <= 45) {
    if (V.long) o.push({ tag: '地方焦點', lv: 'warn', text: '消防基層超勤嚴重，工會呼籲補足人力、落實休假' });
    if (V.short) o.push({ tag: '地方焦點', lv: 'warn', text: '消防分隊缺員、排休困難，工會籲加速補人' });
    if (V.cap) o.push({ tag: '地方焦點', lv: 'warn', text: '消防員超勤未全額給付，工會要求市府說明' });
  }
  if (V.plan === 'off2' && !V.pay)
    o.push({ tag: '地方', lv: 'warn', text: '消防員休假增加、收入減少，工會籲同步調整待遇' });
  if (V.fires) o.push({ tag: '地方', lv: 'warn', text: '近日火警頻繁，消防員接連出勤，消防局：會安排輪替休息' });
  return o;
}
