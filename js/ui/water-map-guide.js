// 水源部署圖的教學：圖的上方一步一步說明，圖上圈出要拖的東西，照玩家實際的操作自動前進
// 可以從快速戰術模式進練習場（S.side = 'water'，不影響存檔與成績），也可以在案件的圖上按「教學」邊做邊學
'use strict';
const WMG_KEY = 'hcfb.wmGuide';
/** on 進行中；i 第幾步；n、k 這一步開始時是第幾次配置、供水線上有幾台車；ask 第一次打開時問要不要學；html 已寫入的內容；prac 練習場的案件 */
const WMG = { on: false, i: 0, n: 0, k: 0, ask: false, html: '', prac: 0 };
const wmgSeen = () => {
  try {
    return localStorage.getItem(WMG_KEY) === '1';
  } catch {
    return true;
  }
};
function wmgMark() {
  try {
    localStorage.setItem(WMG_KEY, '1');
  } catch {}
}
/** 圖上最近、可以接的消防栓 @param {Incident} inc */
function wmgHyd(inc) {
  const s = wspOf(inc).src.find((v) => v.at && /^hyd/.test(v.kind));
  if (s && s.at) return s.at;
  const d = (h) => Math.abs(h[0] - inc.ax) + Math.abs(h[1] - inc.ay);
  return S.hyd.filter((h) => !wmHydWhy(inc, h)).sort((a, b) => d(a) - d(b))[0] || null;
}
/** 還沒排進供水線的幫浦車 @param {Incident} inc */
const wmgIdle = (inc) =>
  wmpUnits(inc).find((u) => u.code !== '61' && !u.foot && !wmpOf(inc).cars[u.id] && u !== wmAtk(inc)[0]) || null;
/** 從消防栓出來的那條水帶 @param {Incident} inc */
const wmgLine = (inc) => wmpOf(inc).lines.find((l) => l.from.t === 'hyd') || null;
/** 最長的一段水帶中間、車開得到的地方 @param {Incident} inc */
function wmgMid(inc) {
  const l = wmpOf(inc)
    .lines.slice()
    .sort((a, b) => b.cells.length - a.cells.length)[0];
  if (!l) return null;
  const h = l.cells.length >> 1,
    i = l.cells
      .map((c, j) => ({ j, ok: wmpLanes(K(c[0], c[1])) }))
      .filter((v) => v.ok && v.j > 0 && v.j < l.cells.length - 1)
      .sort((a, b) => Math.abs(a.j - h) - Math.abs(b.j - h))[0];
  return i ? wmpPts(l)[i.j] : null;
}
/** 還沒接好的那條水帶的末端 @param {Incident} inc */
function wmgEndAt(inc) {
  const l = wmgLine(inc);
  return l ? wmpPts(l).at(-1) || null : null;
}
/** 第一條供水線上有幾台車 @param {Incident} inc */
const wmgCars = (inc) => (wmpWalk(inc).c || { ids: [] }).ids.length;
/** 供水線上的中繼車 @param {Incident} inc */
const wmgRelay = (inc) => {
  const c = wmpWalk(inc).c;
  return (c && findUnit(/** @type {number} */ (c.ids.at(-1)))) || null;
};
const wmgRan = (/** @type {Incident} */ inc) => {
  const W = wmpOf(inc);
  return !!W.on && W.by === 'player' && !wmpEdited(W) && W.lines.length > 0;
};

/**
 * 每一步：t 標題、d 說明、ok 做到了沒有（沒有就按「下一步」）、skip 這張圖用不到、at 圈出來的地方 [從, 到]
 * @type {Array<{ t: string, d: string, ok?: (inc: Incident) => boolean, skip?: (inc: Incident) => boolean, at?: (inc: Incident) => (number[] | null)[] }>}
 */
