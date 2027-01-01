// 改裝車庫：2D 器材櫃網格、規格等級標籤、頁尾結算與整頁組裝（自 js/ui/garage-view.js 拆出）
'use strict';

/** 選好的器材放在滑鼠所在格會佔哪些格、放不放得下 @param {boolean} [readOnly] */
function garagePrevCells(readOnly) {
  const cells = new Set(),
    code = garageCurCode(),
    draft = garageDraft(),
    it = GAR.selSlot ? draft.items.find((x) => x.slot === GAR.selSlot) : null;
  if (!it || !GAR.hover || readOnly) return { cells, ok: false };
  const GD = vehGrid(code, draft.body),
    d = vehItemDim(it.slot, it.tier, it.rot);
  if (!d.w || !d.h) return { cells, ok: false };
  const cx = Math.max(0, Math.min(GD.w - d.w, GAR.hover.x));
  const cy = Math.max(0, Math.min(GD.h - d.h, GAR.hover.y));
  for (let dy = 0; dy < d.h; dy++) for (let dx = 0; dx < d.w; dx++) cells.add(cx + dx + ',' + (cy + dy));
  return { cells, ok: vehCanPlace(code, draft.items, it.slot, it.tier, cx, cy, it.rot, it.slot, draft.body) };
}

/** 滑鼠移動時只更新格子的預覽框；整頁重畫會讓畫面一閃一閃 */
function garageHoverPaint() {
  const el = document.getElementById('garage');
  if (!el) return;
  const p = garagePrevCells();
  for (const c of /** @type {NodeListOf<HTMLButtonElement>} */ (el.querySelectorAll('[data-gcell]'))) {
    const on = !c.disabled && p.cells.has(c.dataset.gcell);
    c.classList.toggle('pv-ok', on && p.ok);
    c.classList.toggle('pv-bad', on && !p.ok);
  }
}

