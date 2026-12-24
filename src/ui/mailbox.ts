// 局長信箱（見 docs/lore.md）：老局長任內設立，隊員可具名或匿名寫信給局長，主秘每天整理放在桌上
// 信件依目前狀態產生（派遣席、士氣、證照、義消、戰術指揮、車況、因公傷亡），說法隨「交接漣漪」由老局長時代轉向現任局長
// 只讀狀態、不寫入存檔、不消耗模擬亂數

import { opHash } from '../opinion/helpers';
import { opRuntime } from '../opinion/types';
import { legacyActs, legacyBack, legacyNew, legacyRescue, legacyShift } from './legacy';
import type { LegacyActs } from './legacy';
import { RESCUE_MAIL, famDraft, rescueDrafts } from './mailbox-rescue';

declare function lodPending(): number;
declare function roeMatchPreset(cfg: unknown): string;
declare const ROE_GLOBAL: unknown;

/** 全域作戰規則是否已不是老局長留下的標準版 */
function roeChanged(): boolean {
  try {
    return (
      typeof roeMatchPreset === 'function' && typeof ROE_GLOBAL !== 'undefined' && roeMatchPreset(ROE_GLOBAL) !== 'std'
    );
  } catch {
    return false;
  }
}

/** old：退休的老局長偶爾來信關心（不在信箱的處理清單內，只是問候）；fam：臨危受命，商場大火的家屬 */
type MailTone = 'ask' | 'thanks' | 'worry' | 'old' | 'fam';

/** 信件指向的處理位置：tab 為局本部分頁（data-hqtab），沒有 tab 時只顯示提示文字 */
export interface MailGo {
  tab?: string;
  label: string;
}

interface MailLetter {
  k: string;
  from: string;
  subj: string;
  body: string;
  tone: MailTone;
  go?: MailGo;
}

/** old：老局長時代的說法；now：現任局長時代的說法（省略則兩個時代同一封） */
export interface MailDraft {
  k: string;
  from: string;
  subj: string;
  tone: MailTone;
  old: string;
  now?: string;
  /** 續任模式在老局長時代的說法（寫信的人認得局長）；省略則和 old 相同 */
  back?: string;
  /** 有請求或困擾的信，一定要指向玩家能處理的地方 */
  go?: MailGo;
}

