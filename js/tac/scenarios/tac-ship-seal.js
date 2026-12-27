// 船舶火警的封艙灌泡沫：機艙燒到人下不去時，關掉通風口與艙門，從艙口灌高發泡泡沫悶熄（CO₂ 故障或漁船沒有 CO₂ 時的退路）
// 封艙期間誰都不能下機艙；鋼板還是會把熱往上傳，上層照樣要佈線
'use strict';

const SHIP_SEAL = { t: 25, k: 0.011, ln: 0.2 }; // 封艙準備的秒數、每秒降多少火勢、泡沫留在船上的水（以一條水線為 1）

/** 機艙（水線下）的火勢總和 @param {any} B */
const tacShipLow = (B) => B.cells.reduce((s, x) => s + (x.f < B.bf && x.h > 0.04 ? x.h : 0), 0);
/** 現在能不能封艙；不行就回傳原因 @param {any} inc @param {any} B @returns {string} */
function tacShipSealWhy(inc, B) {
  const sh = B.ship,
    s = B.sys && B.sys.co2,
    inE = B.sq.filter((q) => tacIn(q) && q.f < B.bf && !q.down);
  if (sh.sunk) return '船已經沉了';
  if (tacShipLow(B) < 0.05) return '機艙已經沒有火，不用封艙';
  if (s && s.on) return '機艙已經放射 CO₂，等它窒熄就好';
  if (inE.length) return '機艙還有 ' + inE.map((q) => q.cs).join('、') + '，先撤出來才能封艙';
  if (B.cells.some((x) => x.f < B.bf && x.vic > 0 && x.rep)) return '機艙裡還有船員，不能封艙';
  if (!waterOK(inc)) return '還沒有供水，泡沫打不出來';
  return '';
}
/** 開始或取消封艙 @param {any} inc @param {any} B @param {number} [quiet] 自動編組 */
function tacShipSealTog(inc, B, quiet) {
  const sh = B.ship;
  if (sh.want && !quiet) {
    sh.want = 0;
    radio(inc, '現場', '取消封艙，機艙可以進入。');
    return true;
  }
  if (sh.seal) {
    sh.seal = null;
    radio(inc, '現場', '停止灌泡沫、打開艙門，機艙可以進入。');
    return true;
  }
  const w = tacShipSealWhy(inc, B);
  if (w) {
    if (!quiet) msg = w;
    return false;
  }
  sh.seal = { t: SHIP_SEAL.t, on: 0 };
  for (const n of B.L.N) if (n.ty === 'stair') for (const o of n.nb) B.cd.add(tacDK(B, 0, n.c, o));
  radio(inc, '現場', '機艙不下去了，關通風口和艙門，準備從艙口灌高發泡泡沫。');
  return true;
}
/** 封艙中：機艙缺氧、火勢慢慢下降 @param {any} inc @param {any} B @param {number} dt */
function tacShipSealStep(inc, B, dt) {
  tacShipSealAsk(inc, B);
  tacShipSealWait(inc, B);
  const s = B.ship.seal;
  if (!s) return;
  if (s.t > 0) {
    s.t -= dt;
    if (s.t > 0) return;
    s.on = 1;
    s.t0 = S.t;
    s.cap = B.cells.reduce((m, x) => (x.f < B.bf ? Math.max(m, x.h) : m), 0);
    radio(inc, '現場', '封艙完成，高發泡泡沫開始灌進機艙，人員不要開艙門。');
    tacEvt(inc, B, 'milestone', '機艙封艙灌泡沫');
  }
  if (!waterOK(inc)) return;
  s.cap = Math.max(0, s.cap - dt * SHIP_SEAL.k); // 泡沫蓋住的火不會再變大
  for (const x of B.cells) {
    if (x.f >= B.bf) continue;
    x.o2 = Math.min(x.o2, 12);
    if (x.vic > 0) x.vh -= dt * 0.008; // 沒發現有人就封艙
    if (x.h > 0) x.h = Math.min(x.h, s.cap);
  }
  if (B.cells.some((x) => x.f < B.bf && x.h > 0.04)) return;
  B.ship.seal = null;
  B.ship.sealed = 1;
  radio(inc, '現場', '機艙的火悶熄了。量過含氧和溫度再開艙，下去處理殘火。');
  tacEvt(inc, B, 'milestone', '機艙悶熄');
}
/** 親自指揮時：機艙燒大、CO₂ 又不能用，問要封艙還是繼續下去打 @param {any} inc @param {any} B */
function tacShipSealAsk(inc, B) {
  const s = B.sys && B.sys.co2;
  if (B.ship.seal || S.t - B.t0 < 45 || (s && !s.dead) || tacShipLow(B) < 3) return;
  if (B.cells.some((x) => x.f < B.bf && x.vic > 0 && x.rep)) return; // 知道下面有人：先救人，救出來再問
  const inE = B.sq.filter((q) => tacIn(q) && q.f < B.bf && !q.down && q.ty !== 'robot').length;
  tacDecide(
    inc,
    B,
    'shipseal',
    '機艙大半都在燒，怎麼打？',
    (s ? 'CO₂ 放射故障。' : '這艘船沒有 CO₂。') +
      (inE ? '機艙裡還有 ' + inE + ' 組。' : '') +
      (tacShipCount(B) ? '船員都有下落了。' : '還有船員找不到，可能在下面。'),
    [
      [
        '封艙灌泡沫',
        '人先撤出機艙，關艙門悶熄，約十幾分鐘',
        (/** @type {any} */ a, /** @type {any} */ b) => {
          for (const q of b.sq)
            if (tacIn(q) && q.f < b.bf && !q.down && q.ty !== 'robot') tacOrder(a, q, 'exit', -1, 0, 1);
          b.ship.want = S.t; // 等人都出來就開始
        },
      ],
      ['繼續派人下去', '可以找人，但換瓶輪替很吃人力，水也會留在船上'],
    ],
    tacShipCount(B) ? 0 : 1,
  );
}
/** 決定封艙後等機艙的人出來；拖太久就算了 @param {any} inc @param {any} B */
function tacShipSealWait(inc, B) {
  const sh = B.ship;
  if (!sh.want) return;
  if (sh.seal || S.t - sh.want > 60) sh.want = 0;
  else if (!tacShipSealWhy(inc, B)) {
    sh.want = 0;
    tacShipSealTog(inc, B, 1);
  }
}
/** 自動編組：機艙大半都在燒、人又下不去，才改成封艙 @param {any} inc @param {any} B */
function tacShipSealAI(inc, B) {
  const s = B.sys && B.sys.co2;
  if (B.ship.seal || S.t - B.t0 < 60 || (s && !s.dead) || tacShipLow(B) < 3 || !tacShipCount(B)) return;
  tacShipSealTog(inc, B, 1);
}
/** 機艙平面：高發泡泡沫由艙梯往外漫開，灌得越久蓋得越滿 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {number} vf @param {number} T */
function tacShipFoam(g, G, B, vf, T) {
  const s = B.ship.seal;
  if (vf >= B.bf || !s) return;
  const st = B.L.N.find((n) => n.ty === 'stair'),
    r0 = Math.max(6, Math.min(G.bw, G.bh) * 0.035),
    p = s.on ? Math.min(1, 0.25 + (S.t - s.t0) / 100) : 0,
    sr = G.r(st.c),
    x0 = sr[0] + sr[2] / 2,
    y0 = sr[1] + sr[3] / 2,
    R = Math.hypot(G.bw, G.bh) * p;
  g.save();
  g.beginPath();
  g.rect(G.bx, G.by, G.bw, G.bh);
  g.clip();
  if (p) {
    g.globalAlpha = 0.42;
    for (let i = 0; i * r0 * 1.5 < G.bw + r0; i++)
      for (let j = 0; j * r0 * 1.5 < G.bh + r0; j++) {
        const x = G.bx + i * r0 * 1.5 + (hsh(i, j) - 0.5) * r0,
          y = G.by + j * r0 * 1.5 + (hsh(j, i + 9) - 0.5) * r0;
        if (Math.hypot(x - x0, y - y0) > R) continue;
        g.fillStyle = hsh(i + 3, j) > 0.5 ? '#eef2f2' : '#dfe6e8';
        g.beginPath();
        g.arc(x, y, r0 * (0.95 + 0.12 * Math.sin(T * 1.2 + i * 1.7 + j)), 0, 7);
        g.fill();
      }
  }
  g.restore();
}
/** 側欄按鈕 @param {any} inc @param {any} B */
function tacShipSealHTML(inc, B) {
  const s = B.ship.seal,
    wait = !s && B.ship.want;
  if (!s && !wait && tacShipLow(B) < 0.05) return '';
  const w = s || wait ? '' : tacShipSealWhy(inc, B),
    pk = s && s.on ? Math.max(...B.cells.map((x) => (x.f < B.bf ? x.h : 0))) : 0;
  return (
    '<div class="row"><span class="sub">' +
    (s
      ? s.on
        ? '機艙灌泡沫中，約 ' + tacRF((pk - 0.04) / SHIP_SEAL.k) + '後悶熄'
        : '關通風口與艙門，' + tacRS(s.t)
      : wait
        ? '等機艙的人撤出來就封艙'
        : w || '機艙下不去時：封艙、灌高發泡泡沫悶熄') +
    '</span><button data-tshseal="1"' +
    (w ? ' disabled' : '') +
    ' title="關掉通風口與艙門，從艙口灌高發泡泡沫。期間誰都不能下機艙，上層仍會被鋼板傳熱">' +
    (s || wait ? '停止封艙' : '機艙封艙灌泡沫') +
    '</button></div>'
  );
}