const WMG_STEP = [
  {
    t: '先認圖',
    d: '紅點是消防栓，火場旁那台是攻擊車。水要一路接過去：消防栓、供水的車、攻擊車。右側會告訴你水現在接到哪裡。',
    at: (inc) => [wmgHyd(inc), wmgAtkAt(inc)],
  },
  {
    t: '從消防栓拉出水帶',
    d: '按住圈起來的消防栓，沿著路拖到火場旁的攻擊車上再放開。中途放開也可以，紅點能再抓起來繼續拉。',
    ok: (inc) => !!wmgLine(inc),
    at: (inc) => [wmgHyd(inc), wmgAtkAt(inc)],
  },
  {
    t: '讓一台車接水',
    d: '抓一台待命的車，拖到剛剛那條水帶上放開。它會停在那裡接水，幫你加壓往前送。',
    ok: (inc) => wmpOf(inc).lines.some((l) => l.from.t === 'hyd' && !!l.to && l.to.t === 'car') || !!wmpWalk(inc).c,
    skip: (inc) => !!wmpWalk(inc).c,
    at: (inc) => [wmgCarAt(inc, wmgIdle(inc)), wmgEndAt(inc)],
  },
  {
    t: '接到攻擊車',
    d: '車旁的藍點是出水口。按住藍點拖到火場旁的攻擊車，整條線就通了。',
    ok: (inc) => !!wmpWalk(inc).c,
    skip: (inc) => !!wmpWalk(inc).c,
    at: (inc) => {
      const l = wmpOf(inc).lines.find((v) => v.to && v.to.t === 'car');
      return [wmgCarAt(inc, l && l.to ? findUnit(l.to.id) || null : null), wmgAtkAt(inc)];
    },
  },
  {
    t: '太遠就加中繼車',
    d: '水帶越長，水壓掉得越多。再抓一台待命的車放到水帶中間，它就變成中繼車，水量會上來。',
    ok: (inc) => wmgCars(inc) > WMG.k,
    skip: (inc) => !wmgIdle(inc),
    at: (inc) => [wmgCarAt(inc, wmgIdle(inc)), wmgMid(inc)],
  },
  {
    t: '按「執行改動」',
    d: '到這裡都只是畫在圖上。下方會寫預估的水量和時間，按「執行改動」現場才會動。',
    ok: wmgRan,
  },
  {
    t: '車要開過去',
    d: '車真的在移動，開到位、接好水帶才有水。戰略地圖上看到的也是同一台車、花一樣的時間。距離遠、大型車、要先拆水帶都會更久。練習時會快轉。',
    ok: (inc) => !!inc.hooked && !wmpMoving(inc).length,
    skip: (inc) => !wmgRan(inc),
  },
  {
    t: '水帶過馬路要蓋護橋',
    d: '從下方把護橋拖到水帶橫越車道的地方，後到的車才壓得過去，不必斷水讓路。',
    ok: (inc) => wmpOf(inc).ramps.length > 0,
    skip: (inc) => !wmpStock(inc).ramp[0] || !wmpCrossings(inc).length,
    at: (inc) => {
      const o = wmpCrossings(inc)[0];
      return [o ? o.at : null];
    },
  },
  {
    t: '換位置有代價',
    d: '抓中繼車沿著水帶移到別的地方，水帶會跟著重接，車旁會寫移車要多久。再按「執行改動」試試：這台車要先拆水帶，移車時會斷水。',
    ok: (inc) => wmpOf(inc).n > WMG.n && wmgRan(inc),
    at: (inc) => [wmgCarAt(inc, wmgRelay(inc))],
  },
  {
    t: '學會了',
    d: '實際出勤時，水源組會自動接第一條線。水不夠、路被擋住或想多接一個水源時，再打開這張圖來改。',
  },
];
/** @param {Incident} inc @param {Unit | null} u */
const wmgCarAt = (inc, u) => (u ? wmAt(inc, u) : null);
/** @param {Incident} inc */
const wmgAtkAt = (inc) => wmgCarAt(inc, wmAtk(inc)[0] || null);

