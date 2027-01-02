// 水源部署圖的右側：供水狀態、改接與加開水源、自來水公司、車上水箱與每條水線，全部在這裡操作
'use strict';
/** 右側多久重算一次（毫秒） */
const WM_SIDE_MS = 250;

/** 右側內容：進了戰術指揮的案件連同每條水線，其他案件用戰略層的水線數 @param {Incident} inc */
function wmSideHTML(inc) {
  const B = inc.tac;
  if (B) return '<div class="twater">' + tacWaterHTML(inc, B, tacCapAll(inc, B), true) + '</div>';
  const eff = Math.max(0, effLines(inc) - (inc.burst > 0 ? 1 : 0)),
    cap = wspLineCap(inc),
    tp = tankPool(inc),
    row = (a, b) => '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>';
  return (
    '<div class="twater">' +
    tenderHTML(inc, true) +
    wspCardHTML(inc, wagUse(inc, eff), cap, 'map') +
    (tp[1] ? row('車上水箱', Math.round((tp[0] / tp[1]) * 100) + '%') : '') +
    wuRowHTML(inc) +
    row('水線', '出水 ' + eff + ' / 可用 ' + cap + ' 線') +
    '</div>'
  );
}
/** 右側最上面：消防栓怎麼進水、有沒有車會被水帶擋住 @param {Incident} inc */
function wmLinesHTML(inc) {
  const W = wmpOf(inc),
    row = (ico, t, btn) => '<div class="wmli">' + wmIcoSVG(ico, 22) + '<span>' + t + '</span>' + btn + '</div>';
  let h = '';
  W.lines.forEach((l, i) => {
    if (!wmpInlet(l)) return;
    const u = findUnit(l.to.id),
      hard = l.hose === 'hard',
      why = hard ? '' : wmpHardWhy(l);
    h += row(
      hard ? 'hard' : 'hose',
      '<b>' +
        (hard ? '硬管加壓抽水' : '自然進水') +
        '</b><span class="sub">' +
        (hard || why || wmHardHelps(inc, l)
          ? (u ? u.cs : '') + '・' + wmHydName(l.cells[0]) + '消防栓'
          : '水帶太長，換硬管水不會變多') +
        '</span>',
      '<button data-wmop="i' +
        i +
        '"' +
        (why ? ' disabled title="' + why + '"' : '') +
        '>' +
        (hard ? '改自然進水' : '改用硬管') +
        '</button>',
    );
  });
  const due = wmpCrossings(inc).filter((o) => o.cars.length && o.have < o.need && !o.ldh),
    st = wmpStock(inc).ramp;
  if (due.length)
    h += row(
      'ramp',
      '<b>' + due.length + ' 處水帶擋到車</b><span class="sub">沒有護橋，車要停下來拆水帶</span>',
      '<button data-wmop="b"' + (st[0] > st[1] ? '' : ' disabled title="護橋用完了"') + '>鋪護橋</button>',
    );
  return h;
}
/** 每幀：右側內容。手指按著時不重寫，點擊才不會落空 @param {Incident} inc */
function wmSidePanel(inc) {
  const now = performance.now();
  if (WMU.press || now < WMU.sideT) return;
  WMU.sideT = now + WM_SIDE_MS;
  const h = wmAtkHTML(inc) + wmLinesHTML(inc) + wmSideHTML(inc);
  if (h !== WMU.side) $('wmSide').innerHTML = WMU.side = h;
}
/** 右側的點擊；處理了就回傳 true @param {Event} e @param {Incident} inc */
function wmSideClick(e, inc) {
  const b = /** @type {HTMLElement | null} */ (evEl(e).closest('[data-wmop]')),
    foam = /** @type {HTMLElement | null} */ (evEl(e).closest('#wmSide [data-tfoam]')),
    fold = /** @type {HTMLElement | null} */ (evEl(e).closest('#wmSide [data-wmfold]'));
  if (b) {
    WMU.note = wmOp(inc, b.dataset.wmop || '');
    WMU.busy = /開始鋪設。$/.test(WMU.note) && !wmpEdited(wmpOf(inc));
  } else if (foam) {
    WMU.note = wagFoamSet(inc, inc.tac, foam.dataset.tfoam || '');
  } else if (fold) {
    // 開合記在 WMU，重寫內容後才不會自己收起來
    e.preventDefault();
    const k = fold.dataset.wmfold || '';
    WMU[k] = !WMU[k];
  } else return false;
  WMU.sideT = 0;
  return true;
}
/** 供水操作；圖上有指揮官的配置時，加開的水源也畫到圖上 @param {Incident} inc @param {string} v @returns {string} 提示 */
function wmOp(inc, v) {
  const W = wmpOf(inc);
  if (v === 'b') {
    const n = wmpRampAuto(inc);
    return n ? '鋪了 ' + n + ' 組護橋。' : '沒有剩下的護橋了';
  }
  if (v[0] === 'i') {
    // 圖上剛改過、右側還沒重寫：那條水帶可能已經不在了
    const l = W.lines[+v.slice(1)];
    return l ? wmInletTap(inc, l) : '這條水帶已經收起來了。';
  }
  if (v === 'd' && ((W.on && W.by === 'player') || wmpEdited(W))) return wmpAddSrc(inc);
  if (v[0] === 's') {
    const s = wspOf(inc).src[+v.slice(1)];
    if (!s) return '水源的清單剛更新，請再選一次。';
    const ask = wmAsk(inc, v, '改接', s.kind);
    if (ask) return ask;
  }
  return wspClick(inc, v) || wmDid(inc, v);
}
/** 按完之後說清楚做了什麼 @param {Incident} inc @param {string} v */
function wmDid(inc, v) {
  if (v[0] === 's') return '改接' + wspSrcName(wspSrc(inc)) + '，接好之前先用車上的水。';
  if (v === 'u') return '已請自來水公司加壓，到位後消防栓的水量會變多。';
  if (v === 'r') return '加了一台中繼車，水帶已經照新的分段畫在圖上。';
  if (v === 'd') return '加開了一條供水鏈，水帶已經畫在圖上，接好就會送水。';
  if (v === 'x') return '最後加開的供水鏈收起來了。';
  return '供水鏈已調整。';
}
$('wmap').addEventListener('pointerdown', (e) => {
  if (evEl(e).closest('#wmSide,#wmTray')) WMU.press = true;
});
for (const k of ['pointerup', 'pointercancel'])
  window.addEventListener(k, () => setTimeout(() => (WMU.press = false), 0));
