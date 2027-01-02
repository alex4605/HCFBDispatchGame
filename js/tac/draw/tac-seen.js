// 打開戰術畫面（或切換分區）時已經在現場的車與人：直接畫在定位，不重播駛入與下車。只給畫面用，不寫進存檔
'use strict';

/** 車輛的到場記錄：離場再回來、換分區之後就不同，會重新駛入 @param {any} u */
const tacHereKey = (u) => u.at + '|' + (u.tsecT || 0);

/** 記下此刻在場的車、小組、警車與巡防艇；TAC.B 換了就要重新呼叫 @param {any} inc */
function tacHereMark(inc) {
  const B = TAC.B,
    M = (TAC.here = new Map());
  TAC.ani = new WeakMap();
  TAC.vis = {}; // 人直接站在目前的位置，不從上次看到的地方走過來
  if (!inc || !B) return;
  for (const q of B.sq) M.set(q.u, 0);
  // 在外圍等整梯報到的還沒進來，報到時才駛入
  for (const u of onScene(inc))
    if (u.st === 'work' && !tacWaveOut(B, u)) M.set(u.id, tacHereKey(u));
    else M.delete(u.id);
  if (inc.pol >= POL_ST.here) M.set('pol', 0);
  for (const v of (B.psych && B.psych.vehs) || []) M.set(v, 0);
  const R = B.rtf,
    lad = R && R.hz && R.hz.lad && R.hz.lad.veh;
  for (const p of R ? [...(R.pol || []), ...(lad ? [lad] : [])] : []) {
    M.set(p, 0);
    p.pkx = undefined; // 上次看到的車位可能已經換了
  }
  const cg = tacSea(B) && tacSea(B).cg;
  if (cg && cg.here) M.set(cg, 0);
}

/** 打開畫面時就在場：k 是小組代號、車輛物件（警車、巡防艇）或 'pol'（交管警力） @param {any} k */
const tacHere = (k) => !!TAC.here && TAC.here.has(k);
/** 打開畫面時這輛車就停在這裡，之後沒有離開過 @param {any} u */
const tacHereU = (u) => !!u && !!TAC.here && TAC.here.get(u.id) === tacHereKey(u);
/** 畫面上平滑移動用的暫存：每次打開都重新開始，不從上次看到的位置滑過來 @returns {WeakMap<object, any>} */
const tacAni = () => (TAC.ani ||= new WeakMap());
