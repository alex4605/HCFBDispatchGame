// 「現場車輛」面板：已到場、在路上、送醫與循環送水的車，以及呼叫支援與讓車輛提前離場；入口是側欄上方與手機底部的按鈕
'use strict';

/** 離場要再按一次確認的車 */
const FLEET_ARM = { id: 0, t: 0 };

/** 現場與途中的車數 @param {any} inc */
function tacFleetCount(inc) {
  const G = tacReinfUnits(inc);
  return { on: onScene(inc).filter((u) => u.st === 'work').length, go: G.go.length, hosp: G.hosp.length };
}

/** 水源現在怎麼樣：狀態文字與顏色 @param {any} inc */
function tacWaterState(inc) {
  const inflow = inflowOf(inc),
    use = wagUse(inc, effLines(inc)),
    tp = tankPool(inc),
    tank = tp[1] ? tp[0] / tp[1] : 0;
  if (use > 0 && inflow < use * 0.95) {
    if (tank < 0.05) return ['沒水了', 'var(--red)'];
    return [
      inflow > 0 ? '水不夠用' : '只剩水箱 ' + Math.round(tank * 100) + '%',
      tank < 0.3 ? 'var(--red)' : 'var(--amb)',
    ];
  }
  if (inflow > 0) return ['供水中', 'var(--grn)'];
  return ['還沒接水', 'var(--fg2)'];
}
/** 正在出水的水線數／可用水線數 @param {any} inc @param {any} B */
const tacWaterN = (inc, B) => tacFlowing(B).length + '/' + tacCapAll(inc, B);
/** 這一案用不用得到水源部署圖 @param {any} inc @param {any} B */
const tacWaterOn = (inc, B) => !!wmBtnHTML(inc) && !!B && !B.psych && incWet(inc);

/** 車禍案件才有的「道路」按鈕，與目前封閉的車道數 @param {any} B */
const tacRoadBtnOn = (B) => !!(B && B.traf && B.traf.rd);
/** 正在看道路：街道類案件開著道路配置，道路現場則是拉遠看整段路 @param {any} B */
const tacRoadFar = (B) => (tacRsOn(B) ? tacRsFar() : !!TAC.road);
/** @param {any} B */
function tacRoadBtnSt(B) {
  const rd = B.traf.rd,
    n = rd.cl.filter((/** @type {number} */ l) => l >= 0).length;
  return n ? '封閉 ' + n + '／' + rd.ln + ' 車道' : '車道全部開放';
}

/** 側欄最上面的大按鈕：現場車輛、水源、道路 @param {any} inc @param {any} B */
function tacQuickHTML(inc, B) {
  const n = tacFleetCount(inc),
    w = tacWaterOn(inc, B) ? tacWaterState(inc) : null;
  return (
    '<div class="tqbtn">' +
    '<button data-tmpane="fleet"' +
    (TAC.mPane === 'fleet' ? ' class="on"' : '') +
    ' title="看哪些車到了、哪些在路上，叫支援，或讓車輛提前離場"><b>🚒 現場車輛</b><span>到場 ' +
    n.on +
    ' · 途中 ' +
    n.go +
    '</span></button>' +
    (w
      ? '<button data-wmap="' +
        inc.id +
        '" title="打開水源部署圖：接消防栓、拉水帶、停中繼車，看每條水線的水壓"><b>💧 水源 <i>' +
        tacWaterN(inc, B) +
        '<em> 線</em></i></b><span style="color:' +
        w[1] +
        '">' +
        w[0] +
        '</span></button>'
      : '') +
    (tacRoadBtnOn(B)
      ? '<button data-troad="1"' +
        (tacRoadFar(B) ? ' class="on"' : '') +
        ' title="' +
        (tacRsOn(B)
          ? '拉遠看整段路：車停哪裡、封幾個車道、回堵多長；再按一次拉近看救援現場'
          : '道路配置：車停哪裡、封幾個車道、拖吊順序；再按一次回到救援現場') +
        '"><b>🛣 道路</b><span>' +
        (tacRoadFar(B) ? '按這裡回現場' : tacRoadBtnSt(B)) +
        '</span></button>'
      : '') +
    '</div>'
  );
}
/** 手機底部的兩顆按鈕 @param {any} inc @param {any} B */
function tacQuickDock(inc, B) {
  const n = tacFleetCount(inc),
    w = tacWaterOn(inc, B) ? tacWaterState(inc) : null;
  return (
    '<button data-tmpane="fleet" class="' +
    (TAC.mPane === 'fleet' ? 'on' : '') +
    '" title="現場車輛與呼叫支援">🚒 車輛' +
    (n.go ? '<b class="bdg">+' + n.go + '</b>' : '') +
    '</button>' +
    (w
      ? '<button data-wmap="' +
        inc.id +
        '" class="' +
        (/red/.test(w[1]) ? 'alert' : '') +
        '" title="' +
        w[0] +
        '">💧 水源</button>'
      : '') +
    (tacRoadBtnOn(B)
      ? '<button data-troad="1" class="' +
        (tacRoadFar(B) ? 'on' : '') +
        '" title="' +
        tacRoadBtnSt(B) +
        '">🛣 道路</button>'
      : '')
  );
}

