// 沉船戰術的岸上手續與善後：灌水前要港務單位同意、佈攔油索；船沉了會漏油，沒圍住就擴散
// 主動灌沉是最後手段：拖到港外比較容易同意，在船席上沉只有船已經傾得拖不出去時才准
'use strict';

/** 秒數：港務答覆（港外、船席上）、海巡佈攔油索、港務派工作船來佈、油污散開 */
const SHIP_PORT = { off: 14, berth: 24, cg: 18, port: 36, oil: 45 };
/** @type {Record<string, string>} */
const SHIP_PLACE = { off: '港外', berth: '船席上' };

/** 現在灌水會沉在哪裡，要用哪一種同意 @param {any} B */
const tacShipPlace = (B) => (tacShipLoose(B) ? 'off' : 'berth');
/** 港務單位為什麼不同意；同意就是空字串 @param {any} B @param {string} at */
function tacShipPortNo(B, at) {
  if (at === 'off') return '';
  if (tacShipList(B.ship) >= SHIP_NOGO) return ''; // 拖出去會沉在航道中，留在船席上反而好處理
  return '船席會被佔住好幾個月，先解纜拖到港外；只有船傾到拖不出去才准在船席上沉';
}
/** 請港務單位同意 @param {any} inc @param {any} B @param {string} at off 港外、berth 船席上 */
function tacShipPortAsk(inc, B, at) {
  const sh = B.ship;
  if (!sh.sk || sh.sunk || !(at in SHIP_PLACE)) return false;
  const p = sh.port || (sh.port = {});
  if (p.t > 0 || p[at] === 1) return false;
  p.ask = at;
  p.t = SHIP_PORT[/** @type {'off' | 'berth'} */ (at)];
  radio(inc, '指揮官', '請港務單位同意，把起火船沉在' + SHIP_PLACE[at] + '。');
  return true;
}
/** 船還綁在船席上，攔油索圍了也跟不走：要等船就定位 @param {any} inc @param {any} B */
function tacShipBoomWhy(inc, B) {
  const sh = B.ship;
  if (!sh.sk && !sh.sunk && sh.wt < 0.35) return '船還沒有要沉，不用佈攔油索';
  if (sh.sunk) return '';
  if (sh.cutT > 0 || (sh.cut && !(sh.tug && sh.tug.done))) return '船還在移動，就定位再佈攔油索';
  return '';
}
/** 佈攔油索：巡防艇有空就由它佈，不然等港務的工作船 @param {any} inc @param {any} B @param {number} [quiet] */
function tacShipBoomGo(inc, B, quiet) {
  const sh = B.ship,
    w = tacShipBoomWhy(inc, B);
  if (w || sh.boom) {
    if (w && !quiet) msg = w;
    return false;
  }
  const by = sh.cg.here && !tacSeaTow(sh) ? 'cg' : 'port';
  sh.boom = { by, t: SHIP_PORT[by], t0: SHIP_PORT[by], on: 0 };
  radio(
    inc,
    by === 'cg' ? '海巡' : '港務單位',
    by === 'cg' ? '收到，沿著船邊佈攔油索。' : '收到，工作船載攔油索過去，會久一點。',
  );
  return true;
}
/** 每幀：港務答覆、攔油索、油污。船沉了之後也要跑 @param {any} inc @param {any} B @param {number} dt */
function tacShipPortStep(inc, B, dt) {
  const sh = B.ship,
    p = sh.port,
    b = sh.boom;
  if (p && p.t > 0 && !sh.sunk) {
    p.t -= dt;
    if (p.t <= 0) {
      const no = tacShipPortNo(B, p.ask);
      p[p.ask] = no ? 0 : 1;
      p.no = no;
      radio(
        inc,
        '港務單位',
        no
          ? '不同意沉在船席上。' + no + '。'
          : '同意沉在' + SHIP_PLACE[p.ask] + '，先佈好攔油索，我們通知附近船隻避開。',
      );
      tacEvt(inc, B, no ? 'warn' : 'milestone', '港務單位' + (no ? '不同意' : '同意') + '沉在' + SHIP_PLACE[p.ask]);
    }
  }
  // 綁在船席上時佈的攔油索，船一拖走就圍不住了
  if (b && !sh.sunk && (sh.cutT > 0 || (sh.cut && !(sh.tug && sh.tug.done)))) sh.boom = null;
  else if (b && !b.on) {
    b.t -= dt;
    if (b.t <= 0) {
      b.on = 1;
      radio(inc, b.by === 'cg' ? '海巡' : '港務單位', '攔油索圍好了。');
      tacEvt(inc, B, 'milestone', '攔油索佈設完成');
    }
  }
  if (!sh.sunk) return;
  if (!sh.boom && !tacHistIsPlayerCmd(inc, B)) tacShipBoomGo(inc, B, 1);
  const on = !!sh.boom && !!sh.boom.on;
  if (!on) sh.oil = Math.min(1, (sh.oil || 0) + dt / SHIP_PORT.oil);
  if (!on && !sh.oilS) {
    sh.oilS = 1;
    radio(inc, '海巡', '船在漏油了，' + (sh.boom ? '攔油索還沒圍好，油往外散！' : '沒有攔油索，油一直往外散！'));
    tacEvt(inc, B, 'warn', '沉船漏油擴散', 1);
  }
}
/** 油污結果：0 沉船前就圍好、1 沉了才佈、2 沒有佈 @param {any} sh */
const tacShipOil = (sh) => (!sh.sunk ? 0 : !sh.boom ? 2 : sh.oilS ? 1 : 0);
/** 灌水前還缺什麼 @param {any} B */
function tacShipPortNeed(B) {
  const p = B.ship.port || {},
    at = tacShipPlace(B);
  if (p[at] === 1) return '';
  if (p.t > 0 && p.ask === at) return '等港務單位答覆，同意才能灌水';
  return '港務單位還沒同意沉在' + SHIP_PLACE[at];
}
/** 側欄：港務同意與攔油索 @param {any} inc @param {any} B @param {(v: string, n: string, t: string, w?: string, on?: any) => string} btn */
function tacShipPortHTML(inc, B, btn) {
  const sh = B.ship,
    p = sh.port || {},
    b = sh.boom,
    at = tacShipPlace(B),
    col = (/** @type {string} */ c, /** @type {string} */ t) => '<b style="color:var(--' + c + ')">' + t + '</b>';
  let h = '',
    k = '';
  if (!sh.sunk && sh.sk) {
    const ok = Object.keys(SHIP_PLACE).filter((x) => p[x] === 1);
    h +=
      '<div class="row"><span>港務同意</span><span>' +
      (p.t > 0
        ? '等答覆，' + tacRS(p.t)
        : ok.length
          ? col('grn', '可沉在' + ok.map((x) => SHIP_PLACE[x]).join('、'))
          : p.no
            ? col('red', '不同意沉在船席上')
            : '還沒問') +
      '</span></div>' +
      (p.no && !(p.t > 0) && p.berth !== 1 ? '<div class="sub">' + p.no + '</div>' : '');
    const w = p.t > 0 ? '港務單位還在答覆' : '';
    if (p.off !== 1) k += btn('perm:off', '請准沉在港外', '拖離碼頭再沉，港務單位多半會同意', w);
    if (at === 'berth' && p.berth !== 1)
      k += btn('perm:berth', '請准沉在船席上', '會佔住船席，船傾到拖不出去時才會准', w);
  }
  h +=
    '<div class="row"><span>攔油索</span><span>' +
    (b
      ? b.on
        ? col('grn', '圍好了')
        : (b.by === 'cg' ? '海巡' : '港務') + '佈設中，' + tacRS(b.t)
      : sh.sunk
        ? col('red', '沒有佈，油在擴散')
        : '還沒佈') +
    '</span></div>';
  if (!b) k += btn('boom', '佈攔油索', '船沉了會漏油，先圍起來；巡防艇有空時最快', tacShipBoomWhy(inc, B));
  return h + (k ? '<div class="tords">' + k + '</div>' : '');
}
/** 評等與結案說明：油污 @param {any} B @param {Record<string, number>} sc @param {string[]} notes */
function tacShipOilGrade(B, sc, notes) {
  const o = tacShipOil(B.ship);
  if (!B.ship.sunk) return;
  if (!o) {
    notes.push('沉船前就佈好攔油索，油污沒有散開');
    return;
  }
  sc.loss = Math.max(0, sc.loss - (o > 1 ? 12 : 5));
  notes.push(
    o > 1
      ? '沉船漏油，沒有佈攔油索，油污散到港區：船要沉之前先請海巡或港務圍起來'
      : '船沉了攔油索才圍好，已經漏出一些油：船就定位就可以先佈',
  );
}
/** 油膜：往外擴，圍好攔油索就停住 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {number} T */
function tacShipOilDraw(g, G, B, T) {
  const sh = B.ship,
    b = sh.boom,
    P = tacShipPose(G, B),
    k = G.mob ? 0.6 : 1;
  if (!b && !sh.oil) return;
  g.save();
  // 岸緣以內是碼頭，油與攔油索只在水面
  const q = G.band[sh.quay],
    F = 4000;
  g.beginPath();
  if (sh.quay === 'w') g.rect(q[0] + q[2], -F, 2 * F, 2 * F);
  else if (sh.quay === 'e') g.rect(q[0] - 2 * F, -F, 2 * F, 2 * F);
  else if (sh.quay === 'n') g.rect(-F, q[1] + q[3], 2 * F, 2 * F);
  else g.rect(-F, q[1] - 2 * F, 2 * F, 2 * F);
  g.clip();
  g.translate(P.cx, P.cy);
  g.rotate(P.a);
  if (sh.oil)
    for (let i = 0; i < 9; i++) {
      const r = (24 + (i % 3) * 12 + sh.oil * 46) * k,
        d = 1 + sh.oil * 0.35;
      g.fillStyle = ['rgba(150,110,190,.17)', 'rgba(70,150,140,.17)', 'rgba(170,140,70,.16)', 'rgba(20,18,22,.3)'][
        i % 4
      ];
      g.beginPath();
      g.ellipse(Math.sin(i * 2.3) * P.L * 0.5 * d, Math.cos(i * 1.7) * P.W * 0.55 * d + Math.sin(T * 0.4 + i) * 2, r * 1.5, r, i, 0, TAU); // prettier-ignore
      g.fill();
    }
  if (b) {
    // 橘色浮筒一節一節，佈設中只畫出已經圍的比例
    const o = 24 * k,
      len = 2 * (P.L + P.W + 220 * k),
      p = b.on ? 1 : 1 - b.t / b.t0;
    g.lineCap = 'round';
    for (const [c, w, d] of /** @type {Array<[string, number, number[]]>} */ ([
      ['#5a2a10', 6 * k, []],
      ['#f08a3c', 4.4 * k, [9 * k, 6 * k]],
    ])) {
      tacShipPath(g, P.L, P.W, 54 * k, 20 * k, o);
      g.strokeStyle = c;
      g.lineWidth = w;
      if (p < 1) g.setLineDash(d.length ? tacShipDashTo(d, len * p, len) : [len * p, len]);
      else g.setLineDash(d);
      g.stroke();
    }
    g.setLineDash([]);
  }
  g.restore();
}
/** 只畫前面 a 長度的虛線樣式 @param {number[]} d @param {number} a @param {number} len @returns {number[]} */
function tacShipDashTo(d, a, len) {
  const r = [];
  for (let s = 0; s < a; s += d[0] + d[1]) r.push(d[0], d[1]);
  if (!r.length) return [0, len];
  r[r.length - 1] = len * 2;
  return r;
}
