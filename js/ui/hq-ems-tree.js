// @ts-check
// 預立醫囑科技樹互動視窗：節點排版、價格與衛生局審查說明、核定按鈕（由 hq-ems.js 拆出）
'use strict';

let emsTreeOn = false;
let emsTreeSel = 'acls_recert';

// ═══════════════════════════════════════════════════════════════
// 預立醫囑科技樹互動視窗（#emsTreeModal）
// ═══════════════════════════════════════════════════════════════

function emsTreeOpen(nodeId) {
  const n = nodeId && emsProtoNode(nodeId);
  if (n) emsTreeSel = n.id;
  emsTreeOn = true;
  emsTreeRender();
}

function emsTreeClose() {
  emsTreeOn = false;
  const el = $('emsTreeModal');
  if (el) {
    el.classList.remove('open');
    el.innerHTML = '';
  }
  dirty();
  ui();
}

function emsTreeRender() {
  const el = $('emsTreeModal');
  if (!el) return;
  if (!emsTreeOn) {
    el.classList.remove('open');
    el.innerHTML = '';
    return;
  }
  emsProtoEnsure();
  const eff = emsProtoEffects();
  const selNode = emsProtoNode(emsTreeSel) || EMS_PROTO_TREE[0];
  const selSt = emsProtoStatus(selNode.id);

  // 科技樹網格座標幾何參數（px）
  const COL_W = 192;
  const ROW_H = 64;
  const NODE_W = 160;
  const NODE_H = 52;
  const PAD_X = 24;
  const PAD_Y = 42;
  const maxCol = Math.max(
    EMS_PROTO_TIERS.length - 1,
    EMS_PROTO_TREE.reduce((m, n) => Math.max(m, n.col), 0),
  );
  const maxRow = Math.ceil(EMS_PROTO_TREE.reduce((m, n) => Math.max(m, n.row), 12));
  const canvasW = PAD_X * 2 + maxCol * COL_W + NODE_W;
  const canvasH = PAD_Y + (maxRow + 0.9) * ROW_H + 20;

  const posOf = (n) => ({
    x: PAD_X + n.col * COL_W,
    y: PAD_Y + n.row * ROW_H,
  });

  // 繪製前置連線 SVG
  let edges = '';
  for (const n of EMS_PROTO_TREE) {
    const p2 = posOf(n);
    const nUnlocked = emsProtoHas(n.id);
    const nStatus = emsProtoStatus(n.id).state;
    for (const pid of n.prereqs) {
      const pn = emsProtoNode(pid);
      if (!pn) continue;
      const p1 = posOf(pn);
      const x1 = p1.x + NODE_W;
      const y1 = p1.y + NODE_H / 2;
      const x2 = p2.x;
      const y2 = p2.y + NODE_H / 2;
      const mx = (x1 + x2) / 2;
      const pUnlocked = emsProtoHas(pid);
      const cls =
        pUnlocked && nUnlocked
          ? 'ems-edge done'
          : pUnlocked && nStatus === 'available'
            ? 'ems-edge ready'
            : pUnlocked
              ? 'ems-edge part'
              : 'ems-edge';
      edges +=
        '<path class="' +
        cls +
        '" d="M' +
        x1 +
        ',' +
        y1 +
        ' C' +
        mx +
        ',' +
        y1 +
        ' ' +
        mx +
        ',' +
        y2 +
        ' ' +
        x2 +
        ',' +
        y2 +
        '"/>';
    }
  }

  // 繪製欄位標題
  let colsHtml = '';
  for (let c = 0; c < EMS_PROTO_TIERS.length; c++) {
    colsHtml +=
      '<div class="ems-tier-hd" style="left:' +
      (PAD_X + c * COL_W) +
      'px;width:' +
      NODE_W +
      'px">' +
      EMS_PROTO_TIERS[c] +
      '</div>';
  }

  // 繪製節點卡片
  let nodesHtml = '';
  /** @type {Record<string, string>} 分層清單用（不帶絕對定位） */
  const nodeBtn = {};
  for (const n of EMS_PROTO_TREE) {
    const p = posOf(n);
    const st = emsProtoStatus(n.id);
    const isSel = n.id === selNode.id;
    const eqSpec = n.reqEquip ? EMS_EQUIP_REQS[n.reqEquip] : null;
    const eqStat = n.reqEquip ? emsFleetEquipStats(n.reqEquip) : null;
    const eqMissing = !!(st.state === 'unlocked' && eqStat && eqStat.ready === 0);
    const two = emsOlmcIds().has(n.id);
    const stTxt =
      st.state === 'unlocked'
        ? eqMissing
          ? '已核定 · 缺器材'
          : two
            ? '預立醫囑'
            : '已解鎖'
        : st.state === 'olmc'
          ? (n.mdFirst ? '醫師執行 · 升級 ' : '線上醫療指導 · 升級 ') + fmtMoney(emsProtoNextCost(n.id))
          : st.state === 'available'
            ? (n.mdFirst ? '可核定醫師執行 · ' : two ? '可核定線上指導 · ' : '可解鎖 · ') +
              fmtMoney(emsProtoNextCost(n.id))
            : st.doh
              ? '衛生局未核准 · 門檻 ' + st.doh
              : st.rev
                ? '衛生局審查中 · ' + st.rev + ' 日'
                : '需前置 · ' + fmtMoney(emsProtoNextCost(n.id));
    const cls =
      'ems-node ' +
      st.state +
      (eqMissing ? ' warn-eq' : '') +
      (st.state === 'unlocked' && emsSkillShort(n.id) ? ' warn-sk' : '') +
      (isSel ? ' sel' : '');
    const body =
      '<span class="ems-node-st">' +
      stTxt +
      (eqSpec ? ' · 需' + esc(eqSpec.short) : '') +
      (st.state === 'unlocked' && emsSkillShort(n.id) ? ' · 能力不足' : '') +
      '</span>' +
      '<b class="ems-node-nm">' +
      esc(n.name) +
      '</b>' +
      '<span class="ems-node-sub">' +
      esc(n.dose) +
      '</span>';
    nodeBtn[n.id] = '<button type="button" class="' + cls + '" data-emsnode="' + n.id + '">' + body + '</button>';
    nodesHtml +=
      '<button type="button" class="' +
      cls +
      '" style="left:' +
      p.x +
      'px;top:' +
      p.y +
      'px;width:' +
      NODE_W +
      'px;height:' +
      NODE_H +
      'px" data-emsnode="' +
      n.id +
      '">' +
      body +
      '</button>';
  }

  // 手機版分層清單：依層級分段、可收合，並以狀態篩選（樹狀圖在小螢幕需要兩個方向捲動）
  const listMode = emsTreeView === 'list' || (emsTreeView === 'auto' && isMob());
  let listHtml = '';
  if (listMode) {
    const FL = [
      ['all', '全部'],
      ['avail', '可核定'],
      ['on', '已核定'],
      ['lock', '未開放'],
    ];
    const match = (st) =>
      emsTreeFilter === 'all' ||
      (emsTreeFilter === 'avail' && (st === 'available' || st === 'olmc')) ||
      (emsTreeFilter === 'on' && st === 'unlocked') ||
      (emsTreeFilter === 'lock' && st === 'locked');
    listHtml =
      '<div class="ems-lflt">' +
      FL.map(
        ([k, t]) =>
          '<button data-emstree="f:' + k + '"' + (emsTreeFilter === k ? ' class="on"' : '') + '>' + t + '</button>',
      ).join('') +
      '</div>';
    for (let c = 0; c < EMS_PROTO_TIERS.length; c++) {
      const ns = EMS_PROTO_TREE.filter((n) => n.col === c).sort((a, b) => a.row - b.row);
      const got = ns.filter((n) => emsProtoHas(n.id)).length;
      const vis = ns.filter((n) => match(emsProtoStatus(n.id).state));
      if (!vis.length) continue;
      const open = emsTreeTierOpen[c] !== undefined ? emsTreeTierOpen[c] : c === selNode.col;
      listHtml +=
        '<button class="ems-lhd' +
        (open ? ' on' : '') +
        '" data-emstree="tier:' +
        c +
        '"><span>' +
        (open ? '▾ ' : '▸ ') +
        EMS_PROTO_TIERS[c] +
        '</span><span class="sub mono">' +
        got +
        ' / ' +
        ns.length +
        '</span></button>';
      if (!open) continue;
      listHtml += '<div class="ems-lgrp">';
      for (const n of vis) listHtml += nodeBtn[n.id];
      listHtml += '</div>';
    }
  }

  // 右側臨床檢視與解鎖區
  let prereqHtml = '<div class="sub">無前置需求（基礎資格）</div>';
  if (selNode.prereqs.length) {
    prereqHtml = '<div class="ems-pre-list">';
    for (const pid of selNode.prereqs) {
      const pn = emsProtoNode(pid);
      if (!pn) continue;
      const done = emsProtoHas(pid);
      prereqHtml +=
        '<button type="button" class="ems-pre-item' +
        (done ? ' done' : '') +
        '" data-emsnode="' +
        pn.id +
        '">' +
        '<span>' +
        (done ? '✓ ' : '○ ') +
        esc(pn.name) +
        '</span>' +
        '<span class="sub">' +
        (done ? '已完成' : '尚未解鎖') +
        '</span>' +
        '</button>';
    }
    prereqHtml += '</div>';
  }

  const selEqSpec = selNode.reqEquip ? EMS_EQUIP_REQS[selNode.reqEquip] : null;
  const selEqStat = selNode.reqEquip ? emsFleetEquipStats(selNode.reqEquip) : null;
  let equipHtml = '';
  if (selEqSpec && selEqStat) {
    const okEq = selEqStat.ready > 0;
    equipHtml =
      '<div><span>車載必要器材（實戰啟動條件）</span><b style="color:' +
      (okEq ? 'var(--grn)' : 'var(--amb)') +
      '">' +
      esc(selEqSpec.label) +
      ' · 全市 ' +
      selEqStat.ready +
      ' / ' +
      selEqStat.total +
      ' 輛救護車已配備' +
      (okEq ? '（已就緒）' : '（尚未裝配）') +
      (selNode.md ? '；Doctor Car 到場時由醫師車自備' : '') +
      '</b>' +
      '<button type="button" class="ems-eq-go" data-garage="tpl:91">前往改裝 91 救護車器材櫃 →</button>' +
      '</div>';
  }

  // 價格拆解：藥材佈點、系統建置、共用設備（線上醫療指導）＋教育訓練（預立醫囑）
  const pr = emsProtoPrice(selNode.id);
  const pxRows = [];
  if (pr.stock)
    pxRows.push('藥材佈點 ' + fmtMoney(pr.stock) + '（每分隊 ' + selNode.px.s + ' 萬 × ' + pr.nst + ' 隊）');
  if (pr.sys) pxRows.push('系統建置 ' + fmtMoney(pr.sys));
  if (pr.infra) pxRows.push(esc(pr.infraN) + ' ' + fmtMoney(pr.infra) + '（每輛高級救護車一台，其他醫囑共用）');
  if (pr.train)
    pxRows.push(
      (pr.two ? '升級預立醫囑：' : '') +
        '教育訓練 ' +
        fmtMoney(pr.train) +
        '（每分隊 ' +
        selNode.px.tr +
        ' 萬 × ' +
        pr.nst +
        ' 隊）',
    );
  if (pr.op) pxRows.push('每日維運 ' + fmtMoney(pr.op) + '（核定後每日扣款）');
  const priceHtml = pxRows.length ? '<div><span>經費估算</span><b>' + pxRows.join('<br>') + '</b></div>' : '';
  // 尚未核定（或僅線上醫療指導）時：以最近 7 日實際案件回推效果
  const pvHtml =
    selSt.state !== 'unlocked'
      ? '<div class="ems-pv"><span>效果預估</span><b>' +
        emsPreviewText(emsProtoPreview(selNode.id), '本項') +
        '</b></div>'
      : '';
  let actHtml;
  const selTwo = emsOlmcIds().has(selNode.id);
  const dohC = emsDohEnsure().c;
  const dohRow =
    '<div><span>衛生局審查</span><b>審查門檻 ' +
    emsDohGate(selNode.id) +
    (selTwo ? '（升級預立醫囑 ' + (emsDohGate(selNode.id) - EMS_DOH_LV2) + '）' : '') +
    ' · 目前保守度 ' +
    Math.round(dohC) +
    '（' +
    emsDohLabel(dohC) +
    '）' +
    (emsDohSusp(selNode.id) ? '<br><span style="color:var(--red)">國賠後暫停中</span>' : '') +
    '</b></div>';
  const olmcTxt = selNode.mdFirst
    ? '⚕ 醫師執行階段：只有到場醫師能執行'
    : '☎ 線上醫療指導中：現場 EMT-P 執行前須電話請示醫師';
  if (selSt.prac) {
    actHtml =
      '<div class="ems-done-bar olmc">' +
      olmcTxt +
      '</div><button type="button" class="ems-unlock-btn" disabled>累積經驗中：再 ' +
      selSt.prac.n +
      ' 件或 ' +
      selSt.prac.d +
      ' 日</button><div class="sub" style="margin-top:4px">' +
      emsPracWhy(selSt.prac) +
      '。</div>';
  } else if (selSt.doh) {
    actHtml =
      (selSt.state === 'olmc' ? '<div class="ems-done-bar olmc">' + olmcTxt + '</div>' : '') +
      '<button type="button" class="ems-unlock-btn" disabled>衛生局保守度 ' +
      Math.round(dohC) +
      ' 高於門檻 ' +
      selSt.doh +
      '，暫不核准</button>' +
      '<div class="sub" style="margin-top:4px">處置缺失與國賠會讓衛生局更保守；一段時間平安無事、前瞻救護成功，保守度會逐日下降；和衛生局合作也會很緩慢地下降。</div>';
  } else if (selSt.rev) {
    actHtml =
      '<button type="button" class="ems-unlock-btn" disabled>衛生局審查中，約 ' +
      selSt.rev +
      ' 日後可送件</button>' +
      '<div class="sub" style="margin-top:4px">每項新醫囑都要衛生局逐案審查，一次只能審一件；層級越高審越久，衛生局保守時再多 1 日。</div>';
  } else if (selSt.state === 'olmc') {
    const c2 = emsProtoNextCost(selNode.id);
    actHtml =
      '<div class="ems-done-bar olmc">' +
      olmcTxt +
      (selNode.mdFirst ? '' : '，處置較慢，但醫師把關、失誤率大幅降低') +
      '</div>' +
      '<button type="button" class="ems-unlock-btn" data-emsunlock="' +
      selNode.id +
      '"' +
      (selSt.canAfford ? '' : ' disabled') +
      '>' +
      (selSt.canAfford ? '升級為預立醫囑（' + fmtMoney(c2) + '）' : '經費不足（需 ' + fmtMoney(c2) + '）') +
      '</button>';
  } else if (selSt.state === 'unlocked') {
    actHtml =
      selEqSpec && selEqStat && selEqStat.ready === 0
        ? '<div class="ems-done-bar warn">已核定上線 · 尚需為救護車裝配「' +
          esc(selEqSpec.short) +
          '」方可發揮實戰效力</div>'
        : '<div class="ems-done-bar">✓ 已由醫療指導委員會核定' +
          (selTwo ? '為預立醫囑：EMT-P 依標準流程直接執行' : '上線') +
          '</div>';
  } else if (selSt.state === 'available') {
    actHtml =
      '<button type="button" class="ems-unlock-btn" data-emsunlock="' +
      selNode.id +
      '"' +
      (selSt.canAfford ? '' : ' disabled') +
      '>' +
      (selSt.canAfford
        ? (selNode.mdFirst ? '核定由醫師執行（' : selTwo ? '核定為線上醫療指導（' : '核定並上線此預立醫囑（') +
          fmtMoney(emsProtoNextCost(selNode.id)) +
          '）'
        : '經費不足（需 ' + fmtMoney(emsProtoNextCost(selNode.id)) + '）') +
      '</button>' +
      (selTwo
        ? '<div class="sub" style="margin-top:4px">' +
          (selNode.mdFirst
            ? '兩階段：先由到場醫師執行，累積經驗後再開放 EMT-P'
            : '兩階段：先核定線上醫療指導（逐案電話請示醫師），累積經驗後再升級為預立醫囑（直接執行）') +
          '</div>'
        : '');
  } else if (selSt.cert) {
    actHtml =
      '<button type="button" class="ems-unlock-btn" data-hqtab="train" data-cert="sel:' +
      selSt.cert +
      '">需證照：' +
      esc(certLabel(selSt.cert)) +
      '（前往訓練中心開辦）</button>';
  } else {
    actHtml =
      '<button type="button" class="ems-unlock-btn" disabled>尚須完成 ' +
      selSt.missing.length +
      ' 項前置條件（' +
      fmtMoney(emsProtoNextCost(selNode.id)) +
      '）</button>';
  }

  // 重繪前記住樹的捲動位置，點節點時不會跳回左上角
  const wrap0 = el.querySelector('.ems-canvas-wrap');
  const keep = wrap0 ? { x: wrap0.scrollLeft, y: wrap0.scrollTop } : null;
  const ins0 = el.querySelector('.ems-insp');
  const keepIns = ins0 && emsTreeLastSel === selNode.id ? ins0.scrollTop : 0;
  el.classList.add('open');
  el.innerHTML =
    '<div class="ems-modal">' +
    '<div class="ems-mhd">' +
    '<div><b>預立醫囑<span class="ems-mhd-desc">（Prehospital Standing Orders）</span>科技樹</b><span class="sub ems-mhd-desc">港都市政府消防局醫療指導委員會 · 已核定 ' +
    eff.count +
    ' / ' +
    eff.total +
    ' 項（部分能力須到場救護車配備對應硬體方可啟動）</span></div>' +
    '<div class="ems-mhd-r">' +
    '<span class="mono" style="color:var(--amb)"><i class="ems-mhd-lb">現有經費 </i>' +
    fmtMoney(S.money) +
    '</span>' +
    ('<span class="mono" title="衛生局保守度：處置缺失與國賠會升高；一段時間平安無事會下降"><i class="ems-mhd-lb">衛生局保守度 </i><i class="mob-only">衛 </i>' +
      Math.round(emsDohEnsure().c) +
      '（' +
      emsDohLabel(emsDohEnsure().c) +
      '）</span>') +
    '<span class="sub mono ems-mhd-eff">處置最高 +' +
    Math.round((eff.spdMult - 1) * 100) +
    '% · ROSC 最高 +' +
    Math.round(eff.roscBonus * 100) +
    '%</span>' +
    '<button type="button" class="mob-only" data-emstree="view:' +
    (listMode ? 'tree' : 'list') +
    '">' +
    (listMode ? '樹狀圖' : '分層清單') +
    '</button>' +
    '<button type="button" data-emstree="close">關閉 Esc</button>' +
    '</div>' +
    '</div>' +
    '<div class="ems-mbody' +
    (listMode ? ' list' : '') +
    '">' +
    '<div class="ems-canvas-wrap">' +
    (listMode
      ? '<div class="ems-list">' + listHtml + '</div>'
      : '<div class="ems-canvas" style="width:' +
        canvasW +
        'px;height:' +
        canvasH +
        'px">' +
        colsHtml +
        '<svg class="ems-svg" width="' +
        canvasW +
        '" height="' +
        canvasH +
        '" viewBox="0 0 ' +
        canvasW +
        ' ' +
        canvasH +
        '">' +
        edges +
        '</svg>' +
        nodesHtml +
        '</div>') +
    '</div>' +
    '<aside class="ems-insp">' +
    '<div class="ems-insp-br">' +
    esc(selNode.branch) +
    ' · ' +
    EMS_PROTO_TIERS[selNode.col] +
    '</div>' +
    '<h3>' +
    esc(selNode.name) +
    '</h3>' +
    '<div class="ems-insp-kv">' +
    '<div><span>建議劑量／途徑規範</span><b class="mono">' +
    esc(selNode.dose) +
    '</b></div>' +
    '<div><span>到院前臨床適應症</span><b>' +
    esc(selNode.indication) +
    '</b></div>' +
    (selNode.contra
      ? '<div><span>禁忌症與臨床注意事項</span><b style="color:var(--amb);font-weight:500">' +
        esc(selNode.contra) +
        '</b></div>'
      : '') +
    (selNode.ctl ? '<div><span>管制藥品級別</span><b>第 ' + selNode.ctl + ' 級</b></div>' : '') +
    equipHtml +
    priceHtml +
    pvHtml +
    dohRow +
    emsSkillReqHTML(selNode.id) +
    '<div><span>實戰效益</span><b style="color:var(--grn)">' +
    esc(selNode.effectLabel) +
    '</b></div>' +
    emsTreeSeeHTML(selNode) +
    '</div>' +
    '<p class="ems-insp-desc">' +
    esc(selNode.desc) +
    '</p>' +
    (selNode.id === 'tele5g' ? ambcDemoHTML() : '') +
    emsTreePartsHTML(selNode) +
    dohRevNodeHTML(selNode.id) +
    '<div class="ems-insp-sec">前置需求（點擊跳轉）</div>' +
    prereqHtml +
    '<div class="ems-insp-act">' +
    actHtml +
    '</div>' +
    '</aside>' +
    '</div>' +
    '</div>';
  emsTreeScroll(el, keep, keepIns, selNode.id);
}

