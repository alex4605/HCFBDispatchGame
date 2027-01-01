// 船舶火警旁邊的船：側欄、幕僚建議、結案項目與畫面（狀態與拖船見 tac-ship-raft.js，碼頭消防車冷卻見 tac-ship-cool.js）
'use strict';

/** 側欄：每一艘的狀態與可以怎麼處理 @param {any} B */
function tacShipRaftHTML(B) {
  const sh = B.ship,
    L = tacShipNbOn(B),
    b = tacShipSkBtn;
  if (!L.length || sh.sunk) return '';
  const raft = L[0].k === 'raft',
    c = (/** @type {string} */ s, /** @type {string} */ t) => '<b style="color:var(--' + s + ')">' + t + '</b>',
    lit = tacShipLit(B);
  let h =
    '<div class="row"><span>' +
    (raft ? '併靠在外側的漁船' : '前後船席的船') +
    ' <span class="sub">' +
    L.length +
    ' 艘</span></span>' +
    (sh.own
      ? '<span class="sub">' + (sh.own.t > 0 ? (raft ? '船主' : '船員') + '趕來中，' + tacRS(sh.own.t) : raft ? '船主到了' : '船員自己在射水') + '</span>'
      : b('own', raft ? '聯絡船主' : '通知船員自保', raft ? '約 ' + tacRF(SHIP_NB.call) + '到，從最外面那艘開始一艘一艘開走；起火或太燙的不敢上去' : '貨輪主機來不及發動，船員先拉水帶冷卻自己的船')) +
    '</div>'; // prettier-ignore
  for (const n of L) {
    const cq = tacShipCoolQ(B).filter((q) => q.hull === n.i),
      wet = cq.length || (sh.cg.tgt === n.i && sh.cg.m === 'cool');
    h +=
      '<div class="row"><span>' +
      tacShipNbNm(B, n) +
      '</span><span>' +
      (n.burn ? c('red', '燒起來了') : n.h > 0.35 ? c('amb', '船殼發燙') : n.h > 0.1 ? '開始變熱' : '還沒受影響') +
      (wet ? ' <span class="sub">冷卻中</span>' : '') +
      '</span></div>';
    if (n.by) {
      h += '<div class="sub">' + SHIP_TOW[/** @type {'cg' | 'boat' | 'own'} */ (n.by)].n + (n.by === 'own' ? '發動引擎開走' : '拖離中') + '，約 ' + tacRS(n.t) + '</div>'; // prettier-ignore
      continue;
    }
    h += '<div class="tords">';
    for (const k of ['cg', 'boat']) {
      if (k === 'cg' ? !sh.cg.here : !raft || !tacShipTowBoat(B)) continue;
      const w = tacShipTowWhy(B, k, n);
      h +=
        '<button data-tshtow="' + k + ':' + n.i + '"' + (w ? ' disabled' : '') + ' title="' +
        (w || (k === 'cg' ? '拖的時候巡防艇不能射水' : '馬力小，比較久') + '；一次只能拖一艘') +
        '">' + (k === 'cg' ? '請海巡拖開' : '派救生艇拖開') + '</button>'; // prettier-ignore
    }
    if (lit || n.burn) h += tacShipCoolBtns(B, n.i, cq.length);
    if (sh.cg.here && lit)
      h += b('cgcool:' + n.i, '巡防艇冷卻', '水砲轉過來，起火船的船殼就沒有海上的水', tacSeaTow(sh) ? '巡防艇正在拖船' : '', sh.cg.tgt === n.i); // prettier-ignore
    h += '</div>';
  }
  return h;
}
/** 幕僚建議 @param {any} B @param {(p: number, s: string) => void} add */
function tacShipRaftHint(B, add) {
  const L = tacShipNbSort(tacShipNbOn(B).filter((n) => !n.by)),
    n = L[0];
  if (!n || B.ship.sunk) return;
  const nm = tacShipNbNm(B, n),
    wet = tacShipNbCool(B, n) > 0.3;
  if (n.burn)
    add(0, nm + '燒起來了：' + (wet ? '繼續射水，' : '馬上派消防車或巡防艇射水，') + '再請船拖開，不然互相烤。');
  else if (n.h > 0.2 && !wet) add(1, nm + '正在被烤熱：先拖開，或派消防車從碼頭冷卻爭取時間（巡防艇拖船時不能射水）。');
  if (!B.ship.own && tacShipLit(B))
    add(2, n.k === 'raft' ? '旁邊的漁船沒有人：聯絡船主回來開走，要一段時間，越早打越好。' : '通知前後船席的船員，先在甲板上射水自保。'); // prettier-ignore
}
/** 結案前還差的事：旁邊的船還在燒 @param {any} B @returns {any[]} */
function tacShipNbItems(B) {
  const n = B.ship && tacShipNbOn(B).filter((/** @type {any} */ x) => x.burn > 0).length;
  return n
    ? [{ ok: false, tx: '旁邊的船還在燒 ' + n + ' 艘', how: '現場的水正在轉過去打旁邊的船，等火滅了再結案' }]
    : [];
}

