// 協力單位：海巡署南部分署（118）。海邊案件由派遣員通報，巡防艇沿海面開到現場
// 一般水域案件協助海面搜索；船舶火警另外負責外海側警戒、船員名冊、抽水，射水要跟消防協調（戰術畫面見 tac-ship.js）
'use strict';

/** 會通報海巡的案類（離海 3 格內才通報，山溪與湖泊不歸海巡） */
const CGA_K = new Set(['ship', 'mob', 'kayak', 'fishing', 'diveacc', 'drown', 'shore']);
/** 離現場最近的海面格 @param {number} x @param {number} y @returns {[number, number] | null} */
function cgaSeaAt(x, y) {
  let b = null,
    bd = 99;
  for (let dx = -3; dx <= 3; dx++)
    for (let dy = -3; dy <= 3; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < bd && seaCell(x + dx, y + dy)) {
        bd = d;
        b = /** @type {[number, number]} */ ([x + dx, y + dy]);
      }
    }
  return b;
}
/** 這件要不要通報海巡 @param {Incident} inc */
const cgaNeeds = (inc) => !inc.train && CGA_K.has(inc.k) && !!cgaSeaAt(inc.x, inc.y);

/** 從分署碼頭沿海面到現場的路線（格）；找不到水路就回傳直線的兩端 @param {[number, number]} to @returns {number[][]} */
function cgaRoute(to) {
  const m = LMK.find((q) => q.k === 'cga'),
    from = m ? [m.x0, m.y0 + 1] : to;
  const prev = new Int32Array(NN).fill(-2),
    qu = [];
  // 分署碼頭四周的海面都可以出港
  if (m)
    for (let x = m.x0 - 2; x <= m.x0 + m.w + 1; x++)
      for (let y = m.y0 - 2; y <= m.y0 + m.h + 1; y++)
        if (seaCell(x, y)) {
          prev[K(x, y)] = -1;
          qu.push([x, y]);
        }
  const goal = K(to[0], to[1]);
  for (let i = 0; i < qu.length && prev[goal] === -2; i++) {
    const [x, y] = qu[i];
    for (const s of TAC_SIDES) {
      const a = x + TAC_SDV[s][0],
        b = y + TAC_SDV[s][1];
      if (!seaCell(a, b) || prev[K(a, b)] !== -2) continue;
      prev[K(a, b)] = K(x, y);
      qu.push([a, b]);
    }
  }
  if (prev[goal] === -2) return [from, to];
  const at = new Map(qu.map((c) => [K(c[0], c[1]), c])),
    P = [];
  for (let k = goal; k >= 0; k = prev[k]) P.push(at.get(k) || to);
  return P.reverse();
}

