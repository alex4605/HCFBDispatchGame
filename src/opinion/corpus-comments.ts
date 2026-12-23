// 港都日常無關消防之社群輿情評論語料庫（帳號池、戰南北、隱藏美食邪教、濕度頭髮崩潰日記、無俚頭遺失物協尋，零 rng 消耗）

import { OP_CIVIC_COMMENTS_FRESH } from './corpus-fresh';
import { OP_CIVIC_COMMENTS_DEBATE } from './corpus-civic-debate';
import { OP_CIVIC_COMMENTS_TOWN } from './corpus-civic-town';
import { OP_CIVIC_COMMENTS_LIFE } from './corpus-civic-life';
import type { OpCivicCommentItem, OpSeasonCommentItem, OpSeasonKey, OpUserPair } from './types';

/** 通用社群帳號池（作為各主題帳號池回退與消防事件直擊來源） */
export const OP_USERS: readonly OpUserPair[] = [
  ['PTT 港都板', 'harborcity_99'],
  ['Threads', '港都夜間外送員'],
  ['港都爆料公社', '騎車路過阿明'],
  ['在地社團', '左屯小市民'],
  ['Threads', '鼓山拿鐵控'],
  ['PTT 港都板', 'firefan_tw'],
  ['新聞直播間', '三民阿豪'],
  ['在地社團', '苓雅二寶媽'],
  ['港都爆料公社', '港邊吹風哥'],
  ['Threads', '鳳山通勤族'],
  ['PTT 港都板', 'old_driver_kh'],
  ['新聞直播間', '前鎮工程師'],
];

/** 依話題類別配對最貼切的台灣社群平台與匿名帳號 */
export const OP_USERS_BY_CAT: Readonly<Record<string, readonly OpUserPair[]>> = {
  debate: [
    ['PTT 八卦板', 'south_zongzi_99'],
    ['Threads', '香菜警察總部'],
    ['Dcard 閒聊', '反三色豆自救會'],
    ['PTT 港都板', 'taro_in_hotpot'],
    ['Threads', '咖哩絕不攪拌派'],
    ['在地社團', '南部粉漿蛋餅王'],
    ['PTT 八卦板', '3d_oil_rice_fan'],
    ['Dcard 美食', '港都微糖等於全糖'],
    ['Threads', '荷包蛋只加醬油膏'],
    ['港都爆料公社', '半夜論戰指揮官'],
  ],
  econ: [
    ['PTT 股板', 'all_in_995'],
    ['PTT 股板', 'green_candle_tw'],
    ['港都房市群', '頭期款還在路上'],
    ['Dcard 理財', '月底看帳單哭'],
    ['Threads', '股市反指標本人'],
    ['新聞直播間', '小資存股叔'],
    ['PTT 股板', 'leek_master88'],
    ['港都房市群', '看房看了三年'],
  ],
  livelihood: [
    ['Threads', '鼓山拿鐵控'],
    ['Dcard 閒聊', '手搖微糖去冰'],
    ['在地社團', '苓雅二寶媽'],
    ['港都省錢幫', '特價雷達阿芬'],
    ['Threads', '月底泡麵達人'],
    ['PTT 港都板', 'bento_hunter'],
    ['Dcard 閒聊', '宵夜鹽酥雞魔人'],
    ['在地社團', '菜市場早鳥姨'],
  ],
  traffic: [
    ['港都爆料公社', '騎車路過阿明'],
    ['Threads', '鳳山通勤族'],
    ['PTT 港都板', 'old_driver_kh'],
    ['Threads', '港都夜間外送員'],
    ['港都爆料公社', '港邊吹風哥'],
    ['在地社團', '天天塞高架'],
    ['PTT 港都板', 'scooter_zen'],
    ['港都爆料公社', '紅燈收藏家'],
  ],
  life: [
    ['Threads', '冷氣二十六度派'],
    ['Dcard 閒聊', '半夜不睡滑手機'],
    ['在地社團', '巷口橘貓奴'],
    ['PTT 港都板', 'harbor_breeze'],
    ['Threads', '洗車必下雨體質'],
    ['在地社團', '楠林晚安群'],
    ['Dcard 閒聊', '超商新品試毒員'],
    ['PTT 港都板', 'sun_burn_kh'],
  ],
  culture: [
    ['PTT 棒球板', 'ninth_inning_go'],
    ['Threads', '搶票永遠轉圈圈'],
    ['Dcard 追星', '票務手速零分'],
    ['在地社團', '港邊文青路人'],
    ['新聞直播間', '熱炒店常客'],
    ['PTT 棒球板', 'harbor_eagles99'],
    ['Threads', '週末市集逛街去'],
    ['Dcard 閒聊', '公園看下棋學徒'],
  ],
  tech: [
    ['PTT 電蝦板', 'rgb_fps_999'],
    ['巴哈場外', '買遊戲只看不玩'],
    ['Threads', '特休只為打電動'],
    ['PTT 遊戲板', 'queue_no_38421'],
    ['Dcard 3C', '顯卡千斤頂苦主'],
    ['巴哈場外', '青軸半夜拆牆師'],
    ['Threads', '桌機假裝清淨機'],
    ['PTT Mobile', '舊機發表會變卡'],
  ],
  vol: [
    ['Threads', '鳳凰救護義消小周'],
    ['在地社團', '下班變身義消阿強'],
    ['PTT 港都板', 'vol_ff_kh'],
    ['Threads', '水電師傅兼義消'],
    ['Dcard 閒聊', '港都搜救志工小陳'],
    ['在地社團', '資通義消無線電控'],
  ],
};