function drafts(a: LegacyActs, avgCond: number, lod: number, roe: boolean): MailDraft[] {
  const o: MailDraft[] = [];
  // 續任模式：老同事歡迎回鍋
  if (legacyBack() && a.day <= 4)
    o.push({
      k: 'back',
      from: '外勤分隊 資深小隊長',
      subj: '歡迎回來',
      tone: 'thanks',
      old: '局長，聽到您要回來，我把當年一起出勤的合照翻出來了。那時候我還有頭髮。學弟問您是怎樣的人，我說等他自己看。歡迎回來。',
    });
  // 臨危受命：等車與換完車的分隊
  if (legacyRescue()) o.push(...rescueDrafts(a.day));
  // 作戰規則：改掉老局長留下的標準版
  if (roe)
    o.push({
      k: 'roe',
      from: '外勤分隊長',
      subj: '新的作戰規則',
      tone: 'ask',
      old: '局長，看到新的作戰規則了。老局長那套用了十幾年，學長們嘴上念，但都在照做。給我們一點時間。',
      now: '局長，新的作戰規則大家已經用順了。上次有學弟問以前是什麼樣子，學長想了半天才想起來。',
      go: { label: '上方「ROE 規則」可調整或恢復標準預設' },
    });
  // 勤指中心派遣席
  if (a.disp <= 1 && a.day >= 2)
    o.push({
      k: 'disp',
      from: '勤指中心 派遣員（匿名）',
      subj: '派遣台的事',
      tone: 'ask',
      back: '局長您好，我是您以前在局裡時就在勤指中心的老人了。您走的時候，夜班旁邊還有人可以換手，現在真的只剩一席。老局長退休後更沒人能臨時補上。我們撐得住，但撐不久。',
      old: '局長您好。老局長在的時候常來坐夜班，我們少一個人他就自己補上。他退休後，夜班真的只剩一席。不是要怪老局長，只是想請您知道：我們撐得住，但撐不久。',
      now: '局長您好。您上任也一段時間了，派遣台還是每班一席。尖峰時段電話一起響，我們只能一通一通接。想請您評估增聘派遣員，我們會把新同事帶好。',
      go: { tab: 'cc', label: '指揮中心：增聘派遣員' },
    });
  else if (a.disp >= 6)
    o.push({
      k: 'disp6',
      from: '勤指中心 指揮科長',
      subj: '六席都坐滿了',
      tone: 'thanks',
      old: '局長，六席都坐滿了。我在勤指中心十幾年，第一次看到。今天交班時，我把最後一張「出缺」牌收進抽屜。謝謝您。',
    });
  else if (a.disp >= 2)
    o.push({
      k: 'disp2',
      from: '勤指中心 指揮科長',
      subj: '新同事到了',
      tone: 'thanks',
      old: '局長，新同事入座了。我已經很久沒在夜班看到旁邊的桌子亮著。剩下的出缺牌還掛著，我們再慢慢補。謝謝您。',
    });
  // 士氣
  if (a.morale < 60)
    o.push({
      k: 'mor',
      from: '外勤分隊 隊員（匿名）',
      subj: '超勤與休假',
      tone: 'worry',
      old: '局長好。老局長以前常說弟兄優先，分隊的人是補起來了，可是超勤一直沒少。最近大家真的很累，能不能請局長看一下勤休制度？',
      now: '局長好。最近分隊的氣氛不太好，超勤一直下不來。我們知道局裡預算有限，只是想讓局長知道，大家快撐不住了。',
      go: { tab: 'acct:hr', label: '會計人事：勤休制度・超勤費・心理支持' },
    });
  else if (a.morale >= 82)
    o.push({
      k: 'morhi',
      from: '外勤分隊 小隊長',
      subj: '最近的分隊',
      tone: 'thanks',
      old: '局長，最近分隊的氣氛很好，學長們說好久沒這麼有幹勁了。沒什麼要求，只是想跟您說一聲。',
    });
  // 證照與 EMT-P
  if (!a.cert && !a.emtp && a.day >= 8)
    o.push({
      k: 'cert',
      from: '外勤分隊 EMT-2 隊員',
      subj: '想報名受訓',
      tone: 'ask',
      back: '局長您好，我想考 EMT-P 已經三年了。老局長每次都說等人補齊再送。學長說您以前在局裡就支持送訓，所以我想再問一次。',
      old: '局長您好，我想考 EMT-P 已經三年了。老局長每次都說等人補齊再送，我知道他是為了分隊好，可是我真的很想學。',
      now: '局長您好，我想考 EMT-P 很久了。分隊長說只要局裡開班，他會想辦法調班讓我去。拜託了。',
      go: { tab: 'train', label: '訓練中心：證照課程與 EMT-P 比例政策' },
    });
  else if (a.cert || a.emtp)
    o.push({
      k: 'certok',
      from: '受訓中的隊員',
      subj: '受訓近況',
      tone: 'thanks',
      old: '局長，我現在在受訓，每天都很累，但很開心。分隊的學長替我扛了不少班，我會學好再回去。',
    });
  // 義消
  if (a.volTier <= 0 && a.day >= 10)
    o.push({
      k: 'vol',
      from: '義消分隊 小隊長',
      subj: '入室訓練',
      tone: 'ask',
      back: '局長好。我們義消總隊每年都向老局長爭取入室防護訓練，他每次都說明年。您以前也來過我們的大會，應該還記得。這次想問的是：今年可以嗎？',
      old: '局長好。我們義消總隊每年都向老局長爭取入室防護訓練，他每次都說明年。我們不怪他，只是想問：新局長會不會不一樣？',
      now: '局長好。我們義消還是只能在屋外拉水帶。大家都是下了班趕來的，只希望到了現場能真的幫上忙。民力運用科那邊，能不能請局長多看一眼？',
      go: { tab: 'civil', label: '民力運用科：義消+ 與入室訓練' },
    });
  else if (a.volTier >= 1)
    o.push({
      k: 'volok',
      from: '義消分隊 小隊長',
      subj: '第一次進屋',
      tone: 'thanks',
      old: '局長，上週我們有兩個義消第一次戴著面罩進屋搜索。出來的時候手還在抖，但一直在笑。謝謝您。',
    });
  // 戰術指揮
  if (a.tac <= 0 && a.day >= 12)
    o.push({
      k: 'tac0',
      from: '外勤分隊長',
      subj: '局長會下來嗎',
      tone: 'ask',
      back: '局長，以前大案子老局長都會上無線電。資深的學長說您當年帶隊也很穩，現場有時候大家會問：局長今天會下來嗎？不是要給您壓力，只是有點想念。',
      old: '局長，以前大案子老局長都會上無線電。現在現場有時候大家會問：局長今天會下來嗎？不是要給您壓力，您有您的做法，只是大家還在習慣。',
      now: '局長，您還沒親自下來指揮過，弟兄們已經不太問了。有人說新局長比較信任現場，我覺得這也很好。',
      go: { label: '有大案時，從案件詳情進入「⚔ 戰術指揮」（訓練中心第 1～3 關通過後開放）' },
    });
  else if (a.tac >= 5)
    o.push({
      k: 'tac5',
      from: '水箱車駕駛',
      subj: '無線電',
      tone: 'thanks',
      old: '局長，現在大家聽到您上無線電，已經不會愣住了。上次收隊時，有學弟問「局長以前也都這樣嗎」，學長說：「是現在這個局長。」',
    });
  else if (a.tac >= 1)
    o.push({
      k: 'tac1',
      from: '水箱車駕駛',
      subj: '那天在無線電上',
      tone: 'thanks',
      back: '局長，那天聽到「局長在線上」，菜鳥都愣了一下，資深的學長倒是笑了，說這聲音好幾年沒聽到了。大家後來都說，還是很穩。',
      old: '局長，那天聽到「局長在線上」，好幾個學長都愣了一下，以為是老局長回來了。結果是您。大家後來都說，聲音很穩。',
    });
  // 車況
  if (avgCond < 60)
    o.push({
      k: 'veh',
      from: '外勤分隊 駕駛',
      subj: '車輛保養',
      tone: 'worry',
      old: '局長，分隊的車開了很多年了。老局長說人比車重要，預算都先給人。現在車常出狀況，出勤路上真的會怕。',
      now: '局長，分隊的車最近常出狀況，維修要排很久。出勤路上拋錨的那種感覺，真的不想再有第二次。',
      go: { tab: 'rescue', label: '災害搶救科：車輛大修・汰換' },
    });
  o.push(...lifeDrafts(a));
  // 因公傷亡
  if (lod > 0)
    o.push({
      k: 'lod',
      from: '外勤分隊 同袍（匿名）',
      subj: '學長的事',
      tone: 'worry',
      old: '局長，學長受傷的事，大家都在等調查結果。不是要追究誰，只是希望這件事被好好地看完，不要只是一份公文。',
      go: { tab: 'insp', label: '督察室：因公傷亡調查' },
    });
  return o;
}

