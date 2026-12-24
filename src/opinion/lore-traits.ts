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
  {
    trait: 'hero',
    mode: 'new',
    day: [1, 4],
    t: { tag: '地方', lv: 'good', text: '「照片裡的消防員」接任港都消防局長，全國媒體到場，局長：請多拍後面的弟兄' },
  },
  {
    trait: 'hero',
    mode: 'cont',
    day: [1, 4],
    t: { tag: '地方', lv: 'good', text: '當年抱出孩子的消防員回來當局長，老鄰居：我們一直記得他' },
  },
  {
    trait: 'hero',
    mode: 'rescue',
    day: [1, 4],
    t: { tag: '議會', lv: 'info', text: '市府請來「照片裡的英雄」接消防局，議員：名聲不能發動車子，要看重建進度' },
  },
  {
    trait: 'hero',
    on: (x) => x.tr.up === 2 && lineSince(x, x.tr.upDay, 3),
    t: { tag: '地方', lv: 'good', text: '不提舊照片，隊員談局長：「他在無線電裡的聲音，比照片清楚」' },
  },
  {
    trait: 'heir',
    day: [2, 6],
    t: { tag: '議會', lv: 'info', text: '新局長出身消防世家，議員問用人標準，消防局：歡迎檢視實際表現' },
  },
  {
    trait: 'heir',
    day: [14],
    t: { tag: '話題', lv: 'info', text: '老照片曝光：消防還歸警察局的年代，消防車就停在分局後院' },
  },
  {
    trait: 'medic',
    day: [5],
    t: { tag: '議會', lv: 'info', text: '局長出身救護，議員問「消防局要不要改名救護局」，消防局：火災與救護同樣重要' },
  },
  {
    trait: 'medic',
    day: [12],
    t: { tag: '地方', lv: 'good', text: '港都救護員可直接執行多項急救處置，急診醫師：到院前就爭取到時間' },
  },
  {
    trait: 'vol',
    day: [4],
    t: { tag: '地方', lv: 'good', text: '港都義消動員率高，白天賣麵、修車，警報一響就到場' },
  },
  {
    trait: 'vol',
    on: (x) => x.tr.up === 2 && lineSince(x, x.tr.upDay, 3),
    t: { tag: '地方', lv: 'good', text: '警消、義消聯手滅火後同桌吃宵夜，店家：分不出誰是誰，都很會吃' },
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
  { trait: 'hero', day: [2], t: ['livelihood', 'pos', '我媽到現在還留著那張剪報，她說看到就覺得安心'] },
  {
    trait: 'hero',
    on: (x) => x.tr.up >= 1 && lineSince(x, x.tr.upDay, 3),
    t: ['ff', 'pos', '以前跟人說我們局長是照片裡那個，現在說他是上次在現場那個'],
  },
  { trait: 'heir', on: (x) => x.tr.up === 0, day: [3, 10], t: ['ff', 'neu', '消防世家喔。沒意見，看他出不出門 🤐'] },
  {
    trait: 'heir',
    on: (x) => x.tr.up >= 1 && lineSince(x, x.tr.upDay, 3),
    t: ['ff', 'pos', '收回之前的留言。局長有出門，還比我早到'],
  },
  { trait: 'medic', day: [3], t: ['ff', 'neu', '局長巡視第一句：「血壓計有電嗎？」學長以為是在關心他本人'] },
  {
    trait: 'medic',
    on: (x) => x.tr.up >= 1 && lineSince(x, x.tr.upDay, 3),
    t: ['ff', 'pos', '局長從火場出來，臉是黑的。隊上沒有人再問他懂不懂火了'],
  },
  { trait: 'vol', day: [3], t: ['livelihood', 'pos', '水電行鐵門拉一半老闆就衝出去了，原來他是義消 🚒'] },
  {
    trait: 'vol',
    on: (x) => x.tr.up >= 1 && lineSince(x, x.tr.upDay, 3),
    t: ['ff', 'pos', '今天的水線一頭是我，一頭是賣麵的大哥。火滅了，他問我要不要加滷蛋'],
  },
];