/** 一台已到場的車：在做什麼、離場按鈕 @param {any} inc @param {any} u */
function tacFleetRow(inc, u) {
  const q = tacFleetSq(inc, u),
    C = CODE[u.code],
    lv = !!(q && q.lv),
    no = lv ? '' : tacFleetNo(inc, u),
    arm = FLEET_ARM.id === u.id && performance.now() - FLEET_ARM.t < 4000,
    B = tacHistBoards(inc).find((/** @type {any} */ b) => b.sq.includes(q)),
    st = lv
      ? '收隊中'
      : q
        ? q.down
          ? 'MAYDAY'
          : (tacIn(q) ? tacFlr(B, q.f) + ' ' : '') +
            (q.task === 'idle' ? tacRibDoing(B, q) || '待命' : tacDoing(B, q) || tacQN(B, q) || '作業中')
        : u.load > 0
          ? '傷患上車中'
          : u.wd
            ? '移車中'
            : wmpChainAt(inc, u) >= 0
              ? '供水中'
              : '現場支援';
  return (
    '<div class="row trf"><span><b class="mono">' +
    esc(u.cs) +
    '</b> <span class="sub">' +
    esc((C && C.n) || u.code) +
    '</span></span><span class="tfst" style="color:' +
    (lv ? 'var(--amb)' : q && q.down ? 'var(--red)' : q && q.task === 'idle' ? 'var(--fg2)' : 'var(--grn)') +
    '">' +
    esc(st) +
    '</span>' +
    (lv
      ? '<button data-tfstay="' + u.id + '">留下來</button>'
      : '<button data-tfoff="' +
        u.id +
        '"' +
        (no ? ' aria-disabled="true" title="' + esc(no) + '"' : ' title="人員回到車上後離場返隊"') +
        (arm ? ' class="arm"' : no ? ' class="dis"' : '') +
        '>' +
        (arm ? '確定離場？' : '離場') +
        '</button>') +
    (arm ? '<span class="sub tfwarn">' + esc(tacFleetWarn(inc, u)) + '</span>' : '') +
    '</div>'
  );
}
/** 按「離場」：有後果的要再按一次 @param {any} inc @param {any} u */
function tacFleetPress(inc, u) {
  const w = tacFleetNo(inc, u) ? '' : tacFleetWarn(inc, u);
  if (w && !(FLEET_ARM.id === u.id && performance.now() - FLEET_ARM.t < 4000)) {
    FLEET_ARM.id = u.id;
    FLEET_ARM.t = performance.now();
    return;
  }
  FLEET_ARM.id = 0;
  tacFleetLeave(inc, u);
}

/** 面板內容 @param {any} inc */
function tacFleetHTML(inc) {
  const B = inc.hist ? tacHistRefBoard(inc) : inc.tac;
  if (!B) return '';
  const on = onScene(inc).filter((u) => u.st === 'work'),
    H = inc.hist && tacHistEnsure(inc),
    call = TAC.flTab === 'call',
    tab = (/** @type {string} */ k, /** @type {string} */ t, /** @type {boolean} */ sel) =>
      '<button data-tftab="' + k + '"' + (sel ? ' class="on"' : '') + '>' + t + '</button>',
    top =
      '<div class="tfhd"><div class="row"><b>🚒 現場車輛</b><button data-tmpane="fleet">✕ 關閉</button></div><div class="tftabs">' +
      tab('car', '車輛概況', !call) +
      tab('call', '呼叫支援', call) +
      '</div></div>';
  if (call)
    return (
      top +
      tacReinfHTML(inc, B, tacNoFire(B)) +
      (H
        ? '<div class="sub">' +
          (H.stageHold ? '增援到場後先到待命集結區報到，再指派分區。' : '增援到場後直接編入作業區。') +
          '</div>'
        : '')
    );
  return (
    top +
    '<div class="hd mt">已到場 <span class="sub">' +
    on.length +
    ' 台</span></div>' +
    (on.length
      ? '<div class="twater trfl">' + on.map((u) => tacFleetRow(inc, u)).join('') + '</div>'
      : '<div class="sub">還沒有車到場。</div>') +
    tacReinfUnitsHTML(inc)
  );
}