/** 分隊日常連動的信：加菜金、火調積案、民眾送點心、新防火衣、鄉間義消老化 */
function lifeDrafts(a: LegacyActs): MailDraft[] {
  const S = opRuntime().S;
  const o: MailDraft[] = [];
  if (!S) return o;
  const meal = S.visit?.meal ? Object.values(S.visit.meal) : [];
  if (meal.some((d) => a.day - d <= 3 && a.day - d >= 1))
    o.push({
      k: 'meal',
      from: '外勤分隊 炊事班',
      subj: '加菜那天',
      tone: 'thanks',
      old: '局長，加菜金那天我們去市場買了一整隻雞，還有學弟堅持要的薑母鴨。吃到一半出勤，回來湯還是熱的。謝謝。',
    });
  const fiOpen = (S.fi?.cases || []).filter((c) => c.st === 'open').length;
  if (fiOpen >= 3)
    o.push({
      k: 'fi',
      from: '外勤分隊 火調承辦',
      subj: '火災筆錄排不完',
      tone: 'worry',
      old: '局長，轄區火調案積了 ' + fiOpen + ' 件，屋主天天打電話問鑑定報告。我們一邊出勤一邊做筆錄，真的有點跟不上。',
      go: { tab: 'prev', label: '火災預防科：火災調查' },
    });
  if ((S.pub?.v ?? 60) >= 75)
    o.push({
      k: 'snack',
      from: '外勤分隊 值班隊員',
      subj: '值班台上的飲料',
      tone: 'thanks',
      old: '局長，最近常有民眾拎飲料點心來分隊，說謝謝我們。值班台上的手搖杯已經排到第三排了，大家說是局裡形象好的關係。',
    });
  if (S.gear?.fire?.suit === 'blend_drd')
    o.push({
      k: 'suit',
      from: '外勤分隊 隊員',
      subj: '新防火衣',
      tone: 'thanks',
      old: '局長，新的防火衣真的透氣很多，上週那場火在裡面待了二十分鐘，出來沒有人熱到頭暈。洗衣間的專用洗衣機也很好用。',
    });
  // 分隊出了大事：分隊長來信，請局長來一趟（巡視時可以親自慰問）
  const sm = S.stnMor || {};
  for (const k in sm) {
    const e = sm[k];
    if (!e || e.cond || a.day - e.day > 3) continue;
    o.push({
      k: 'stnmor',
      from: '外勤分隊長',
      subj: '隊上這幾天',
      tone: 'worry',
      old:
        '局長，' + e.why + '之後，隊上這幾天很安靜。大家照常出勤，只是吃飯的時候沒人說話。如果您有空，來坐一下就好。',
      go: { label: '在地圖點該分隊巡視，可以「親自慰問」' },
    });
    break;
  }
  const ru = S.civ?.sectors?.rural?.youth;
  if (typeof ru === 'number' && ru <= 32 && a.day >= 5)
    o.push({
      k: 'volold',
      from: '鄉間義消分隊長',
      subj: '大家年紀都大了',
      tone: 'worry',
      old: '局長，我們分隊的義消平均快六十歲了，半夜協勤還是會到，可是拉水帶爬樓梯越來越吃力。年輕人回鄉的少，能不能多辦招募？',
      go: { tab: 'civil', label: '民力運用科：返鄉青年招募' },
    });
  return o;
}

