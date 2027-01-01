// 直接點門：滑鼠靠近或手機點到的那扇門會亮起來，點下去只列這扇門能做的事（開門、門控開門、破門、關上守住）
// 下「破壞進入」「門控進入」時，畫面上改成亮出可以點的門
'use strict';

/** 點到門的範圍（螢幕點）：滑鼠、手指、已選好開門指令時 */
const TAC_DR_MOUSE = 11,
  TAC_DR_TOUCH = 20,
  TAC_DR_ORD = 30;

/** 這一層的門：a、b 兩側的空間與門口位置；沒有門的開口不算 @param {any} B @param {any} G @param {number} f @returns {Array<{ a: number, b: number, x: number, y: number, hz: boolean }>} */
function tacDrList(B, G, f) {
  if (B.out || f < 0 || f >= B.F || (B.cz && B.cz.has(f))) return [];
  const L = [];
  for (const n of B.L.N)
    for (const o of tacNb(B, f, n.c)) {
      if (o <= n.c || !tacHasDoor(B, f, n.c, o)) continue;
      const p = tacDoorway(B, G, f, n.c, o);
      if (!p) continue;
      const ra = G.r(n.c),
        rb = G.r(o);
      L.push({
        a: n.c,
        b: o,
        x: p[0],
        y: p[1],
        hz: Math.min(ra[1] + ra[3], rb[1] + rb[3]) - Math.max(ra[1], rb[1]) < 2,
      });
    }
  return L;
}
/** 游標旁邊最近的門 @param {any} B @param {number} x @param {number} y @param {number} r 螢幕點 @returns {any} */
function tacDrAt(B, x, y, r) {
  const z = TAC.vz ? TAC.vz.z : 1;
  let best = null,
    bd = r / Math.min(1.6, Math.max(0.6, z));
  for (const d of tacDrList(B, tacGeo(B), TAC.vf || 0)) {
    const l = Math.hypot(d.x - x, d.y - y);
    if (l < bd) {
      bd = l;
      best = d;
    }
  }
  return best && { t: 'door', f: TAC.vf, c: best.a, o: best.b, x: best.x, y: best.y, hz: best.hz };
}

/** 門的狀況：只說看得到或已知道的（沒試過的鎖不會寫出來） @param {any} B @param {any} d @returns {{ open: boolean, lock: boolean, tx: string }} */
function tacDrState(B, d) {
  const key = tacDK(B, d.f, d.c, d.o),
    m = B.dm && B.dm.get(key),
    lock = B.lk.has(key) && !!B.lkK && B.lkK.has(key),
    open = !B.cd.has(key) && !lock,
    nm = (B.fd && B.fd.get(key) ? '防火門' : '') || (m && TAC_DMN[m.m]) || '門',
    bad = m && m.st !== 'ok' ? '（' + (m.st === 'brk' ? '鎖已破壞' : TAC_DSN[m.st]) + '）' : '';
  return { open, lock, tx: nm + bad + (lock ? '・上鎖' : open ? '・開著' : '・關著') };
}
/** 「1F 走廊 ↔ 1F-101 室」 @param {any} B @param {any} d */
const tacDrName = (B, d) => tacNm(B, d.f, d.c) + ' ↔ ' + tacNm(B, d.f, d.o);

/** 站在門的哪一側動手：熱與煙較少的那側；要穿過這扇門才到得了，就留在走得到的這側 @param {any} B @param {any} q @param {number} f @param {number} a @param {number} b @returns {number[]} [站的位置, 門的另一側] */
function tacDrSide(B, q, f, a, b) {
  const heat = (/** @type {number} */ c) => tacCel(B, f, c).h + tacCel(B, f, c).s * 0.3,
    way = (/** @type {number} */ c) => {
      if (q.f === f && q.c === c) return [];
      const e = q.f >= 0 ? null : tacBestEnt(B, q.side, f, c, false, q);
      return e
        ? [[tacEF(B, e), e.c]].concat(tacPath(B, tacEF(B, e), e.c, f, c) || [])
        : q.f >= 0
          ? tacPath(B, q.f, q.c, f, c) || []
          : [];
    },
    wa = way(a),
    wb = way(b),
    thru = (/** @type {any[]} */ w, /** @type {number} */ c) => w.some((p) => p[0] === f && p[1] === c);
  if (thru(wa, b) && !thru(wb, a)) return [b, a];
  if (thru(wb, a) && !thru(wa, b)) return [a, b];
  const d = heat(a) - heat(b);
  if (Math.abs(d) > 0.05) return d > 0 ? [b, a] : [a, b];
  return wb.length < wa.length ? [b, a] : [a, b];
}

