// 局長信箱（見 docs/lore.md）：老局長任內設立，隊員可具名或匿名寫信給局長，主秘每天整理放在桌上
// 信件依目前狀態產生，每封信的內容與出現條件在 mailbox-lines.ts、mailbox-rescue.ts；這裡只負責挑選
// 只讀狀態、不寫入存檔、不消耗模擬亂數

import { opHash } from '../opinion/helpers';
import { opRuntime } from '../opinion/types';
import { legacyShift } from './legacy';
import { lineAll, lineCtx, lineFirst, lineOk } from './lines';
import type { Line, LineCond, LineCtx } from './lines';
import { MAILS, MAIL_SMALL, OLD_DIR_IDLE, OLD_DIR_MAILS } from './mailbox-lines';
import { FAM_MAILS } from './mailbox-rescue';

/** old：退休的老局長偶爾來信關心（不在信箱的處理清單內，只是問候）；fam：臨危受命，商場大火的家屬 */
type MailTone = 'ask' | 'thanks' | 'worry' | 'old' | 'fam';

/** 信件指向的處理位置：tab 為局本部分頁（data-hqtab），沒有 tab 時只顯示提示文字 */
interface MailGo {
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

type MailText = string | ((x: LineCtx) => string);

/** 一封信：出現條件加內容；內文有好幾種說法時寫成清單，用第一則符合條件的 */
export type MailLine = LineCond & {
  k: string;
  from: MailText;
  subj: MailText;
  tone: MailTone;
  t: MailText | readonly Line<string>[];
  /** 有請求或困擾的信，一定要指向玩家能處理的地方 */
  go?: MailGo;
};

const str = (t: MailText, x: LineCtx): string => (typeof t === 'function' ? t(x) : t);

function letter(m: MailLine, x: LineCtx): MailLetter {
  return {
    k: m.k,
    from: str(m.from, x),
    subj: str(m.subj, x),
    tone: m.tone,
    body: typeof m.t === 'object' ? lineFirst(m.t, x) || '' : str(m.t, x),
    ...(m.go ? { go: m.go } : {}),
  };
}

/** 今天排在最前面的信：老局長第 6 天起每 7 天一封；臨危受命沒有老局長，是家屬來信 */
function topMail(x: LineCtx): MailLine | undefined {
  if (x.mode === 'rescue') return FAM_MAILS.find((m) => lineOk(m, x));
  if (x.day < 6 || (x.day - 6) % 7 !== 0) return undefined;
  const m = OLD_DIR_MAILS.find((v) => lineOk(v, x));
  if (m) return m;
  const pool = lineAll(OLD_DIR_IDLE, x);
  // 單週與雙週各自輪流、錯開半圈：雙週常被近況的信占走，單週自己也要輪得完，連續兩週又不重複；起點每一局不同
  const w = (x.day - 6) / 7;
  const i = ((opRuntime().S?.seed || 0) % pool.length) + (w >> 1) + (w % 2 ? 0 : pool.length >> 1);
  return {
    k: 'olddir',
    from: '老局長（已退休）',
    subj: x.shift >= 0.6 ? '近況' : '問候',
    tone: 'old',
    t: pool[i % pool.length] + '\n——退休的老傢伙',
  };
}

/** 今天信箱裡的信（最多 4 封：依狀態的信優先，再補一封日常小請求） */
export function mailLetters(): MailLetter[] {
  const x = lineCtx();
  const top = topMail(x);
  // 家屬來信那天不放體質的玩笑
  const list = MAILS.filter((m) => lineOk(m, x) && !(m.trait && top?.tone === 'fam'));
  // 狀態信太多時每天輪替，避免永遠同幾封
  const rot = list.length > 3 ? x.day % list.length : 0;
  const turn = list.slice(rot).concat(list.slice(0, rot));
  // 臨危受命：剛完工的消息只有兩三天，排在前面才不會被輪掉
  const hot = (m: MailLine) => ['rbcc', 'rbdone', 'rbmall'].indexOf(m.k);
  const picked = turn.sort((p, q) => hot(q) - hot(p)).slice(0, 3);
  // 老局長來信那天排在最前面，日常小事那封讓位
  if (top) picked.unshift(top);
  else picked.push(MAIL_SMALL[opHash('mail_s|' + x.day) % MAIL_SMALL.length]);
  return picked.map((m) => letter(m, x));
}

/** 信箱標頭：老局長時代會說明來由，之後只說是隊員寫給您的信 */
export function mailHeader(): string {
  return legacyShift() < 0.4
    ? '老局長任內設立的信箱：隊員可具名或匿名寫信給局長，主秘每天整理放在您桌上。'
    : '隊員寫給您的信，主秘每天整理放在您桌上。';
}
