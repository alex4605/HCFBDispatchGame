// 到場要先二選一的一般案件：亂流受傷返航、故障戒備降落、班機爆裂物恐嚇、船員急病海上後送、港區油污
// 每一件都有一個線索（pm.ch.cue），線索不同時比較好的做法也不同；25 秒沒決定就由現場看線索照標準作業處理
// inc.pm.ch：cue 線索（0 或 1）、m 選了哪一個、w 已經等多久、t 還要等幾秒、ok 做完了
'use strict';

/**
 * @typedef {{ k: string, n: string, tip: string, t: (inc: any) => number, say: string, run: string, end: string }} ChOpt
 * @typedef {{ ic: string, title: string, hold: number, p: number, see: [string, string], best: [string, string], opts: ChOpt[], go?: (inc: any, k: string) => void, wait?: (inc: any, k: string) => boolean, done?: (inc: any, k: string) => void, close: (inc: any, k: string, cue: number) => void }} ChDef
 */
const CH_WAIT = 25; // 多久沒決定就由現場決定

/** hold 等待時進度停在哪裡（0～1）、p 線索是 1 的機率、see 兩種線索的說法、best 兩種線索下標準作業選哪個 @type {Record<string, ChDef>} */
const CHOICE = {
  turbhurt: {
    ic: '✈️',
    title: '受傷的旅客怎麼下機',
    hold: 0.3,
    p: 0.5,
    see: [
      '多半是擦傷、燙傷和扭傷，都說得清楚哪裡痛；客艙又熱又擠，有人快喘不過氣。',
      '有兩位說脖子很痛、手指發麻，可能傷到頸椎；其他人多半是擦傷。',
    ],
    best: ['out', 'in'],
    opts: [
      {
        k: 'in',
        n: '上飛機檢傷',
        tip: '比較久；脖子痛的先固定頸椎再搬',
        t: () => 20,
        say: '救護員先上機檢傷，脖子痛的固定好頸椎再搬，其他人留在座位上。',
        run: '救護員在機上檢傷',
        end: '機上檢傷完成，傷重的先下機，其他旅客照順序離開。',
      },
      {
        k: 'out',
        n: '先下機再檢傷',
        tip: '比較快；能走的走下來，在停機坪分類',
        t: () => 6,
        say: '能走的旅客先走接駁梯下來，在停機坪設檢傷區。',
        run: '旅客正在下機',
        end: '旅客都到檢傷區了，開始分類後送。',
      },
    ],
    close(inc, k, cue) {
      if (cue && k === 'out') {
        repLose(1.2, '頸椎受傷的旅客自己走下飛機', inc);
        pubAdd(-0.4, '亂流班機的傷者沒有先固定頸椎，家屬不滿');
      } else if (cue) repGain(0.8, '機上先固定頸椎再搬運', inc);
      else if (k === 'in') pubAdd(-0.2, '亂流班機旅客在悶熱的機艙裡多等了很久');
      else repGain(0.5, '傷患快速下機分類', inc);
    },
  },
  precaut: {
    ic: '🛬',
    title: '落地以後要不要跟車檢查',
    hold: 0.3,
    p: 0.5,
    see: [
      '機長說操控、煞車都正常，只有一個警示燈亮過，已經熄了。跑道後面還有好幾班在等。',
      '機長說煞車踩起來怪怪的，跟在後面看得到右邊輪子特別燙。',
    ],
    best: ['clear', 'follow'],
    opts: [
      {
        k: 'follow',
        n: '跟車檢查',
        tip: '約 16 秒；消防車跟到停機位，量輪子溫度',
        t: () => 16,
        say: '消防車跟在飛機後面到停機位，量輪子和發動機的溫度。',
        run: '正在跟車量溫度',
        end: '檢查完成，可以交回航務。',
      },
      {
        k: 'clear',
        n: '直接解除戒備',
        tip: '馬上還跑道；要是輪子真的過熱，等一下可能冒煙',
        t: () => 0,
        say: '飛機自己滑回停機位，解除戒備，跑道交還塔台。',
        run: '',
        end: '',
      },
    ],
    close(inc, k, cue) {
      if (k === 'follow') {
        if (cue) repGain(0.8, '跟車發現煞車過熱，先處理掉', inc);
        else pubAdd(-0.1, '跑道多關了一陣子，後面的班機跟著延誤');
        return;
      }
      if (!cue) return;
      cxQueue('hotbrake', inc.x, inc.y, 30 + rng() * 30, {
        sc: ['（地勤）剛剛解除戒備的那架飛機，輪子開始冒煙了', '旅客還在機上，溫度一直往上跑'],
        msg: '剛解除戒備的班機煞車過熱冒煙，已成立案件',
      });
    },
  },
  bombair: {
    ic: '💣',
    title: '在哪裡疏散旅客',
    hold: 0.3,
    p: 0.4,
    see: [
      '航廈裡人很多，這架飛機停在空橋旁邊，隔壁兩個登機門都有旅客在排隊。',
      '這個時段航廈很空，附近的登機門都沒有人，飛機接著空橋。',
    ],
    best: ['apron', 'gate'],
    opts: [
      {
        k: 'apron',
        n: '拖到隔離機坪',
        tip: '約 24 秒；離航廈遠，旅客要在機上多等一下',
        t: () => 24,
        say: '請拖車把飛機拖到隔離機坪，消防車在上風處待命，到了再放旅客下來。',
        run: '飛機正在拖往隔離機坪',
        end: '飛機到隔離機坪了，旅客走接駁梯下機，由巴士載離。',
      },
      {
        k: 'gate',
        n: '從空橋原地疏散',
        tip: '約 8 秒；最快，但航廈裡的人也要一起清開',
        t: () => 8,
        say: '旅客馬上從空橋回航廈，行李留在機上，附近的登機門一起淨空。',
        run: '旅客正在走空橋離開',
        end: '機上都清空了，交給航警搜索。',
      },
    ],
    close(inc, k, cue) {
      const real = rng() < 0.12;
      syncOp('pol');
      if (real) {
        if (k === 'gate' && !cue) {
          repLose(2, '爆裂物在人多的航廈旁邊被找到', inc);
          pubAdd(-0.8, '真的找到爆裂物，飛機還停在航廈旁邊');
        } else repGain(1.5, '先讓人離開，爆裂物安全排除', inc);
        msg = '航警在機上找到爆裂物，已由防爆小組排除';
      } else if (k === 'gate' && !cue) pubAdd(-0.5, '炸彈恐嚇時航廈擠成一團，旅客受到驚嚇');
      else if (k === 'apron' && cue) pubAdd(-0.1, '虛驚一場，旅客在機上多等了很久');
      else repGain(0.5, '恐嚇案件疏散有序', inc);
    },
  },
  crewsick: {
    ic: '⚓',
    title: '怎麼把船員接下來',
    hold: 0.45,
    p: 0.45,
    see: ['今天海面平穩，巡防艇可以直接靠到船邊。', '外海浪很大，小艇靠船邊會上下跳，病人要坐吊籃換船。'],
    best: ['sea', 'pilot'],
    opts: [
      {
        k: 'sea',
        n: '請海巡接駁',
        tip: '浪小時最快；浪大時換船很慢，也可能受傷',
        t: () => 8,
        say: '請海巡派巡防艇到錨地，把船員接回碼頭。',
        run: '巡防艇正在接船員',
        end: '巡防艇靠岸，船員交給救護員。',
      },
      {
        k: 'pilot',
        n: '請貨輪進港靠泊',
        tip: '約 45 秒；要等引水人和船席，但不用在海上換船',
        t: () => 45,
        say: '請港務公司排引水人和船席，貨輪先進港，病人從舷梯搬下來。',
        run: '引水人上船，貨輪正在進港',
        end: '貨輪靠好了，救護員從舷梯上船。',
      },
    ],
    go(inc, k) {
      if (k !== 'sea') return;
      cgaCall(inc);
      // 浪大：靠船與換船都慢
      if (inc.pm.ch.cue) inc.pm.ch.t += 32;
    },
    // 巡防艇還沒到就先不倒數
    wait: (inc, k) => k === 'sea' && !!inc.cga && inc.cga < CGA_ST.here,
    close(inc, k, cue) {
      if (k === 'sea') {
        if (!cue) repGain(0.8, '海上接駁順利', inc);
        else {
          repLose(1, '大浪中換船，船員又撞傷', inc);
          pubAdd(-0.2, '大浪中接駁病人，船務代理質疑太冒險');
        }
      } else if (cue) repGain(0.8, '大浪中改讓貨輪進港，病人平穩下船', inc);
    },
  },
  oilspill: {
    ic: '🛢️',
    title: '先圍住還是先吸油',
    hold: 0.4,
    p: 0.5,
    see: ['現在漲潮，油被推在碼頭角落，沒有往外漂。', '現在退潮，油正在往出海口漂，外面就是養殖箱網。'],
    best: ['suck', 'boom'],
    opts: [
      {
        k: 'boom',
        n: '先佈攔油索',
        tip: '約 18 秒；圍住以後油就跑不掉',
        t: () => 18,
        say: '救生艇拉攔油索，先把出海口那一側圍起來。',
        run: '救生艇正在佈攔油索',
        end: '攔油索圍好了，開始吸油。',
      },
      {
        k: 'suck',
        n: '直接吸油',
        tip: '馬上開始；油會漂的時候，一邊吸一邊擴散',
        t: () => 4,
        say: '汲油器和吸油棉直接下水，從油最厚的地方開始。',
        run: '汲油器正在下水',
        end: '汲油器開始運轉。',
      },
    ],
    close(inc, k, cue) {
      if (k === 'suck' && cue) {
        repLose(1.2, '油污漂出港口，擴散到箱網', inc);
        pubAdd(-0.6, '油污漂到養殖區，漁民抗議');
      } else if (cue) repGain(0.8, '及早佈攔油索，油污沒有外漂', inc);
      else if (k === 'suck') repGain(0.5, '油污很快回收', inc);
    },
  },
};