/**
 * 日常無關消防社群評論池（192 則，無俚頭戰南北／飲食聖戰／隱藏版美食／濕度髮型崩潰日記／遺失物協尋／都市日常吐槽）
 * cat: 對應 OP_USERS_BY_CAT；mood: neu/pos；tod: all/morning/day/evening/night
 */
export const OP_CIVIC_COMMENTS: readonly OpCivicCommentItem[] = [
  ...OP_CIVIC_COMMENTS_DEBATE,
  ...OP_CIVIC_COMMENTS_TOWN,
  ...OP_CIVIC_COMMENTS_LIFE,
  ...OP_CIVIC_COMMENTS_FRESH,
];

/** 媒體關係良好時偶爾出現的網友正面口碑留言 */
export const OP_MEDIA_GOOD_COMMENTS: readonly string[] = [
  '剛看新聞報導消防局電話指導 CPR 救回人命，看完眼眶有點熱，消防弟兄姊妹辛苦了 (´▽｀)',
  '週末帶小孩去分隊開放日體驗射水跟看搜救犬，小朋友回家一路喊長大也要當消防員 ヽ(✿ﾟ▽ﾟ)ノ',
  '看到新聞專訪消防隊半夜出勤的紀錄片，每次聽到警笛真的要乖乖讓道，感謝你們！',
  '我們社區上週剛裝完消防局宣導的住警器，昨天隔壁忘記關火立刻逼逼叫救了一家子，超實用 (・ω・)ノ',
  '今年消防局拍的防災短片也太有梗了吧 XD 笑完竟然真的把滅火器口訣背起來了',
  '剛看到媒體介紹我們的特搜隊裝備跟訓練，感覺裝備越來越齊全，住在這裡安心很多！',
  '前陣子近距離看到消防特搜跟警方聯合演練，新式頭盔、熱顯像儀跟戰術背心帥到像電影劇照，專業度拉滿！',
];

/** 義消規模與活躍度提升後，社群中偶爾出現的義消日常分享貼文 */
export const OP_VOL_COMMENTS: readonly string[] = [
  '今天下班剛換掉工作服，群組就叮咚通知分隊常訓，練完佈水線手痠到快拿不動筷子但超充實 (´▽｀)',
  '跑完鳳凰救護義消協勤班準備回家睡覺！今天跟學長一起順利把阿嬤送到醫院，成就感滿滿 ヽ(✿ﾟ▽ﾟ)ノ',
  '我們分隊的資深義消大哥超猛，白天開五金行、晚上跟我們一起練體能還跑贏二十歲大學生 XD',
  '週末來參加山域搜救義消的繩索複訓，打完十種繩結覺得自己現在連綁鞋帶都變專業了 (・ω・)ノ',
  '當義消三年最大的改變是每次去餐廳吃飯都會不自覺先看逃生出口跟滅火器放在哪 = =',
  '剛把資通義消的備用電池跟無線電充飽電，希望這週大家平平安安完全派不上用場！',
  '昨天協勤回來衣服全是煙味，老婆邊唸邊幫我泡茶，謝謝背後默默支持的義消家屬們 QQ',
  '帶剛加入義消的新人參觀分隊裝備庫，看他眼睛發亮的樣子突然想起當年剛報到的自己 (´∀`)',
];

/** 依遊戲天數換季輪替的季節／節慶社群貼文（零指名、無刺、含顏文字） */
export const OP_SEASON_COMMENTS: Readonly<Record<OpSeasonKey, readonly OpSeasonCommentItem[]>> = {
  spring: [
    { mood: 'pos', text: '趁春天天氣剛剛好去港邊野餐，風吹過來差點直接躺在草皮上睡著 (´▽｀)' },
    { mood: 'neu', text: '春天早晚溫差也太像抽盲盒，早上出門穿外套、中午熱到想換無袖 = =' },
    { mood: 'pos', text: '連假去市集逛一圈吃了五攤小吃，體重計明天先暫時放假一天 ヽ(✿ﾟ▽ﾟ)ノ' },
  ],
  summer: [
    { mood: 'neu', text: '夏天中午的柏油路感覺可以把荷包蛋煎到邊緣酥脆，中午出門買飯根本勇者試煉 QQ' },
    { mood: 'pos', text: '夏天回家推開門按下冷氣開關聽到「逼」那一聲，簡直是世界上最動聽的交響樂 (´∀`)' },
    { mood: 'neu', text: '午後雷陣雨來得超準時，剛買好雨傘放包包結果這週天天大太陽 XD' },
  ],
  autumn: [
    { mood: 'pos', text: '中秋烤肉一定要配吐司夾肉片再來杯冰茶，烤完一整週衣服都還有炭香味 XD' },
    { mood: 'neu', text: '社區普渡拜完滿桌零食餅乾，接下來半個月辦公室抽屜完全不會餓到 (´・ω・`)' },
    { mood: 'pos', text: '秋天傍晚在港邊吹風散步真的太舒服，這才是一年裡最頂級的天氣 ヽ(✿ﾟ▽ﾟ)ノ' },
  ],
  winter: [
    { mood: 'pos', text: '難得降到十六度，衣櫃深處封印三年的厚羽絨衣今天終於獲得出場機會 XD' },
    { mood: 'neu', text: '寒流來跑去吃薑母鴨排了四十組，但喝下第一口熱湯那瞬間覺得一切都值得了 (´▽｀)' },
    { mood: 'neu', text: '天冷洗熱水澡前特地去確認陽台窗戶有開，安全第一大家冬天也要記得通風喔 ><' },
  ],
};