/** 平常的小請求，每天輪替一封 */
const MAIL_SMALL: readonly MailDraft[] = [
  // 日常來信：都是分享或道謝，不提玩家無法處理的請求
  {
    k: 'kid',
    from: '外勤分隊 隊員',
    subj: '謝謝信',
    tone: 'thanks',
    old: '局長，上週救出來的那位阿伯，他孫子畫了一張圖送到分隊。我們貼在值班台旁邊了，下次您來分隊可以看看。',
  },
  {
    k: 'coffee',
    from: '勤指中心 派遣員',
    subj: '咖啡機',
    tone: 'thanks',
    old: '局長，勤指中心的咖啡機是老局長自費買的，昨天又壞了。指揮科長自己修好，貼了一張「老局長的，請溫柔」。沒事，只是覺得好笑。',
    now: '局長，勤指中心的咖啡機又壞了，這次指揮科長修好後貼了一張「請勿用力按」。沒事，只是覺得好笑。',
  },
  {
    k: 'dog',
    from: '外勤分隊 隊員',
    subj: '分隊的狗',
    tone: 'thanks',
    old: '局長，分隊門口那隻黑狗又回來了，學長幫牠取名叫「水帶」。每次警鈴響，牠都比我們先衝到車庫。沒什麼事，只是想跟您分享。',
  },
  {
    k: 'rookie',
    from: '外勤分隊 新進隊員',
    subj: '第一次出勤',
    tone: 'thanks',
    old: '局長好，我是今年新進的隊員，昨天第一次跟車出勤。學長說手抖很正常。我想讓局裡知道，我會努力。',
  },
  {
    k: 'fruit',
    from: '外勤分隊 小隊長',
    subj: '阿嬤的水果',
    tone: 'thanks',
    old: '局長，轄區有位阿嬤每個月都送一箱水果來分隊，說謝謝我們去年救了她家的貓。我們想回送什麼都被拒絕，只好每次出勤經過都按一下喇叭。',
  },
];

