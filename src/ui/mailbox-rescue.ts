// 臨危受命的來信（見 docs/PLAN-rescue-mode.md）：等車的分隊、換完車的分隊、商場大火的家屬
// 家屬的信只問進度、不責罵，那天不放日常趣事

import { lineGroup, lineSince } from './lines';
import type { MailLine } from './mailbox';

const FAM = { from: '市民（凱歌路商場大火罹難者家屬）', tone: 'fam' } as const;

/** 家屬來信（連續兩天都在，避免錯過）：第一封問進度、第二封路過分隊、最後一封在分隊全部換完之後 */
export const FAM_MAILS: readonly MailLine[] = [
  {
    ...FAM,
    on: (x) => lineSince(x, x.r.allDay, 1),
    k: 'fam3',
    subj: '最後一個分隊',
    t: '局長您好。新聞說最後一個分隊也換好了。我把那則新聞唸了一遍給他聽。謝謝你們做完。',
  },
  {
    ...FAM,
    day: [9, 11],
    k: 'fam1',
    subj: '想請問進度',
    t: [
      {
        on: (x) => x.r.stn > 0,
        t: '局長您好。我先生那天晚上在凱歌路商場值班。寫這封信不是要問責任，能問的我都問過了。前幾天看到新聞，說有分隊換了新車。謝謝你們開始了。後面還有多少隊，什麼時候會輪到？新聞有寫我就會看到，不用特地回信。',
      },
      {
        t: '局長您好。我先生那天晚上在凱歌路商場值班。寫這封信不是要問責任，能問的我都問過了。我只想知道，說好要換的車，換了沒有？新聞有寫我就會看到，不用特地回信。',
      },
    ],
  },
  {
    ...FAM,
    day: [24, 26],
    k: 'fam2',
    subj: '經過凱歌路',
    t: [
      {
        on: (x) => x.r.stn >= 6,
        t: '局長您好。我又去了一次凱歌路。回來時經過分隊，門口停的是新車，有人在洗車，水流到馬路上。我站了一下才走。剩下的也請繼續。',
      },
      {
        t: '局長您好。我又去了一次凱歌路。回來時經過分隊，停的還是舊車。我知道事情要一件一件來，只是想請你們不要停下來。',
      },
    ],
  },
];

const GO_REBUILD = { tab: 'mgmt:new', label: '災害管理科：分隊重建' };

/** 重建進度的來信 */
export const RESCUE_MAILS: readonly MailLine[] = lineGroup({ mode: 'rescue' }, [
  {
    day: [1, 5],
    on: (x) => !x.r.stn,
    k: 'rescue',
    from: '外勤分隊 小隊長',
    subj: '車的事',
    tone: 'worry',
    t: '局長您好。我們隊上的水箱車每天早上要發三次才會動，學弟已經練到聽聲音就知道今天行不行。之前的報告都說要等局長到任。我不是要催您，只是想讓您知道，大家還在等。',
    go: GO_REBUILD,
  },
  {
    on: (x) => lineSince(x, x.r.lastDay, 2),
    k: 'rbdone',
    from: (x) => x.r.lastName + ' 隊員',
    subj: (x) => (x.r.stn === 1 ? '第一次一次就發動' : '換好了'),
    tone: 'thanks',
    t: [
      {
        on: (x) => x.r.stn === 1,
        t: '局長，今天早上車輛檢查，整排車一次就發動。大家站在原地等了幾秒，以為還有下一步。後來學長說：「好了，就是這樣。」',
      },
      { t: '局長，新車昨天開始出勤。學弟還是習慣提早二十秒上車，怕發不動。我跟他說不用了，他說再讓他習慣幾天。謝謝。' },
    ],
  },
  {
    day: [12],
    on: (x) => x.r.waitName !== '' && x.r.stn > 0,
    k: 'rbwait',
    from: (x) => x.r.waitName + ' 分隊長',
    subj: '還沒輪到我們',
    tone: 'ask',
    t: '局長好。別隊的新車我們都看到了，很替他們高興。隊上有人問什麼時候輪到我們，我說照順序來。如果有排定的時間，能不能先讓我知道，我好跟大家說。',
    go: GO_REBUILD,
  },
  {
    on: (x) => !x.r.mallChk && !x.r.mallDay && x.day >= x.r.mallAt - 3 && x.day <= x.r.mallAt,
    k: 'rbmall',
    from: '火災預防科 承辦人',
    subj: '富安商場',
    tone: 'ask',
    t: '局長好。市區老商場的名冊清完了，前津的富安商場，格局跟凱歌路很像。線路是舊的，安全門前面堆滿了貨，警報音響被關掉。前幾年也發現過，公文寫的是「俟局長到任後再行研議」。這次能不能請您直接派人去？',
    go: { tab: 'prev', label: '火災預防科：富安商場複查' },
  },
  {
    on: (x) => lineSince(x, x.r.ccDay, 2),
    k: 'rbcc',
    from: '勤指中心 派遣員',
    subj: '新系統',
    tone: 'thanks',
    t: '局長，新系統上線了。以前派一件案子要對三本冊子，現在畫面上就有。科長整個晚上沒說什麼，只是把那三本冊子收進櫃子，鎖起來。',
  },
]);
