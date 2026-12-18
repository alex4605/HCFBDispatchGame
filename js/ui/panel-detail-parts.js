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
          ? '<button data-req="1">同意增派' + LB[r.c] + '</button><button data-req="0">現場自行處理</button>'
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
  if (blk.some((b) => b.k === 'pow')) btns.push('<button data-ext="pow" class="on">立即通報電力公司斷電</button>');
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
    const use = eff * LPS * wspWyeW(inc),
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
      const src0 = ws.kind === 'draft' ? '[吸水]' : ws.kind === 'fill' ? '[槽]' : '[栓]',
        li2 = lineInfo(inc, noz);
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
          noz +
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
    const chain = rows.join('<br>');
    h += fh('water', '水情', 1);
    h += wspCardHTML(inc, use, wspLineCap(inc));
    h +=
      '<div class="row" style="padding:2px 0;align-items:flex-start"><span class="mono" style="font-size:12px;color:var(--blu);line-height:1.7">' +
      chain +
      '</span><span class="tag" style="background:' +
      (wo ? 'var(--grn)' : inc.hook > 0 ? 'var(--amb)' : 'var(--red)') +
      ';white-space:nowrap">' +
      (wo ? '已通水' : inc.hook > 0 ? '佔水中 ' + Math.ceil(inc.hook) + ' 秒' : '未通水') +
      '</span></div>';
    h +=
      '<div class="sub">' +
      (ws.kind === 'shuttle'
        ? '無可用消防栓，大型車也進不去：幫浦車輪流往返補水，需 2 輛以上才能不斷水'
        : ws.kind === 'fill'
          ? '附近沒有可用消防栓（中繼也太遠）：水庫車循環送水（卸水至移動式水槽、空車回消防栓補水，多輛輪替），幫浦車由水槽吸水'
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
            ? '（管線 ' + ws.m + ' m，最多送 ' + wspLpm(wspChainCap(ws.m, wspPumpsInChain(inc), ws.elev)) + ' L/min）'
            : '')
        : '') +
      (inc.hooked ? '' : '　※尚未佔水，目前使用車載水');
    h +=
      '<div class="row" style="padding:4px 0"><span class="sub">出水 ' +
      eff +
      ' 線（最多可帶 ' +
      wspLineCap(inc) +
      ' 線） · 耗水 ' +
      wspLpm(use) +
      ' L/min · 供水 ' +
      wspLpm(inflow) +
      ' L/min · ' +
      src +
      ' · 淨值 ' +
      (net >= 0 ? '+' : '') +
      wspLpm(net) +
      ' L/min</span>' +
      '<span class="tag" style="background:#2a2a27;color:#c9c6bd;white-space:nowrap">佈線由現場指揮決定</span></div>';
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
      ' 線</div></div>';
  }
  return h;
}
function dMedRescue(inc, d) {
  let h = '';
  // 生命徵象 / 救助作業
  if (!d.w && (d.cls === '救護' || d.carry || d.cls === '救助')) {
    if (!(d.cls === '救助' || d.tac) && inc.pm.cc !== undefined) {
      const M = MED[inc.pm.cc],
        v1 = inc.pm.vs1,
        v2 = inc.pm.vs2;
      const als = inc.pm.als || inc.need.some((gg) => gg.als);
      const hasALS = onScene(inc).some((u) => (u.st === 'work' || u.st === 'tx') && isAmb(u) && u.tp);
      const hf = hospFor(inc.ax, inc.ay, inc),
        hb = hf.h;
      h += fh('vital', '生命徵象', 1);
      const row = (v, lb) =>
        v
          ? '<div class="row" style="padding:2px 0"><span class="mono" style="color:var(--fg2)">' +
            lb +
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
            '</span></div>'
          : '<div class="sub">' + lb + '：尚未測量</div>';
      const sdx = emsShownDx(inc);
      h += row(v1, '第一組');
      h += row(v2, inc.pm.ohcaRosc ? 'ROSC 回傳' : '第二組');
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
      const isDoa = inc.k === 'doa' || inc.k === 'doacrime' || inc.k === 'odor' || !!(inc.pm && inc.pm.dead);
      if (isDoa) {
        h +=
          '<div class="row" style="padding:3px 0"><span class="sub">不予急救・不後送（現場保全交警方相驗）</span><span class="tag" style="background:' +
          (inc.pol === 2 ? 'var(--blu)' : 'var(--amb)') +
          '">' +
          (inc.pol === 2 ? '警方已保全' : '待警保全') +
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
        const stg = typeof ohcaStageOf === 'function' ? ohcaStageOf(inc) : 'arrest';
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
      const trap0 = inc.pm.trap || 1,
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
/** 回撥查證卡（報案講不清楚：小朋友報案、疑似惡作劇或謊報） */
function dCallback(inc) {
  if (typeof unclearCanCallback !== 'function' || !unclearCanCallback(inc)) return '';
  return (
    '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(148,163,184,.5);background:rgba(20,26,34,.85)">' +
    '<div style="color:#cbd5e1;font-weight:700;font-size:12px">📞 報案內容不清楚</div>' +
    '<div class="sub" style="margin:3px 0 6px">報案人講不清楚、斷線或可疑時，可回撥查證（耗時 12 秒）：可能有大人接聽說明病況、家長證實是惡作劇，也可能無人接聽或無法回撥。真的小朋友報案和惡作劇聽起來很像，寧可錯派也不要漏派。</div>' +
    '<button data-cb="1">回撥查證</button></div>'
  );
}
/** 岸際搜索卡：持續搜索或提早結束（提早結束扣評鑑，可能引來議員關切） */
function dShore(inc) {
  if (!inc || inc.k !== 'shore') return '';
  return (
    '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(96,165,250,.5);background:rgba(16,26,40,.85)">' +
    '<div style="color:#bfdbfe;font-weight:700;font-size:12px">🔎 岸際搜索（溺者未尋獲）</div>' +
    '<div class="sub" style="margin:3px 0 6px">溺者第一時間沒找到，家屬在岸邊等。搜索要持續一段時間，人車會被佔住；沒派、逾時或提早結束都會扣評鑑，並有中等機率引來議員關切。</div>' +
    '<button data-shend="1">提早結束搜索</button></div>'
  );
}

/** 語言不通卡：轉接三方通譯 */
function dLang(inc) {
  const pm = inc && inc.pm;
  if (!pm || !pm.lang || pm.langOk || inc.rev || typeof LANG === 'undefined') return '';
  const L = LANG.find((x) => x.k === pm.lang.k);
  if (!L) return '';
  return (
    '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(250,204,21,.5);background:rgba(40,34,12,.85)">' +
    '<div style="color:#fde68a;font-weight:700;font-size:12px">🌐 語言不通（' +
    L.n +
    '）</div>' +
    '<div class="sub" style="margin:3px 0 6px">報案人是' +
    pm.lang.who +
    '，只聽得懂手機定位，病況與嚴重度不明。轉接' +
    L.via +
    '可問清楚，但要多花一點時間；也可以先派，到場再比手畫腳。</div>' +
    '<button data-lang="1">轉接三方通譯</button></div>'
  );
}

function dNurseTriage(inc) {
  const nt = inc && inc.nurseTriage;
  if (!nt || inc.rev) return '';
  if (nt.action === 'escalated') {
    return (
      '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(239,68,68,.55);background:rgba(48,14,18,.78)">' +
      '<div style="color:#fca5a5;font-weight:700;font-size:12px">⚠ 分流護理師複評警示</div>' +
      '<div class="sub" style="margin-top:3px">病患複評時症狀加劇，已中止非緊急勸導，請立即派遣救護車！</div></div>'
    );
  }
  if (nt.nonUrgent) {
    return (
      '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(93,202,165,.55);background:rgba(12,32,28,.82)">' +
      '<div class="row" style="padding:0"><span style="color:#86efac;font-weight:700;font-size:12px">🩺 分流護理師檢傷 · TTAS 第 ' +
      nt.ttas +
      ' 級</span><span class="tag" style="background:#1a6b54;color:#ecfdf5">不緊急建議</span></div>' +
      '<div class="sub" style="margin:4px 0 6px">' +
      esc(nt.reason) +
      '</div>' +
      (nt.action === 'defer'
        ? '<div class="sub" style="color:#86efac;margin-bottom:5px">✓ 已列為次優先緩派（時限已延長 +120 秒）</div>'
        : '') +
      '<div class="row" style="padding:0;gap:6px;flex-wrap:wrap">' +
      '<button data-ntriage="advise" class="on">線上衛教勸導自行就醫（免派車）</button>' +
      (nt.action !== 'defer' ? '<button data-ntriage="defer">列為次優先緩派（+120s）</button>' : '') +
      '</div></div>'
    );
  }
  if (nt.flaggedCrit) {
    return (
      '<div class="card" style="margin:6px 0;padding:7px 10px;border:1px solid rgba(251,191,36,.48);background:rgba(36,24,10,.78)">' +
      '<div style="color:#fde68a;font-weight:700;font-size:12px">🩺 分流護理師預警 · TTAS 第 ' +
      nt.ttas +
      ' 級</div>' +
      '<div class="sub" style="margin-top:2px">' +
      esc(nt.reason) +
      '</div></div>'
    );
  }
  return '';
}
function dEqNeeds(inc, fw) {
  let h = '';
  // 現場器材需求
  const doneN = inc.need.filter((g, i) => fw[i] >= g.n).length;
  h += fh('eqneed', '現場器材需求 ' + doneN + '/' + inc.need.length + ' 項', 1);
  const seenK = {};
  inc.need.forEach((g, i) => {
    const bk = g.k || 'other';
    if (!seenK[bk]) {
      seenK[bk] = 1;
      h +=
        '<div class="sub" style="margin:6px 0 2px;color:var(--fg3)">' + ((EQK[bk] && EQK[bk].l) || '其他') + '</div>';
    }
    const ok = fw[i] >= g.n,
      codes = g.c.join('/'),
      cTxt = g.c.length >= 12 ? '各類車輛' : codes;
    h +=
      '<div class="row" style="padding:2px 0;align-items:baseline"><span class="mono" style="flex:none;white-space:nowrap;color:' +
      (ok ? 'var(--grn)' : 'var(--fg)') +
      '">' +
      g.l +
      '</span><span class="mono" style="min-width:0;text-align:right;overflow-wrap:anywhere;color:' +
      (ok ? 'var(--grn)' : 'var(--amb)') +
      '" title="' +
      esc(codes) +
      '">' +
      fw[i] +
      '/' +
      g.n +
      '<span class="sub"> (' +
      cTxt +
      ')</span></span></div>';
  });
  h += '</div>';
  return h;
}
function dExternal(inc) {
  let h = '';
  // 外部支援與線上指導
  const Kx = KIND[inc.k];
  h +=
    fh('ext', '外部支援', 1) + '<div class="row" style="padding:0;gap:6px;justify-content:flex-start;flex-wrap:wrap">';
  h +=
    inc.pol === 0
      ? '<button data-ext="pol"' + (inc.rev && Kx.pol ? ' class="on"' : '') + '>轉報 110</button>'
      : inc.pol === 1
        ? '<span class="tag" style="background:var(--amb)">警方出動中 ' + Math.ceil(inc.polT) + ' 秒</span>'
        : '<span class="tag" style="background:var(--grn)">警方已到場</span>';
  h +=
    inc.pow === 0
      ? '<button data-ext="pow"' + (inc.rev && Kx.pow ? ' class="on"' : '') + '>通報電力公司斷電</button>'
      : inc.pow === 1
        ? '<span class="tag" style="background:var(--amb)">電力公司處理中 ' + Math.ceil(inc.powT) + ' 秒</span>'
        : '<span class="tag" style="background:var(--grn)">已確認斷電</span>';
  h += maHTML(inc);
  h += !inc.epa
    ? '<button data-ext="epa"' +
      (EPA_K(inc.k) ? ' class="on"' : '') +
      ' title="環境部毒化災應變隊：所有案件皆可主動呼叫，集結約 5～8 分鐘，精通化物辨識、氣體偵檢、止漏與除污">呼叫毒化災應變隊</button>'
    : inc.epa === 1
      ? '<span class="tag" style="background:#7f77dd;color:#fff">毒化隊集結中 ' + fmt(inc.epaT) + '</span>'
      : inc.epa === 2
        ? '<span class="tag" style="background:#7f77dd;color:#fff">毒化隊前往中 ' + Math.ceil(inc.epaT) + ' 秒</span>'
        : '<span class="tag" style="background:var(--grn)">毒化災應變隊已到場</span>';
  if (EPA_K(inc.k) && !inc.epa)
    h += '<span class="sub">建議呼叫毒化災應變隊（集結約 5～8 分鐘，精通化物辨識、止漏與除污）</span>';
  if (Kx.defl && !inc.defl && !inc.train) h += '<button data-defl="1">轉報' + Kx.defl + '</button>';
  if (Kx.police) h += '<span class="sub">本案由警方轉報，現場已有警力</span>';
  if (inc.rev && Kx.pol && inc.pol < 2) {
    const citPre = typeof tacIsCitKind === 'function' && tacIsCitKind(inc.k);
    const preMsg =
      inc.k === 'dv'
        ? '警方未到場前可先行進入戰術指揮，但施暴方尚未隔離、直接接觸受傷風險極高；請儘速轉報 110 協助隔離施暴方'
        : citPre
          ? '警方未到場前可先行進入戰術指揮，但缺乏警力保護遇攻擊受傷風險大增；警方到場時衛生局將同步抵達'
          : '此類案件須警方到場才能繼續處置';
    h += '<span class="sub" style="color:var(--amb)">' + preMsg + '</span>';
  }
  if (inc.rev && Kx.pow && inc.pow < 2) h += '<span class="sub" style="color:var(--amb)">未確認斷電前不得射水</span>';
  const deadCase = inc.pm.cc !== undefined && MED[inc.pm.cc] && MED[inc.pm.cc].dead;
  if (!inc.dai) {
    if (deadCase) h += '<button data-dai="dead">確認明顯死亡徵象</button>';
    else if (Kx.cls === '救護') h += '<button data-dai="cpr">轉接 DA-CPR</button>';
    if (inc.k === 'birth') h += '<button data-dai="birth">線上生產指導</button>';
    if (Kx.cls === '救助' && !deadCase) h += '<button data-dai="bleed">線上止血指導</button>';
    if (Kx.fire || Kx.hoax) h += '<button data-dai="esc">指導疏散避難</button>';
  } else h += '<span class="tag" style="background:var(--blu)">線上指導中</span>';
  if (Kx.cls === '救護' && !deadCase) {
    h +=
      inc.pio === 0
        ? '<button data-ext="pio" title="向周邊志願 CPR／AED 人員發送推播，提前到場壓胸">推播急救先鋒</button>'
        : inc.pio === 1
          ? '<span class="tag" style="background:var(--amb)">急救先鋒前往中 ' +
            Math.ceil(inc.pioT) +
            ' 秒' +
            (inc.pioAed ? '（AED）' : '') +
            '</span>'
          : inc.pio === 2
            ? '<span class="tag" style="background:var(--grn)">急救先鋒壓胸中' +
              (inc.pioAed ? '（AED）' : '') +
              '</span>'
            : '<span class="tag" style="background:#3a3a35;color:var(--fg2)">急救先鋒無響應／已解除</span>';
    // Doctor Car／MSU：由分流護理師向醫院請求，玩家無法主動派遣
    const dcTag = (v, t, nm, col) =>
      v === 1
        ? '<span class="tag" style="background:' + col + '">' + nm + ' 前往中 ' + Math.ceil(t || 0) + ' 秒</span>'
        : v === 2
          ? '<span class="tag" style="background:var(--grn)">' + nm + ' 到場</span>'
          : v === -1
            ? '<span class="tag" style="background:#3a3a35;color:var(--fg2)">' + nm + ' 無法支援</span>'
            : '';
    h += dcTag(inc.dc, inc.dcT, '🩺 Doctor Car', '#be185d') + dcTag(inc.msu, inc.msuT, '🧠 MSU', '#7c3aed');
  }
  h += '</div></div>';
  return h;
}
function dPackages(inc, d) {
  let h = '';
  // 分類派遣（ARR 編組）
  h += fh('pkg', '分類派遣（ARR 編組）', 1);
  const apInc = isAirportInc(inc);
  const availOf = (pk) => {
    let need = 0,
      got = 0;
    const opt = { lim: pk.lim, st: pk.st },
      used = new Set();
    for (const it of pk.l) {
      const codes = ALT[it[0]] || [it[0]];
      need += it[1];
      let n2 = 0;
      for (const u of S.units) {
        if (used.has(u.id) || u.st !== 'idle') continue;
        const arffSub =
          apInc && u.code === '機' && codes.some((c) => c === '11' || c === '16' || c === '57' || c === '51');
        if (codes.indexOf(u.code) < 0 && !arffSub && !(u.usar && codes.indexOf('搜') >= 0)) continue;
        if (!limOK(u, codes, opt, inc)) continue;
        if (it[2] && isAmb(u) && tpFree(u.si) <= 0 && !(typeof civHasPhoenix === 'function' && civHasPhoenix(u.si)))
          continue;
        if (etaTo(u, inc) === null) continue;
        used.add(u.id);
        n2 += u.code === '95' && codes.indexOf('91') >= 0 ? Math.min(3, it[1] - n2) : 1;
        if (n2 >= it[1]) break;
      }
      got += Math.min(it[1], n2);
    }
    return [got, need];
  };
  const fwA = fill(inc, 0),
    unmet = inc.need.filter((g2, i2) => fwA[i2] < g2.n); // 以未滿足需求計算各編組涵蓋度，挑出最佳建議
  // 模擬把編組逐車派到現場：每輛車補上它能滿足的未滿足需求列（BLS 救護車不算補到 ALS 需求）；
  // 補不到任何缺口的車算「多派」，用來壓低派太多車的編組（例：明顯死亡只需一輛 BLS）
  const fitOf = (pk) => {
    const rem = unmet.map((g2) => g2.n - fwA[inc.need.indexOf(g2)]);
    let gain = 0,
      waste = 0,
      alsWaste = 0;
    for (const it of pk.l) {
      const codes = ALT[it[0]] || [it[0]];
      for (let k = 0; k < it[1]; k++) {
        let hit = 0,
          alsHit = 0;
        unmet.forEach((g2, j) => {
          if (rem[j] <= 0 || (g2.als && !it[2]) || !codes.some((cd) => g2.c.indexOf(cd) >= 0)) return;
          rem[j]--;
          gain += 1 / Math.max(1, g2.c.length);
          hit = 1;
          if (g2.als) alsHit = 1;
        });
        if (!hit) waste++;
        else if (it[2] && !alsHit) alsWaste++;
      }
    }
    return { gain, waste, alsWaste };
  }; // 涵蓋度依器材專屬程度加權：越少車種有的器材越重要
  const sizeOf = (pk) => pk.l.reduce((a, it) => a + it[1], 0);
  const tags = new Set();
  if (d.mci) tags.add('mci');
  if (d.hz) tags.add('hz');
  if (['tanker', 'chemfire', 'gasstn'].indexOf(inc.k) >= 0) tags.add('hzf');
  if (d.tac) tags.add('tac');
  if (d.road) tags.add('road');
  if (inc.k === 'evfire' || inc.k === 'solarfire') tags.add('ev');
  if (inc.k === 'grassfire' || inc.k === 'forest') tags.add('grass');
  if (inc.k === 'forest' || (d.fire && d.z === 'forest')) tags.add('mtn');
  if (d.cls === '公務') tags.add('duty');
  if (['drown', 'swift', 'mob', 'kayak', 'fishing', 'diveacc'].indexOf(inc.k) >= 0) tags.add('water');
  if (['collapse', 'slide', 'majorind', 'gasblast'].indexOf(inc.k) >= 0) tags.add('usar');
  if (inc.k === 'ship') tags.add('ship');
  if (['aircraft', 'airlanding'].indexOf(inc.k) >= 0) tags.add('air');
  if (inc.k === 'tunnel') tags.add('tunnel');
  if (['psych', 'crisis', 'selfharm', 'suicall', 'dv', 'campus'].indexOf(inc.k) >= 0) tags.add('behav');
  if (inc.pm && (inc.pm.ohca || (inc.k === 'traumaohca' && !inc.pm.dead))) tags.add('ohca');
  const portInc = isPortInc(inc);
  if (apInc) tags.add('arff');
  if (portInc) tags.add('port');
  const scoreOf = (pk) => {
    // 港務／機場消防只在港區、機場案件建議（仍可手動呼叫）
    if ((pk.lim === 'port' && !portInc) || (pk.lim === 'arff' && !apInc)) return -1;
    const f = fitOf(pk);
    if (f.gain <= 0) return -1;
    return (
      f.gain +
      (pk.cls.indexOf(d.cls) >= 0 ? 0.6 : 0) +
      (pk.tag ? (tags.has(pk.tag) ? 0.9 : -0.8) : 0) -
      0.35 * f.waste -
      0.15 * f.alsWaste -
      0.02 * sizeOf(pk)
    );
  };
  let bestPkg = -1,
    bestV = 0;
  PKG.forEach((pk0, i) => {
    const pk = i < 3 ? lvPk(i, inc.al | 0) : pk0;
    const v = scoreOf(pk);
    const av = availOf(pk);
    if (av[0] > 0 && v > bestV) {
      bestV = v;
      bestPkg = i;
    }
  });
  const upBtn = () => {
    const al = inc.al | 0,
      on = al >= 1 && al < 3,
      av = availOf(lvPk(Math.min(al, 2), al));
    return (
      '<button data-up="1" style="grid-column:1/-1;border-color:var(--amb)"' +
      (on && av[0] > 0 ? '' : ' disabled') +
      '>▲ 升級' +
      (on
        ? ' → ' + LVN[al + 1] + '火警（' + av[0] + '/' + av[1] + ' 可用）'
        : al < 1
          ? '（請先派遣一級火警）'
          : '（已達三級）') +
      '</button>'
    );
  };
  // 案類 ARR：依案類（與報案主訴）預設的初派編組，可在救災救護指揮中心自訂
  if (typeof arrFor === 'function') {
    const ak = arrKey(inc),
      al = arrFor(inc),
      av = availOf({ l: al }),
      cus = arrCustom(ak);
    h +=
      '<div class="pkg"><button data-arrsend="1" style="grid-column:1/-1;border-color:var(--grn)"' +
      (av[0] === 0 ? ' disabled' : '') +
      ' title="在局本部「救災救護指揮中心」可自訂各案類 ARR"><b>依 ARR 派遣</b> <span class="sub">' +
      esc(arrName(ak)) +
      (cus ? '（自訂）' : '') +
      '</span><br><span class="sub">' +
      esc(arrText(al)) +
      ' · <span style="color:' +
      (av[0] >= av[1] ? 'var(--grn)' : av[0] > 0 ? 'var(--amb)' : 'var(--fg3)') +
      '">' +
      av[0] +
      '/' +
      av[1] +
      ' 可用</span></span></button></div>';
  }
  PKGG.forEach((gname) => {
    h +=
      '<div class="sub" style="margin:5px 0 3px;color:var(--fg3)">' +
      gname +
      '</div><div class="pkg">' +
      (gname === '火警分級' && d.fire ? upBtn() : '');
    const order = PKG.map((pk, i) => i)
      .filter((i) => PKG[i].g === gname)
      .sort((a, b2) => (a < 3 ? -1e9 + a : -scoreOf(PKG[a])) - (b2 < 3 ? -1e9 + b2 : -scoreOf(PKG[b2])));
    order.forEach((i) => {
      const pk = i < 3 ? lvPk(i, inc.al | 0) : PKG[i];
      const av = availOf(pk),
        rel = pk.cls && pk.cls.indexOf(d.cls) >= 0,
        best = i === bestPkg;
      const dis = av[0] === 0 ? ' disabled' : '';
      const col = av[0] >= av[1] ? 'var(--grn)' : av[0] > 0 ? 'var(--amb)' : 'var(--fg3)';
      h +=
        '<button data-pkg="' +
        i +
        '"' +
        dis +
        (rel ? ' style="border-color:var(--line2);box-shadow:inset 2px 0 0 var(--blu)"' : '') +
        ' title="' +
        pk.l.map((x) => LB[x[0]] + '×' + x[1] + (x[2] ? '(ALS)' : '')).join('、') +
        '">' +
        (best
          ? '<span style="color:#111110;background:var(--grn);border-radius:3px;padding:0 4px;font-size:10px;margin-right:3px">建議</span>'
          : '') +
        pk.n +
        '<br><span class="sub" style="color:' +
        col +
        '">' +
        (av[1] ? av[0] + '/' + av[1] + ' 可用' : '已派遣') +
        '</span></button>';
    });
    h += '</div>';
  });
  h += '</div>';
  return h;
}
function dOnScene(inc) {
  let h = '';
  // 現場編組
  const asg = onScene(inc);
  if (asg.length) {
    h += '<div class="hd mt">現場編組 ' + asg.length + ' 輛</div>';
    asg.forEach((u) => {
      const cap = CODE[u.code].cap;
      const cov = inc.need.filter((g) => match(g, u)).map((g) => g.l);
      const miss = !cov.length && inc.need.some((g) => g.c.indexOf(u.code) >= 0 && g.als && !u.tp);
      h +=
        '<div class="row"><span class="mono">' +
        u.cs +
        (u.lead ? ' <span style="color:#d9a93a">帶隊官</span>' : '') +
        ' <span class="sub">' +
        CODE[u.code].n +
        (cov.length
          ? ' · 支援 ' + cov.join('、')
          : miss
            ? ' · <span style="color:var(--amb)">車上無 EMT-P，未計入 ALS 需求</span>'
            : '') +
        (cap ? ' · ' + Math.round(u.tank) + '/' + cap + 'L' : '') +
        (u.mode
          ? ' · ' +
            u.mode +
            ' ' +
            u.crew +
            ' 人' +
            (u.volEms ? '（🦅鳳凰義消·Scoop&Run）' : u.tp ? '、EMT-P' : '、無 P')
          : '') +
        ' · ' +
        ST[u.st][0] +
        (u.jam >= 2 ? '（塞車）' : u.jam === 1 ? '（緩行）' : '') +
        (u.turn > 0 ? '（整裝）' : '') +
        '</span></span><button data-rc="' +
        u.id +
        '">撤回</button></div>';
    });
  }
  return h;
}
function dIndividual(inc) {
  let h = '';
  // 個別派遣
  const sg = suggested(inc),
    apInc = isAirportInc(inc),
    portInc = isPortInc(inc);
  const idle = S.units
    .filter((u) => u.st === 'idle' && (u.lim !== 'port' || portInc))
    .map((u) => ({
      u,
      e: etaTo(u, inc),
      ok: sg.some((g) => match(g, u)),
      near: sg.some((g) => g.c.indexOf(u.code) >= 0),
      ap: (apInc && u.lim === 'arff') || (portInc && u.lim === 'port') ? 1 : 0,
    }))
    .sort((a, b) => b.ap - a.ap || b.ok - a.ok || (a.e === null ? 9999 : a.e) - (b.e === null ? 9999 : b.e));
  h += fh('indiv', '個別派遣 · 待命 ' + idle.length + ' 輛', 1) + '<div class="indivg">';
  idle.slice(0, 18).forEach((o) => {
    const u = o.u,
      unreach = o.e === null;
    let btn;
    if (unreach) btn = '<span class="sub">無法進場</span>';
    else if (isAmb(u)) {
      const free = tpFree(u.si);
      const hasPh = free <= 0 && typeof civHasPhoenix === 'function' && civHasPhoenix(u.si);
      const canAls = free > 0 || hasPh;
      const wantA = sg.some((g) => g.als && (g.c.indexOf('91') >= 0 || g.c.indexOf('95') >= 0));
      btn =
        '<span style="display:flex;gap:4px"><button data-send="' +
        u.id +
        '" data-mode="BLS"' +
        (o.ok && !wantA ? ' class="on"' : '') +
        '>BLS</button><button data-send="' +
        u.id +
        '" data-mode="ALS"' +
        (hasPh ? ' title="由鳳凰救護義消第三人隨車協勤升級 3 人 ALS 編組"' : '') +
        (!canAls ? ' disabled' : wantA ? ' class="on"' : '') +
        '>' +
        (hasPh ? 'ALS·鳳凰' : 'ALS') +
        '</button></span>';
    } else btn = '<button data-send="' + u.id + '"' + (o.ok ? ' class="on"' : '') + '>出動</button>';
    const cov = sg.filter((g) => match(g, u)).map((g) => g.l.replace('（ALS）', ''));
    const needALS = isAmb(u) && !o.ok && o.near && sg.some((g) => g.als);
    h +=
      '<div class="row"><span class="mono" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' +
      esc(u.cs + ' ' + stName(u) + ' ' + CODE[u.code].n + (cov.length ? ' · 可補 ' + cov.join('、') : '')) +
      '">' +
      u.cs +
      ' <span class="sub">' +
      CODE[u.code].n +
      (cov.length
        ? ' · <span style="color:var(--grn)">' + cov[0] + '</span>'
        : needALS
          ? ' · <span style="color:var(--amb)">需ALS</span>'
          : '') +
      ' · ' +
      (unreach ? '—' : o.e + 's') +
      '</span></span>' +
      btn +
      '</div>';
  });
  h += '</div></div>';
  return h;
}