/**
 * 退休的老局長偶爾來信（第 6 天起每 7 天一封）：釣魚、豆漿、膝蓋，順帶問一句局裡的事
 * 內容看玩家的作為與交接漣漪：越往後越少提「當年」，越多是在說「你」
 * 若信裡在問一件玩家能處理的事，一樣附上處理位置
 */
function oldDirDraft(a: LegacyActs, shift: number): MailDraft | null {
  if (legacyRescue() || a.day < 6 || (a.day - 6) % 7 !== 0) return null;
  const from = '老局長（已退休）';
  const sign = '\n——退休的老傢伙';
  const k = 'olddir';
  // 續任模式的第一封：老長官寫給回鍋的老部屬
  if (legacyBack() && a.day === 6)
    return {
      k,
      from,
      subj: '你還是回來了',
      tone: 'old',
      old:
        '市長問我誰能接，我只講了你的名字。你調走前跟我說過勤指中心早晚會出事，我說等人補齊再處理。人沒補齊，事先來了。這句對不起，欠了幾年，現在還你。' +
        sign,
    };
  // 依狀態挑一件最想問的事
  if (a.term >= 2)
    return {
      k,
      from,
      subj: '恭喜續聘',
      tone: 'old',
      old:
        '聽說續聘了。我把當年局長室抽屜裡那包沒拆的茶葉寄過去，放了四年，應該剛好。以後別再叫我老局長了，局裡現在只有一個局長。' +
        sign,
    };
  if (a.tac >= 5)
    return {
      k,
      from,
      subj: '你也跳下去了',
      tone: 'old',
      old:
        '聽說你這陣子好幾次親自下去指揮。我不唸你，我自己也是這樣。只提醒一句：下去之前，記得留一隻耳朵給勤指中心，那邊半夜只有他們。' +
        sign,
    };
  if (a.disp <= 1 && a.day >= 13)
    return {
      k,
      from,
      subj: '勤指中心那個位子',
      tone: 'old',
      old:
        '路過勤指中心樓下，燈還是只有一盞亮著。我不是催你，那是我留下來的爛攤子。只是半夜電話一響，我到現在還會醒。' +
        sign,
      go: { tab: 'cc', label: '指揮中心：增聘派遣員' },
    };
  if (a.morale < 55)
    return {
      k,
      from,
      subj: '弟兄累了',
      tone: 'old',
      old:
        '去釣魚碰到以前分隊的學弟，他說最近大家都很累。我以前的做法很笨：拎便當去分隊坐一下，聽他們抱怨。你有你的做法，但人累了是真的。' +
        sign,
      go: { tab: 'acct:hr', label: '會計人事：勤休制度・超勤費・心理支持' },
    };
  if (a.disp >= 2 && a.day < 40)
    return {
      k,
      from,
      subj: '豆漿多買了一杯',
      tone: 'old',
      old:
        '前幾天半夜拎豆漿去勤指中心，習慣買兩杯，結果兩個位子都有人，第二杯不夠分。這是我這幾年聽過最好的消息。' + sign,
    };
  if (a.visits >= 3)
    return {
      k,
      from,
      subj: '便當',
      tone: 'old',
      old: '聽說你開始帶便當去分隊了。我以前也這樣，只是我都買排骨，你好像比較常買雞腿。學弟說雞腿比較好。我不服氣，但他們說得對。',
    };
  if (a.volTier >= 1)
    return {
      k,
      from,
      subj: '義消的事',
      tone: 'old',
      old:
        '義消總隊長打電話給我，聲音很高興，說局裡終於讓他們上了入室訓練。這件事我拖了好幾年，謝謝你沒讓它繼續等。' +
        sign,
    };
  const idle: string[] = [
    '這禮拜去港邊釣魚，三天只釣到一條，還是被貓叼走。退休的日子比我想的長。局裡還好嗎？不用回信，忙你的。',
    '膝蓋天冷會痛，以前爬雲梯落下的。家裡人叫我少看新聞，但看到港都的火警我還是會數一下派了幾台車。你們處理得很好。',
    '孫女問我以前是不是英雄，我說不是，英雄都在分隊裡。你有空也去分隊走走，他們會記得局長來過。',
    ...(legacyBack()
      ? ['翻到以前局裡主管會議的照片，你坐在最旁邊，一臉想講話又忍住的樣子。現在那張桌子歸你了，不用忍了。']
      : []),
    '在家整理東西，翻到第一次出勤時的出勤單，字跡都糊了。那時候一台車四個人，現在你們能湊到四個人嗎？別回答，我知道。',
  ];
  const now: string[] = [
    '這禮拜去港邊釣魚，旁邊的阿伯在聊新局長，說最近消防車來得比較快。我沒說話，只是多釣了一個小時。',
    '前天在菜市場聽到有人說「現在那個局長」，我愣了一下才發現不是在說我。挺好的，就該這樣。',
    '孫女在新聞上看到你，問我認不認識。我說認識，' +
      (legacyBack() ? '以前是我的部屬，' : '是接我位子的人，') +
      '做得比我好。',
  ];
  const pool = shift >= 0.6 ? now : idle;
  return {
    k,
    from,
    subj: shift >= 0.6 ? '近況' : '問候',
    tone: 'old',
    old: pool[opHash('olddir|' + a.day) % pool.length] + sign,
  };
}

