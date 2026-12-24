// 體質的來信（docs/PLAN-traits.md）：有人受傷或死亡的那兩天不會出現（lines.ts 對 trait 條件統一處理）

import { lineSince } from './lines';
import type { MailLine } from './mailbox';

export const TRAIT_MAILS: readonly MailLine[] = [
  {
    trait: 'fire3',
    day: [2, 5],
    on: (x) => !x.tr.out,
    k: 'fire3a',
    from: '外勤分隊 資深小隊長',
    subj: '老規矩',
    tone: 'thanks',
    t: '局長，照老規矩，新局長上任的頭幾天，我們隊上不吃鳳梨、不說「今天很閒」，氣瓶每天多檢查一次。不是不信任您，是太相信這個傳說。',
  },
  {
    trait: 'fire3',
    on: (x) => x.tr.out === 3 && !x.tr.bad && lineSince(x, x.tr.last, 2),
    k: 'fire3b',
    from: '外勤分隊長',
    subj: '三把火之後',
    tone: 'thanks',
    t: '局長，三把火都燒完了。第一把的時候學弟還在數，第三把他已經不數了，只問我水帶夠不夠。我覺得他長大了。',
  },
  {
    trait: 'pine',
    day: [3, 7],
    k: 'pinea',
    from: '外勤分隊長',
    subj: '巡視的事',
    tone: 'ask',
    t: '局長好，聽說您很重視巡視，弟兄們都很期待。如果方便，能不能先告訴我們是哪一天？我們想先把水帶曬好、把飯吃完。',
    go: { label: '在地圖點分隊，可以帶便當巡視' },
  },
  {
    trait: 'pine',
    on: (x) => !x.tr.self && lineSince(x, x.tr.pineDay, 2) && x.day > x.tr.pineDay,
    k: 'pineb',
    from: (x) => x.tr.pine + ' 值班隊員',
    subj: '謝謝便當',
    tone: 'thanks',
    t: '局長，謝謝您的便當。您走之後我們出勤幾次，學長說不要寫出來。便當真的很好吃，下次用寄的也可以。',
  },
];
