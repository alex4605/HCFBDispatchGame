// 局長信箱（見 docs/lore.md）：老局長任內設立，隊員可具名或匿名寫信給局長，主秘每天整理放在桌上
// 信件依目前狀態產生（派遣席、士氣、證照、義消、戰術指揮、車況、因公傷亡），說法隨「交接漣漪」由老局長時代轉向現任局長
// 只讀狀態、不寫入存檔、不消耗模擬亂數

import { opHash } from '../opinion/helpers';
import { opRuntime } from '../opinion/types';
import { legacyActs, legacyNew, legacyShift } from './legacy';
import type { LegacyActs } from './legacy';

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

export type MailTone = 'ask' | 'thanks' | 'worry';

export interface MailLetter {
  k: string;
  from: string;
  subj: string;
  body: string;
  tone: MailTone;
}

/** old：老局長時代的說法；now：現任局長時代的說法（省略則兩個時代同一封） */
interface MailDraft {
  k: string;
  from: string;
  subj: string;
  tone: MailTone;
  old: string;
  now?: string;
}

function drafts(a: LegacyActs, avgCond: number, lod: number, roe: boolean): MailDraft[] {
  const o: MailDraft[] = [];
  // 作戰規則：改掉老局長留下的標準版
  if (roe)
    o.push({
      k: 'roe',
      from: '外勤分隊長',
      subj: '新的作戰規則',
      tone: 'ask',
      old: '局長，看到新的作戰規則了。老局長那套用了十幾年，學長們嘴上念，但都在照做。給我們一點時間。',
      now: '局長，新的作戰規則大家已經用順了。上次有學弟問以前是什麼樣子，學長想了半天才想起來。',
    });
  // 勤指中心派遣席
  if (a.disp <= 1 && a.day >= 2)
    o.push({
      k: 'disp',
      from: '勤指中心 派遣員（匿名）',
      subj: '派遣台的事',
      tone: 'ask',
      old: '局長您好。老局長在的時候常來坐夜班，我們少一個人他就自己補上。他退休後，夜班真的只剩一席。不是要怪老局長，只是想請您知道：我們撐得住，但撐不久。',
      now: '局長您好。您上任也一段時間了，派遣台還是每班一席。尖峰時段電話一起響，我們只能一通一通接。想請您評估增聘派遣員，我們會把新同事帶好。',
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
      from: '外勤分隊 EMT-1 隊員',
      subj: '想報名受訓',
      tone: 'ask',
      old: '局長您好，我想考 EMT-P 已經三年了。老局長每次都說等人補齊再送，我知道他是為了分隊好，可是我真的很想學。',
      now: '局長您好，我想考 EMT-P 很久了。分隊長說只要局裡開班，他會想辦法調班讓我去。拜託了。',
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
      old: '局長好。我們義消總隊每年都向老局長爭取入室防護訓練，他每次都說明年。我們不怪他，只是想問：新局長會不會不一樣？',
      now: '局長好。我們義消還是只能在屋外拉水帶。大家都是下了班趕來的，只希望到了現場能真的幫上忙。民力運用科那邊，能不能請局長多看一眼？',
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
      old: '局長，以前大案子老局長都會上無線電。現在現場有時候大家會問：局長今天會下來嗎？不是要給您壓力，您有您的做法，只是大家還在習慣。',
      now: '局長，您還沒親自下來指揮過，弟兄們已經不太問了。有人說新局長比較信任現場，我覺得這也很好。',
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
    });
  // 因公傷亡
  if (lod > 0)
    o.push({
      k: 'lod',
      from: '外勤分隊 同袍（匿名）',
      subj: '學長的事',
      tone: 'worry',
      old: '局長，學長受傷的事，大家都在等調查結果。不是要追究誰，只是希望這件事被好好地看完，不要只是一份公文。',
    });
  return o;
}

/** 平常的小請求，每天輪替一封 */
const MAIL_SMALL: readonly MailDraft[] = [
  {
    k: 'ac',
    from: '外勤分隊 隊員',
    subj: '寢室冷氣',
    tone: 'ask',
    old: '局長好，分隊寢室的冷氣壞兩年了。老局長有一次半夜來看過，說要修，後來就退休了。',
    now: '局長好，分隊寢室的冷氣還是壞的。夏天值班真的很難睡，拜託了。',
  },
  {
    k: 'food',
    from: '外勤分隊 伙食委員',
    subj: '伙食費',
    tone: 'ask',
    old: '局長，分隊的伙食費好幾年沒調了，學長們輪流自掏腰包買菜。不是大事，只是想讓您知道。',
  },
  {
    k: 'coffee',
    from: '勤指中心 派遣員',
    subj: '咖啡機',
    tone: 'ask',
    old: '局長，勤指中心的咖啡機是老局長自費買的，最近壞了。我們在猜要修，還是等新局長買一台新的（開玩笑的）。',
    now: '局長，勤指中心的咖啡機又壞了。這次我們決定自己修，不麻煩您了。',
  },
  {
    k: 'kid',
    from: '外勤分隊 隊員',
    subj: '謝謝信',
    tone: 'thanks',
    old: '局長，上週救出來的那位阿伯，他孫子畫了一張圖送到分隊。我們貼在值班台旁邊了，下次您來分隊可以看看。',
  },
  {
    k: 'boots',
    from: '外勤分隊 裝備管理',
    subj: '消防靴尺寸',
    tone: 'ask',
    old: '局長，新進的學弟妹腳比較小，倉庫裡最小號的消防靴還是太大，塞了兩雙襪子出勤。能不能下次採購多備一點小尺寸？',
  },
];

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
  const picked = list.slice(rot).concat(list.slice(0, rot)).slice(0, 3);
  picked.push(MAIL_SMALL[opHash('mail_s|' + a.day) % MAIL_SMALL.length]);
  return picked.map((d) => ({
    k: d.k,
    from: d.from,
    subj: d.subj,
    tone: d.tone,
    body: d.now && legacyNew(shift, d.k + '|' + a.day) ? d.now : d.old,
  }));
}

/** 信箱標頭：老局長時代會說明來由，之後只說是隊員寫給您的信 */
export function mailHeader(): string {
  return legacyShift() < 0.4
    ? '老局長任內設立的信箱：隊員可具名或匿名寫信給局長，主秘每天整理放在您桌上。'
    : '隊員寫給您的信，主秘每天整理放在您桌上。';
}
