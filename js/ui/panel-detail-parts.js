// 案件詳情面板的各區塊；每個函式回傳該區塊的 HTML 字串
'use strict';
function dSteps(inc) {
  let h = '';
  // 階段進度條
  const fr = Math.min(1, inc.work / inc.dur),
    per = 1 / inc.phs.length,
    cur = Math.min(inc.phs.length - 1, Math.floor(fr / per));
  h += '<div class="steps">';
  inc.phs.forEach((nm, i) => {
    const w = i < cur ? 100 : i > cur ? 0 : Math.round(((fr - cur * per) / per) * 100);
    h +=
      '<div class="step ' +
      (i < cur ? 'done' : i === cur && inc.work > 0 ? 'now' : '') +
      '"><i><b style="width:' +
      w +
      '%"></b></i>' +
      nm +
      '</div>';
  });
  h += '</div>';
  return h;
}
function dPhaseReq(inc) {
  let h = '';
  // 本階段所需器材
  {
    const phNow = inc.phs[Math.max(0, inc.ph)],
      req = PHREQ[phNow] || [];
    if (req.length) {
      const have = sceneEq(inc);
      const miss = req.filter((i) => !have.has(i));
      h +=
        '<div class="sub" style="margin:2px 0 6px">「' +
        phNow +
        '」需要 ' +
        req
          .map((i) => '<span style="color:' + (have.has(i) ? 'var(--grn)' : 'var(--red)') + '">' + i + '</span>')
          .join('、') +
        (miss.length
          ? '　<span style="color:var(--red)">缺件，作業暫停中</span>'
          : '　<span style="color:var(--grn)">器材齊備</span>') +
        '</div>';
    }
  }
  return h;
}
function dRequest(inc) {
  let h = '';
  // 現場請求
  if (inc.req) {
    const r = inc.req;
    h +=
      '<div class="req"><div class="txt">現場請求（' +
      r.cs +
      '）：' +
      esc(r.s) +
      '</div><div style="display:flex;gap:6px">' +
      (r.t === 'call'
        ? '<button data-req="1">回電報案人</button><button data-req="0">要求現場自行搜索</button>'
        : r.t === 'need'
          ? '<button data-req="1">同意增派' +
            LB[r.c] +
            (r.n > 1 ? ' ' + r.n + ' 輛' : '') +
            '</button><button data-req="0">現場自行處理</button>'
          : '<button data-req="1">收到</button>') +
      '<span class="sub" style="align-self:center">' +
      Math.ceil(inc.reqT) +
      ' 秒後自動處理</span></div></div>';
  }
  return h;
}
function dBlockers(inc) {
  const blk = incBlockers(inc).filter((b) => b.k === 'pol' || b.k === 'pow' || b.k === 'dry');
  if (!blk.length) return '';
  const btns = [];
  if (blk.some((b) => b.k === 'pol')) btns.push('<button data-ext="pol" class="on">立即轉報 110</button>');
  if (blk.some((b) => b.k === 'pow'))
    btns.push('<button data-ext="pow" class="on">立即通報' + powName(inc) + '斷電</button>');
  return (
    '<div class="req"><div class="txt">⚠ 現場作業卡關：' +
    blk.map((b) => b.l).join('、') +
    '（處理前作業無法推進）</div>' +
    (btns.length ? '<div style="display:flex;gap:6px;flex-wrap:wrap">' + btns.join('') + '</div>' : '') +
    '</div>'
  );
}
function dWater(inc, d) {
  let h = '';
  // 水情
  if (d.w) {
    const wo = waterOK(inc),
      eff = Math.max(0, effLines(inc) - (inc.burst > 0 ? 1 : 0)),
      tp = tankPool(inc);
    const use = wagUse(inc, eff),
      inflow = inflowOf(inc),
      net = inflow - use;
    const crew = onScene(inc).filter((u) => u.st === 'work' && CODE[u.code].cap);
    const tender = crew.filter((u) => u.code === '61'),
      pumps = crew.filter((u) => u.code !== '61');
    const wr = waterRoles(inc, pumps),
      ws = wspSrc(inc),
      relayN = wspChain(inc).relayN,
      sup = ws.kind === 'fill' ? tender : wr.sup,
      atk = wr.atk;
    const rows = [];
    for (let li = 0; li < Math.max(1, eff); li++) {
      const a = atk.length ? atk[li % atk.length] : null;
      const t = sup.length ? sup[li % sup.length] : null;
      const noz = !a
        ? '—'
        : a.code === '57'
          ? '泡沫'
          : a.code === '機'
            ? '泡沫砲'
            : a.code === '61'
              ? '移動砲塔'
              : a.code === '16'
                ? '1.5 吋'
                : li % 2
                  ? '1.5 吋'
                  : '2.5 吋';
      const wye = wyeOn(inc) && eff > 1 && li >= eff - 2;
      const src0 = ws.kind === 'draft' ? '[吸水]' : ws.kind === 'fill' ? '[槽]' : '[栓]',
        li2 = lineInfo(inc, wye ? '1.5 吋' : noz);
      rows.push(
        (ws.kind === 'shuttle'
          ? '[栓]⇢往返⇢'
          : src0 +
            (ws.kind === 'fill' ? '⇢' : '─') +
            (relayN ? '[中繼×' + relayN + ']─' : '') +
            '[' +
            (t ? t.cs : ws.kind === 'fill' ? '水庫車？' : '佔水車？') +
            ']─') +
          '[' +
          (a ? a.cs : '幫浦車？') +
          ']─' +
          (wye ? '分水器─1.5 吋' : noz) +
          '→' +
          '<br><span class="lnw">　' +
          (a ? a.cs : '幫浦車') +
          ' 出水 <b>' +
          li2[0] +
          '</b> kg/cm²（' +
          li2[1].join('、') +
          '）</span>',
      );
    }
    const chain = rows.join('<br>'),
      flow = inc.hooked || inflow > 0;
    h += fh('water', '水情', 1);
    h += wspBriefHTML(inc, use, wspLineCap(inc));
    // 載水的車一輛都還沒到：只說等車，不要顯示斷水與 0 公升
    if (!crew.length)
      return (
        h +
        '<div class="sub">幫浦車還沒到現場，到了就會佔水、佈線。' +
        (wspIsHyd(inc) ? '最近的消防栓約 ' + ws.m + ' m。' : '') +
        '</div></div>'
      );
    h +=
      '<div class="row" style="padding:2px 0;align-items:flex-start"><span class="mono" style="font-size:12px;color:var(--blu);line-height:1.7">' +
      chain +
      '</span><span class="tag" style="background:' +
      (flow ? 'var(--grn)' : wo && !inc.hook ? 'var(--amb)' : inc.hook > 0 ? 'var(--amb)' : 'var(--red)') +
      ';flex:none">' +
      (flow ? '已通水' : inc.hook > 0 ? '佔水中 ' + Math.ceil(inc.hook) + ' 秒' : wo ? '用車載水' : '未通水') +
      '</span></div>';
    h +=
      '<div class="sub">' +
      (ws.kind === 'shuttle'
        ? '無可用消防栓，大型車也進不去：幫浦車輪流往返補水，需 2 輛以上才能不斷水'
        : ws.kind === 'fill'
          ? (incNoHyd(inc) ? '國道上沒有消防栓，水帶也不能沿匝道拉上來' : '附近沒有可用消防栓（中繼也太遠）') +
            '：水庫車循環送水（卸水至移動式水槽、空車回消防栓補水，多輛輪替），幫浦車由水槽吸水'
          : ws.kind === 'draft'
            ? '消防栓太遠，附近有' + ws.nm + '：幫浦車架設吸水管取水（約 ' + wspLpm(ws.q) + ' L/min，水源不會用完）'
            : '消防栓距 ' +
              ws.d +
              ' 格（約 ' +
              ws.m +
              ' m，雙線各 ' +
              wspHoses(ws.m) +
              ' 條水帶） · 需 ' +
              wspChain(inc).n +
              ' 輛幫浦（1 佔水' +
              (relayN ? ' + ' + relayN + ' 中繼' : '') +
              '）') +
      '</div>';
    if (tenderOn(inc)) h += '<div class="twater" style="margin:4px 0">' + tenderHTML(inc) + '</div>';
    const pct = tp[1] ? Math.round((tp[0] / tp[1]) * 100) : 0;
    const src =
      wspSrcLabel(inc) +
      (wspIsHyd(inc)
        ? (hydShare(inc) < 1 ? '（共用分流）' : '') +
          (ws.m > 100
            ? '（管線 ' + ws.m + ' m，最多送 ' + wspLpm(wspCap(inc, ws, wspPumpsInChain(inc))) + ' L/min）'
            : '')
        : '') +
      (inc.hooked ? '' : '　※尚未佔水，目前使用車載水');
    h +=
      '<div class="row" style="padding:4px 0"><span class="sub">出水 ' +
      eff +
      ' 線（最多可帶 ' +
      wspLineCap(inc) +
      ' 線） · ' +
      (inc.tac ? '耗水 ' : '平均耗水 ') +
      wspLpm(use) +
      ' L/min · 供水 ' +
      wspLpm(inflow) +
      ' L/min · ' +
      src +
      ' · 淨值 ' +
      (net >= 0 ? '+' : '') +
      wspLpm(net) +
      ' L/min</span>' +
      '<span class="tag" style="background:#2a2a27;color:#c9c6bd;flex:none">佈線由現場指揮決定</span></div>';
    h +=
      '<div style="background:#2a2a27;border-radius:4px;height:7px;overflow:hidden;margin:3px 0">' +
      '<div style="height:100%;width:' +
      pct +
      '%;background:' +
      (pct < 20 ? 'var(--red)' : pct < 50 ? 'var(--amb)' : 'var(--blu)') +
      '"></div></div>';
    h +=
      (inc.burst > 0
        ? '<div class="sub" style="color:var(--red)">一線水帶爆管更換中（剩 ' + Math.ceil(inc.burst) + ' 秒）</div>'
        : '') +
      '<div class="sub">現場水量 ' +
      Math.round(tp[0]).toLocaleString() +
      ' / ' +
      tp[1].toLocaleString() +
      ' L' +
      (inc.dry ? ' · <span style="color:var(--red)">水箱見底，射水中斷</span>' : '') +
      ' · 建議 ' +
      recLines(inc) +
      ' 線</div>' +
      wuRowHTML(inc) +
      wyeHTML(inc) +
      '</div>';
  }
  return h;
}
/** 器材對症：到場後依現場判讀列出用上的器材（缺的不列） */
function dEmsGear(inc) {
  if (!inc.rev || !onScene(inc).some((u) => isEmsUnit(u) && (u.st === 'work' || u.st === 'tx'))) return '';
  const G = emsAppliedOrders(inc).gear;
  if (!G.hit.length) return '';
  return (
    '<div class="sub" style="color:var(--grn)">✓ 器材對症：' +
    G.hit.map((x) => esc(emsGearName(x.slot, x.tier)) + ' ' + emsGearPct(x.v)).join('、') +
    '</div>'
  );
}
function dMedRescue(inc, d) {
  let h = '';
  // 生命徵象 / 救助作業
  if (!d.w && (d.cls === '救護' || d.carry || d.cls === '救助')) {
    if (!(d.cls === '救助' || d.tac) && inc.pm.cc !== undefined) {
      const M = MED[inc.pm.cc],
        vs = vsShown(inc);
      const als = inc.pm.als || inc.need.some((gg) => gg.als);
      const hasALS = onScene(inc).some((u) => (u.st === 'work' || u.st === 'tx') && isAmb(u) && u.tp);
      const hf = hospFor(inc.ax, inc.ay, inc),
        hb = hf.h;
      h += fh('vital', '生命徵象', 1);
      if (vs) {
        const v = vs.v;
        h +=
          '<div class="row" style="padding:2px 0"><span class="mono" style="color:' +
          (vs.live ? 'var(--grn)' : 'var(--fg2)') +
          '">' +
          (vs.live ? '● 5G 即時' : '無線電回報') +
          '</span><span class="mono">BT ' +
          v.bt +
          '　HR ' +
          (v.hr || '—') +
          '　BP ' +
          v.bp +
          '　SpO₂ ' +
          (v.sp || '—') +
          (v.etco2 ? '　ETCO₂ ' + v.etco2 : '') +
          '　AVPU ' +
          v.av +
          '</span></div>';
      } else
        h +=
          '<div class="sub">' +
          (vsStream(inc)
            ? '5G 已連線，等待第一組量測'
            : M.lv >= 1 || isEmsCritical(inc)
              ? '尚未回報，危急個案會以無線電回報'
              : '由現場救護員掌握，非危急不另回報（研發「5G 遠距救護車」後可即時顯示）') +
          '</div>';
      h += ambcPanelHTML(inc);
      const sdx = emsShownDx(inc);
      h +=
        '<div class="kv" style="grid-template-columns:repeat(1,minmax(0,1fr))">' +
        '<div><b>主訴</b>' +
        M.n +
        '</div><div><b>主要發現</b>' +
        sdx.f +
        '</div><div><b>主懷疑</b>' +
        sdx.imp +
        (sdx.note ? ' <span class="sub">（' + sdx.note + '）</span>' : '') +
        '</div></div>';
      h += dEmsGear(inc);
      const isDoa = inc.k === 'doa' || inc.k === 'doacrime' || inc.k === 'odor' || !!(inc.pm && inc.pm.dead);
      if (isDoa) {
        h +=
          '<div class="row" style="padding:3px 0"><span class="sub">不予急救・不後送（現場保全交警方相驗）</span><span class="tag" style="background:' +
          (inc.pol === POL_ST.here ? 'var(--blu)' : 'var(--amb)') +
          '">' +
          (inc.pol === POL_ST.here ? '警方已保全' : '待警保全') +
          '</span></div>';
      } else {
        h +=
          '<div class="row" style="padding:3px 0"><span class="sub">後送 ' +
          (hb ? hb.n : '—') +
          '　預估車程 ' +
          (hb ? Math.round(hf.d / CODE['91'].s) : '—') +
          ' 秒</span><span class="tag" style="background:' +
          (als && !hasALS ? 'var(--red)' : 'var(--grn)') +
          '">' +
          (als ? (hasALS ? 'ALS 已到場' : '待 ALS') : 'BLS 處置') +
          '</span></div>';
      }
      if (inc.pm.ohca) {
        const stg = ohcaStageOf(inc);
        const rhyMap = {
          vf: 'VF 心室顫動',
          pvt: 'pVT 無脈心室頻脈',
          pea: 'PEA 無脈電氣活動',
          asystole: 'Asystole 心搏停止',
        };
        const stgLbl =
          stg === 'rosc'
            ? '<span style="color:var(--grn);font-weight:600">ROSC 恢復自發循環</span>'
            : stg === 'cpr_shock'
              ? '<span style="color:#fbbf24;font-weight:600">可電擊心律（' +
                (rhyMap[inc.pm.ohcaRhythm] || 'VF') +
                ' · 電擊 ' +
                (inc.pm.ohcaShocks || 0) +
                ' 次）</span>'
              : stg === 'cpr_nonshock'
                ? '<span style="color:#38bdf8;font-weight:600">不可電擊心律（' +
                  (rhyMap[inc.pm.ohcaRhythm] || 'PEA') +
                  ' · 持續壓胸給藥）</span>'
                : stg === 'pioneer'
                  ? '<span style="color:#34d399;font-weight:600">急救先鋒壓胸中' +
                    (inc.pioAed ? '（AED 已貼片）' : '') +
                    '</span>'
                  : '<span style="color:var(--red);font-weight:600">OHCA 待救（無脈搏）</span>';
        h += '<div class="sub">急救狀態：' + stgLbl + '</div>';
        h +=
          '<div class="sub">DA-CPR：' +
          (inc.dai === 'cpr'
            ? '<span style="color:var(--grn)">線上指導中</span>'
            : '<span style="color:var(--red)">未實施</span>') +
          ' · 急救先鋒：' +
          (inc.pio === 2
            ? '<span style="color:var(--grn)">壓胸中' + (inc.pioAed ? '（AED）' : '') + '</span>'
            : inc.pio === 1
              ? '<span style="color:var(--amb)">前往中 ' + Math.ceil(inc.pioT) + ' 秒</span>'
              : inc.pio === -1
                ? '<span style="color:var(--fg3)">暫無響應</span>'
                : '<span style="color:var(--fg3)">未推播</span>') +
          '</div>';
      }
      h += '</div>';
    } else if (d.cls === '救助' || d.tac) {
      const trap0 = inc.pm.trap || inc.pm.raftN || 1,
        saved = Math.min(trap0, Math.round(trap0 * Math.min(1, inc.work / inc.dur)));
      const ritOK = onScene(inc).some((u) => u.st === 'work' && (u.code === '71' || u.code === '搜'));
      h += '<div class="hd mt">救助作業</div>';
      h +=
        '<div class="kv"><div><b>受困</b>' +
        trap0 +
        ' 人</div><div><b>已救出</b>' +
        saved +
        ' 人</div>' +
        '<div><b>現場人力</b>' +
        onScene(inc).reduce((a, u) => a + (u.st === 'work' ? u.crew || 2 : 0), 0) +
        ' 人</div>' +
        '<div><b>備援組</b>' +
        (ritOK ? '已編成' : '未編成') +
        '</div></div>';
    }
  }
  return h;
}