/** 這扇門現在能做的事 @param {any} B @param {any} d @returns {Array<[string, string, string, string]>} [代號, 圖示, 名稱, 說明] */
function tacDrActs(B, d) {
  const s = tacDrState(B, d);
  if (s.open) return [['dshut', '🚪', '關上並守住', '擋住煙熱']];
  return s.lock
    ? [
        ['force', TAC_EMO.force, '破門打開', '快，開度不受控制'],
        ['dctrl', TAC_EMO.dctrl, '破鎖後門控開門', '慢，先冷卻煙層'],
      ]
    : [
        ['force', '🚪', '直接打開', '快，開度不受控制'],
        ['dctrl', TAC_EMO.dctrl, '門控開門', '慢，先冷卻煙層'],
      ];
}
/** 一組做得到嗎：'' 表示可以，其餘為原因 @param {any} B @param {any} q @param {string} k @param {any} d */
function tacDrWhy(B, q, k, d) {
  const ok = k === 'dshut' ? 'dctrl' : k,
    [c] = tacDrSide(B, q, d.f, d.c, d.o);
  return (tacCan(B, q, ok, d.f, c) || tacRefuse(B, q, ok, d.f, c) || '').replace(/^拒絕：/, '');
}
/** 對這扇門下令 @param {any} inc @param {any} B @param {string} k @param {any} d */
function tacDrGo(inc, B, k, d) {
  const qs = tacSelList(B);
  let ok = 0;
  qs.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
    const [c, o] = tacDrSide(B, q, d.f, d.c, d.o);
    if (!tacOrder(inc, q, k === 'dshut' ? 'dctrl' : k, d.f, c, i > 0, null, o)) return;
    q.dsh = k === 'dshut' ? 1 : 0;
    ok++;
  });
  if (ok && inc.hist && tacHistCmdOf(inc, B) === 'ai') tacHistSetCmd(inc, tacHistIdxOf(inc, B), 'player');
  if (qs.length > 1) msg = '下令 ' + ok + ' / ' + qs.length + ' 組';
}

/** 門的選單 @param {any} B @param {any[]} qs @param {any} d */
function tacDrMenu(B, qs, d) {
  const it = (/** @type {string} */ a, /** @type {string} */ em, /** @type {string} */ n, /** @type {string} */ x) =>
    '<button role="menuitem" data-tmenu="' + a + '"><i class="emo">' + em + '</i><span>' + n + '</span><small>' + x + '</small></button>'; // prettier-ignore
  let h =
    '<div class="tmn-t"><b>' +
    esc(tacDrName(B, d)) +
    '</b><span>' +
    (!qs.length ? '未選小組' : qs.length > 1 ? qs.length + ' 組' : esc(qs[0].cs)) +
    '</span></div><div class="tmn-no">' +
    esc(tacDrState(B, d).tx) +
    '</div>';
  if (!qs.length) h += '<div class="tmn-no">先點選小組，再點門下令</div>';
  else
    for (const [k, em, n, x] of tacDrActs(B, d)) {
      const ws = qs.map((q) => tacDrWhy(B, q, k, d)),
        ok = ws.filter((w) => !w).length;
      h += ok
        ? it('door:' + k, em, esc(n), (qs.length > 1 && ok < qs.length ? ok + '/' + qs.length + ' 組 ' : '') + x)
        : '<div class="tmn-no"><b>' + esc(n) + '</b><br>' + esc(ws[0]) + '</div>';
    }
  if (qs.length) h += it('door:room', '▸', '這個位置的其他指令', '');
  return h;
}