/** 核定後 5G 救護車的車內畫面會看到什麼；制度與系統類沒有動作，不寫 @param {any} n */
function emsTreeSeeHTML(n) {
  const L = [...new Set(emsNodeOrders(n).map((x) => x.id))].filter((id) => AMBC_ORD[id]).map((id) => AMBC_ORD[id].n);
  return L.length ? '<div><span>5G 救護車內看得到</span><b>' + esc([...new Set(L)].join('、')) + '</b></div>' : '';
}

/** 節點包含的用藥或處置：各自的劑量、適應症、禁忌與啟動條件 */
function emsTreePartsHTML(n) {
  if (!n.parts) return '';
  const on = emsProtoHas(n.id);
  return (
    '<div class="ems-insp-sec">包含項目（一次核定）</div>' +
    n.parts
      .map((p) => {
        const eq = p.reqEquip ? EMS_EQUIP_REQS[p.reqEquip] : null;
        const cond = [
          p.md ? '須醫師到場' : '',
          p.msu ? '須 MSU 到場' : '',
          p.need ? '須先核定「' + emsProtoNode(p.need).name + '」' + (on && emsProtoHas(p.need) ? ' ✓' : '') : '',
          eq ? '需' + eq.short : '',
        ].filter(Boolean);
        return (
          '<details class="ems-part"><summary><b>' +
          esc(p.name) +
          '</b>' +
          (cond.length ? '<span class="sub">' + esc(cond.join(' · ')) + '</span>' : '') +
          '</summary><div class="ems-insp-kv"><div><span>劑量</span><b class="mono">' +
          esc(p.dose) +
          '</b></div><div><span>適應症</span><b>' +
          esc(p.indication) +
          '</b></div><div><span>禁忌與注意</span><b style="color:var(--amb);font-weight:500">' +
          esc(p.contra) +
          '</b></div></div></details>'
        );
      })
      .join('')
  );
}

