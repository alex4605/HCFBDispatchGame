// 港區事故與機坪碰撞「要先處理的事」：按一次、等幾秒、做完才能接著救人；沒有人指揮時由標準作業自己做
// 狀態 B.pact[代號] = { st: 0 還沒、1 進行中、2 完成, t }；按鈕是 data-tpact，說明見 docs/DEVELOPMENT.md
'use strict';

/**
 * n 按鈕、a 為什麼要做（下一步的開頭）、tip 提示、t 秒數、who/say 開始時的無線電、end 完成時、ev 事件、lock 完成前不能做的指令與原因、opt 不做也能結案、need 什麼時候才要做（省略就是一開始就要）、fx 完成時的效果
 * @type {Record<string, Record<string, { n: string, a: string, tip: string, t: number, say: string, who: string, end: string, ev: string, lock?: [RegExp, string], opt?: number, need?: (B: any) => boolean, fx?: (inc: any, B: any) => void }>>}
 */
const TAC_PACT = {
  aprhit: {
    chock: {
      n: '拖車熄火放輪擋',
      a: '拖車還在發動，隨時會再往前擠',
      tip: '約 5 秒；做完才能穩定車輛、破壞救援',
      t: 5,
      say: '拖車熄火、拔鑰匙、放輪擋，輸送帶車也一起斷電。',
      who: '地勤',
      end: '拖車熄火了，前後輪都放了輪擋。',
      ev: '車輛熄火固定',
      lock: [/^(stab|extr)$/, '拖車還沒熄火，先放輪擋，不然一碰就會再往前擠'],
    },
    jet: {
      n: '停止附近推機',
      a: '旁邊的班機還準備推出，發動機的氣流會把人吹倒',
      tip: '約 4 秒；拖太久會有人被氣流吹倒',
      t: 4,
      say: '請塔台停止鄰近機位的推機和發動機啟動。',
      who: '塔台',
      end: '鄰近機位都停止推機，發動機關車。',
      ev: '停止附近推機',
    },
  },
  carsea: {
    shout: {
      n: '喊話開窗爬出來',
      a: '車子還浮著',
      tip: '約 7 秒；人先爬到車頂抓住浮具，車沉了也不會被帶下去',
      t: 7,
      say: '用擴音器跟車上的人說：解開安全帶、搖下車窗，從窗戶爬到車頂，抓住我們丟的救生圈！',
      who: '現場',
      end: '人從窗戶爬出來了，抓著救生圈浮在車旁邊，可以拋繩拉回來！',
      ev: '車內人員自行脫出',
      opt: 1,
      fx: (_inc, B) => {
        const x = tacCel(B, 0, B.qcar.c);
        if (B.qcar.sunk || !x.vic) return;
        B.qcar.out = 1;
        x.buoy = 1;
      },
    },
  },
  holdgas: {
    cover: {
      n: '開另一個艙蓋',
      a: '只有一個艙口，風送不進去',
      tip: '約 10 秒；兩邊都開，送風時空氣會對流，貨艙乾淨得比較快',
      t: 10,
      say: '請船員把另一個艙蓋也打開，讓貨艙的空氣對流。',
      who: '船員',
      end: '另一個艙蓋開了，感覺得到風在流動。',
      ev: '艙蓋全開',
    },
  },
  dgbox: {
    list: {
      n: '請櫃場查艙單',
      a: '還不知道漏的是什麼',
      tip: '約 14 秒；查到品名就知道要穿哪一級防護衣，不用派人進去辨識',
      t: 14,
      say: '請櫃場用櫃號查艙單和危險品申報，馬上回報品名。',
      who: '櫃場',
      end: '',
      ev: '艙單查到品名',
      fx: (inc, B) => {
        B.chemK = 1;
        radio(inc, '櫃場', '查到了，艙單上寫的是' + B.chem.n + '，安全資料表馬上傳給你們。');
      },
    },
  },
  cranehit: {
    tug: {
      n: '拖船頂住貨輪',
      a: '貨輪還在晃，會再推到橋式機',
      tip: '約 12 秒；做完才能架支撐，拖太久貨櫃會再滑一次',
      t: 12,
      say: '請港務公司調兩艘拖船，把貨輪頂離橋式機、穩住船身。',
      who: '港務公司',
      end: '兩艘拖船頂住了，貨輪不再晃動。',
      ev: '貨輪穩定',
      lock: [/^(shore|extr)$/, '貨輪還在晃，貨櫃隨時會再滑，先請拖船把船頂住'],
    },
    lockc: {
      n: '橋式機斷電鎖軌',
      a: '橋式機還有電，吊著的貨櫃可能再掉',
      tip: '約 6 秒；做完才能破壞救援',
      t: 6,
      say: '橋式機切斷電源，門腳上夾軌器，吊具不要再動。',
      who: '櫃場',
      end: '橋式機斷電，夾軌器鎖好了。',
      ev: '橋式機鎖定',
      lock: [/^(shore|extr)$/, '橋式機還沒斷電鎖軌，吊具可能會再動'],
    },
  },
  ferryhit: {
    stay: {
      n: '廣播留在座位',
      a: '旅客擠著要下船，會再有人跌倒',
      tip: '約 4 秒；拖太久會有人被推倒',
      t: 4,
      say: '請船長廣播：沒有受傷的旅客先坐好，聽船員引導再下船。',
      who: '船長',
      end: '大家都坐下來了，走道讓出來給救護員。',
      ev: '旅客留在座位',
    },
    gang: {
      n: '繫船放跳板',
      a: '船跟碼頭中間有縫，人上不去',
      tip: '約 8 秒；做完才能上船救人',
      t: 8,
      say: '請站務人員把纜繩收緊，跳板重新放平、兩邊拉扶手繩。',
      who: '站務',
      end: '船繫牢了，跳板放好了，可以上船。',
      ev: '跳板架設完成',
    },
  },
};
/** @param {string} k @returns {Record<string, { st: number, t: number }>} */
const tacPactNew = (k) => Object.fromEntries(Object.keys(TAC_PACT[k] || {}).map((a) => [a, { st: 0, t: 0 }]));
/** @param {any} inc @param {any} B @param {string} k */
function tacPactDo(inc, B, k) {
  const P = B.pact && B.pact[k];
  if (!P || P.st) return;
  P.st = 1;
  radio(inc, '指揮官', TAC_PACT[B.k][k].say);
}
/** 完成前不能做的指令 @param {any} B @param {string} k @returns {string | null} */
function tacPactCan(B, k) {
  for (const a in B.pact) {
    const L = TAC_PACT[B.k][a].lock;
    if (L && B.pact[a].st < 2 && L[0].test(k)) return L[1];
  }
  return null;
}
/** @param {any} B */
const tacPactDone = (B) => Object.keys(B.pact).every((a) => B.pact[a].st === 2 || TAC_PACT[B.k][a].opt);
/** @param {any} inc @param {any} B @param {number} dt */
function tacPactStep(inc, B, dt) {
  B.pactW = (B.pactW || 0) + dt;
  let i = 0;
  for (const a in B.pact) {
    const P = B.pact[a],
      D = TAC_PACT[B.k][a];
    if (D.need && !D.need(B) && !P.st) continue;
    if (airSop(B) && B.pactW > 4 + 3 * i++) tacPactDo(inc, B, a);
    if (P.st !== 1 || (P.t += dt) < D.t) continue;
    P.st = 2;
    if (D.end) radio(inc, D.who, D.end);
    tacEvt(inc, B, 'milestone', D.ev);
    if (D.fx) D.fx(inc, B);
  }
  tacPactLate(inc, B);
  if (B.L.var === 'hold' && B.pact.cover.st === 2 && B.ppv)
    for (const x of B.cells) if (B.L.N[x.c].pipe) x.cz = Math.max(0, (x.cz || 0) - dt * 0.03);
}
/** 拖太久的後果，只發生一次 @param {any} inc @param {any} B */
function tacPactLate(inc, B) {
  if (B.pactL || B.pactW < 40) return;
  const J = B.pact.jet,
    G = B.pact.tug;
  if (J && J.st < 2) {
    B.pactL = 1;
    B.vtot++;
    tacPatient(inc, B, 0.85, '鄰近機位');
    radio(inc, '安全官', '隔壁的班機推出時發動機氣流把一名地勤吹倒！馬上請塔台停止推機！');
    tacEvt(inc, B, 'danger', '發動機氣流傷人', 1);
  } else if (G && G.st < 2) {
    B.pactL = 1;
    for (const x of B.cells) if (x.pin > 0) x.vh = Math.max(0.12, x.vh - 0.15);
    radio(inc, '安全官', '貨輪又推了一下，貨櫃往下滑！被壓住的人喊得更大聲了，快請拖船頂住！');
    tacEvt(inc, B, 'danger', '貨櫃再次滑動', 1, [0, B.oc]);
  }
}
/** 還沒做完的第一件事 @param {any} B @returns {TacHow | null} */
function tacPactHow(B) {
  if (!B.pact) return null;
  const at = { f: 0, c: B.oc };
  for (const a in B.pact) {
    const P = B.pact[a],
      D = TAC_PACT[B.k][a];
    if (P.st === 0 && (!D.need || D.need(B))) return { how: D.a + '：到「結構與設施」按「' + D.n + '」', ...at };
  }
  return null;
}
/** 結案清單 @param {any} B @returns {any[]} */
function tacPactItems(B) {
  if (!B.pact) return [];
  return Object.keys(B.pact)
    .filter((a) => !TAC_PACT[B.k][a].opt)
    .map((a) => {
      const D = TAC_PACT[B.k][a],
        st = B.pact[a].st;
      return {
        ok: st === 2,
        tx: st === 2 ? D.ev : D.n + (st ? '中' : '還沒做'),
        how: st ? D.n + '，再等幾秒' : D.a + '：到「結構與設施」按「' + D.n + '」',
        f: 0,
        c: B.oc,
      };
    });
}
/** 側欄「結構與設施」 @param {any} B */
function tacPactHTML(B) {
  if (!B.pact) return '';
  let h = '';
  if (B.qcar)
    h += airRow(
      '車輛',
      B.qcar.sunk
        ? '已經沉沒'
        : '<b style="color:var(--amb)">還浮著，約 ' + Math.ceil(Math.max(0, B.qcar.t - B.qcar.w)) + ' 秒會沉</b>',
    );
  for (const a in B.pact) {
    const P = B.pact[a],
      D = TAC_PACT[B.k][a];
    if (B.qcar && B.qcar.sunk) continue;
    h += airRow(
      D.ev,
      P.st === 2
        ? '<b style="color:var(--grn)">完成</b>'
        : P.st
          ? '進行中，約 ' + Math.ceil(Math.max(0, D.t - P.t)) + ' 秒'
          : ' <button data-tpact="' + a + '" title="' + tacRStr(D.tip) + '">' + D.n + '</button>',
    );
  }
  return h;
}