/** 關上指定的那扇門 @param {any} inc @param {any} B @param {any} q @param {number} dt */
function tacInDoorShut(inc, B, q, dt) {
  q.wk += dt;
  if (q.wk < 2) return;
  q.wk = 0;
  const dk = tacDK(B, q.f, q.c, q.dto),
    nm = '通往' + tacNm(B, q.f, q.dto) + '的門';
  q.dsh = 0;
  if (tacDGone(B, dk) || !tacFDClose(B, dk)) {
    radio(inc, q.cs, nm + '已經毀損，關不起來。');
    q.dto = null;
    q.task = 'idle';
    return;
  }
  B.cd.add(dk);
  q.dcd = 1;
  radio(inc, q.cs, nm + '已關上，守在門邊。' + (tacDLeak(B.dm && B.dm.get(dk)) ? '這種門煙熱還是會穿過。' : ''));
}

/** 畫一扇門的亮框 @param {any} g @param {any} G @param {any} d @param {string} col @param {number} w */
function tacDrRing(g, G, d, col, w) {
  const l = Math.min(20, G.t * 0.32);
  g.strokeStyle = col;
  g.lineWidth = w;
  scRR(g, d.x - (d.hz ? l : 7), d.y - (d.hz ? 7 : l), d.hz ? l * 2 : 14, d.hz ? 14 : l * 2, 5);
  g.stroke();
}
/** 正在下開門指令：亮出可以點的門 @param {any} g @param {any} G @param {any} B @param {number} vf @param {Set<number>} cells 可以執行的空間 @param {number} T */
function tacDrTargets(g, G, B, vf, cells, T) {
  for (const d of tacDrList(B, G, vf)) {
    if (!cells.has(d.a) && !cells.has(d.b)) continue;
    const s = tacDrState(B, { f: vf, c: d.a, o: d.b });
    if (s.open) continue;
    g.fillStyle = 'rgba(93,202,165,' + (0.16 + 0.1 * Math.sin(T * 4)).toFixed(3) + ')';
    tacDrRing(g, G, d, 'rgba(120,235,190,' + (0.65 + 0.3 * Math.sin(T * 4)).toFixed(2) + ')', 3);
    g.fill();
  }
}
/** 游標旁邊的門：亮框與說明；有畫就回傳 true（不再疊房況卡） @param {any} g @param {any} B @param {any} G @param {number} vf */
function tacDrHover(g, B, G, vf) {
  const M = tacMenuAt && tacMenuAt.hit.t === 'door' ? tacMenuAt.hit : null,
    h = TAC.hov;
  if (!M && (!h || h.pin || TAC.pin || TAC.touch || tacMenuAt)) return false;
  if (!M && TAC.ord && TAC.ord !== 'force' && TAC.ord !== 'dctrl') return false;
  const d = M || tacDrAt(B, h.x, h.y, TAC.ord ? TAC_DR_ORD : TAC_DR_MOUSE);
  if (!d || d.f !== vf) return false;
  tacDrRing(g, G, d, '#f3c43b', 3);
  if (M) return true;
  const k = tacCardK(),
    rows = [tacDrName(B, d), tacDrState(B, d).tx + (TAC.ms.length || TAC.sq ? '　點一下選要做什麼' : '')];
  g.save();
  g.font = '600 ' + 11 * k + 'px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  const w = Math.max(...rows.map((r) => g.measureText(r).width)) + 14 * k,
    x = Math.max(G.bx, Math.min(d.x - w / 2, G.bx + G.bw - w)),
    y = d.y - 50 * k < G.by ? d.y + 14 : d.y - 50 * k;
  g.fillStyle = 'rgba(16,18,24,.93)';
  scRR(g, x, y, w, 36 * k, 5);
  g.fill();
  g.fillStyle = '#eceae3';
  g.fillText(rows[0], x + 7 * k, y + 5 * k);
  g.fillStyle = '#e9c85a';
  g.fillText(rows[1], x + 7 * k, y + 20 * k);
  g.restore();
  return true;
}
