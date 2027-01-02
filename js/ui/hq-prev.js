// 局本部 · 火災預防科：危險物品管理（hqHazHTML）與火災調查（hqFiHTML）兩個子頁
'use strict';
let prevSub = 'haz';
// 待局長處理的事項（兩難裁示＋待選宣導）
function prevPending() {
  return (
    ((S.hz && S.hz.dlg) || []).length +
    ((S.fi && S.fi.cases) || []).filter((c) => c.st === 'act').length +
    (S.fi && S.fi.evt ? 1 : 0) +
    (mallNoted() && S.mall && !S.mall.chk ? 1 : 0)
  );
}
/** 火災預防科業務分類按鈕 */
function hqPrevSegHTML() {
  const F = S.fi,
    n = F ? F.cases.filter((c) => c.st === 'act' || c.st === 'open').length + (F.evt ? 1 : 0) : 0;
  return hqSegHTML(
    'prev',
    '火災預防科',
    prevSub,
    [
      ['haz', '⚗ 危險物品管理', segN(((S.hz && S.hz.dlg) || []).length)],
      ['fi', '🔍 火災調查', segN(n)],
    ],
    'prevsub',
  );
}
function hqPrevHTML() {
  const fi = prevSub === 'fi';
  return (
    (fi
      ? hqSubHeadHTML('fire_inv')
      : hqSubHeadHTML(
          'prev_insp',
          '合規率越高越少發生列管災情；近 ' + HAZ_FRESH_D + ' 日檢查合格場所於戰術畫面免化物辨識。',
        )) +
    mallPrevHTML() +
    prevRelHTML() +
    (fi ? hqFiHTML() : hqHazHTML())
  );
}
// 長期關係：議會關係／媒體信任兩條量表，與目前生效的後果；以及可能被翻出的舊案
function prevRelHTML() {
  const H = S.hz;
  if (!H || !H.rel) return '';
  const r = H.rel;
  const col = (v) => (v >= 60 ? 'var(--grn)' : v >= 35 ? 'var(--amb)' : 'var(--red)');
  const bar = (k, v, eff) =>
    '<div class="rel-row"><b>' +
    HAZ_REL_N[k] +
    '</b><span class="rel-bar"><i style="width:' +
    v +
    '%;background:' +
    col(v) +
    '"></i></span>' +
    '<span class="mono" style="color:' +
    col(v) +
    '">' +
    v +
    '</span></div><div class="sub rel-eff">' +
    eff +
    '</div>';
  const pe = r.pol < 30 ? '議會質詢刪預算（每日 8%） · ' : r.pol >= 75 ? '議員爭取補助（每日 8%） · ' : '';
  const lp = Math.round(hazLobbyP() * 100);
  const me = r.med < 30 ? '負面專題（每日 6%） · ' : r.med >= 75 ? '正面報導（每日 8%） · ' : '';
  const oldP = Math.round((0.02 + ((100 - r.med) / 100) * 0.05) * 100 * 10) / 10;
  let h =
    '<div class="sec-box rel-box">' +
    bar('pol', r.pol, pe + '重罰時被關說機率 ' + lp + '%') +
    bar('med', r.med, me + '曝光追究 ×' + hazMedK().toFixed(2) + ' · 宣導成效 ×' + hazMedFx().toFixed(2));
  const old = H.old || [];
  if (old.length)
    h +=
      '<div class="sub" style="margin-top:4px">⚠ 可能被媒體翻出的舊案（每案每日約 ' +
      oldP +
      '%，' +
      HAZ_OLD_D +
      ' 日後淡出）：' +
      old.map((o) => esc(o.n) + '「' + HAZ_OLD_T[o.t].n + '」第 ' + o.day + ' 日').join('、') +
      '</div>';
  return h + '<div class="sub" style="margin-top:2px">關係每日向 50 緩慢回歸；裁示選項會標明對關係的影響</div></div>';
}
function hqHazHTML() {
  const H = hazEnsure();
  if (!H) return '<div class="sub">地圖生成中…</div>';
  const avg = H.sites.reduce((a, s) => a + s.comp, 0) / (H.sites.length || 1),
    run = hazRun();
  const pct = (v) => Math.round(v * 100) + '%',
    col = (v) => (v >= 0.7 ? 'var(--grn)' : v >= 0.45 ? 'var(--amb)' : 'var(--red)');
  const ks = [...new Set(Object.values(HAZ_T).flatMap((T) => T.k))];
  const mult = ks.reduce((a, k) => a + hazKindMult(k), 0) / ks.length;
  const pv = S.units.filter((u) => u.code === '警' && !u.temp),
    pvIdle = pv.filter((u) => u.st === 'idle').length;
  let h = '';
  // 待裁示的行政裁量難題（三難／四難：含依法、折衷開限改單／寬限、從寬等選項）
  for (const g of H.dlg) {
    const s = hazSite(g.site),
      D = HAZ_DLG[g.t];
    if (!s) continue;
    h +=
      '<div class="sec-box hz-dlg"><div class="sec-h"><b>' +
      D.ic +
      ' ' +
      D.n +
      '：' +
      esc(s.n) +
      '</b><span class="sub">第 ' +
      (g.day + HAZ_DLG_D) +
      ' 日前未裁示即依法處理</span></div>' +
      ('<div style="display:flex;gap:8px;align-items:center;margin:4px 0 6px">' +
        portraitHqAvatarSVG(portraitHazDlgRole(g.t), 54) +
        '<div style="min-width:0;flex:1">' +
        esc(g.txt) +
        '</div></div>') +
      '<div class="hz-opts">' +
      D.opt
        .map((o) => {
          const tone = o[3] || (o[0] === 'law' ? 'law' : 'risk');
          const cls = tone === 'law' ? 'on' : tone === 'mid' ? 'hz-mid' : 'hz-risk';
          return (
            '<button data-hzdlg="' +
            g.id +
            ':' +
            o[0] +
            '" class="' +
            cls +
            '"><b>' +
            o[1] +
            '</b><br><span class="sub">' +
            o[2] +
            '</span></button>'
          );
        })
        .join('') +
      '</div></div>';
  }
  h +=
    '<div class="sec-box">' +
    '<div class="sec-h"><b>列管場所平均合規率</b><span class="mono" style="color:' +
    col(avg) +
    ';font-size:14px">' +
    pct(avg) +
    '</span></div>' +
    '<div class="kv" style="margin:5px 0 4px">' +
    '<div><b>列管場所</b>' +
    H.sites.length +
    ' 處</div>' +
    '<div><b>檢查中</b>' +
    run +
    ' / ' +
    HAZ_MAXRUN +
    ' 件</div>' +
    '<div><b>今日已排檢查</b>' +
    (H.q.day === S.day ? H.q.n : 0) +
    ' / ' +
    HAZ_DAYQ +
    ' 件</div>' +
    '<div><b>待複查</b>' +
    H.sites.filter((s) => s.re).length +
    ' 處</div>' +
    '<div><b>累計罰鍰</b>' +
    fmtMoney(H.fineTot) +
    '</div>' +
    '<div><b>警備車</b>' +
    pv.length +
    ' 輛（待命 ' +
    pvIdle +
    '）</div>' +
    '<div><b>列管案類發生率</b><span style="color:' +
    (mult <= 1 ? 'var(--grn)' : 'var(--red)') +
    '">×' +
    mult.toFixed(2) +
    '</span></div>' +
    '<div><b>合規率每日下滑</b>' +
    (HAZ_DECAY * 100).toFixed(1) +
    '%</div>' +
    '</div>' +
    foldTip(
      'haz',
      '檢查、裁處與複查全部自動執行，僅需局長就實務裁量難題（依法／開限改單／折衷寬限／從寬）作出裁示。',
      '・<b>自動排程</b>：待複查、合規偏低、超過 ' +
        HAZ_CYCLE +
        ' 日未檢查的場所優先，派各分隊警備車執行（沒有時由指揮車）。<br>' +
        '・<b>違規</b>：依消防法裁處罰鍰，限期 ' +
        HAZ_RE_D +
        ' 日改善後複查。<br>' +
        '・<b>行政裁量難題</b>：偶爾出現（每日最多一件），提供 3～4 種依法、開立限期改善單、折衷減罰／寬限或從寬方案，' +
        HAZ_DLG_D +
        ' 日內未裁示即依法處理。<br>' +
        '・<b>合規率越高</b>：列管案類越少發生；近 ' +
        HAZ_FRESH_D +
        ' 日檢查合格的場所出事時，戰術畫面免化物辨識、處置較快。<br>' +
        '・<b>自主管理示範場所</b>：連續 ' +
        HAZ_DEMO_N +
        ' 次合格（合規 85% 以上）授證；合規下滑減半，出事時業者自衛消防編組先疏散半數人員、處置時間 -25%。',
    ) +
    '</div>';
  // 單一清單：待裁示、待複查、檢查中與到期的排前面，其餘依合規率由低到高
  h += '<div class="shopg">列管場所清單 <span class="sub">需要處理的在前</span></div><div class="sec-log">';
  /** @type {Array<{ o: number, h: string }>} */
  const rows = [];
  for (const t of Object.keys(HAZ_T)) {
    const T = HAZ_T[t],
      ss = H.sites.filter((s) => s.t === t),
      hit = T.k.map((k) => (KIND[k] ? KIND[k].n : k)).join('、');
    for (const s of ss) {
      const busy = S.duties.find((d) => d.haz === s.id),
        bu = busy && findUnit(busy.unit),
        dl = H.dlg.some((g) => g.site === s.id);
      const tag = (c, t) => '<span class="tag" style="background:' + c + '">' + t + '</span>';
      const st =
        (busy ? tag('var(--blu)', '檢查中' + (bu ? '・' + esc(bu.cs) : '')) : '') +
        (dl ? tag('var(--amb)', '待裁示') : '') +
        (s.demo ? tag('var(--grn)', '🏅 示範場所') : '') +
        (s.shut ? tag('var(--fg3)', '停工改善・至第 ' + s.shut + ' 日') : '') +
        (s.grace ? tag('var(--amb)', '寬限中') : s.re ? tag('var(--red)', '待複查・第 ' + s.re + ' 日前') : '') +
        (s.lob ? tag('#7c3aed', '曾遭關說免罰') : '');
      const due = !busy && !dl && hazDue(s);
      const btn =
        '<span class="sub">' + (busy ? '' : due ? '已排入檢查' : s.last === S.day ? '今日已檢查' : '') + '</span>';
      const o = (dl ? 0 : s.re || s.grace ? 1 : busy ? 2 : due ? 3 : 4) + s.comp / 10;
      rows.push({
        o,
        h:
          '<div class="sec-lr hz-row" title="影響：' +
          esc(hit) +
          '"><span><b>' +
          T.ic +
          ' ' +
          esc(s.n) +
          '</b> ' +
          st +
          '<br><span class="sub">' +
          (s.last ? '上次檢查 第 ' + s.last + ' 日' : '尚未檢查') +
          ' · 檢查 ' +
          s.nInsp +
          ' 次・違規 ' +
          s.nViol +
          ' 次</span>' +
          '<span class="hz-bar"><i style="width:' +
          pct(s.comp) +
          ';background:' +
          col(s.comp) +
          '"></i></span></span>' +
          '<span class="hz-act"><span class="mono" style="color:' +
          col(s.comp) +
          '">' +
          pct(s.comp) +
          '</span>' +
          btn +
          '</span></div>',
      });
    }
  }
  rows.sort((a, b) => a.o - b.o);
  h +=
    moreList(
      'hazSites',
      rows.map((r) => r.h),
      Math.max(5, rows.filter((r) => r.o < 2).length),
      '處',
    ) + '</div>';
  if (H.log.length) {
    h += '<div class="shopg">檢查紀錄</div><div class="sec-log">';
    /** @type {string[]} */
    const rows = [];
    for (const l of H.log.slice(0, 10))
      rows.push(
        '<div class="sec-lr"><span>第 ' +
          l.day +
          ' 日 · <b>' +
          esc(l.n) +
          '</b><br><span class="sub">' +
          esc(l.s) +
          '</span></span></div>',
      );
    h += moreList('hazLog', rows, 3);
    h += '</div>';
  }
  return h;
}
// 地圖：列管場所標記（放大時顯示圖示，顏色代表合規率）
function hazDrawMap(g, c) {
  if (!S.hz || c < 9) return;
  const m = Math.max(9, c * 0.5);
  for (const s of S.hz.sites) {
    const x = (s.x + 0.5) * c,
      y = (s.y + 0.5) * c,
      col = s.comp >= 0.7 ? '#3fae86' : s.comp >= 0.45 ? '#e9a13b' : '#e2564f';
    g.fillStyle = 'rgba(12,12,10,.8)';
    g.beginPath();
    g.arc(x, y, m * 0.62, 0, TAU);
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = Math.max(1.5, c * 0.07);
    g.beginPath();
    g.arc(x, y, m * 0.62, 0, TAU);
    g.stroke();
    if (c >= 13) {
      mapIcon(g, HAZ_T[s.t].ic, x, y + 0.5, m * 0.62);
    }
  }
}
/** @type {Record<string, HTMLCanvasElement>} */
const MAP_ICONS = {};
/** 地圖上的表情圖示：先畫成一張圖再縮放貼上；直接寫字的話縮放時每幀字級都不同，字形要一直重算 @param {number} px 字級 */
function mapIcon(g, ic, x, y, px) {
  const P = 64,
    D = P * 1.5;
  let im = MAP_ICONS[ic];
  if (!im) {
    im = MAP_ICONS[ic] = document.createElement('canvas');
    im.width = im.height = D;
    const q = cv2d(im);
    q.font = P + 'px ' + FONT;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillStyle = '#fff';
    q.fillText(ic, D / 2, D / 2);
  }
  const w = (D * px) / P;
  g.drawImage(im, x - w / 2, y - w / 2, w, w);
}