function garageGridHTML(code, cls, ev, readOnly) {
  const draft = garageDraft(),
    GD = vehGrid(code, draft.body);
  const selIt = GAR.selSlot ? draft.items.find((x) => x.slot === GAR.selSlot) : null;
  const selDim = selIt ? vehItemDim(selIt.slot, selIt.tier, selIt.rot) : null;
  const pvw = garagePrevCells(readOnly);
  let h =
    '<div class="gsec-h"><b>器材櫃空間配置（2D Grid）</b><span class="sub">' +
    cls.short +
    ' · ' +
    GD.w +
    '×' +
    GD.h +
    ' 格' +
    (readOnly ? ' · 現在不能改' : isMob() ? ' · 點器材，再點空位' : ' · 拖曳器材換位置，按 R 旋轉') +
    '</span></div>';
  h +=
    '<div class="gtools">' +
    '<button data-gact="rot"' +
    (readOnly || !selIt ? ' disabled' : '') +
    ' title="旋轉 90°（快捷鍵 R）">旋轉 90° (R)</button>' +
    '<button data-gact="pack"' +
    (readOnly ? ' disabled' : '') +
    ' title="自動整理器材至網格">自動排櫃</button>' +
    '<button data-gact="unplace"' +
    (readOnly || !selIt || selIt.x < 0 ? ' disabled' : '') +
    ' title="暫時拿起此器材">暫時拿起</button>' +
    '<button data-gact="factory"' +
    (readOnly ? ' disabled' : '') +
    ' title="恢復出廠標準配備">還原出廠</button>' +
    '<span class="sp"></span>' +
    (selIt && selDim
      ? '<span class="sub">已選：<b style="color:var(--amb)">' +
        VEH_ITEMS[selIt.slot].label +
        '</b>（' +
        selDim.w +
        '×' +
        selDim.h +
        '）</span>'
      : '<span class="sub">選一件器材才能旋轉或拿起</span>') +
    '</div>';
  const cellPx = GD.w <= 4 ? 56 : GD.w <= 5 ? 50 : 46;
  h += '<div class="gcab-wrap"><div class="gcab" style="--gw:' + GD.w + ';--gh:' + GD.h + ';--cp:' + cellPx + 'px">';
  for (let y = 0; y < GD.h; y++) {
    for (let x = 0; x < GD.w; x++) {
      const pv = pvw.cells.has(x + ',' + y);
      h +=
        '<button class="gcell' +
        (pv ? (pvw.ok ? ' pv-ok' : ' pv-bad') : '') +
        '" style="grid-column:' +
        (x + 1) +
        ';grid-row:' +
        (y + 1) +
        '" data-gcell="' +
        x +
        ',' +
        y +
        '"' +
        (readOnly ? ' disabled' : '') +
        ' aria-label="器材櫃格位 ' +
        (x + 1) +
        ',' +
        (y + 1) +
        '"></button>';
    }
  }
  for (const it of draft.items) {
    if (it.x < 0 || it.y < 0) continue;
    const meta = VEH_ITEMS[it.slot],
      td = meta && meta.tiers[it.tier];
    if (!td) continue;
    const d = vehItemDim(it.slot, it.tier, it.rot);
    const bad = ev.overlaps.includes(it.slot) || ev.outOfBounds.includes(it.slot);
    const isSel = GAR.selSlot === it.slot;
    h +=
      '<button class="gblk' +
      (isSel ? ' sel' : '') +
      (bad ? ' bad' : '') +
      (d.w === 1 ? ' slim' : '') +
      '" data-gslot="' +
      it.slot +
      '" style="grid-column:' +
      (it.x + 1) +
      ' / span ' +
      d.w +
      ';grid-row:' +
      (it.y + 1) +
      ' / span ' +
      d.h +
      ';--bc:' +
      meta.color +
      '" title="' +
      esc(
        td.n +
          '（' +
          d.w +
          '×' +
          d.h +
          '格｜' +
          td.w +
          'kg｜' +
          (td.pGen ? '+' + td.pGen + 'kW供電' : td.p + 'kW') +
          '）',
      ) +
      '">' +
      '<span class="gblkt">' +
      td.short +
      '</span>' +
      '<span class="gblkm mono">' +
      (d.w === 1 ? '' : d.w + '×' + d.h + ' · ') +
      td.w +
      'kg' +
      (d.w === 1 ? '' : td.pGen ? ' · +' + td.pGen + 'kW' : td.p ? ' · ' + td.p + 'kW' : '') +
      '</span>' +
      '</button>';
  }
  h += '</div></div>';
  const unpl = draft.items.filter((it) => it.x < 0 || it.y < 0);
  if (unpl.length) {
    h +=
      '<div class="gunpl"><div class="gunplh">待放入器材櫃（空間不足或已拿起，點選後再點上方空位放置）：</div><div class="gunplb">';
    for (const it of unpl) {
      const meta = VEH_ITEMS[it.slot],
        td = meta.tiers[it.tier],
        d = vehItemDim(it.slot, it.tier, it.rot);
      h +=
        '<button class="gchip' +
        (GAR.selSlot === it.slot ? ' sel' : '') +
        '" data-gslot="' +
        it.slot +
        '" style="border-color:' +
        meta.color +
        '"><b>' +
        td.short +
        '</b> <span class="mono">' +
        d.w +
        '×' +
        d.h +
        '</span></button>';
    }
    h += '</div></div>';
  }
  h +=
    '<div class="gsec-h" style="margin-top:6px"><b>器材櫃裝備選配與升級</b><span class="sub">選配高階電動／輕量器材可省格減重，但需考量電力與載重</span></div><div class="gitlist">';
  for (const sk of cls.itemKeys) {
    const meta = VEH_ITEMS[sk];
    if (!meta) continue;
    const isReq = vehItemReq(code, sk);
    const curIt = garageDraft().items.find((x) => x.slot === sk);
    const curTier = curIt ? curIt.tier : 'none';
    h +=
      '<div class="gitrow"><div class="gitlbl"><i style="background:' +
      meta.color +
      '"></i><b>' +
      meta.label +
      '</b><span class="sub">' +
      (isReq ? '必備' : '可選配') +
      '</span></div><div class="gitbtns">';
    for (const tk of meta.order) {
      if (tk === 'none' && isReq) continue;
      if (!vehTierAllowed(code, sk, tk)) continue;
      const t = meta.tiers[tk],
        on = curTier === tk;
      const spec =
        tk === 'none'
          ? '0格 · 0kg'
          : t.gw +
            '×' +
            t.gh +
            '格 · ' +
            t.w +
            'kg · ' +
            (t.pGen ? '+' + t.pGen + 'kW' : t.p ? t.p + 'kW' : '免電') +
            (t.cost || garageBase(garageCurUnit()) ? ' · ' + garagePriceTxt(sk, tk, fmtMoney(t.cost || 0)) : '');
      h +=
        '<button class="gitb' +
        (on ? ' on' : '') +
        '" data-gitem="' +
        sk +
        ':' +
        tk +
        '"' +
        (readOnly ? ' disabled' : '') +
        ' title="' +
        esc(garDesc(sk, tk, t)) +
        '"><b>' +
        garLvTag(sk, meta, tk) +
        t.n +
        '</b><span class="mono">' +
        spec +
        '</span></button>';
    }
    h += '</div></div>';
  }
  return h + '</div>';
}

