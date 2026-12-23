// 輿情進階：滾動留言動態（新留言上推＋回覆）、案件留言三段組合、嚴肅案件去顏文字、派遣失誤反應、跨天後續與每週回顧（純展示層，零 rng 消耗）

import { KIND_SET } from '../data/kind-groups';
import { opHash, opPickUserForCat, opShortAddr, opTimeOfDay, opUnitLabel, opUnitRoad } from './helpers';
import {
  opRuntime,
  type OpActiveItem,
  type OpArchEntry,
  type OpComment,
  type OpHeadline,
  type OpIncKind,
  type OpOpinionStore,
} from './types';

// ===== 嚴肅案件去顏文字 =====

const KAO_TAIL = /\s*(?:QQ|QAQ|T_T|><|= =|XD|orz|ˊ_>ˋ|[(（Σヽ][^一-鿿]{1,20})\s*$/u;

/** 去除句尾顏文字（最多兩層，例如「… QQ ><」） */
export function opStripKao(text: string): string {
  let t = text;
  for (let i = 0; i < 2; i++) {
    const n = t.replace(KAO_TAIL, '');
    if (n === t) break;
    t = n;
  }
  return t;
}

/** 死亡、家暴、爆裂物、暴力、OHCA 等嚴肅案件：留言不配顏文字 */
export function opIsSerious(k: string, kind: OpIncKind, nm?: string): boolean {
  if (kind === 'eod' || kind === 'viol' || kind === 'ohca') return true;
  if (KIND_SET.newsSerious.has(k)) return true;
  return /死|輕生|家暴|親密關係|爆裂物|自殺|墜樓|溺|殉職/.test(String(nm || ''));
}

// ===== 案件留言三段組合（開頭＋現場描述＋結尾，依時段與天氣替換） =====

const OPENERS: Record<string, readonly string[]> = {
  morning: ['早上出門', '上班路上', '送小孩上學', '買早餐的時候'],
  day: ['中午買便當', '午休出來', '下午跑外務', '剛去郵局辦事'],
  evening: ['下班路上', '去接小孩', '出來買晚餐', '傍晚騎車'],
  night: ['半夜買宵夜', '剛下小夜班', '深夜騎車回家', '睡前下樓倒垃圾'],
};

function scenes(kind: OpIncKind, big: boolean, nm: string): readonly string[] {
  switch (kind) {
    case 'fire':
      return big
        ? ['黑煙衝得超高，好幾台消防車在射水', '煙大到對面大樓都看不太清楚', '整排消防車停滿，煙一直往外冒']
        : ['看到一股煙從窗戶冒出來', '整條街都是燒焦的煙味', '看到消防員在煙裡拉水線'];
    case 'ohca':
      return ['救護員跪在地上輪流壓胸', '一群人圍著，救護員正在急救'];
    case 'ems':
      return ['救護車停在路邊閃燈', '救護員推著擔架進去'];
    case 'util':
      return [`${nm}把車道佔了一半`, '消防車停了一個車道在處理'];
    case 'rescue':
      return [`消防員拉了封鎖線在處理${nm}`, '救助器材車停路邊，消防員在搬器材'];
    case 'chem':
      return ['空氣裡有股刺鼻味，消防員穿防護衣在偵測', '封鎖線拉很遠，現場人員都戴著面罩'];
    default:
      return [`消防車停路邊在處理${nm}`, '看到消防車閃燈停在路邊'];
  }
}

function closers(kind: OpIncKind, wet: boolean, night: boolean): readonly string[] {
  if (wet) return ['，雨這麼大還在外面忙，辛苦了', '，地上都是水，騎車經過小心'];
  const base: Record<string, readonly string[]> = {
    fire: ['，希望沒有人受傷', '，經過的別停下來看', '，住附近的記得關窗'],
    ohca: ['，拜託救回來', '，希望人沒事'],
    ems: ['，希望人沒事', '，經過的慢一點'],
    util: ['，經過的慢一點', night ? '，夜歸的騎慢一點' : '，趕時間的記得繞路'],
    rescue: ['，路過的別停下來拍', '，希望順利'],
    chem: ['，住附近的先關窗', '，下風處的先離遠一點'],
  };
  const pool = base[kind] || ['，有人知道怎麼了嗎', '，經過的讓一下'];
  return night ? pool.concat(['，這麼晚還在忙，辛苦了']) : pool;
}

const KAO_SOFT = [' QQ', ' ><', ' (´・ω・`)'];

/** 組合式案件直擊留言；回傳 null 代表該案類不適用（交由專屬語料） */
export function opComposeIncidentText(item: OpActiveItem, ad: string, nm: string, seed: string): string | null {
  const kind = item.kind;
  if (kind === 'eod' || kind === 'viol' || kind === 'duty') return null;
  const S = opRuntime().S;
  const tod = opTimeOfDay();
  const sk = S?.sday?.cur?.k || '';
  const wet = sk === 'rain' || sk === 'typhoon';
  const big = item.urg >= 2 || ((item.inc.al || 0) | 0) >= 2 || item.major;
  const h = opHash(seed);
  const op = OPENERS[tod];
  const sc = scenes(kind, big, nm);
  const cl = closers(kind, wet, tod === 'night');
  let text = `${op[h % op.length]}經過${ad}，${sc[(h >>> 4) % sc.length]}${cl[(h >>> 8) % cl.length]}`;
  if (!opIsSerious(String(item.inc.k || ''), kind, nm) && (h >>> 12) % 3 === 0)
    text += KAO_SOFT[(h >>> 14) % KAO_SOFT.length];
  return text;
}

// ===== 派遣失誤反應（現場缺器材、救護車從遠處調來） =====

export interface OpDispatchIssue {
  item: OpActiveItem;
  type: 'gear' | 'far';
  gear: string;
  road: string;
  unitName: string;
}

/** 偵測進行中案件的派遣缺口：現場階段缺器材而停擺（45 秒內），或救護案件唯一的救護車仍在遠處 */
export function opDispatchIssue(store: OpOpinionStore, active: readonly OpActiveItem[]): OpDispatchIssue | null {
  const rt = opRuntime();
  const S = rt.S;
  if (!S) return null;
  const now = S.t || 0;
  for (const it of active) {
    const inc = it.inc;
    if (!inc.fl || typeof inc.ph !== 'number') continue;
    const key = `${inc.id}|${inc.ph}`;
    if (!inc.fl[`g${inc.ph}`]) continue;
    if (store.gates[key] === undefined) store.gates[key] = now;
    if (now - store.gates[key] > 45 || inc.fl[`w${inc.ph}`]) continue;
    const st = (inc.need || []).find((g) => g.k === 'stage');
    // 去掉器材英文名（「Shoring 支撐器材」→「支撐器材」），網友不會這樣講
    const gear = String(st?.item || st?.l || '')
      .replace(/[A-Za-z][A-Za-z0-9.\-]*\s*/g, '')
      .replace(/^[（(]|[）)]$/g, '')
      .trim();
    if (gear) return { item: it, type: 'gear', gear, road: '', unitName: '' };
  }
  const units = Array.isArray(S.units) ? S.units : [];
  for (const it of active) {
    if (it.kind !== 'ems' && it.kind !== 'ohca') continue;
    const onScene = typeof rt.onScene === 'function' ? rt.onScene(it.inc) : [];
    if (onScene.length) continue;
    const going = units.filter((u) => u && u.inc === it.inc.id && u.st === 'go');
    if (!going.length || going.some((u) => (u.path?.length || 0) < 55)) continue;
    const u = going.find((x) => x.code === '91' || x.code === '95') || going[0];
    return { item: it, type: 'far', gear: '', road: opUnitRoad(u), unitName: opUnitLabel(u).name };
  }
  return null;
}

export function opDispatchIssueNews(iss: OpDispatchIssue): OpHeadline {
  const inc = iss.item.inc;
  const ad = opShortAddr(inc.addr, false);
  const nm = inc.nm || iss.item.Kd?.n || '案件';
  if (iss.type === 'gear') {
    return {
      tag: '現場直擊',
      lv: 'warn',
      incId: inc.id,
      dispatchIssue: 1,
      text: `${ad}「${nm}」現場缺少${iss.gear}，作業一度停擺，等待支援車輛`,
    };
  }
  return {
    tag: '現場直擊',
    lv: 'warn',
    incId: inc.id,
    dispatchIssue: 1,
    text: `${ad}「${nm}」民眾等救護車，${iss.unitName}仍在${iss.road}一帶趕路`,
  };
}

export function opDispatchIssueComment(iss: OpDispatchIssue, slot: number, usedUsers: Set<string>): OpComment {
  const inc = iss.item.inc;
  const ad = opShortAddr(inc.addr, true);
  const pool =
    iss.type === 'gear'
      ? [
          `${ad}那邊消防員好像在等${iss.gear}，現場停了好一陣子，是不是一開始沒派到`,
          `路過${ad}，消防員站在旁邊等器材，聽說少了${iss.gear}要再調車`,
          `${ad}現場看起來卡住了，有人說在等${iss.gear}送過來`,
        ]
      : [
          `${ad}有人在等救護車，地圖上看車子還在${iss.road}，是從別區調過來的嗎`,
          `剛在${iss.road}看到救護車往${ad}方向衝，那段路還很遠欸，附近分隊的車都出去了嗎`,
          `家人在${ad}叫救護車，等了好久才聽到警笛聲，車是從很遠的地方來的`,
        ];
  const [src, user] = opPickUserForCat('fire', `dpi|${inc.id}|${slot}`, usedUsers);
  return {
    src,
    user,
    mood: 'neg',
    dispatchIssue: 1,
    incId: inc.id,
    text: pool[opHash(`dpit|${inc.id}|${slot}`) % pool.length],
  };
}

// ===== 跨天後續報導與每週回顧 =====

const FIRE_CAUSE = [
  '電線走火',
  '延長線過載',
  '爐火未關',
  '菸蒂未熄',
  '電動機車充電時起火',
  '神明燈過熱',
  '雜物堆積遭火源引燃',
];

function fireCause(a: OpArchEntry, h: number): string {
  if (/電動|充電|儲能|電池/.test(a.name)) return '鋰電池熱失控';
  if (/帳篷|露營|山|林|草|野/.test(a.name)) return '野外炊事用火不慎';
  if (/車/.test(a.name)) return '引擎室電線短路';
  if (/工廠|倉庫/.test(a.name)) return '機台過熱';
  if (/廚房|煮/.test(a.name)) return '爐火未關';
  return FIRE_CAUSE[h % FIRE_CAUSE.length];
}

/** 前一天的案件是否值得寫後續（死亡、家暴等敏感案件不追；一般救護只追成功救回的 OHCA） */
function followWorthy(a: OpArchEntry): boolean {
  if (KIND_SET.newsNoFollow.has(a.k)) return false;
  if (a.type === 'timeout') return true;
  if (a.ohca) return a.goodClose;
  if (a.kind === 'fire' || a.trap > 0) return true;
  if (a.kind === 'chem') return a.lv >= 1 || a.goodClose;
  if (a.kind === 'ems') return KIND_SET.newsMci.has(a.k) || /大量傷病患/.test(a.name);
  if (a.kind === 'duty') return false;
  return a.lv >= 1;
}

/** 從前一天值得追蹤的案件產生一則「昨日後續」新聞 */
export function opFollowUpNews(store: OpOpinionStore, day: number, newsSlot: number): OpHeadline | null {
  if (day < 2) return null;
  const pool = store.arch.filter((a) => a.day === day - 1 && followWorthy(a));
  if (!pool.length) return null;
  const a = pool[opHash(`fu|${day}|${Math.floor(newsSlot / 3)}`) % pool.length];
  const h = opHash(`fuc|${day}|${a.name}|${a.addr}`);
  // 電桿、路燈編號等定位碼不寫進新聞，改用「昨天『XX』」
  const where = a.addr && !/^(?:附近路段|市區路段|附近路口)$/.test(a.addr) ? a.addr : '';
  let text: string;
  if (a.type === 'timeout') {
    text = `昨天${where}「${a.name}」延誤到場，消防局說明當時同區車輛都在出勤，將檢討調度`;
  } else if (a.kind === 'fire') {
    text = `昨天${where}「${a.name}」，起火原因待火調鑑定，初步研判疑似${fireCause(a, h)}`;
  } else if (a.ohca) {
    text = `昨天${where}倒地民眾經路人與救護員接力急救送醫，家屬今天到分隊道謝`;
  } else if (KIND_SET.newsMci.has(a.k) || /大量傷病患/.test(a.name)) {
    text = `昨天${where}「${a.name}」傷者已分送各醫院治療，相關單位調查事故原因`;
  } else if (KIND_SET.newsTraffic.has(a.k) || /事故|車禍|追撞|翻覆|出軌/.test(a.name)) {
    text = `昨天${where}「${a.name}」傷者已送醫治療，事故原因由警方調查中`;
  } else if (a.trap > 0 || a.kind === 'rescue') {
    text = `昨天${where}「${a.name}」受困民眾已救出送醫，消防局提醒遇險先撥 119 別自行冒險`;
  } else if (a.kind === 'chem') {
    text = `昨天${where}「${a.name}」，環保單位到場採樣，周邊空氣已恢復正常`;
  } else {
    text = `昨天${where}「${a.name}」現場已清理完畢，周邊恢復正常`;
  }
  return { tag: '昨日後續', lv: a.type === 'timeout' ? 'warn' : 'info', followUp: 1, text };
}

export interface OpWeekStats {
  n: number;
  fire: number;
  ohca: number;
  timeout: number;
  good: number;
}

export function opWeekStats(store: OpOpinionStore, day: number): OpWeekStats {
  const from = day - 7;
  const r: OpWeekStats = { n: 0, fire: 0, ohca: 0, timeout: 0, good: 0 };
  for (const a of store.arch) {
    if (a.day < from || a.day >= day) continue;
    if (a.type === 'timeout') {
      r.timeout++;
      continue;
    }
    r.n++;
    if (a.kind === 'fire') r.fire++;
    if (a.ohca) r.ohca++;
    if (a.goodClose) r.good++;
  }
  return r;
}

/** 每週第一天（第 8、15… 天）的上週勤務回顧新聞 */
export function opWeeklyNews(store: OpOpinionStore, day: number): OpHeadline | null {
  if (day < 8 || day % 7 !== 1) return null;
  const w = opWeekStats(store, day);
  if (w.n < 3) return null;
  const tail =
    w.timeout >= 3 ? `，其中 ${w.timeout} 件延誤到場引發討論` : w.good >= 3 ? `，多起案件快速處置獲民眾肯定` : '';
  return {
    tag: '一週回顧',
    lv: w.timeout >= 3 ? 'warn' : 'info',
    weekly: 1,
    text: `上週消防局處理 ${w.n} 件案件，火警 ${w.fire} 起、到院前心肺功能停止 ${w.ohca} 件${tail}`,
  };
}

export function opWeeklyComment(
  store: OpOpinionStore,
  day: number,
  slot: number,
  usedUsers: Set<string>,
): OpComment | null {
  if (day < 8 || day % 7 !== 1) return null;
  const w = opWeekStats(store, day);
  if (w.n < 3) return null;
  const perDay = Math.max(1, Math.round(w.n / 7));
  const pool =
    w.timeout >= 3
      ? [`新聞說上週有 ${w.timeout} 件延誤，車是不是真的不夠啊`, '看到一週回顧，延誤那幾件希望真的有檢討']
      : [
          `新聞說上週出勤 ${w.n} 次，平均一天 ${perDay} 趟，消防員辛苦了`,
          `一週 ${w.fire} 起火警，大家用電跟爐火真的要注意`,
        ];
  const [src, user] = opPickUserForCat('fire', `wk|${day}|${slot}`, usedUsers);
  return {
    src,
    user,
    mood: w.timeout >= 3 ? 'neg' : 'neu',
    weekly: 1,
    incId: 0,
    text: pool[opHash(`wkp|${day}|${slot}`) % pool.length],
  };
}

// ===== 滾動留言動態與適配性回文庫 =====

/** 依貼文類型、平台文化與語氣嚴肅度分層的回文庫（確保不對嚴肅／哀傷貼文刷梗） */
export const OP_REPLY_POOLS = {
  // 嚴肅／重大災情／家屬致謝／派遣批評（嚴禁玩梗、顏文字、創作文質疑）
  seriousLive: [
    '附近的人注意安全',
    '希望大家都平安',
    '經過的記得讓出車道',
    '剛查報案系統顯示還在處理中',
    '剛經過，車還停在那邊',
    '拜託一切平安',
  ],
  seriousDone: ['平安就好', '希望傷者早日康復', '辛苦第一線人員了', '還好有及時處置'],
  seriousIncDone: ['平安就好', '已經通了，希望傷者沒事', '查報案系統已經結案了', '辛苦第一線人員了'],
  familyThanks: [
    '平安就好，辛苦救護跟消防人員了',
    '看到家人平安真的很感動',
    '祝福早日康復，救護員真的辛苦了',
    '還好有及時處置，一生平安',
  ],
  severe: ['剛報平安了，大家小心安全', '我們這邊也平安，沒事別出門', '先確認瓦斯跟逃生通道', '希望所有人都平安'],
  critique: [
    '同感，這波調度真的要檢討',
    '人手跟車輛感覺真的很吃緊',
    '剛查報案系統同時好幾件，分隊應該都派空了',
    '希望能把人力跟裝備補齊',
  ],

  // 急診現況
  hosp: [
    '急診是看嚴重程度，不是先來先看',
    '醫護辛苦了，真的',
    '小感冒先去診所，把床留給需要的人',
    '上次我也在那邊等很久，但重症真的馬上就處理',
    '希望車上跟床上的人都平安',
    '床位可以線上查就好了',
  ],

  // 一般進行中／已結案案件直擊
  live: [
    '我也在附近，還在處理',
    '剛經過，車還停在那邊',
    '剛查報案系統上面已經跳出來了',
    '求後續',
    '附近的人注意安全',
    '路口有警察在指揮',
    '圖勒？現場很大嗎',
    '沒圖沒真相（誤）經過小心',
  ],
  done: ['已經通了', '剛經過車都撤了，應該沒事了', '路已經恢復通行了', '更新：已經處理完了', '剛查報案系統已經結案了'],

  // 多樣化貼文類型專屬回文
  offering: [
    '卡祭品',
    '先卡祭品等兌現',
    '卡祭品＋1，已截圖存證',
    '朝聖，說到做到別刪文喔',
    '媽我在這，領祭品算我一份',
    '神串留名，坐等發放地點',
    '不能只有我看到，已幫你備份',
  ],
  dream: [
    '這夢做得也太詳細了吧',
    '記者快來抄，夢境細節太真實',
    '醒醒吧你沒有夢到',
    '這個夢我好像也做過，確實',
    '夢裡什麼都有 XD',
    '留友看，這篇感覺會爆',
  ],
  fiction: [
    '這是創作文吧？',
    '沒圖沒真相',
    '圖勒？',
    '創作文給過，文筆不錯',
    '不能只有我看到，這劇情太扯',
    '神串留名，我就靜靜看你編',
  ],
  ad: [
    '可惡被燒到了',
    '本來想嘴業配結果還是被燒到',
    '被燒到了，先存起來再說',
    '業配味都飄出來了，葉佩雯你好',
    '沒圖沒真相，發票拿出來看看',
    '留友看，這業配寫得算自然',
    '雀食.jpg 差點就信了',
    '不能只有我看到這個業配',
  ],
  psychic: [
    '你是要我通靈嗎，線索也太少了吧',
    '要我通靈喔，至少多給幾個字吧',
    '通靈大師請上線，這題太難了',
    '太多都長這樣了，觀落陰都找不到',
    '這線索是要通靈王才答得出來',
    '笑死，每次這種通靈文都還是有人神得到',
  ],
  psychicSong: [
    '你是要我通靈嗎，太多歌都這樣了',
    '要我通靈喔，用文字哼歌誰聽得出來啦',
    '通靈大師請上線，我光看字完全唱不出來',
    '太多歌副歌都這樣了，你不如錄一段哼的',
    '這線索是要通靈王才答得出來',
  ],
  sighting: [
    '同感，今天在路口看到裝備超帥',
    '確實，現場看超有氣勢',
    '雀食.jpg 裝備更新很有感',
    '圖勒？好想看近照',
    '沒圖沒真相，快補照片！',
    '剛路過也有看到，真的帥',
  ],
  drill: [
    '同感，這梯實兵演練很紮實',
    '確實，剛在騎樓看到大家都很配合',
    '雀食.jpg 陣仗超正式',
    '圖勒？現場看一定很震撼',
    '國軍跟警消辛苦了',
  ],
  drillPre: [
    '感謝提醒，馬上跟家裡長輩說一聲',
    '同感，上次手機防空警報大響真的嚇到',
    '確實，等一下先不要出門卡在路上',
    '收到，先把手邊飲料放穩 XD',
  ],
  drillReservist: [
    '朝聖教召硬漢，大熱天辛苦了',
    '這梯教召撞到實兵演練也太精實，辛苦了',
    '同感，今年教召裝備看起來紮實很多',
    '確實，教召弟兄辛苦了',
    '大太陽底下全副武裝真的硬派',
  ],

  // 一般日常吐槽（依平台適配）
  civicCommon: [
    '樓上 +1',
    '這我',
    '同感',
    '確實',
    '雀食.jpg',
    '真的，每次都這樣',
    '笑死，太真實',
    '不能只有我看到',
    '留友看',
    '鴿子封包，我現在才看到',
  ],
  pttExtra: ['專業五樓', '推簽名檔', '低調推', '專業推', '推'],
  forumExtra: ['電梯向下', '神串留名', '朝聖', '媽我在這', '留友看'],
  newsSocialExtra: ['記者快來抄', '圖勒？', '沒圖沒真相', '不能只有我看到'],
} as const;

/** 判斷一則留言是否屬於嚴肅／敏感語境（不可刷梗、不可用創作文或電梯向下等輕浮回文） */
export function opIsSeriousComment(tgt: OpComment): boolean {
  if (tgt.style === 'serious') return true;
  if (tgt.resiliencePost || tgt.style === 'drill' || tgt.style === 'sighting') return false;
  if (tgt.severePost || tgt.quakeFlood || tgt.familyThanks || tgt.dispatchIssue) return true;
  if (tgt.mood === 'neg') return true;
  return /OHCA|倒地|壓胸|輕生|家暴|爆裂物|身亡|殉職|報平安|捐款|延誤|一路好走|1925|家屬/.test(tgt.text);
}

/** 依貼文類型、平台來源與嚴肅度選出最適配的回文（零 rng 消耗） */
export function opPickReply(tgt: OpComment, activeIds: ReadonlySet<number>, seed: string): string {
  const h = opHash(seed);
  const src = String(tgt.src || '');
  const txt = String(tgt.text || '');
  const isPtt = /^PTT/.test(src);
  const isForum = /^巴哈|^Dcard/.test(src);
  const isNewsSocial = /爆料公社|在地社團|新聞直播間/.test(src);

  // 1) 嚴肅／家屬致謝／重大災害／批評貼文：嚴格使用尊重或務實回文
  if (tgt.familyThanks) {
    const p = OP_REPLY_POOLS.familyThanks;
    return p[h % p.length];
  }
  if (tgt.severePost || tgt.quakeFlood) {
    const p = OP_REPLY_POOLS.severe;
    return p[h % p.length];
  }
  if (tgt.dispatchIssue || tgt.mood === 'neg') {
    const p = OP_REPLY_POOLS.critique;
    return p[h % p.length];
  }
  if (tgt.hospPost) {
    const p = OP_REPLY_POOLS.hosp;
    return p[h % p.length];
  }
  if (tgt.incId) {
    const live = activeIds.has(tgt.incId);
    if (opIsSeriousComment(tgt)) {
      const p = live ? OP_REPLY_POOLS.seriousLive : OP_REPLY_POOLS.seriousIncDone;
      return p[h % p.length];
    }
    const p = live ? OP_REPLY_POOLS.live : OP_REPLY_POOLS.done;
    return p[h % p.length];
  }
  if (opIsSeriousComment(tgt)) {
    const p = OP_REPLY_POOLS.seriousDone;
    return p[h % p.length];
  }

  // 2) 特定貼文類型（祭品／做夢／創作／業配／通靈／裝備讚嘆／教召）＋對應平台用語
  const st = tgt.style || (tgt.resiliencePost ? 'drill' : tgt.sighting || tgt.rareWorkPost ? 'sighting' : 'normal');
  let base: readonly string[];
  switch (st) {
    case 'offering':
      base = isPtt ? [...OP_REPLY_POOLS.offering, '低調推', '專業五樓'] : OP_REPLY_POOLS.offering;
      break;
    case 'dream':
      base = isPtt
        ? [...OP_REPLY_POOLS.dream, '低調推', '專業推', '推簽名檔', '專業五樓']
        : isForum
          ? [...OP_REPLY_POOLS.dream, '電梯向下']
          : OP_REPLY_POOLS.dream;
      break;
    case 'fiction':
      base = isForum
        ? [...OP_REPLY_POOLS.fiction, '電梯向下']
        : isPtt
          ? [...OP_REPLY_POOLS.fiction, '專業五樓', '推簽名檔']
          : OP_REPLY_POOLS.fiction;
      break;
    case 'ad':
      base = isForum ? [...OP_REPLY_POOLS.ad, '電梯向下'] : OP_REPLY_POOLS.ad;
      break;
    case 'psychic': {
      const pPool = /歌|副歌|歌詞/.test(txt) ? OP_REPLY_POOLS.psychicSong : OP_REPLY_POOLS.psychic;
      base = isPtt ? [...pPool, '專業五樓'] : isForum ? [...pPool, '電梯向下'] : pPool;
      break;
    }
    case 'sighting':
      base = isPtt ? [...OP_REPLY_POOLS.sighting, '專業推', '專業五樓', '推簽名檔'] : OP_REPLY_POOLS.sighting;
      break;
    case 'drill': {
      const dPool = /教召/.test(txt)
        ? OP_REPLY_POOLS.drillReservist
        : /等一下|待會|倒數|即將/.test(txt)
          ? OP_REPLY_POOLS.drillPre
          : OP_REPLY_POOLS.drill;
      base = isPtt ? [...dPool, '專業推', '專業五樓', '低調推'] : dPool;
      break;
    }
    default: {
      // 一般日常／吐槽：依發文平台混入對應社群用語
      const extra = isPtt
        ? OP_REPLY_POOLS.pttExtra
        : isForum
          ? OP_REPLY_POOLS.forumExtra
          : isNewsSocial
            ? OP_REPLY_POOLS.newsSocialExtra
            : [];
      base = extra.length ? [...OP_REPLY_POOLS.civicCommon, ...extra] : OP_REPLY_POOLS.civicCommon;
      break;
    }
  }
  return base[h % base.length];
}

function cardKey(c: OpComment): string {
  return c.text;
}

/** 依模式決定下一則留言的間隔（遊戲秒）：危機 4 秒、在地 6 秒、平時 8 秒 */
export function opFeedStep(mode: string): number {
  return mode === 'crisis' ? 4 : mode === 'local' ? 6 : 8;
}

/**
 * 推進滾動留言：新留言從最上方推入、最舊的擠出（維持 4 則），約 3 成機率改為回覆既有留言。
 * gen(step) 產生該步的候選留言（以 step 取代 16 秒槽，候選每步都不同）。
 */
export function opFeedAdvance(
  store: OpOpinionStore,
  step: number,
  day: number,
  gen: (step: number) => OpComment[],
  activeIds: ReadonlySet<number>,
): void {
  for (const c of store.feed) c.fresh = false;
  const cand = gen(step);
  const have = new Set(store.feed.map(cardKey));
  // 同一起案件最多占一張卡，其餘改以回覆呈現，避免同一案洗滿整排
  const incOnFeed = new Set(store.feed.map((c) => c.incId).filter((x) => x));
  const fresh = cand.filter((c) => !have.has(cardKey(c)) && !(c.incId && incOnFeed.has(c.incId)));
  const pick = fresh.find((c) => !c.civic) || fresh[0] || null;
  const r = opHash(`fd|${step}|${day}`) % 10;
  const replyable = store.feed.filter((c) => c.replies.length < 2);
  if ((r < 3 || !pick) && replyable.length) {
    const tgt = replyable[opHash(`fdt|${step}|${day}`) % replyable.length];
    const used = new Set<string>([tgt.user, ...tgt.replies.map((x) => x.user), ...store.feed.map((x) => x.user)]);
    let [, user] = opPickUserForCat(tgt.cat || (tgt.incId ? 'fire' : 'life'), `fdr|${step}|${day}`, used);
    if (user === tgt.user || store.feed.some((c) => c.user === user)) {
      [, user] = opPickUserForCat('__all', `fdr2|${step}|${day}`, used);
    }
    const text = opPickReply(tgt, activeIds, `fdp|${step}|${day}`);
    if (!tgt.replies.some((x) => x.text === text)) {
      tgt.replies.push({ user, text });
      return;
    }
  }
  if (!pick) return;
  const users = new Set(store.feed.map((c) => c.user));
  let user = pick.user;
  if (users.has(user)) {
    const [, u2] = opPickUserForCat(pick.cat || (pick.incId ? 'fire' : 'life'), `fdu|${step}|${day}`, users);
    user = users.has(u2) ? opPickUserForCat('__all', `fdu2|${step}|${day}`, users)[1] : u2;
  }
  store.feed.unshift({ ...pick, user, fid: ++store.feedN, replies: [], fresh: true });
  if (store.feed.length > 4) store.feed.length = 4;
}

/** 初次填滿 4 則（開局、讀檔或時間倒流時） */
export function opFeedFill(store: OpOpinionStore, cards: readonly OpComment[]): void {
  store.feed = cards.slice(0, 4).map((c) => ({ ...c, fid: ++store.feedN, replies: [], fresh: false }));
}