/** 成案時決定線索 @param {Incident} inc */
function chSpawn(inc) {
  const D = CHOICE[inc.k];
  if (D) inc.pm.ch = { cue: rng() < D.p ? 1 : 0, m: '', w: 0, t: 0, ok: 0, on: 0 };
}
/** 首車到場：回報線索 @param {Incident} inc @param {Unit} u @returns {boolean} */
function chReveal(inc, u) {
  const F = inc.pm.ch;
  if (!F) return false;
  F.on = 1;
  const D = CHOICE[inc.k];
  radio(inc, u.cs, '到達現場。' + D.see[F.cue] + '請示' + D.title + '。');
  return true;
}
/** @param {Incident} inc @returns {ChOpt} */
const chOpt = (inc) => /** @type {ChOpt} */ (CHOICE[inc.k].opts.find((o) => o.k === inc.pm.ch.m));
/** @param {Incident} inc @param {string} k */
function chPick(inc, k) {
  const F = inc.pm.ch,
    D = CHOICE[inc.k];
  if (!F || !F.on || F.m || !D.opts.some((o) => o.k === k)) return;
  F.m = k;
  const o = chOpt(inc);
  F.t = o.t(inc);
  radio(inc, CC_CALLSIGN, o.say);
  if (D.go) D.go(inc, k);
  inc.left += F.t;
  inc.max = Math.max(inc.max, inc.left);
}
/** 每步：等決定、等選的做法完成；這段時間進度停在 hold @param {Incident} inc @param {number} dt */
function chStep(inc, dt) {
  const F = inc.pm.ch;
  if (!F || !F.on || F.ok) return;
  const D = CHOICE[inc.k];
  inc.work = Math.min(inc.work, inc.dur * D.hold);
  if (!F.m) {
    F.w += dt;
    if (F.w >= CH_WAIT) chPick(inc, D.best[F.cue]);
    return;
  }
  if (D.wait && D.wait(inc, F.m)) return;
  F.t -= dt;
  if (F.t > 0) return;
  F.ok = 1;
  const o = chOpt(inc);
  if (o.end) radio(inc, '現場', o.end);
}
/** 結案：看線索與做法合不合 @param {Incident} inc */
function chClose(inc) {
  const F = inc.pm.ch;
  if (F && F.m) CHOICE[inc.k].close(inc, F.m, F.cue);
}
/** 案件詳情的決定卡 @param {Incident} inc */
function chHTML(inc) {
  const F = inc.pm.ch;
  if (!F || !F.on) return '';
  const D = CHOICE[inc.k],
    o = F.m ? chOpt(inc) : null,
    s = !o
      ? D.see[F.cue] + Math.max(0, Math.ceil(CH_WAIT - F.w)) + ' 秒後由現場照標準作業決定。'
      : F.ok
        ? '已決定：' + o.n + '。'
        : D.wait && D.wait(inc, F.m)
          ? '已決定：' + o.n + '，等巡防艇到船邊（約 ' + Math.ceil(inc.cgaT || 0) + ' 秒）。'
          : o.run + '，約 ' + Math.ceil(Math.max(0, F.t)) + ' 秒。';
  return (
    '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(125,179,232,.5);background:rgba(14,26,38,.85)">' +
    '<div style="color:#bfdbfe;font-weight:700;font-size:12px">' +
    D.ic +
    ' ' +
    D.title +
    '</div><div class="sub" style="margin:3px 0 6px">' +
    s +
    '</div>' +
    (F.m
      ? ''
      : '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
        D.opts.map((q) => '<button data-chm="' + q.k + '" title="' + q.tip + '">' + q.n + '</button>').join('') +
        '</div>') +
    '</div>'
  );
}
