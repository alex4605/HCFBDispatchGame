// 局本部 · 督察室「職安調查與撫卹」子頁：因公受傷／殉職立案調查、報告審閱與賠償／公關裁示
'use strict';

function hqLodHTML() {
  const L = typeof lodEnsure === 'function' ? lodEnsure() : { cases: [], hist: [], tot: { inj: 0, lodd: 0, paid: 0 } };
  const T = L.tot || { inj: 0, lodd: 0, paid: 0 };
  const pend = typeof lodPending === 'function' ? lodPending() : 0;
  let h =
    typeof portraitHqBannerHTML === 'function'
      ? portraitHqBannerHTML(
          'inspector',
          '督察室職安事故調查與撫卹核定',
          '專責承辦外勤人員因公受傷與殉職調查；報告公開程度與補償標準將在<b>經費、媒體信任、議會關係與評鑑士氣</b>間產生連動取捨。',
        )
      : '<div class="sub" style="margin-bottom:6px">督察室專責承辦外勤人員因公受傷與殉職之職安事故調查與撫卹核定。不同報告公開程度與補償標準將在<b>經費支出、媒體信任、議會關係與評鑑士氣</b>之間產生連動取捨。</div>';

  // 統計摘要卡
  h +=
    '<div class="kv">' +
    '<div><b>因公受傷累計</b><span style="color:' +
    (T.inj ? 'var(--amb)' : 'var(--grn)') +
    '">' +
    T.inj +
    ' 件</span></div>' +
    '<div><b>因公殉職累計</b><span style="color:' +
    (T.lodd ? 'var(--red)' : 'var(--grn)') +
    '">' +
    T.lodd +
    ' 件</span></div>' +
    '<div><b>累計賠償／撫卹</b><span class="mono">' +
    fmtMoney(T.paid) +
    '</span></div>' +
    '<div><b>待辦調查／裁示</b><span style="color:' +
    (pend ? 'var(--red)' : 'var(--grn)') +
    '">' +
    pend +
    ' 件</span></div>' +
    '</div>';

  // 顯示目前議會關係與媒體信任量表（方便局長權衡報告裁示）
  if (typeof prevRelHTML === 'function') h += prevRelHTML();

  const repCases = L.cases.filter((c) => c.st === 'report');
  const openCases = L.cases.filter((c) => c.st === 'open');
  const invCases = L.cases.filter((c) => c.st === 'inv');

  // 1) 調查報告已出爐：待局長裁示賠償與對外報告方案
  if (repCases.length) {
    h += '<div class="shopg">⚖️ 調查報告已出爐・待局長裁示</div>';
    for (const c of repCases) {
      const R = c.report;
      const badge =
        c.kind === 'injury'
          ? '<span class="tag" style="background:var(--amb);color:#111">因公受傷</span>'
          : '<span class="tag" style="background:' +
            (c.kind === 'lodd' ? 'var(--red)' : '#52525b') +
            '">' +
            lodKindLbl(c.kind) +
            '</span>';
      const modeTag =
        c.invMode === 'ext'
          ? '<span class="tag" style="background:#0284c7">外部聯合調查</span>'
          : '<span class="tag" style="background:#475569">內部專案調查</span>';
      h +=
        '<div class="sec-box hz-dlg"><div class="sec-h"><b>' +
        badge +
        ' ' +
        esc(c.cs) +
        ' · ' +
        esc(c.incN) +
        ' ' +
        modeTag +
        '</b><span class="sub">第 ' +
        c.decDue +
        ' 日前未裁示將依法定標準核定</span></div>';
      h +=
        typeof portraitHqAvatarSVG === 'function'
          ? '<div style="display:flex;gap:8px;align-items:center;margin:5px 0 6px">' +
            portraitHqAvatarSVG('inspector', 52) +
            '<div style="min-width:0;flex:1">' +
            esc(R.summary) +
            '</div></div>'
          : '<div style="margin:5px 0 6px">' + esc(R.summary) + '</div>';
      // 客觀缺失清單
      if (R.findings && R.findings.length) {
        h +=
          '<div class="sub" style="margin:4px 0 6px;padding:5px 8px;background:rgba(239,68,68,.1);border-left:3px solid var(--red)"><b>調查指認之安全缺失（' +
          R.findings.length +
          ' 項）：</b><br>' +
          R.findings.map((f) => '・' + esc(f)).join('<br>') +
          '</div>';
      } else {
        h +=
          '<div class="sub" style="margin:4px 0 6px;padding:5px 8px;background:rgba(34,197,94,.1);border-left:3px solid var(--grn)"><b>調查結論：</b>現場指揮與安全管制程序完備，無明顯作業疏失。</div>';
      }
      // 裁示選項（顯示經費、議會、媒體、評鑑與舊案風險）
      h += '<div class="hz-opts">';
      for (const o of R.opts) {
        const cls = o.tone === 'law' ? 'on' : o.tone === 'mid' ? 'hz-mid' : 'hz-risk';
        const tags = ['經費 -' + fmtMoney(o.cost)];
        if (o.pol) tags.push('議會 ' + (o.pol > 0 ? '+' : '') + o.pol);
        if (o.med) tags.push('媒體 ' + (o.med > 0 ? '+' : '') + o.med);
        if (o.rep) tags.push('評鑑 ' + (o.rep > 0 ? '+' : '') + o.rep);
        if (o.hide) tags.push('⚠ 舊案曝光風險');
        h +=
          '<button data-loddec="' +
          c.id +
          ':' +
          o.k +
          '" class="' +
          cls +
          '"><b>' +
          esc(o.n) +
          '</b><br><span class="sub">' +
          tags.join(' · ') +
          '<br>' +
          esc(o.desc) +
          '</span></button>';
      }
      h += '</div></div>';
    }
  }

  // 2) 待指派調查方式
  if (openCases.length) {
    h += '<div class="shopg">📋 待立案啟動職安調查</div>';
    for (const c of openCases) {
      h +=
        '<div class="sec-box hz-dlg"><div class="sec-h"><b>' +
        LOD_KIND_ICO[c.kind] +
        ' ' +
        lodKindLbl(c.kind) +
        '：' +
        esc(c.cs) +
        '（' +
        esc(c.incN) +
        '）</b><span class="sub">第 ' +
        c.day +
        ' 日發生 · 請於第 ' +
        c.due +
        ' 日前啟動調查</span></div>' +
        '<div class="sub" style="margin:4px 0 6px">地點：' +
        esc(c.addr) +
        ' · 初步致因：' +
        esc(c.cause) +
        ' · 法定基準試算約 ' +
        fmtMoney(c.baseComp) +
        '</div>' +
        '<div class="hz-opts">' +
        '<button data-lodstart="' +
        c.id +
        ':int" class="hz-mid"><b>督察室內部專案調查</b><br><span class="sub">免費 · 1 日出報告 · 內部彙整現場紀錄與訪談</span></button>' +
        '<button data-lodstart="' +
        c.id +
        ':ext" class="on"' +
        (S.money < 20 ? ' disabled' : '') +
        '><b>邀請外部專家＋基層代表聯合調查</b><br><span class="sub">費用 ' +
        fmtMoney(20) +
        ' · 1 日出報告 · 媒體 +4、議會 +1、後續媒體質疑減半</span></button>' +
        '</div></div>';
    }
  }

  // 3) 調查中
  if (invCases.length) {
    h += '<div class="shopg">🔎 督察室調查進行中</div><div class="sec-log">';
    for (const c of invCases) {
      h +=
        '<div class="sec-lr"><span><b>' +
        (LOD_KIND_ICO[c.kind] || '🩹') +
        ' ' +
        lodKindLbl(c.kind) +
        ' · ' +
        esc(c.cs) +
        '</b>（' +
        esc(c.incN) +
        '）<br><span class="sub">' +
        (c.invMode === 'ext' ? '外部專家＋基層代表聯合調查中' : '督察室內部專案調查中') +
        ' · 預計第 ' +
        c.invDoneDay +
        ' 日產出調查報告</span></span></div>';
    }
    h += '</div>';
  }

  if (!L.cases.length) {
    h +=
      '<div class="sub" style="padding:8px 10px;background:rgba(93,202,165,.08);border-radius:6px;margin-bottom:8px">目前無待處理之因公傷亡調查案件。外勤隊員於戰術現場受傷送醫或殉職時，將自動移送督察室立案調查與核定撫卹。</div>';
  }

  // 4) 已結案歸檔
  h += '<div class="shopg">🗂 歷次職安調查與撫卹結案紀錄</div>';
  if (!L.hist.length) {
    h += '<div class="sub" style="padding:4px 8px">尚無結案紀錄。</div>';
  } else {
    h += '<div class="sec-log">';
    for (const c of L.hist.slice(0, 15)) {
      const d = c.decision || {};
      h +=
        '<div class="sec-lr"><span>第 ' +
        c.day +
        ' 日 · <b>' +
        (LOD_KIND_ICO[c.kind] || '🩹') +
        ' ' +
        lodKindLbl(c.kind) +
        ' ' +
        esc(c.cs) +
        '</b>（' +
        esc(c.incN) +
        '）<br><span class="sub">裁示：' +
        esc(d.n || '—') +
        ' · 給付 ' +
        fmtMoney(d.cost || 0) +
        (d.pol ? ' · 議會 ' + (d.pol > 0 ? '+' : '') + d.pol : '') +
        (d.med ? ' · 媒體 ' + (d.med > 0 ? '+' : '') + d.med : '') +
        (d.rep ? ' · 評鑑 ' + (d.rep > 0 ? '+' : '') + d.rep : '') +
        (d.hide ? ' · ⚠ 不公開' : '') +
        '</span></span></div>';
    }
    h += '</div>';
  }
  return h;
}