// 火災預防科 · 火災調查：調查案件、宣導活動
// 社區事件卡（正面機會綠框；3 日內回覆，逾期自然失效）
function fiEvtHTML(F) {
  const e = F.evt && FI_EVT[F.evt.k];
  if (!e) return '';
  const left = Math.max(0, FI_EVT_D - (S.day - F.evt.day));
  return (
    '<div class="sec-box hz-dlg' +
    (e.good ? ' civ-good' : '') +
    '"><div class="sec-h"><b>' +
    e.ic +
    ' ' +
    e.n +
    '</b><span class="sub">' +
    (e.good ? '機會 · ' : '') +
    left +
    ' 日內回覆</span></div>' +
    ('<div style="display:flex;gap:8px;align-items:center;margin:4px 0 6px">' +
      portraitHqAvatarSVG(portraitFiEvtRole(F.evt.k), 54) +
      '<div class="sub" style="min-width:0;flex:1;margin:0">' +
      esc(e.d) +
      '</div></div>') +
    '<div class="hz-opts">' +
    e.opts
      .map(
        (o) =>
          '<button class="' +
          (o[4] === 'law' ? 'on' : o[4] === 'mid' ? 'hz-mid' : 'hz-risk') +
          '" data-fievt="' +
          o[0] +
          '"' +
          (o[3].cost && S.money < o[3].cost ? ' disabled title="經費不足"' : '') +
          '><b>' +
          esc(o[1]) +
          '</b><span class="sub">' +
          (o[2] ? esc(o[2]) + '；' : '') +
          esc(fiEvtFx(o[3])) +
          '</span></button>',
      )
      .join('') +
    '</div></div>'
  );
}
/** 矚目火警的全市效應：目前幅度、剩餘程度與幾日後淡忘 @param {NonNullable<GameState['fi']>} F */
function fiNewsHTML(F) {
  const L = fiNewsOn();
  if (!L.length) return '';
  let h =
    '<div class="shopg">📺 全市關注中的火警' +
    (F.nCity ? '<span class="sub"> · 累計少發生 ' + F.nCity + ' 件</span>' : '') +
    '</div><div class="sec-log">';
  for (const e of L) {
    const left = Math.round(Math.pow(FI_NEWS_KEEP, S.day - e.day) * 100);
    h +=
      '<div class="sec-lr"><span><b>' +
      (e.a ? FI_ACT[e.a].ic + ' ' + FI_ACT[e.a].n : '全市防火意識提高') +
      '</b> · ' +
      esc(e.n) +
      '（第 ' +
      e.day +
      ' 日）<br><span class="sub">' +
      (e.a ? '全市相關火警' : '全市人為疏失火警') +
      fiNewsFx(e) +
      '</span><br><span class="hz-bar"><i style="width:' +
      left +
      '%;background:var(--amb)"></i></span> <span class="sub">關注度剩 ' +
      left +
      '% · 約 ' +
      fiNewsLeft(e) +
      ' 日後淡忘</span></span></div>';
  }
  return h + '</div>';
}
function hqFiHTML() {
  const F = fiEnsure(),
    act = F.cases.filter((c) => c.st === 'act'),
    open = F.cases.filter((c) => c.st === 'open' || c.st === 'lab');
  let h = fiEvtHTML(F);
  for (const c of act) {
    h +=
      '<div class="sec-box hz-dlg"><div class="sec-h"><b>📋 調查完成：' +
      esc(c.n) +
      '</b><span class="sub">第 ' +
      c.actDue +
      ' 日前選擇</span></div>' +
      '<div class="sub" style="margin:2px 0 4px">' +
      esc(c.addr) +
      ' · ' +
      c.why.map(esc).join('、') +
      '</div>' +
      ('<div style="display:flex;gap:8px;align-items:center;margin:4px 0"><div style="flex:0 0 auto">' +
        portraitHqAvatarSVG('fire_inv', 52) +
        '</div><div class="fi-find" style="min-width:0;flex:1;margin:0">' +
        (c.find || ['wire']).map((f, i) => '<div>' + (i ? '▸ ' : '🔥 起火原因：') + FI_CAUSE[f].n + '</div>').join('') +
        '</div></div>') +
      '<div class="sub" style="margin:4px 0">依調查發現，可於火場周邊 ' +
      FI_FX_R +
      ' 格內辦理一項預防宣導：</div><div class="hz-opts">';
    for (const a of fiActs(c)) {
      const A = FI_ACT[a];
      h +=
        '<button data-fiact="' +
        c.id +
        ':' +
        a +
        '"' +
        (S.money < fiCost(A) ? ' disabled' : '') +
        '><b>' +
        A.ic +
        ' ' +
        A.n +
        '</b> <span class="mono">' +
        (fiCost(A) < A.cost ? '<s>' + A.cost + '</s> ' + fiCost(A) : A.cost) +
        ' 萬 · ' +
        A.d +
        ' 日</span><br><span class="sub">' +
        A.fx +
        (c.news
          ? '<br>📺 上新聞的案件：全市相關火警' + fiNewsFx({ n: '', day: S.day, p: fiMedX(), a }) + '，每日淡忘兩成'
          : '') +
        '</span></button>';
    }
    h += '<button data-fiact="' + c.id + ':none"><b>不辦理宣導</b><br><span class="sub">直接結案</span></button>';
    h += '</div></div>';
  }
  h +=
    '<div class="sec-box"><div class="sec-h"><b>火災調查</b><span class="sub">完成 ' +
    F.nDone +
    ' 件 · 逾期 ' +
    F.nFail +
    ' 件' +
    (F.nSave ? ' · 宣導救援 ' + F.nSave + ' 件' : '') +
    (F.awards && F.awards.some((x) => x.tier) ? ' · 🏅 金安獎 ' + F.awards.filter((x) => x.tier).length + ' 次' : '') +
    '</span></div>' +
    foldTip(
      'fi',
      '矚目或涉及責任歸屬的火災結案後立案，' + FI_DUE + ' 日內派員勘查；查明原因後可辦理對應的宣導。',
      '・<b>立案</b>：重大火災、有人罹難或殉職、地標建物、列管場所、工廠倉儲與機構、疑似縱火。<br>' +
        '・<b>流程</b>：派員勘查（優先派局本部警備車）→ 鑑定 ' +
        FI_LAB +
        ' 日 → 選擇宣導。逾期未完成扣評鑑（矚目 -4、其餘 -2）。<br>' +
        '・<b>宣導</b>：依起火原因與延伸發現（住警器、躲浴室等）挑選，短期降低周邊相關案類；媒體信任 70 以上費用減半。<br>' +
        '・<b>全市關注</b>：有人罹難、重大火災、大型場所與地標的火警結案後上新聞，全市人為疏失火警減少約 15～30%；查明原因並辦理宣導，對應火警的全市發生率也會下降。效果每日淡忘兩成，同類火警只取最高的一項。<br>' +
        '・<b>正面回饋</b>：縱火案鑑定協助破案；宣導區內住宅火警因住警器或逃生宣導而無人罹難時會上新聞；每 ' +
        FI_AWARD_D +
        ' 日評比金安獎（特優 +30 萬、優等 +15 萬）。',
    ) +
    '</div>';
  h += fiNewsHTML(F);
  h += '<div class="shopg">調查中案件</div>';
  if (!open.length) h += '<div class="sub" style="padding:4px 8px">目前沒有待調查的火災案件。</div>';
  else {
    h += '<div class="sec-log">';
    for (const c of open) {
      const busy = S.duties.find((d) => d.fi === c.id),
        bu = busy && findUnit(busy.unit),
        left = c.due - S.day;
      const st =
        c.st === 'lab'
          ? '<span class="tag" style="background:var(--blu)">鑑定報告撰寫中・第 ' + c.rdy + ' 日完成</span>'
          : busy
            ? '<span class="tag" style="background:var(--blu)">勘查中' + (bu ? '・' + esc(bu.cs) : '') + '</span>'
            : '<span class="tag" style="background:' +
              (left <= 1 ? 'var(--red)' : 'var(--amb)') +
              '">期限 第 ' +
              c.due +
              ' 日（剩 ' +
              left +
              ' 日）</span>';
      h +=
        '<div class="sec-lr hz-row"><span><b>' +
        esc(c.n) +
        '</b> ' +
        (c.hi ? '<span class="tag" style="background:var(--red)">矚目</span> ' : '') +
        st +
        '<br><span class="sub">第 ' +
        c.day +
        ' 日 · ' +
        esc(c.addr) +
        ' · ' +
        c.why.map(esc).join('、') +
        (c.st === 'lab' ? ' · 起火原因鑑定中' : '') +
        '</span></span>' +
        '<span class="hz-act">' +
        (c.st === 'open' && !busy ? '<button data-fiinv="' + c.id + '" class="on">派員勘查</button>' : '') +
        '</span></div>';
    }
    h += '</div>';
  }
  if (F.fx.length) {
    h += '<div class="shopg">進行中的宣導活動</div><div class="sec-log">';
    for (const f of F.fx) {
      const A = FI_ACT[f.a];
      h +=
        '<div class="sec-lr"><span>' +
        A.ic +
        ' <b>' +
        A.n +
        '</b> · ' +
        esc(f.src) +
        ' 周邊 · 至第 ' +
        f.until +
        ' 日<br><span class="sub">' +
        A.fx +
        '</span></span></div>';
    }
    h += '</div>';
  }
  if (F.log.length) {
    h += '<div class="shopg">調查紀錄</div><div class="sec-log">';
    /** @type {string[]} */
    const rows = [];
    for (const l of F.log.slice(0, 10))
      rows.push('<div class="sec-lr"><span>第 ' + l.day + ' 日 · ' + esc(l.s) + '</span></div>');
    h += moreList('fiLog', rows, 3);
    h += '</div>';
  }
  return h;
}
// 地圖：調查中火場與宣導範圍
function fiDrawMap(g, c) {
  const F = S.fi;
  if (!F) return;
  for (const f of F.fx) {
    const x = (f.x + 0.5) * c,
      y = (f.y + 0.5) * c,
      r = FI_FX_R * c;
    g.fillStyle = 'rgba(93,202,165,.06)';
    g.strokeStyle = 'rgba(93,202,165,.5)';
    g.lineWidth = 1.5;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(x, y - r);
    g.lineTo(x + r, y);
    g.lineTo(x, y + r);
    g.lineTo(x - r, y);
    g.closePath();
    g.fill();
    g.stroke();
    g.setLineDash([]);
    if (c >= 7) {
      mapIcon(g, FI_ACT[f.a].ic, x, y, Math.max(11, c * 0.8));
    }
  }
  if (c < 9) return;
  for (const k of F.cases) {
    if (k.st !== 'open' && k.st !== 'lab') continue;
    const x = (k.x + 0.5) * c,
      y = (k.y + 0.5) * c,
      m = Math.max(9, c * 0.5);
    g.fillStyle = 'rgba(12,12,10,.8)';
    g.beginPath();
    g.arc(x, y, m * 0.62, 0, TAU);
    g.fill();
    g.strokeStyle = k.hi ? '#e2564f' : '#e9a13b';
    g.lineWidth = Math.max(1.5, c * 0.07);
    g.beginPath();
    g.arc(x, y, m * 0.62, 0, TAU);
    g.stroke();
    if (c >= 13) {
      g.font = m * 0.62 + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.fillText('🔍', x, y + 0.5);
    }
  }
}
