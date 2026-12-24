// 體質的新聞與貼文（docs/PLAN-traits.md）；和背景故事的新聞、貼文一起抽

import { lineSince } from '../ui/lines';
import type { Line } from '../ui/lines';
import type { LorePost } from './lore';
import type { OpHeadline } from './types';

export const TRAIT_NEWS: readonly Line<OpHeadline>[] = [
  {
    trait: 'fire3',
    day: [1, 5],
    on: (x) => !x.tr.out,
    t: { tag: '話題', lv: 'info', text: '新局長上任，消防圈流傳「三把火」傳說，隊員笑稱：寧可信其有' },
  },
  {
    trait: 'fire3',
    on: (x) => x.tr.out === 2 && lineSince(x, x.tr.last, 2),
    t: { tag: '議會', lv: 'info', text: '上任不到十天第二場大火，議員問「是巧合嗎」，消防局：每一場都照程序處理' },
  },
  {
    trait: 'fire3',
    on: (x) => x.tr.out === 3 && !x.tr.bad && lineSince(x, x.tr.last, 3),
    t: { tag: '地方', lv: 'good', text: '新局長上任就遇三場大火，全數控制，市民：這個局長鎮得住' },
  },
  {
    trait: 'pine',
    day: [8],
    act: { visits: [2] },
    t: { tag: '話題', lv: 'info', text: '消防局長走到哪、哪裡就忙？統計學者：樣本太少，不過可以繼續觀察' },
  },
  {
    trait: 'pine',
    day: [12],
    t: { tag: '話題', lv: 'info', text: '分隊門口出現「電話視訊即可」告示，消防局：同仁的溫馨玩笑' },
  },
  {
    trait: 'murphy',
    on: (x) => x.tr.n >= 2 && lineSince(x, x.tr.last, 2),
    t: (x) => ({ tag: '地方', lv: 'info', text: `消防局順利處理「${x.tr.nm}」，學者：這種案件多數縣市十年遇不到一次` }),
  },
  {
    trait: 'murphy',
    day: [15],
    t: { tag: '話題', lv: 'info', text: '外縣市消防局組團來港都觀摩，帶隊官：這裡什麼都遇過' },
  },
  {
    trait: 'flame',
    day: [4],
    t: { tag: '地方', lv: 'good', text: '港都防火宣導場場額滿，里長：大家都想親眼看看局長' },
  },
  {
    trait: 'flame',
    on: (x) => x.tr.n >= 8 && lineSince(x, x.tr.last, 1),
    t: { tag: '議會', lv: 'info', text: '近期火警較多，議員關心氣瓶與輪休是否足夠，消防局：持續調度' },
  },
  {
    trait: 'aqua',
    on: (x) => x.tr.n >= 3 && lineSince(x, x.tr.last, 2),
    t: { tag: '地方', lv: 'info', text: '水域救援增加，消防局提醒：戲水請看警示牌，不要下陌生水域' },
  },
  {
    trait: 'aqua',
    day: [6],
    t: { tag: '話題', lv: 'info', text: '網友整理消防局長公開行程與降雨紀錄，氣象專家：請勿這樣使用資料' },
  },
];

export const TRAIT_POSTS: readonly Line<LorePost>[] = [
  {
    trait: 'fire3',
    day: [1, 7],
    on: (x) => x.tr.out < 2,
    t: ['ff', 'neu', '學長在白板寫「今天很正常」五個字，說這樣寫比較安全'],
  },
  {
    trait: 'fire3',
    on: (x) => x.tr.out === 1 && lineSince(x, x.tr.last, 2),
    t: ['ff', 'neu', '第一把了。我什麼都沒說 🙊'],
  },
  {
    trait: 'fire3',
    on: (x) => x.tr.out === 3 && !x.tr.bad && lineSince(x, x.tr.last, 3),
    t: ['livelihood', 'pos', '鄰居說新局長八字很重，三場大火都壓得住。我是覺得消防員很厲害啦 👍'],
  },
  {
    trait: 'pine',
    act: { visits: [1] },
    t: ['ff', 'neu', '局長來巡視，學弟的第一個反應是先把鞋子穿好'],
  },
  {
    trait: 'pine',
    on: (x) => !x.tr.self && lineSince(x, x.tr.pineDay, 1),
    t: ['livelihood', 'neu', '我們這邊今天警笛聲沒停過，鄰居說早上有看到消防局長 🍍'],
  },
  { trait: 'pine', day: [3], t: ['ff', 'neu', '有人送鳳梨酥到分隊，全隊沒有人敢拆'] },
  { trait: 'murphy', day: [3], t: ['ff', 'neu', '值班前先翻一次案例集，不是用功，是保命 📖'] },
  {
    trait: 'murphy',
    on: (x) => x.tr.n >= 1 && lineSince(x, x.tr.last, 2),
    t: ['livelihood', 'pos', '今天那種場面我只在電影看過，消防員到了就開始做事，好像練過一樣 👏'],
  },
  { trait: 'flame', day: [3], t: ['livelihood', 'pos', '局長來我們里講防火，隔壁阿伯當場把延長線全部換掉'] },
  { trait: 'flame', on: (x) => x.tr.n >= 5, t: ['ff', 'neu', '隊上規定，局長來的時候不准點蚊香 🙏'] },
  {
    trait: 'aqua',
    day: [2],
    t: ['livelihood', 'neu', '看到消防局長帶傘出門，我默默把陽台衣服收了，十分鐘後真的下雨 ☔'],
  },
  { trait: 'aqua', on: (x) => x.tr.n >= 2, t: ['ff', 'neu', '新買的雨鞋穿不到一個月就開口笑'] },
];
