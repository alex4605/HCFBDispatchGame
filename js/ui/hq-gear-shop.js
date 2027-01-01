// 局本部裝備與車輛採購的畫面
'use strict';

// 取得局本部（成德分隊）座標並選取開啟右欄局處選單
function hqFocus(tab) {
  // 市政府、市議會不在局本部裡，直接帶到地圖上的建築
  if (PLACE[tab]) {
    placeGo(tab);
    dirty();
    ui();
    return;
  }
  if (tab) {
    const [tb, sub] = tab.split(':');
    hqTab = tb;
    hqSubTab(tb, sub);
  }
  sel = HQ_ID;
  selU = null;
  const hq = SPOT.find((s) => s.kind === 'hq');
  if (hq && hq.p) {
    const p = hq.cells && hq.cells[1] ? hq.cells[1] : hq.p;
    center({ x: p[0], y: p[1] });
  }
  dirty();
  ui();
}

function hqEnsureSt() {
  if (!shopOK(shopSt) || shopSt >= S.nst) shopSt = SPOT.findIndex((s, i) => i < S.nst && shopOK(i));
  if (shopSt < 0) shopSt = 0;
  return shopSt;
}

function hqStationSelectHTML(showEms) {
  const si = hqEnsureSt();
  let h = '<select id="selSt" style="margin:6px 0;width:100%">';
  for (let i = 0; i < S.nst; i++) {
    if (!shopOK(i)) continue;
    const us = (S.ix && S.ix.bySt[i]) || [];
    const emsN = us.filter((u) => isEmsUnit(u)).length;
    h +=
      '<option value="' +
      i +
      '"' +
      (i === si ? ' selected' : '') +
      '>' +
      (ST_FULL[SPOT[i].n] || SPOT[i].n + '分隊') +
      (showEms
        ? '（救護車 ' + emsN + ' 輛 · EMT-P ' + S.tp[i] + ' 人）'
        : '（車位 ' + stnParkN(i) + '/' + stnSlots(i) + ' · EMT-P ' + S.tp[i] + ' 人）') +
      '</option>';
  }
  return h + '</select>';
}

function hqGearTrackHTML(lineKey, onlyKeys) {
  const line = HQ_GEAR_LINES[lineKey];
  if (!line) return '';
  const bag = hqGearStore()[lineKey] || {};
  const items = onlyKeys ? line.items.filter((it) => onlyKeys.includes(it.k)) : line.items;
  let upgN = 0,
    maxN = 0;
  for (const it of items) {
    const ci = Math.max(
      0,
      it.tiers.findIndex((t) => t.id === bag[it.k]),
    );
    upgN += ci;
    maxN += it.tiers.length - 1;
  }
  let h =
    '<div class="shopg">' +
    line.title +
    ' <span class="sub">（已升級 ' +
    upgN +
    '/' +
    maxN +
    ' · 全市俯視圖同步更新）</span></div>';
  h += '<div class="hqglist">';
  for (const it of items) {
    const ci = Math.max(
      0,
      it.tiers.findIndex((t) => t.id === bag[it.k]),
    );
    const cur = it.tiers[ci];
    h +=
      '<div class="hqgcard">' +
      '<div class="hqgh"><span class="hqgl">' +
      it.label +
      '</span><span class="hqgcur">目前：' +
      cur.short +
      '</span></div>' +
      '<div class="hqgtrack">';
    for (let i = 0; i < it.tiers.length; i++) {
      const t = it.tiers[i];
      const isCur = i === ci,
        isDone = i < ci,
        isNext = i === ci + 1,
        locked = i > ci + 1;
      const canBuy = isNext && S.money >= t.c;
      if (i > 0) h += '<span class="hqgarr">→</span>';
      h +=
        '<button class="hqgstep' +
        (isCur ? ' cur' : isDone ? ' done' : isNext ? ' next' : ' lock') +
        '" data-hqgear="' +
        lineKey +
        ':' +
        it.k +
        ':' +
        t.id +
        '"' +
        (!canBuy ? ' disabled' : '') +
        ' title="' +
        esc(t.desc) +
        '">' +
        '<b>' +
        t.n +
        '</b>' +
        '<span class="mono">' +
        (i === 0 && isCur
          ? '預設'
          : isCur
            ? '✓ 配發中'
            : isDone
              ? '✓ 已超越'
              : locked
                ? '需先升前階'
                : '升級 ' + fmtMoney(t.c)) +
        '</span>' +
        '</button>';
    }
    h += '</div><div class="sub hqgdesc">' + esc((it.tiers[ci + 1] || cur).desc) + '</div></div>';
  }
  return h + '</div>';
}

function hqVehGridHTML(kind) {
  const si = hqEnsureSt();
  const st = SPOT[si],
    nm = ST_FULL[st.n] || st.n + '分隊',
    us = (S.ix && S.ix.bySt[si]) || [],
    cnt = (c) => us.filter((u) => u.code === c).length,
    full = stnFull(si);
  let h = '';
  const nu = hqLastBuy != null && findUnit(hqLastBuy);
  if (nu && vehSupports(nu.code))
    h +=
      '<div class="hqnew"><span>🚒 已增購 <b class="mono">' +
      esc(nu.cs) +
      '</b>（' +
      CODE[nu.code].n +
      '）</span><button data-garage="u:' +
      nu.id +
      '">立即改裝此車</button></div>';
  h +=
    '<div class="sub" style="margin-bottom:4px">' +
    nm +
    '現有：' +
    (us.length ? us.map((u) => u.cs).join('、') : '無') +
    '</div>' +
    '<div class="sub" style="margin-bottom:4px">' +
    STN_SIZES[stnSize(si)].n +
    '分隊・車位 ' +
    stnParkN(si) +
    ' / ' +
    stnSlots(si) +
    (full ? '，<b class="stn-warn">車庫已滿</b>：先在名冊把車移撥到別的分隊' : '') +
    '</div>';
  for (const [gn, cs] of hqVehGroups(si, kind)) {
    h += '<div class="shopg">' + gn + '</div><div class="buy hqbuy">';
    for (const c of cs) {
      const d = CODE[c];
      const tplExtra =
        vehSupports(c) && VEH_STORE.autoApply[c] ? vehDiffCost(c, vehFactoryCfg(c, false), vehGetTemplate(c)) : 0;
      const totP = d.c + tplExtra;
      h +=
        '<button data-buy="' +
        c +
        '"' +
        (full ? ' disabled title="車庫已滿"' : S.money < totP ? ' disabled title="經費不足"' : '') +
        '>' +
        '<span class="mono">' +
        unitCsNext(si, c) +
        '</span> <span class="sub">' +
        (cnt(c) ? '現有 ' + cnt(c) : '新車種') +
        '</span><br>' +
        '<span class="sub">' +
        d.n +
        (d.cap ? ' ' + d.cap + 'L' : '') +
        ' · ' +
        fmtMoney(totP) +
        (tplExtra ? '（含範本）' : '') +
        '</span></button>';
    }
    h += '</div>';
  }
  return h;
}