function avgFleetCond(): number {
  const us = opRuntime().S?.units;
  if (!Array.isArray(us)) return 100;
  let sum = 0;
  let n = 0;
  for (const u of us) {
    if (u && typeof u.cond === 'number') {
      sum += u.cond;
      n++;
    }
  }
  return n ? sum / n : 100;
}

/** 今天信箱裡的信（最多 4 封：依狀態的信優先，再補一封日常小請求） */
export function mailLetters(): MailLetter[] {
  const a = legacyActs();
  const shift = legacyShift(a);
  const lod = typeof lodPending === 'function' ? lodPending() : 0;
  const list = drafts(a, avgFleetCond(), lod, roeChanged());
  // 狀態信太多時每天輪替，避免永遠同幾封
  const rot = list.length > 3 ? a.day % list.length : 0;
  const turn = list.slice(rot).concat(list.slice(0, rot));
  // 臨危受命：剛完工的消息只有兩三天，排在前面才不會被輪掉
  const hot = (d: MailDraft) => d.k === 'rbdone' || d.k === 'rbcc';
  const picked = [...turn.filter(hot), ...turn.filter((d) => !hot(d))].slice(0, 3);
  const od = legacyRescue() ? famDraft(a.day) : oldDirDraft(a, shift);
  // 老局長來信那天排在最前面，日常小事那封讓位
  if (od) picked.unshift(od);
  else picked.push(MAIL_SMALL[opHash('mail_s|' + a.day) % MAIL_SMALL.length]);
  return picked.map((d) => ({
    k: d.k,
    from: d.from,
    subj: d.subj,
    tone: d.tone,
    body: legacyRescue()
      ? RESCUE_MAIL[d.k] || d.now || d.old
      : d.now && legacyNew(shift, d.k + '|' + a.day)
        ? d.now
        : (legacyBack() && d.back) || d.old,
    ...(d.go ? { go: d.go } : {}),
  }));
}

/** 信箱標頭：老局長時代會說明來由，之後只說是隊員寫給您的信 */
export function mailHeader(): string {
  return legacyShift() < 0.4
    ? '老局長任內設立的信箱：隊員可具名或匿名寫信給局長，主秘每天整理放在您桌上。'
    : '隊員寫給您的信，主秘每天整理放在您桌上。';
}