/** 等級並列、非高低之分的選項（閃燈樣式、泡沫液種類、雲梯長度取捨、犬種、推進方式、分支模組）不標等級 */
const GAR_LV_SKIP = new Set([
  'flash',
  'foamliq_chem',
  'foamliq_cafs',
  'lad21',
  'lad31',
  'boatprop',
  'k9',
  'drone',
  'robofront',
  'robonoz',
  'robomod',
]);
const GAR_LV_TXT = ['基本', '進階', '高階', '頂規'];
/** 改裝選項的等級標籤：同一欄位依序為基本／進階／高階（未配置不標） */
function garLvTag(key, grp, tk) {
  if (tk === 'none' || GAR_LV_SKIP.has(key)) return '';
  const ks = grp.order.filter((k) => k !== 'none');
  if (ks.length < 2) return '';
  const i = ks.indexOf(tk);
  return i < 0 ? '' : '<i class="glv glv' + i + '">' + GAR_LV_TXT[Math.min(i, 3)] + '</i>';
}

function garageFootHTML(code, cls, u, ev, isTpl, readOnly) {
  let h = '';
  if (ev.errors.length) h += '<div class="gerr"><b>無法套用：</b> ' + ev.errors.map(esc).join(' · ') + '</div>';
  else if (GAR.notice) h += '<div class="gnote">' + esc(GAR.notice) + '</div>';
  const don = garageCurDon();
  if (don) {
    const baseC = CODE[code].c,
      extraV = vehExtraValue(code, ev),
      totC = baseC + extraV,
      copay = Math.max(0, totC - don.budget),
      rem = Math.max(0, don.budget - totC);
    const stLbl = ST_FULL[SPOT[GAR.donSt].n] || SPOT[GAR.donSt].n + '分隊';
    const full = stnFull(GAR.donSt),
      canAccept = ev.valid && S.money >= copay && !full;
    return (
      h +
      '<div class="gfoot">' +
      '<span class="sub">配屬 <b>' +
      esc(stLbl) +
      '</b>（呼號 <b class="mono">' +
      unitCsNext(GAR.donSt, code) +
      '</b>）· 總價 <b class="mono">' +
      fmtMoney(totC) +
      '</b>（空車 ' +
      fmtMoney(baseC) +
      '＋選配 ' +
      fmtMoney(extraV) +
      '）· ' +
      (copay > 0
        ? '<b style="color:' +
          (S.money < copay ? 'var(--red)' : 'var(--amb)') +
          '">局庫自籌補貼 ' +
          fmtMoney(copay) +
          '</b>'
        : '<b style="color:var(--grn)">捐贈預算全額支應</b>（' + lgRemTxt(rem) + '）') +
      '</span>' +
      '<span class="sp"></span>' +
      '<button data-gact="loadtpl">套用車種範本</button>' +
      '<button data-gact="acceptdon" class="gpri"' +
      (canAccept ? '' : ' disabled') +
      '>' +
      (full
        ? '車庫已滿，先移撥車輛'
        : S.money < copay
          ? '局庫自籌不足（缺 ' + fmtMoney(copay - S.money) + '）'
          : copay > 0
            ? '確認受贈交車（補貼 -' + fmtMoney(copay) + '）'
            : '確認受贈交車（全額受贈）') +
      '</button>' +
      '</div>'
    );
  }
  if (isTpl) {
    const bs = garageBatchStats(code, GAR.draft);
    const sameTpl = vehSameCfg(VEH_STORE.templates[code], GAR.draft);
    const canBatch = ev.valid && bs.diffN > 0 && S.money >= bs.totCost;
    return (
      h +
      '<div class="gfoot">' +
      (sameTpl
        ? ''
        : garageChangeHTML(garageChanges(code, VEH_STORE.templates[code], GAR.draft)) +
          '<button data-gact="revert">復原</button>') +
      '<span class="sub">範本估值 <b class="mono">' +
      fmtMoney(ev.value) +
      '</b> · 局屬待命 ' +
      cls.short +
      ' ' +
      bs.idleN +
      '/' +
      bs.tot +
      ' 輛（待變更 ' +
      bs.diffN +
      ' 輛' +
      (bs.busyN ? '，其中 ' + bs.busyN + ' 輛出勤或報停中，回隊後送廠' : '') +
      '）</span>' +
      '<span class="sp"></span>' +
      '<button data-gact="savetpl"' +
      (ev.valid && !sameTpl ? '' : ' disabled') +
      ' class="gpri">儲存為 ' +
      cls.short +
      ' 範本</button>' +
      '<button data-gact="batch"' +
      (canBatch ? '' : ' disabled') +
      ' title="' +
      (bs.diffN === 0
        ? '所有待命同型車皆已符合此範本'
        : S.money < bs.totCost
          ? '經費不足（需 ' + fmtMoney(bs.totCost) + '）'
          : '批次套用至所有待命同型車') +
      '"' +
      (GAR.downArm ? ' class="garm"' : '') +
      '>批次套用（' +
      bs.diffN +
      ' 輛 · ' +
      fmtMoney(bs.totCost) +
      '）</button>' +
      '</div>'
    );
  }
  const base = garageBase(u),
    cost = base ? vehDiffCost(code, base, GAR.draft) : 0,
    sameU = base ? vehSameCfg(base, GAR.draft) : true,
    chg = sameU ? [] : garageChanges(code, base, GAR.draft);
  const canApply = !readOnly && ev.valid && !sameU && S.money >= cost;
  return (
    h +
    '<div class="gfoot">' +
    (readOnly || sameU ? '' : garageChangeHTML(chg) + '<button data-gact="revert">復原</button>') +
    '<span class="sub">' +
    (u
      ? readOnly
        ? '<b style="color:var(--amb)">' +
          esc(u.cs) +
          '：' +
          esc(depotTxt(u) || (u.st === 'oos' ? '報停中' : '出勤中')) +
          '，回隊待命後才能改裝</b>'
        : '改裝對象：<b class="mono">' +
          esc(u.cs) +
          '</b>（' +
          esc(stName(u)) +
          '） · 淨費用 <b class="mono">' +
          fmtMoney(cost) +
          '</b>' +
          (u.refitCfg ? ' · <b style="color:var(--amb)">已採購的改裝等待送廠</b>' : '')
      : '此分類尚無現役車輛可改裝') +
    '</span>' +
    '<span class="sp"></span>' +
    '<button data-gact="loadtpl"' +
    (readOnly ? ' disabled' : '') +
    '>載入車種範本</button>' +
    '<button data-gact="unit2tpl"' +
    (ev.valid ? '' : ' disabled') +
    '>存為車種範本</button>' +
    '<button data-gact="applyunit" class="gpri"' +
    (canApply ? '' : ' disabled') +
    '>' +
    (sameU
      ? '已為目前配置'
      : !chg.length
        ? '照新位置擺好（免費）'
        : S.money < cost
          ? '經費不足（需 ' + fmtMoney(cost) + '）'
          : '確認改裝此車（-' + fmtMoney(cost) + '）') +
    '</button>' +
    '</div>'
  );
}

