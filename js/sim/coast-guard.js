// 協力單位：海巡署南部分署（118）。海邊案件由派遣員通報，巡防艇沿海面開到現場
// 一般水域案件協助海面搜索；船舶火警另外負責外海側警戒、船員名冊、抽水，射水要跟消防協調（戰術畫面見 tac-ship.js）
'use strict';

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
/** 這件要不要通報海巡：案類有 cga 欄位，而且離海 3 格內（山溪與湖泊不歸海巡） @param {Incident} inc */
const cgaNeeds = (inc) => !inc.train && ((KIND[inc.k].cga && !!cgaSeaAt(inc.x, inc.y)) || cgaShore(inc));
/** 岸邊建築火警：旁邊那一格就是海，巡防艇可以從海上射水 @param {Incident} inc */
const cgaShore = (inc) => !inc.train && KIND_SET.shoreFire.has(inc.k) && !!shipSeaSide(inc.x, inc.y);
/** 這件的巡防艇會射水嗎 @param {Incident} inc */
const cgaJets = (inc) => inc.k === 'ship' || cgaShore(inc);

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
  // 岸邊的火海上看得到煙：默契夠的不等通報，自己先過來
  if (ai && cgaShore(inc) && syncVal('cga') >= SEA_TRUST.hi) {
    inc.cgaT0 = inc.cgaT = inc.cgaT * 0.8;
    radio(
      inc,
      '海巡',
      '（118）我們在海上看到岸邊冒煙，巡防艇先靠過去，約 ' + Math.ceil(inc.cgaT) + ' 秒到，要射水再跟我們說。',
    );
    return;
  }
  radio(
    inc,
    CC_CALLSIGN,
    (ai ? '已自動通報' : '已通報') +
      '海巡署南部分署（118），巡防艇出港，預估 ' +
      Math.ceil(inc.cgaT) +
      ' 秒到場' +
      (cgaJets(inc)
        ? '，要不要從海上射水由現場指揮官協調。'
        : inc.k === 'crewsick'
          ? '，到錨地把船員接回碼頭。'
          : inc.k === 'raft'
            ? '，在外側警戒。'
            : '協助海面搜索。') +
      syncNote('cga'),
  );
}
/** @param {Incident} inc @param {number} dt */
function cgaStep(inc, dt) {
  if (inc.cga !== CGA_ST.going) return;
  inc.cgaT = (inc.cgaT || 0) - dt;
  if (inc.cgaT > 0) return;
  inc.cga = CGA_ST.here;
  syncOp('cga');
  radio(
    inc,
    '海巡',
    inc.k === 'ship'
      ? '巡防艇到場，在外海側警戒。船員名冊向船務代理調到了，要冷卻船殼或對火射水請跟我們說。'
      : cgaJets(inc)
        ? '巡防艇到場，在靠海這一側待命，要冷卻外牆或對火射水請跟我們說。'
        : sfCgaSay(inc) ||
          (inc.k === 'crewsick'
            ? '巡防艇到船邊了，準備把船員接過來。'
            : inc.k === 'raft'
              ? '巡防艇到場，浪大不靠岸，在外側警戒。橡皮艇卡得很穩，接人請消防從岸邊處理。'
              : '巡防艇到場，開始海面搜索，岸際與近岸請消防負責。'),
  );
}
/** 巡防艇在場時的處置加速：海面搜索多一組人；船舶火警看怎麼射水 @param {Incident} inc */
function cgaWork(inc) {
  if (inc.cga !== CGA_ST.here) return 1;
  if (!cgaJets(inc)) return 1.18;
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
  if (inc.cga !== CGA_ST.here || !cgaJets(inc) || !Object.hasOwn(SHIP_CG_M, m)) return;
  const s = inc.tac && tacSea(inc.tac),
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
      {
        hold: '不要射水，在外海側警戒。',
        cool: inc.k === 'ship' ? '冷卻船殼，不要打進船艙。' : '冷卻靠海的外牆，不要打進窗口。',
        fire: '對火射水，' + (inc.k === 'ship' ? '碼頭' : '屋內') + '人員注意煙熱。',
      }[m],
  );
}
/** 船舶火警的射水方式按鈕（大地圖側欄）@param {Incident} inc */
function cgaModeHTML(inc) {
  if (inc.cga !== CGA_ST.here || !cgaJets(inc)) return '';
  const s = inc.tac && tacSea(inc.tac),
    ship = inc.k === 'ship',
    M = ship ? SHIP_CG_M : SHORE_CG_M;
  if (s && s.sunk) return '';
  const cur = s && s.cg.here ? s.cg.m : cgaMode(inc),
    /** @type {Record<string, string>} */
    tip = {
      hold: ship ? '最不容易沉船，火也退得最慢' : '在海面警戒，火退得最慢',
      cool: ship ? '減慢鋼板導熱，水大多流回海裡' : '擋住往鄰棟的輻射熱',
      fire: ship
        ? '還沒登船時壓火最快；登船後煙熱會往人員這邊趕，水都留在船上，容易沉'
        : '還沒進屋時壓火最快；進屋後煙熱會往人員這邊趕',
    };
  return (
    '<span class="sub">海巡射水</span>' +
    Object.keys(M)
      .map(
        (m) =>
          '<button data-ext="cga:' +
          m +
          '"' +
          (m === cur ? ' class="on"' : '') +
          ' title="' +
          tip[m] +
          '">' +
          M[m].n +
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
  const P = inc.cgaP || [[inc.x, inc.y]];
  if (inc.cga === CGA_ST.here && sfLong(inc) && !inc.pm.sf.end) return cgaSweep(P);
  const k = inc.cga === CGA_ST.here ? 1 : Math.max(0, 1 - (inc.cgaT || 0) / (inc.cgaT0 || 1)),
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
/** 長時間搜索：巡防艇沿進來的航線在附近海面來回找 @param {number[][]} P @returns {[number, number, number]} */
function cgaSweep(P) {
  const n = Math.min(P.length - 1, 7),
    m = P.length - 1;
  if (n < 1) return [P[m][0], P[m][1], 0];
  const q = (S.t * 0.22) % (2 * n),
    out = q < n,
    d = out ? q : 2 * n - q,
    i = Math.min(n - 1, Math.floor(d)),
    a = P[m - i],
    b = P[m - i - 1],
    f = d - i,
    s = out ? 1 : -1;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2((b[1] - a[1]) * s, (b[0] - a[0]) * s)];
}
/** 大地圖上看得到巡防艇在射水嗎：回傳射水方式，沒有就是空字串 @param {Incident} inc */
function cgaMapJet(inc) {
  if (inc.cga !== CGA_ST.here || !cgaJets(inc)) return '';
  const s = inc.tac && tacSea(inc.tac);
  if (s && (s.sunk || !tacShipLit(inc.tac))) return '';
  const m = s && s.cg.here ? s.cg.m : cgaMode(inc);
  return m === 'hold' ? '' : m;
}
/** 大地圖：巡防艇出港到現場 @param {CanvasRenderingContext2D} g @param {number} c 格寬 */
function cgaDraw(g, c) {
  for (const inc of S.inc) {
    if (!inc.cga) continue;
    const [x, y, a] = cgaPos(inc),
      L = Math.max(11, c * 0.85);
    g.save();
    g.translate((x + 0.5) * c, (y + 0.5) * c);
    if (inc.cga === CGA_ST.going && L < BOAT_LOD.deck) {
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
    const jet = cgaMapJet(inc),
      o = incOff(inc),
      dx = (inc.x + o[0] - x) * c,
      dy = (inc.y + o[1] - y) * c,
      aim = jet ? Math.atan2(dy, dx) - a : 0;
    cgaBoat(g, L, { sp: inc.cga === CGA_ST.going ? 0.8 : 0, T: S.t, aim: [aim, aim] });
    g.restore();
    if (jet && c >= 20) {
      // 到場射水：從前甲板水砲打向災點
      const px = (x + 0.5) * c + Math.cos(a) * L * CGA_GUN[0][0],
        py = (y + 0.5) * c + Math.sin(a) * L * CGA_GUN[0][0],
        k = jet === 'fire' ? 0.86 : 0.66;
      tacSeaJet(g, [px, py], [(x + 0.5) * c + dx * k, (y + 0.5) * c + dy * k], S.t, Math.max(1.4, c * 0.045));
    }
    if (c >= 18 && inc.cga === CGA_ST.going) {
      const lb = '海巡 ' + Math.ceil(inc.cgaT || 0) + ' 秒',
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
    ? tag('海巡巡防艇前往中 ' + rs(inc.cgaT || 0), 'var(--amb)')
    : tag('海巡巡防艇已到場', 'var(--grn)');
}
