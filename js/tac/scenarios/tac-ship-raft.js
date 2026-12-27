// 船舶火警的隔壁船：漁港裡漁船常並排綁著，外海側那一艘會被烤到起火
// 解纜拖開要靠海巡巡防艇或消防救生艇；巡防艇拖船的時候不能射水，先拖船還是先冷卻要自己選
'use strict';

const SHIP_TOW = { cg: { n: '巡防艇', t: 20 }, boat: { n: '救生艇', t: 38 } };

/** 外海側的火有多大（機艙隔著水線，影響小） @param {any} B */
const tacShipSeaHot = (B) =>
  B.cells.reduce((s, x) => s + (B.L.N[x.c].edge.includes(B.ship.sea) ? Math.max(0, x.h - 0.1) : 0) * (x.f < B.bf ? 0.25 : 1), 0); // prettier-ignore
/** 還綁在旁邊 @param {any} B */
const tacShipRaftOn = (B) => !!B.ship.nb && !B.ship.nb.gone && !B.ship.sunk;
/** 現場能拖船的消防救生艇 @param {any} B */
const tacShipTowBoat = (B) => B.sq.find((q) => q.ty === 'boat' && !q.down && !q.gone && !q.carry);
/** 解纜拖開 @param {any} inc @param {any} B @param {string} k cg 巡防艇、boat 救生艇 @param {number} [quiet] */
function tacShipTow(inc, B, k, quiet) {
  const sh = B.ship,
    nb = sh.nb,
    q = k === 'boat' ? tacShipTowBoat(B) : null;
  if (!tacShipRaftOn(B) || nb.by) return false;
  if (k === 'cg' ? !sh.cg.here : !q) {
    if (!quiet) msg = k === 'cg' ? '海巡巡防艇還沒到' : '現場沒有救生艇';
    return false;
  }
  if (k === 'boat' ? sh.tug && sh.tug.by === 'boat' : tacSeaTow(sh)) return false; // 同一艘船還在拖別的
  nb.by = k;
  nb.t = nb.t0 = SHIP_TOW[/** @type {'cg' | 'boat'} */ (k)].t * (k === 'cg' ? syncMult('cga') : 1);
  if (k === 'cg') {
    sh.cg.m = 'hold';
    sh.cg.jet = 0;
    sh.cg.ask = 0;
  }
  radio(
    inc,
    k === 'cg' ? '海巡' : q.cs,
    '收到，解開隔壁船的纜繩，拖到外面去。' + (k === 'cg' ? '拖的時候不能射水。' : ''),
  );
  return true;
}
/** 每幀：烤熱、起火、拖開 @param {any} inc @param {any} B @param {number} dt */
function tacShipRaft(inc, B, dt) {
  if (!tacShipRaftOn(B)) return;
  const sh = B.ship,
    nb = sh.nb;
  if (nb.by) {
    nb.t -= dt;
    if (nb.t <= 0) {
      nb.gone = 1;
      nb.goneT = S.t;
      radio(
        inc,
        nb.by === 'cg' ? '海巡' : '救生艇',
        nb.burn ? '船拖到外面了，我們在外海把它的火打掉。' : '隔壁船拖開了，沒有燒到。',
      );
      tacEvt(inc, B, 'milestone', '隔壁船拖開' + (nb.burn ? '（已經燒到）' : ''));
      return;
    }
  }
  const m = sh.cg.here && sh.cg.jet > 0.3 ? sh.cg.m : 'hold',
    hot = tacShipSeaHot(B);
  if (!nb.burn) {
    nb.h = Math.max(0, nb.h + dt * (hot * 0.02 * (m === 'cool' ? 0.3 : m === 'fire' ? 0.45 : 1) - 0.0012));
    if (nb.h > 0.35 && !nb.say) {
      nb.say = 1;
      radio(inc, '船長', '旁邊那艘的船殼都燙了，快把它拖開，不然會一起燒！');
      tacEvt(inc, B, 'warn', '隔壁船船殼發燙');
    }
    if (nb.h >= 1) {
      nb.burn = 0.15;
      radio(inc, '安全官', '隔壁漁船也燒起來了！');
      tacEvt(inc, B, 'danger', '火延燒到隔壁漁船', 1);
    }
    return;
  }
  // 兩艘一起燒，熱也會烤回來
  nb.burn = Math.min(1, nb.burn + dt * (m === 'hold' ? 0.006 : 0.002));
  for (const n of B.L.N)
    if (n.ty === 'room' && n.edge.includes(sh.sea)) {
      const x = tacCel(B, B.bf, n.c);
      if (x.fu > 0 && x.k !== 'deck') x.h = Math.min(1, x.h + dt * 0.003 * nb.burn);
    }
}
/** 自動編組：外海側有火就先拖，海巡沒空就用救生艇 @param {any} inc @param {any} B */
function tacShipRaftAI(inc, B) {
  const nb = B.ship.nb;
  if (!tacShipRaftOn(B) || nb.by || (nb.h < 0.3 && !nb.burn)) return;
  if (B.ship.cg.pk || !tacShipTow(inc, B, 'cg', 1)) tacShipTow(inc, B, 'boat', 1);
}
/** 側欄 @param {any} B */
function tacShipRaftHTML(B) {
  const nb = B.ship.nb;
  if (!tacShipRaftOn(B)) return '';
  const st = nb.burn
    ? '<b style="color:var(--red)">燒起來了</b>'
    : nb.h > 0.35
      ? '<b style="color:var(--amb)">船殼發燙</b>'
      : '還沒受影響';
  let h = '<div class="row"><span>綁在旁邊的漁船</span><span>' + st + '</span></div>';
  if (nb.by)
    return h + '<div class="sub">' + SHIP_TOW[/** @type {'cg' | 'boat'} */ (nb.by)].n + '拖離中，約 ' + tacRS(nb.t) + '</div>'; // prettier-ignore
  h += '<div class="tords">';
  if (B.ship.cg.here)
    h += '<button data-tshtow="cg" title="約 ' + tacRF(SHIP_TOW.cg.t) + '，拖的時候巡防艇不能射水">請海巡拖開</button>';
  if (tacShipTowBoat(B))
    h += '<button data-tshtow="boat" title="馬力小，約 ' + tacRF(SHIP_TOW.boat.t) + '">派救生艇拖開</button>';
  return h + '</div>';
}
/** 幕僚建議 @param {any} B @param {(p: number, s: string) => void} add */
function tacShipRaftHint(B, add) {
  const nb = B.ship.nb;
  if (!tacShipRaftOn(B) || nb.by) return;
  if (nb.burn) add(0, '隔壁漁船燒起來了：請海巡或救生艇馬上拖開，不然兩艘互相烤。');
  else if (nb.h > 0.2) add(1, '綁在旁邊的漁船正在被烤熱：先拖開，或請海巡冷卻船殼爭取時間（拖船時巡防艇不能射水）。');
}
/** 畫在外海側、貼著船殼；拖離時往外滑開 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {number} T */
function tacShipRaftDraw(g, G, B, T) {
  const nb = B.ship.nb;
  if (!nb || (nb.gone && S.t - nb.goneT > 12) || (B.ship.sunk && !nb.gone)) return;
  const P = tacShipPose(G, B),
    v = TAC_SDV[B.ship.sea],
    L = P.L * 0.5,
    W = Math.min(P.W * 0.2, 46),
    out = nb.gone ? 1 + (S.t - nb.goneT) / 4 : nb.by ? Math.max(0, 1 - nb.t / nb.t0) : 0,
    d = P.W / 2 + W * 0.62 + out * W * 1.6,
    al = nb.gone ? Math.max(0, 1 - (S.t - nb.goneT) / 12) : 1;
  g.save();
  g.globalAlpha = al;
  g.translate(P.cx + v[0] * d, P.cy + v[1] * d + Math.sin(T * 1.1) * 1.2);
  g.rotate(v[0] ? Math.PI / 2 : 0);
  g.translate(L * 0.42 + (out > 0 ? out * L * 0.3 : 0), 0);
  g.fillStyle = '#3f6b73';
  g.beginPath();
  g.moveTo(-L / 2, -W / 2);
  g.lineTo(L * 0.28, -W / 2);
  g.quadraticCurveTo(L * 0.45, -W * 0.34, L / 2, 0);
  g.quadraticCurveTo(L * 0.45, W * 0.34, L * 0.28, W / 2);
  g.lineTo(-L / 2, W / 2);
  g.closePath();
  g.fill();
  g.strokeStyle = nb.h > 0.35 ? '#e8743a' : '#d8d2c0';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#8a7a5c';
  g.fillRect(-L * 0.44, -W * 0.36, L * 0.66, W * 0.72);
  g.fillStyle = '#e6e2d6';
  g.fillRect(-L * 0.3, -W * 0.3, L * 0.2, W * 0.6);
  g.fillStyle = '#2b4450';
  g.fillRect(-L * 0.12, -W * 0.24, L * 0.025, W * 0.48);
  if (nb.burn)
    for (let i = 0; i < 6; i++) {
      const r = W * (0.18 + nb.burn * 0.3) * (0.8 + 0.3 * Math.sin(T * 7 + i * 2));
      g.fillStyle = i % 2 ? 'rgba(255,170,60,.7)' : 'rgba(255,96,32,.6)';
      g.beginPath();
      g.arc(-L * 0.35 + i * L * 0.12, Math.sin(i * 2.1) * W * 0.18, r, 0, 7);
      g.fill();
    }
  g.restore();
  if (nb.gone) return;
  const lb = '隔壁漁船' + (nb.by ? '　拖離中' : nb.burn ? '　起火' : nb.h > 0.35 ? '　發燙' : '');
  g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(lb).width + 10,
    x = P.cx + v[0] * (d + (v[0] ? w / 2 + W * 0.6 : 0)) + (v[1] ? L * 0.42 : 0),
    y = P.cy + v[1] * (d + W) + (v[0] ? L * 0.42 : 0);
  g.fillStyle = 'rgba(8,20,30,.82)';
  scRR(g, x - w / 2, y - 8, w, 16, 4);
  g.fill();
  g.fillStyle = nb.burn ? '#ff9a7a' : nb.h > 0.35 ? '#ffd0a0' : '#cfe0e6';
  g.fillText(lb, x, y);
}