/** 醫囑樹檢視：auto 依螢幕寬度（手機用清單）、tree 樹狀圖、list 分層清單 */
let emsTreeView = 'auto';
/** 分層清單篩選：all／avail 可核定／on 已核定／lock 未開放 */
let emsTreeFilter = 'all';
/** @type {Record<number, boolean>} 分層清單各層展開狀態（未設定時只展開選取節點所在層） */
let emsTreeTierOpen = {};

/** 醫囑樹視窗按鈕（open／close 之外）：檢視切換、篩選、展開層級 */
function emsTreeAct(k) {
  const [op, v] = k.split(':');
  if (op === 'view') emsTreeView = v === 'list' ? 'list' : 'tree';
  else if (op === 'f') emsTreeFilter = v;
  else if (op === 'tier') {
    const c = Number(v);
    const cur = emsTreeTierOpen[c] !== undefined ? emsTreeTierOpen[c] : (emsProtoNode(emsTreeSel) || {}).col === c;
    emsTreeTierOpen[c] = !cur;
  } else return false;
  emsTreeRender();
  return true;
}

/** 上一次繪製時選取的節點（換節點時詳情捲回頂端） */
let emsTreeLastSel = '';

/** 還原捲動位置；首次開啟或選取的節點不在畫面內時，把它捲到樹的中央 */
function emsTreeScroll(el, keep, keepIns, id) {
  const wrap = el.querySelector('.ems-canvas-wrap');
  const ins = el.querySelector('.ems-insp');
  if (ins) ins.scrollTop = keepIns;
  const changed = emsTreeLastSel !== id;
  emsTreeLastSel = id;
  if (!wrap) return;
  if (keep) {
    wrap.scrollLeft = keep.x;
    wrap.scrollTop = keep.y;
  }
  const n = /** @type {HTMLElement | null} */ (wrap.querySelector('.ems-node.sel'));
  if (!n || (keep && !changed)) return;
  const vis =
    n.offsetLeft >= wrap.scrollLeft &&
    n.offsetLeft + n.offsetWidth <= wrap.scrollLeft + wrap.clientWidth &&
    n.offsetTop >= wrap.scrollTop &&
    n.offsetTop + n.offsetHeight <= wrap.scrollTop + wrap.clientHeight;
  if (keep && vis) return;
  wrap.scrollLeft = Math.max(0, n.offsetLeft - (wrap.clientWidth - n.offsetWidth) / 2);
  wrap.scrollTop = Math.max(0, n.offsetTop - (wrap.clientHeight - n.offsetHeight) / 2);
}
