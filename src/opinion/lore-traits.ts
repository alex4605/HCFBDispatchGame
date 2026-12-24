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
];