/** 通報海巡署（118）@param {Incident} inc @param {number} [ai] 由電腦或派遣員自動通報 */
function cgaCall(inc, ai) {
  // 船舶火警停在起火船的外海側，不壓在船上
  const v = inc.k === 'ship' && TAC_SDV[inc.pm.seaSd];
  /** @type {[number, number] | null} */
  const out = v ? [inc.x + v[0] * 2, inc.y + v[1] * 2] : null,
    to = out && seaCell(out[0], out[1]) ? out : cgaSeaAt(inc.x, inc.y);
  if (inc.cga || !to) return;
  inc.cga = CGA_ST.going;
  inc.cgaP = cgaRoute(to);
  inc.cgaT0 = inc.cgaT = Math.max(18, Math.min(55, 12 + inc.cgaP.length * 0.4)) * syncMult('cga');
  radio(
    inc,
    CC_CALLSIGN,
    (ai ? '已自動通報' : '已通報') +
      '海巡署南部分署（118），巡防艇出港，預估 ' +
      Math.ceil(inc.cgaT) +
      ' 秒到場' +
      (inc.k === 'ship' ? '，要不要從海上射水由現場指揮官協調。' : '協助海面搜索。') +
      syncNote('cga'),
  );
}
/** @param {Incident} inc @param {number} dt */
function cgaStep(inc, dt) {
  if (inc.cga !== CGA_ST.going) return;
  inc.cgaT -= dt;
  if (inc.cgaT > 0) return;
  inc.cga = CGA_ST.here;
  syncOp('cga');
  radio(
    inc,
    '海巡',
    inc.k === 'ship'
      ? '巡防艇到場，在外海側警戒。船員名冊向船務代理調到了，要冷卻船殼或對火射水請跟我們說。'
      : '巡防艇到場，開始海面搜索，岸際與近岸請消防負責。',
  );
}
/** 巡防艇在場時的處置加速：海面搜索多一組人；船舶火警看怎麼射水 @param {Incident} inc */
function cgaWork(inc) {
  if (inc.cga !== CGA_ST.here) return 1;
  if (inc.k !== 'ship') return 1.18;
  const m = cgaMode(inc);
  // 對火射水：人還沒登船時壓火很快；登船之後煙熱往人員這邊趕，反而拖慢
  if (m === 'fire') return inc.work < inc.dur * CGA_BOARD ? 1.3 : 0.88;
  return m === 'cool' ? 1.1 : 1.04;
}
const CGA_BOARD = 0.3; // 處置到這個比例算已經登船
/** 只在大地圖處理時的射水方式：指揮官有指定就照做，沒有就看默契 @param {Incident} inc @returns {string} */
const cgaMode = (inc) => inc.cgaM || (syncVal('cga') >= 40 ? 'cool' : 'fire');
/** 大地圖上請海巡換射水方式（戰術畫面開啟後改由那邊指揮）@param {Incident} inc @param {string} m */
function cgaModeSet(inc, m) {
  if (inc.cga !== CGA_ST.here || inc.k !== 'ship' || !Object.hasOwn(SHIP_CG_M, m)) return;
  const s = inc.tac && inc.tac.ship,
    same = inc.cgaM === m;
  inc.cgaM = m;
  if (s && s.cg.here) {
    tacShipCgSet(inc, inc.tac, m, 'ply');
    return;
  }
  if (same) return;
  radio(
    inc,
    CC_CALLSIGN,
    '請海巡' +
      { hold: '不要射水，在外海側警戒。', cool: '冷卻船殼，不要打進船艙。', fire: '對火射水，碼頭人員注意煙熱。' }[m],
  );
}
/** 船舶火警的射水方式按鈕（大地圖側欄）@param {Incident} inc */
function cgaModeHTML(inc) {
  if (inc.k !== 'ship' || inc.cga !== CGA_ST.here) return '';
  const s = inc.tac && inc.tac.ship;
  if (s && s.sunk) return '';
  const cur = s && s.cg.here ? s.cg.m : cgaMode(inc),
    tip = {
      hold: '最不容易沉船，火也退得最慢',
      cool: '減慢鋼板導熱，水大多流回海裡',
      fire: '還沒登船時壓火最快；登船後煙熱會往人員這邊趕，水都留在船上，容易沉',
    };
  return (
    '<span class="sub">海巡射水</span>' +
    Object.keys(SHIP_CG_M)
      .map(
        (m) =>
          '<button data-ext="cga:' +
          m +
          '"' +
          (m === cur ? ' class="on"' : '') +
          ' title="' +
          tip[m] +
          '">' +
          SHIP_CG_M[m].n +
          '</button>',
      )
      .join('') +
    '<span class="sub">' +
    tip[cur] +
    '</span>'
  );
}
/** 巡防艇在大地圖上的位置與朝向 @param {Incident} inc @returns {[number, number, number]} */
function cgaPos(inc) {
  const P = inc.cgaP,
    k = inc.cga === CGA_ST.here ? 1 : Math.max(0, 1 - inc.cgaT / inc.cgaT0),
    at = k * (P.length - 1),
    i = Math.min(P.length - 1, Math.floor(at)),
    a = P[i],
    b = P[Math.min(P.length - 1, i + 1)],
    c = i + 1 < P.length ? a : P[Math.max(0, i - 1)],
    f = at - i;
  return [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    i + 1 < P.length ? Math.atan2(b[1] - a[1], b[0] - a[0]) : Math.atan2(a[1] - c[1], a[0] - c[0]),
  ];
}
/** 巡防艇（俯視，船頭朝 +x，原點在船中央）：白色船身、紅白藍斜紋、駕駛艙 @param {CanvasRenderingContext2D} g @param {number} L 船長（px） */
function cgaBoat(g, L) {
  const w = L * 0.3;
  g.fillStyle = '#eeece4';
  g.beginPath();
  g.moveTo(-L / 2, -w * 0.42);
  g.lineTo(L * 0.2, -w / 2);
  g.quadraticCurveTo(L * 0.42, -w * 0.36, L / 2, 0);
  g.quadraticCurveTo(L * 0.42, w * 0.36, L * 0.2, w / 2);
  g.lineTo(-L / 2, w * 0.42);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(20,34,48,.7)';
  g.lineWidth = Math.max(0.6, L * 0.012);
  g.stroke();
  ['#c8323a', '#f4f2ea', '#1f4f9a'].forEach((c, i) => {
    g.fillStyle = c;
    const x = L * (0.2 + i * 0.045);
    g.beginPath();
    g.moveTo(x, -w * 0.47);
    g.lineTo(x + L * 0.045, -w * 0.46);
    g.lineTo(x + L * 0.015, w * 0.46);
    g.lineTo(x - L * 0.03, w * 0.47);
    g.closePath();
    g.fill();
  });
  g.fillStyle = '#c9cfd2';
  g.fillRect(-L * 0.2, -w * 0.29, L * 0.3, w * 0.58);
  g.fillStyle = '#22394a';
  g.fillRect(L * 0.05, -w * 0.25, L * 0.05, w * 0.5);
  g.fillStyle = '#7d8a8c';
  g.fillRect(-L * 0.45, -w * 0.26, L * 0.17, w * 0.52);
  g.fillStyle = Math.floor(S.t * 4) % 2 ? '#4a8ae0' : '#e2564f';
  g.fillRect(-L * 0.08, -w * 0.12, L * 0.035, w * 0.24);
}
/** 大地圖：巡防艇出港到現場 @param {CanvasRenderingContext2D} g @param {number} c 格寬 */
function cgaDraw(g, c) {
  for (const inc of S.inc) {
    if (!inc.cga) continue;
    const [x, y, a] = cgaPos(inc),
      L = Math.max(11, c * 0.85);
    g.save();
    g.translate((x + 0.5) * c, (y + 0.5) * c);
    if (inc.cga === CGA_ST.going) {
      // 船尾的浪花
      g.strokeStyle = 'rgba(210,228,240,.45)';
      g.lineWidth = Math.max(1, c * 0.05);
      g.beginPath();
      for (const s of [-1, 1]) {
        g.moveTo(-Math.cos(a) * L * 0.4, -Math.sin(a) * L * 0.4);
        g.lineTo(-Math.cos(a + s * 0.3) * L * 1.1, -Math.sin(a + s * 0.3) * L * 1.1);
      }
      g.stroke();
    }
    g.rotate(a);
    cgaBoat(g, L);
    g.restore();
    if (c >= 18 && inc.cga === CGA_ST.going) {
      const lb = '海巡 ' + Math.ceil(inc.cgaT) + ' 秒',
        px = (x + 0.5) * c,
        py = (y + 0.5) * c + L * 0.42;
      g.font = '500 ' + Math.max(10, c * 0.26) + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const w = g.measureText(lb).width + 8;
      g.fillStyle = 'rgba(0,0,0,.8)';
      rr(px - w / 2, py, w, c * 0.34, 3);
      g.fill();
      g.fillStyle = '#bfe0f6';
      g.fillText(lb, px, py + c * 0.17);
    }
  }
}
/** 外部支援按鈕或狀態；attr 為按鈕屬性，rs 把秒數寫成文字 @param {Incident} inc @param {string} attr @param {(t: number) => string} rs @param {(t: string, c: string) => string} tag */
function cgaExtHTML(inc, attr, rs, tag) {
  if (!inc.cga)
    return cgaNeeds(inc)
      ? '<button ' +
          attr +
          ' class="on" title="118：巡防艇從海上到場，海面搜索、外海側警戒、抽水；船舶火警時射水要跟消防協調">通報海巡署（118）</button>'
      : '';
  return inc.cga === CGA_ST.going
    ? tag('海巡巡防艇前往中 ' + rs(inc.cgaT), 'var(--amb)')
    : tag('海巡巡防艇已到場', 'var(--grn)');
}