function garageHTML() {
  const code = garageCurCode(),
    cls = VEH_CLASSES[code];
  const u = garageCurUnit(),
    don = garageCurDon();
  const isTpl = GAR.mode === 'tpl',
    isDon = !!don;
  const readOnly = !isTpl && !isDon && (!u || u.st !== 'idle');
  const ev = vehEval(code, garageDraft());
  if (!ev) return '';
  const st = ev.stats;
  const noGrid = !!cls.noGrid,
    noCh = !!cls.noChassis;
  let topStrip;
  if (isDon) {
    const extraV = vehExtraValue(code, ev),
      totC = CODE[code].c + extraV,
      copay = Math.max(0, totC - don.budget);
    topStrip =
      '<div class="gdonbar">' +
      '<span>🎁 <b>民間捐贈交車規劃</b> · ' +
      esc(don.donor) +
      '（' +
      don.kindLbl +
      '）</span>' +
      '<span class="mono">捐贈預算 <b style="color:var(--grn)">' +
      fmtMoney(don.budget) +
      '</b></span>' +
      '<span class="mono">目前總價 <b>' +
      fmtMoney(totC) +
      '</b></span>' +
      '<span class="mono">' +
      (copay > 0
        ? '<b style="color:' +
          (S.money < copay ? 'var(--red)' : 'var(--amb)') +
          '">局庫補貼 ' +
          fmtMoney(copay) +
          '</b>'
        : '<b style="color:var(--grn)">預算充足（餘 ' + fmtMoney(don.budget - totC) + '）</b>') +
      '</span>' +
      '</div>';
  } else {
    topStrip =
      '<div class="gnav"><div class="gmode">' +
      '<button data-gmode="unit" class="' +
      (!isTpl ? 'on' : '') +
      '" title="針對單一現役車輛改裝，立即扣款生效">🔧 單車改裝</button>' +
      '<button data-gmode="tpl" class="' +
      (isTpl ? 'on' : '') +
      '" title="編輯車種標準範本，可自動套用新車或批次改裝">📋 車種範本</button>' +
      '</div><div class="gcatbar">' +
      VEH_CATS.map((ct) => {
        const cnt = isTpl ? garageCatCodes(ct.id).length : garageOwnedUnits(null, ct.id).length;
        return (
          '<button class="gcattab' +
          (GAR.cat === ct.id ? ' on' : '') +
          '" data-gcat="' +
          ct.id +
          '">' +
          ct.label +
          ' <span class="mono">' +
          cnt +
          '</span></button>'
        );
      }).join('') +
      '</div></div>';
  }
  const lvTag = cls.noLvVisual ? '專用構型' : GAR.prevLv0 ? 'Lv.0 訓練車塗裝' : 'Lv.' + st.chassisLv;
  const subMeta = cls.noLvVisual
    ? code === '艇'
      ? st.boatJet
        ? '噴流推進'
        : '螺旋槳推進'
      : st.cafs
        ? 'CAFS 泡沫砲'
        : '2.5 吋渦輪瞄'
    : (st.strobe ? 'LED 爆閃燈' : '傳統警燈') +
      (st.satcom ? ' · 衛星通訊' : st.repeater ? ' · 中繼天線' : '') +
      (st.ladH ? ' · ' + st.ladH + 'm' : '');
  const lvToggle =
    cls.noLvVisual || !st.chassisLv
      ? ''
      : '<button class="glv0' +
        (GAR.prevLv0 ? ' on' : '') +
        '" data-gact="prevlv0" title="切換檢視訓練中心 Lv.0 舊塗裝與目前改裝 Lv.' +
        st.chassisLv +
        ' 外觀差異">' +
        (GAR.prevLv0 ? '返回 Lv.' + st.chassisLv : '對照 Lv.0') +
        '</button>';
  const prevBox =
    '<div class="gprev"><canvas id="garPrev" width="236" height="72"></canvas><div class="gprev-m"><b>' +
    cls.short +
    ' · ' +
    lvTag +
    '</b><span class="sub">' +
    subMeta +
    '</span>' +
    lvToggle +
    '</div></div>';
  const perfStrip =
    '<div class="gperf-wrap">' +
    prevBox +
    '<div class="gperf">' +
    garagePerfItems(code, cls, st)
      .map((x) => '<span class="gpi">' + x + '</span>')
      .join('') +
    '</div></div>';
  return (
    '<div class="gbox">' +
    '<div class="ghd"><div><span class="hd" style="margin:0">' +
    (isDon ? '局本部秘書室 · 受贈車輛規格規劃中心' : '保養廠 · 全車系客製化改裝中心') +
    '</span><div class="sub">' +
    (isDon
      ? '於捐贈預算內自選車體升級與器材櫃裝備；若超出捐贈預算，差額將由局庫經費補貼'
      : '全 20 車系改裝與車種範本 · 2D 器材櫃網格 · 載重／電力硬上限 · Lv.0–Lv.3 俯視圖即時預覽') +
    '</div></div>' +
    '<div class="ghdr">' +
    mgmtRunBtn() +
    '<span class="gmoney">局庫經費 <b class="mono">' +
    fmtMoney(S.money) +
    '</b></span><button data-gclose="1" class="' +
    (GAR.closeArm ? 'garm' : '') +
    '">' +
    (GAR.closeArm ? '放棄變更並關閉' : '關閉 (Esc)') +
    '</button></div></div>' +
    topStrip +
    garageMetricsHTML(ev, noCh, noGrid) +
    perfStrip +
    '<div class="gbody' +
    (noGrid ? ' nogrid' : '') +
    '">' +
    '<aside class="gleft">' +
    garageLeftHTML(code, cls, u, isTpl) +
    '</aside>' +
    '<section class="gmid">' +
    garageBodyHTML(cls, noCh, noGrid, readOnly) +
    '</section>' +
    (noGrid ? '' : '<section class="gright">' + garageGridHTML(code, cls, ev, readOnly) + '</section>') +
    '</div>' +
    garageFootHTML(code, cls, u, ev, isTpl, readOnly) +
    '</div>'
  );
}
