// 輿情系統：更多跟玩家經營連動的貼文與新聞類型
// 消防局官方粉專（依季節的防災宣導）、議會關係、民意高低、衛生局保守度、經費赤字、救護量大的值班心聲、
// 媒體關係差時記者追問。全部以 opHash 決定，不耗用模擬 rng、不寫入存檔。

import { opHash as opHashRaw, opPickUserForCat, opSeasonKey, opTimeOfDay } from './helpers';
import {
  opRuntime,
  type OpComment,
  type OpHeadline,
  type OpHistEntry,
  type OpSeasonKey,
  type OpUserPair,
} from './types';

function opHash(s: string): number {
  let h = opHashRaw(s);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
const pick = <T>(a: readonly T[], seed: string): T => a[opHash(seed) % a.length];

/** 消防局官方粉專（虛構） */
const FANPAGE: readonly OpUserPair[] = [
  ['Facebook', '港都市政府消防局'],
  ['Instagram', 'kcfb.official'],
  ['Threads', '港都消防小編'],
];
/** 救護與值班隊員（虛構） */
const EMS_CREW: readonly OpUserPair[] = [
  ['Threads', '91 後車廂的人'],
  ['Instagram', '救護車上的咖啡'],
  ['Dcard 消防板', '匿名・救護組'],
];

/** 官方粉專防災宣導：依季節挑選 */
const FANPAGE_POSTS: Readonly<Record<OpSeasonKey | 'all', readonly string[]>> = {
  all: [
    '【小編提醒】出門前檢查瓦斯關了沒、延長線不要串接，一個小動作就能避免一場火災 🔥',
    '【住警器】一顆住宅用火災警報器只要幾百元，煙一來就嗶嗶叫，夜裡多爭取幾分鐘逃生時間。',
    '【OHCA 怎麼辦】叫叫 CD：叫喚、叫 119、壓胸、找 AED。不會也沒關係，119 線上會教你壓。',
    '【救護車不是計程車】非緊急的就醫需求請改搭計程車或民間救護車，把救護車留給真正需要的人 🙏',
    '【讓道】聽到警笛請靠右減速、不要急煞，讓出救護車與消防車的生命通道。',
    '【火場逃生】濃煙往上走，逃生時壓低身體、往下不往上；門把燙手就不要開門，關門待救。',
    '【電動車充電】機車電池不要放在逃生通道充電，充飽就拔，晚上睡覺時不要充。',
  ],
  spring: ['【春季】清明掃墓祭祖燒紙錢，記得遠離草叢、帶水離開前確認餘燼熄滅，避免引發野火。'],
  summer: [
    '【熱傷害】高溫午後減少戶外活動，頭暈、噁心、皮膚發燙要趕快到陰涼處降溫、補水。',
    '【戲水安全】溪邊天氣變化快，上游下雨水位會暴漲，聽到轟隆聲就要馬上上岸。',
    '【颱風前】檢查門窗、清排水溝、備好手電筒與行動電源；颱風天請不要去海邊看浪。',
  ],
  autumn: ['【乾燥季】秋天風大乾燥，田間燒稻草、垃圾容易延燒，請勿任意露天燃燒。'],
  winter: [
    '【一氧化碳】冬天洗澡時熱水器要裝在通風處，門窗緊閉容易一氧化碳中毒，頭暈想吐要趕快開窗。',
    '【電暖器】電暖器離窗簾、棉被一公尺以上，人離開就關掉，不要拿來烘衣服。',
  ],
};

/** 市民對消防局的整體感受（民意高／低） */
const PUB_HIGH = [
  '最近港都消防真的有感，上次叫救護車不到幾分鐘就到了，隊員也很客氣',
  '看了好幾則消防救人的新聞，覺得我們這邊的消防局越來越強了 👍',
  '社區防災演練消防隊有來，講解得很清楚，小孩回家一直說要當消防員',
];
const PUB_LOW = [
  '又是消防局上新聞，這次是出勤太慢？到底發生什麼事',
  '身邊好幾個朋友都在抱怨救護車等很久，希望市府正視一下',
  '每次有大火網路上就一堆人罵消防，但也沒看到局裡出來說明',
];

/** 救護量大：值班心聲 */
const EMS_BUSY = (n: number): readonly string[] => [
  `今天值班救護已經跑了 ${n} 趟，便當從中午放到晚上還沒打開 #救護日常`,
  `從早上到現在 ${n} 趟救護，裡面有三分之一是可以自己去診所的……`,
  `${n} 趟救護、擔架上下樓梯不知道幾次，腰在哭 QQ`,
];

/** 衛生局保守度高：EMT-P 心聲 */
const DOH_STRICT = [
  '醫囑申請又被衛生局退回補件，現場明明可以做的處置只能先打電話問醫師',
  '衛生局最近審醫囑很嚴，上次國賠之後大家都綁手綁腳的',
];

/** 在地社團（虛構）：社區與分隊的日常互動 */
const COMMUNITY_USERS: readonly OpUserPair[] = [
  ['Facebook', '港都在地生活圈'],
  ['Facebook', '小澳里社區群組'],
  ['LINE 社群', '前津區媽媽交流'],
  ['Threads', '巷口觀察員'],
];
const COMMUNITY_POSTS: readonly string[] = [
  '里長今天請分隊來教 CPR 和 AED，阿公阿嬤都很認真練習壓胸 👏',
  '週末帶小孩去分隊參觀，可以坐消防車拍照，隊員還送了貼紙',
  '社區防災演練結束，原來滅火器要先拉插銷、壓握把、對準火源底部',
  '樓下住戶說住警器響了才發現鍋子燒乾，還好有裝，推薦大家都去裝一顆',
  '學校請消防隊來做防災宣導，小孩回家第一件事是檢查家裡的逃生路線',
  '社區大樓今天消防安檢，管委會說滅火器過期的都要換掉',
  '分隊隊員下班後還來幫忙社區淨灘，真的很熱心',
  '有人知道哪裡可以借 AED 練習機嗎？想在社區活動中心辦一場教學',
];

/** 夜班心聲 */
const NIGHT_CREW = [
  '凌晨兩點的救護車上，只剩無線電和心電圖監視器的聲音',
  '大夜班最怕剛躺下警鈴就響，鞋子穿到一半已經在上車了',
  '半夜跑完一趟回隊，泡麵泡好又出勤，回來已經泡爛了 QQ',
];
/** 今天火警特別多 */
const FIRE_BUSY = (n: number): readonly string[] => [
  `今天火警跑了 ${n} 趟，衣服上的煙味洗兩次還在`,
  `${n} 場火警，空氣瓶充到充填機都在冒熱氣，大家辛苦了`,
];
/** 今天好幾件處理不理想 */
const BAD_DAY = [
  '今天新聞看到好幾件消防處理得不太順，是不是調度出了問題？',
  '連續幾件案子都卡住，希望指揮中心檢討一下派遣',
];
/** 今天案件多又都順利 */
const GOOD_DAY = [
  '今天路上看到好幾台救護車消防車在跑，新聞說都處理得很順利，辛苦了 🙏',
  '今天案子好多但好像都很快就解決了，港都消防效率不錯欸',
];

/** 在地社團貼文：社區與分隊的日常互動（平靜時段的正向貼文候選之一） */
export function opCommunityComment(slot: number): OpComment | null {
  const S = opRuntime().S;
  if (!S) return null;
  const day = S.day || 1;
  if (opHash(`cm|${day}|${slot}`) % 3 !== 0) return null;
  const pair = pick(COMMUNITY_USERS, `cmu|${day}|${slot}`);
  return {
    src: pair[0],
    user: pair[1],
    mood: 'pos',
    text: pick(COMMUNITY_POSTS, `cmt|${day}|${slot}`),
    incId: 0,
    playerPost: 1,
  };
}

/** 消防局官方粉專防災宣導貼文（平靜時段的正向貼文候選之一） */
export function opFanpageComment(slot: number): OpComment | null {
  const S = opRuntime().S;
  if (!S) return null;
  const day = S.day || 1;
  if (opHash(`fp|${day}|${slot}`) % 2 !== 0) return null;
  const sea = opSeasonKey();
  const pool = [...FANPAGE_POSTS.all, ...FANPAGE_POSTS[sea], ...FANPAGE_POSTS[sea]];
  const pair = pick(FANPAGE, `fpu|${day}|${slot}`);
  return { src: pair[0], user: pair[1], mood: 'pos', text: pick(pool, `fpt|${day}|${slot}`), incId: 0, playerPost: 1 };
}

/** 經營連動貼文（民意、救護量、衛生局）：平靜時段的貼文候選之一 */
export function opPlayerMoreComment(
  hist: readonly OpHistEntry[],
  slot: number,
  usedUsers?: Set<string>,
): OpComment | null {
  const c = playerMoreCands(hist, slot, usedUsers);
  const day = opRuntime().S?.day || 1;
  return c.length ? c[opHash(`pmc|${day}|${slot}`) % c.length] : null;
}

function playerMoreCands(hist: readonly OpHistEntry[], slot: number, usedUsers?: Set<string>): OpComment[] {
  const S = opRuntime().S;
  if (!S) return [];
  const day = S.day || 1;
  const out: OpComment[] = [];
  const mk = (pair: OpUserPair, mood: OpComment['mood'], text: string): OpComment => ({
    src: pair[0],
    user: pair[1],
    mood,
    text,
    incId: 0,
    playerPost: 1,
  });
  // 民意高低
  const pv = S.pub?.v;
  if (typeof pv === 'number' && (pv >= 75 || pv <= 35) && opHash(`pp|${day}|${slot}`) % 2 === 0) {
    const hi = pv >= 75;
    out.push(
      mk(
        opPickUserForCat('life', `ppu|${day}|${slot}`, usedUsers),
        hi ? 'pos' : 'neg',
        pick(hi ? PUB_HIGH : PUB_LOW, `ppt|${day}|${slot}`),
      ),
    );
  }
  // 救護量大
  const ems = hist.filter((h) => h.type === 'close' && h.day === day && (h.kind === 'ems' || h.kind === 'ohca')).length;
  const per = Math.max(1, S.nst || 1);
  const n = Math.round(ems / per);
  if (n >= 6 && opHash(`eb|${day}|${slot}`) % 2 === 0) {
    out.push(mk(pick(EMS_CREW, `ebu|${day}|${slot}`), 'neu', pick(EMS_BUSY(n), `ebt|${day}|${slot}`)));
  }
  // 夜班心聲
  if (opTimeOfDay() === 'night' && opHash(`nc|${day}|${slot}`) % 3 === 0) {
    out.push(mk(pick(EMS_CREW, `ncu|${day}|${slot}`), 'neu', pick(NIGHT_CREW, `nct|${day}|${slot}`)));
  }
  // 今日結案統計
  const today = hist.filter((h) => h.type === 'close' && h.day === day);
  const fires = today.filter((h) => h.kind === 'fire').length;
  if (fires >= 3 && opHash(`fb|${day}|${slot}`) % 2 === 0) {
    out.push(mk(pick(EMS_CREW, `fbu|${day}|${slot}`), 'neu', pick(FIRE_BUSY(fires), `fbt|${day}|${slot}`)));
  }
  const bad = today.filter((h) => !h.goodClose).length;
  if (bad >= 3 && opHash(`bd|${day}|${slot}`) % 2 === 0) {
    out.push(mk(opPickUserForCat('fire', `bdu|${day}|${slot}`, usedUsers), 'neg', pick(BAD_DAY, `bdt|${day}|${slot}`)));
  } else if (today.length >= 8 && !bad && opHash(`gd|${day}|${slot}`) % 2 === 0) {
    out.push(
      mk(opPickUserForCat('life', `gdu|${day}|${slot}`, usedUsers), 'pos', pick(GOOD_DAY, `gdt|${day}|${slot}`)),
    );
  }
  // 衛生局保守度高
  const dc = S.doh?.c;
  if (typeof dc === 'number' && dc >= 75 && opHash(`dh|${day}|${slot}`) % 3 === 0) {
    out.push(mk(pick(EMS_CREW, `dhu|${day}|${slot}`), 'neg', pick(DOH_STRICT, `dht|${day}|${slot}`)));
  }
  return out;
}

/** 回傳一則經營連動新聞（沒有時回傳 null） */
export function opPlayerMoreNews(newsSlot: number, hist: readonly OpHistEntry[] = []): OpHeadline | null {
  const S = opRuntime().S;
  if (!S) return null;
  const day = S.day || 1;
  const cands: OpHeadline[] = [];
  const pol = S.hz?.rel?.pol;
  if (typeof pol === 'number' && pol <= 35)
    cands.push({
      tag: '議會',
      lv: 'warn',
      text: pick(
        ['議員質詢消防局：出勤時間與人力配置要給市民交代', '議會審預算砲火猛烈，消防局長被要求提出改善報告'],
        `nc|${day}`,
      ),
      playerPost: 1,
    });
  else if (typeof pol === 'number' && pol >= 75)
    cands.push({
      tag: '議會',
      lv: 'good',
      text: pick(['議會跨黨派支持消防預算，議員肯定救災表現', '議員走訪分隊慰勞消防員，承諾爭取裝備經費'], `nc|${day}`),
      playerPost: 1,
    });
  const med = S.hz?.rel?.med;
  if (typeof med === 'number' && med <= 30)
    cands.push({
      tag: '地方焦點',
      lv: 'warn',
      text: '記者追問消防局說明前後不一，局方：將統一由發言人對外說明',
      playerPost: 1,
    });
  const dc = S.doh?.c;
  if (typeof dc === 'number' && dc >= 80)
    cands.push({ tag: '醫療', lv: 'warn', text: '衛生局從嚴審查到院前醫囑，新項目審查期拉長', playerPost: 1 });
  if (typeof S.money === 'number' && S.money < 0)
    cands.push({ tag: '市政', lv: 'warn', text: '消防局經費出現赤字，市府研議追加預算', playerPost: 1 });
  const pv = S.pub?.v;
  if (typeof pv === 'number' && pv >= 80)
    cands.push({ tag: '地方', lv: 'good', text: '市民滿意度調查：消防局名列市府局處前段班', playerPost: 1 });
  const rep = S.rep;
  if (typeof rep === 'number' && rep >= 150)
    cands.push({ tag: '市政', lv: 'good', text: '消防局年度評核成績亮眼，市長公開肯定指揮中心團隊', playerPost: 1 });
  else if (typeof rep === 'number' && rep <= 30)
    cands.push({ tag: '市政', lv: 'warn', text: '消防局評核成績下滑，市長要求局長限期提出改善計畫', playerPost: 1 });
  if (day > 1 && day % 30 === 0)
    cands.push({
      tag: '市政',
      lv: 'info',
      text: `新任消防局長上任滿 ${day} 天，記者整理這段期間的出勤與建設`,
      playerPost: 1,
    });
  const fires = hist.filter((h) => h.type === 'close' && h.day === day && h.kind === 'fire').length;
  if (fires >= 4)
    cands.push({
      tag: '防災',
      lv: 'info',
      text: `今日已有 ${fires} 起火警，消防局提醒市民注意用火與用電安全`,
      playerPost: 1,
    });
  if (!cands.length || opHash(`pmn|${day}|${newsSlot}`) % 3 !== 0) return null;
  return cands[opHash(`pmnp|${day}|${newsSlot}`) % cands.length];
}