/** 鄰船畫在哪裡：中心、方向、長寬、往外滑多少、透明度 @param {any} G @param {any} B @param {any} n */
function tacShipNbAt(G, B, n) {
  const sh = B.ship,
    out = n.gone ? 1 + (S.t - n.goneT) / 4 : n.by && n.by !== 'own' ? Math.max(0, 1 - n.t / n.t0) : 0,
    al = n.gone ? Math.max(0, 1 - (S.t - n.goneT) / 12) : 1;
  if (n.k === 'raft') {
    const P = tacShipPose(G, B),
      v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (sh.sea)],
      many = tacShipNbs(sh).filter((x) => x.k === 'raft').length > 1,
      L = P.L * 0.5,
      W = many ? Math.min(P.W * 0.15, 34) : Math.min(P.W * 0.2, 46),
      go = n.side || n.by === 'own' ? 0 : out, // 中間那艘和自己開走的從旁邊出去，最外面的直接往外拖
      d = P.W / 2 + W * 0.62 + (n.p || 0) * W * 1.12 + go * W * 1.6,
      u = L * 0.42 + out * L * (go ? 0.3 : 1.1);
    return { x: P.cx + v[0] * d + (v[0] ? 0 : u), y: P.cy + v[1] * d + (v[0] ? u : 0), a: v[0] ? Math.PI / 2 : 0, dir: 0, L, W, al }; // prettier-ignore
  }
  const P = tacShipPose(tacQuayG(G), B),
    q = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (sh.quay)],
    k = G.mob ? 0.6 : 1,
    L = P.L * 0.8,
    W = P.W * 0.8,
    dir = P.a + (n.k === 'bow' ? 0 : Math.PI),
    // 讓出船頭與船艉的長度
    d = P.L / 2 + (n.k === 'bow' ? 78 : 88) * k + L / 2,
    s = (P.W - W) / 2 - out * W * 0.9;
  return { x: P.cx + Math.cos(dir) * d + q[0] * s, y: P.cy + Math.sin(dir) * d + q[1] * s, a: P.a, dir, L, W, al };
}
/** 併靠漁船最外緣離起火船船殼多遠；巡防艇要停在更外面 @param {any} G @param {any} B */
function tacShipRaftEdge(G, B) {
  if (!B.ship) return 0;
  const L = tacShipRafts(B);
  if (!L.length) return 0;
  const w = tacShipNbAt(G, B, L[0]).W;
  return w * 1.2 + (L.length - 1) * w * 1.12;
}
/** 畫旁邊的船 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {number} T */
function tacShipRaftDraw(g, G, B, T) {
  for (const n of tacShipNbs(B.ship)) {
    if ((n.gone && S.t - n.goneT > 12) || (B.ship.sunk && !n.gone && n.k === 'raft')) continue;
    const P = tacShipNbAt(G, B, n);
    g.save();
    g.globalAlpha = P.al;
    g.translate(P.x, P.y + Math.sin(T * 1.1 + n.i) * 1.2);
    g.rotate(P.a);
    if (n.k === 'raft') tacShipRaftHull(g, P.L, P.W, n);
    else tacShipBerthHull(g, P.L, P.W, n, G.mob ? 0.6 : 1);
    if (n.burn) {
      // 火從靠近起火船的那一端開始燒
      const e = n.k === 'raft' ? 0 : (n.k === 'bow' ? -1 : 1) * P.L * 0.3,
        w = Math.min(P.W, 60);
      for (let i = 0; i < 6; i++) {
        const r = w * (0.18 + n.burn * 0.3) * (0.8 + 0.3 * Math.sin(T * 7 + i * 2));
        g.fillStyle = i % 2 ? 'rgba(255,170,60,.7)' : 'rgba(255,96,32,.6)';
        g.beginPath();
        g.arc(e + (i - 2.5) * Math.min(P.L * 0.12, 26), Math.sin(i * 2.1) * P.W * 0.18, r, 0, 7);
        g.fill();
      }
    }
    g.restore();
  }
  for (const n of tacShipNbs(B.ship)) if (!n.gone && !B.ship.sunk) tacShipNbLabel(g, B, n, tacShipNbAt(G, B, n));
}
/** 並排的漁船 @param {CanvasRenderingContext2D} g @param {number} L @param {number} W @param {any} n */
function tacShipRaftHull(g, L, W, n) {
  g.fillStyle = ['#3f6b73', '#5a5f86', '#6b5a4a'][n.i % 3];
  g.beginPath();
  g.moveTo(-L / 2, -W / 2);
  g.lineTo(L * 0.28, -W / 2);
  g.quadraticCurveTo(L * 0.45, -W * 0.34, L / 2, 0);
  g.quadraticCurveTo(L * 0.45, W * 0.34, L * 0.28, W / 2);
  g.lineTo(-L / 2, W / 2);
  g.closePath();
  g.fill();
  g.strokeStyle = n.h > 0.35 ? '#e8743a' : '#d8d2c0';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#8a7a5c';
  g.fillRect(-L * 0.44, -W * 0.36, L * 0.66, W * 0.72);
  g.fillStyle = '#e6e2d6';
  g.fillRect(-L * 0.3, -W * 0.3, L * 0.2, W * 0.6);
  g.fillStyle = '#2b4450';
  g.fillRect(-L * 0.12, -W * 0.24, L * 0.025, W * 0.48);
}
/** 前後船席的貨輪：船殼、貨艙蓋與船艉的住艙 @param {CanvasRenderingContext2D} g @param {number} L @param {number} W @param {any} n @param {number} k */
function tacShipBerthHull(g, L, W, n, k) {
  const b = 40 * k,
    s = 16 * k,
    x0 = -L / 2,
    l = L - b;
  g.translate(-b / 2, 0);
  tacShipPath(g, l, W, b, s, 5);
  g.fillStyle = n.h > 0.35 ? '#b5562c' : '#2f4f6b';
  g.fill();
  tacShipPath(g, l, W, b, s, 0);
  g.fillStyle = '#5a5f5a';
  g.fill();
  g.fillStyle = '#7d857f';
  g.strokeStyle = '#3c423e';
  g.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    g.fillRect(x0 + b / 2 + l * (0.34 + i * 0.21), -W * 0.3, l * 0.17, W * 0.6);
    g.strokeRect(x0 + b / 2 + l * (0.34 + i * 0.21), -W * 0.3, l * 0.17, W * 0.6);
  }
  g.fillStyle = '#e3e0d6';
  g.fillRect(x0 + b / 2 + l * 0.06, -W * 0.36, l * 0.2, W * 0.72);
  g.fillStyle = '#2b4450';
  g.fillRect(x0 + b / 2 + l * 0.23, -W * 0.3, l * 0.02, W * 0.6);
  g.translate(b / 2, 0);
}
/** 名稱與狀態 @param {CanvasRenderingContext2D} g @param {any} B @param {any} n @param {any} P */
function tacShipNbLabel(g, B, n, P) {
  const many = tacShipNbs(B.ship).filter((x) => x.k === 'raft').length > 1,
    lb =
      (n.k !== 'raft' ? tacShipNbNm(B, n) : many ? '漁船 ' + (n.i + 1) : '隔壁漁船') +
      (n.by === 'own' ? '　要開走了' : n.by ? '　拖離中' : n.burn ? '　起火' : n.h > 0.35 ? '　發燙' : '');
  g.font = '600 ' + 10 * tacCardK() + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(lb).width + 10,
    e = n.k === 'raft' ? P.L * (0.3 - 0.13 * n.i) : P.L * 0.3, // 前後船席的標籤放在靠近起火船的那一端
    ra = n.k === 'raft' ? P.a : P.dir,
    v = tacVr(),
    // 前後船席的船多半在畫面外：標籤留在畫面邊緣，才看得到有沒有燒起來
    keep = (/** @type {number} */ p, /** @type {number} */ a, /** @type {number} */ b) =>
      n.k === 'raft' || b < a ? p : Math.max(a, Math.min(b, p)),
    x = keep(P.x - Math.cos(ra) * e, v.x + w / 2 + 6, v.x + v.w - w / 2 - 6),
    y = keep(P.y - Math.sin(ra) * e, v.y + 44, v.y + v.h - 16);
  g.fillStyle = 'rgba(8,20,30,.82)';
  scRR(g, x - w / 2, y - 8, w, 16, 4);
  g.fill();
  g.fillStyle = n.burn ? '#ff9a7a' : n.h > 0.35 ? '#ffd0a0' : '#cfe0e6';
  g.fillText(lb, x, y);
}