/** 開始教學；已經做到的步驟會自己跳過 */
function wmgStart() {
  Object.assign(WMG, { on: true, i: 0, ask: false });
  const inc = wmInc();
  WMG.n = inc ? wmpOf(inc).n : 0;
  WMG.k = inc ? wmgCars(inc) : 0;
}
function wmgEnd() {
  wmgMark();
  WMG.on = WMG.ask = false;
  if (WMG.prac) wmClose();
}
/** 往下一步，略過這張圖用不到的 @param {Incident} inc */
function wmgNext(inc) {
  do WMG.i++;
  while (WMG_STEP[WMG.i] && WMG_STEP[WMG.i].skip && WMG_STEP[WMG.i].skip(inc));
  WMG.n = wmpOf(inc).n;
  WMG.k = wmgCars(inc);
  if (!WMG_STEP[WMG.i]) wmgEnd();
}
/** 每幀：看這一步做到了沒有，更新上方的說明 @param {Incident} inc */
function wmgStep(inc) {
  if (WMG.prac) {
    // 練習場：火不會自己結束，慢慢來
    inc.work = 0;
    inc.left = 9e3;
  }
  const st = WMG.on ? WMG_STEP[WMG.i] : null;
  if (st && st.ok && !WMU.drag && st.ok(inc)) {
    wmgNext(inc);
    if (!WMU.on) return;
  }
  const s = WMG.on ? WMG_STEP[WMG.i] : null,
    last = WMG.i === WMG_STEP.length - 1,
    html = s
      ? '<span class="wmgn">' +
        (WMG.i + 1) +
        ' / ' +
        WMG_STEP.length +
        '</span><span class="wmgt"><b>' +
        s.t +
        '</b><span>' +
        s.d +
        '</span></span><span class="wmgb">' +
        (last ? '' : '<button data-wmg="next"' + (s.ok ? '>略過這步' : ' class="on">下一步') + '</button>') +
        '<button data-wmg="end"' +
        (last ? ' class="on">完成' : '>結束教學') +
        '</button></span>'
      : WMG.ask
        ? '<span class="wmgt"><b>第一次用這張圖？</b><span>跟著圈起來的地方做一遍，大約兩分鐘。這裡的操作會真的改變現場的供水。</span></span><span class="wmgb"><button data-wmg="start" class="on">開始教學</button><button data-wmg="end">不用了</button></span>'
        : '';
  if (html !== WMG.html && !WMU.press) {
    WMG.html = html;
    const el = $('wmGuide');
    el.hidden = !html;
    $('wmap').classList.toggle('learn', !!html); // 手機直放：先收起右側資訊，圖才夠大
    el.innerHTML = html;
  }
}
/** 圈出這一步要拖的東西；兩個點之間畫一個來回跑的小點 @param {CanvasRenderingContext2D} g @param {Incident} inc */
function wmgDraw(g, inc) {
  const s = WMG.on ? WMG_STEP[WMG.i] : null;
  if (!s || !s.at || WMU.drag) return;
  const t = performance.now() / 1000,
    L = s.at(inc).map((p) => p && [wmX(p[0]), wmY(p[1])]),
    a = L[0],
    b = L[1];
  g.save();
  g.lineWidth = 3;
  g.strokeStyle = '#ffd166';
  g.fillStyle = '#ffd166';
  for (const p of L)
    if (p) {
      g.globalAlpha = p === a ? 1 : 0.6;
      g.beginPath();
      g.arc(p[0], p[1], 20 + Math.sin(t * 4) * 3, 0, 7);
      g.stroke();
    }
  if (a && b && s.ok) {
    const k = Math.min(1, (t % 1.8) / 1.3);
    g.globalAlpha = 0.9;
    g.beginPath();
    g.arc(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 6, 0, 7);
    g.fill();
    g.globalAlpha = 0.35;
    g.setLineDash([4, 6]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }
  g.restore();
}

/** 練習場的種子：消防栓離火場夠遠、需要一台中繼車 */
const WMG_SEED = 40;
/** 從標題畫面進練習場：固定的一條街、五台幫浦車，水帶全部自己接 */
function wmgPractice() {
  $('tacRep').hidden = true;
  if (TITLE.on) titleClose();
  titleStageReset(WMG_SEED);
  S.side = 'water';
  S.stageAll = 1;
  S.t = 195;
  S.spawn = S.dspawn = 1e9;
  guideStop();
  let inc = null;
  for (let i = 0; i < 400 && !inc; i++) {
    const v = spawn({ k: 'mfire', where: quickHome });
    if (!v) continue;
    const s = wspSrc(v);
    if (v.k === 'mfire' && s.at && /^hyd/.test(s.kind) && !wspFate(v, s) && v.relay === 1) inc = v;
    else S.inc.splice(S.inc.indexOf(v), 1);
  }
  if (!inc) return titleOpen('quick');
  inc.rev = 1;
  for (const u of S.units.filter((v) => v.st === 'idle' && v.code === '11').slice(0, 5)) {
    u.inc = inc.id;
    u.crew = CODE[u.code].crew || 4;
    u.x = inc.ax;
    u.y = inc.ay;
    u.st = 'work';
    u.arm = undefined;
    // 直接停進各自的車位
    if (stagePark(u)) [u.x, u.y] = u.path[u.path.length - 1];
    u.path = [];
  }
  reindex();
  // 空白的圖：指揮官自己接，水源組不插手
  wspOf(inc).auto = false;
  Object.assign(wmpOf(inc), { on: 1, by: 'player', cars: {}, lines: [], wait: 1 });
  wmpLive(wmpOf(inc));
  WMG.prac = inc.id;
  sel = inc.id;
  wmOpen(inc);
  wmgStart();
  dirty();
}
/** 練習場等車開到位、接水的時候快轉 */
function wmgRate() {
  const inc = WMG.prac ? findInc(WMG.prac) : null;
  return inc && inc.hook > 0 && wmgRan(inc) ? 6 : 1;
}
/** 關上圖：練習場回到選單 */
function wmgClose() {
  WMG.on = WMG.ask = false;
  WMG.html = '';
  if (!WMG.prac) return;
  WMG.prac = 0;
  QT.note = '練習結束。實際案件的「打開水源部署圖」裡也有教學按鈕。';
  titleOpen('quick');
}
document.addEventListener('click', (e) => {
  const b = /** @type {HTMLElement | null} */ (evEl(e).closest('[data-wmg]')),
    inc = wmInc();
  if (!b || !WMU.on || !inc) return;
  if (b.dataset.wmg === 'start') wmgStart();
  else if (b.dataset.wmg === 'next') wmgNext(inc);
  else wmgEnd();
});
