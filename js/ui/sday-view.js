// 特殊日的畫面：頂部列、戰略地圖圖層、災害管理科面板
'use strict';
// 頂部列：預警倒數或災害進行中
function sdayHud() {
  const s = S.sday;
  if (!s) return '';
  if (s.cur) {
    const c = s.cur;
    if (c.gap) return sdayEvIc(c) + ' 下一波 ' + Math.max(0, Math.ceil(c.gap - S.t)) + ' 秒';
    if (c.comp) {
      const w = SDAY_COMP[c.comp].st.length;
      return (
        sdayEvIc(c) + ' ' + (c.ci + 1) + '/' + w + ' ' + SDAY[c.k].n + ' ' + Math.max(0, Math.ceil(c.t1 - S.t)) + ' 秒'
      );
    }
    return SDAY[c.k].ic + ' ' + sdayName(c.k, c.lv) + ' 剩 ' + Math.max(0, Math.ceil(c.t1 - S.t)) + ' 秒';
  }
  if (s.sched && !s.sched.hide) {
    const c = s.sched;
    return (
      SDAY[c.k].ic +
      ' ' +
      sdayName(c.k, c.lv) +
      (c.k === 'outage' ? '預告' : c.k === 'resilience' ? '動員' : '警報') +
      ' ' +
      Math.max(0, Math.ceil(c.at - S.t)) +
      ' 秒'
    );
  }
  return '';
}
// 戰略地圖：淹水區、停電區、地震封閉檢查中的橋梁、山火區、城鎮韌性演習交管範圍
function sdayDrawMap(ctx, c, x0, x1, y0, y1) {
  const cur = S.sday && S.sday.cur;
  if (!cur) return;
  if (cur.k === 'typhoon' || cur.k === 'rain') {
    if (!SDIMG && SDS) {
      SDIMG = document.createElement('canvas');
      SDIMG.width = N;
      SDIMG.height = N;
      const g = SDIMG.getContext('2d'),
        im = g.createImageData(N, N);
      for (let k = 0; k < N * N; k++)
        if (SDS[k] < 0.7 && TR[k] !== 1) {
          const x = k % N,
            y = (k / N) | 0,
            o = (y * N + x) * 4;
          im.data[o] = 60;
          im.data[o + 1] = 130;
          im.data[o + 2] = 220;
          im.data[o + 3] = 80;
        }
      g.putImageData(im, 0, 0);
    }
    if (SDIMG) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SDIMG, 0, 0, N * c, N * c);
      ctx.restore();
    }
  } else if (cur.k === 'outage' && cur.area) {
    const a = cur.area;
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,30,.32)';
    ctx.fillRect(a[0] * c, a[1] * c, (a[2] - a[0]) * c, (a[3] - a[1]) * c);
    ctx.strokeStyle = 'rgba(233,193,59,.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(a[0] * c, a[1] * c, (a[2] - a[0]) * c, (a[3] - a[1]) * c);
    ctx.setLineDash([]);
    ctx.fillStyle = '#e9c13b';
    ctx.font = '600 ' + Math.max(11, Math.min(c * 0.9, 18)) + 'px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('🔌 停電區', a[0] * c + 6, a[1] * c + 6);
    ctx.restore();
  } else if (cur.k === 'quake' && cur.lv) {
    ctx.save();
    ctx.strokeStyle = 'rgba(226,75,74,.85)';
    ctx.lineWidth = Math.max(1, c * 0.12);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) if (RD[K(x, y)] === 6) ctx.strokeRect(x * c + 1, y * c + 1, c - 2, c - 2);
    ctx.restore();
  } else if (cur.k === 'wildfire') {
    if (!SDIMG) {
      SDIMG = document.createElement('canvas');
      SDIMG.width = N;
      SDIMG.height = N;
      const g = SDIMG.getContext('2d'),
        im = g.createImageData(N, N);
      for (let k = 0; k < N * N; k++)
        if (TR[k] === 2) {
          const x = k % N,
            y = (k / N) | 0,
            o = (y * N + x) * 4;
          im.data[o] = 235;
          im.data[o + 1] = 110;
          im.data[o + 2] = 40;
          im.data[o + 3] = cur.lv ? 64 : 44;
        }
      g.putImageData(im, 0, 0);
    }
    if (SDIMG) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(SDIMG, 0, 0, N * c, N * c);
      ctx.restore();
    }
  } else if (cur.k === 'resilience') {
    ctx.save();
    ctx.strokeStyle = 'rgba(245,158,11,.72)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 5]);
    ctx.strokeRect(OX * c, OY * c, CITY * c, CITY * c);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(180,83,9,.06)';
    ctx.fillRect(OX * c, OY * c, CITY * c, CITY * c);
    ctx.fillStyle = '#fcd34d';
    ctx.font = '600 ' + Math.max(11, Math.min(c * 0.9, 17)) + 'px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('🪖 城鎮韌性演習區（防空疏散交管）', OX * c + 8, OY * c + 8);
    ctx.restore();
  }
}
// 局本部災害管理科：特殊日狀態、應變措施、演練挑戰與歷次結算
function sdayHQHTML() {
  const s = sdayS(),
    ev = s.cur || s.sched;
  let h = '<div class="shopg">特殊日災害應變</div>';
  if (s.wrap)
    h +=
      '<div class="sub" style="margin-bottom:4px">' +
      sdayEvIc(s.wrap) +
      ' ' +
      sdayEvName(s.wrap) +
      (s.wrap.k === 'resilience' ? '演習時段結束，收尾中：剩 ' : '已解除，收尾中：剩 ') +
      S.inc.filter((i) => i.sd === s.wrap.id).length +
      ' 件（已結案 ' +
      s.wrap.st.ok +
      '、逾時 ' +
      s.wrap.st.fail +
      (s.wrap.st.abort ? '、終止演習 ' + s.wrap.st.abort : '') +
      '）</div>';
  if (ev && !(ev.hide && !s.cur)) {
    const on = !!s.cur;
    h +=
      '<div class="note" style="border-color:rgba(233,161,59,.45);background:rgba(233,161,59,.08)">' +
      sdayEvIc(ev) +
      ' <b>' +
      sdayEvName(ev) +
      '</b> ' +
      (ev.comp
        ? '（' +
          SDAY_COMP[ev.comp].st
            .map((x, i) => (i === (ev.ci | 0) ? '<b>' + sdayName(x[0], x[1]) + '</b>' : sdayName(x[0], x[1])))
            .join(' → ') +
          '） '
        : '') +
      (on
        ? (s.cur.gap ? '兩波空檔，剩 ' : '進行中，剩 ') +
          Math.ceil((s.cur.gap || s.cur.t1) - S.t) +
          ' 秒 · 已進線 ' +
          s.cur.st.n +
          ' 件（結案 ' +
          s.cur.st.ok +
          '、逾時 ' +
          s.cur.st.fail +
          (s.cur.st.abort ? '、終止演習 ' + s.cur.st.abort : '') +
          '）' +
          (ev.k === 'outage' ? ' · 疑似火警：誤判 ' + s.cur.st.sF + '、真火警 ' + s.cur.st.sR : '') +
          (s.cur.st.tc ? ' · T-CERT 先行處置 ' + s.cur.st.tc + ' 件' : '')
        : '預計 ' +
          Math.ceil(ev.at - S.t) +
          ' 秒後' +
          (ev.k === 'outage' ? '停電' : ev.k === 'resilience' ? '開始演習' : '影響本市')) +
      (ev.hit && ev.hit.length ? ' · 受災分隊：' + ev.hit.map((i) => SPOT[i].n).join('、') : '') +
      (ev.man ? ' <span class="sub">（演練挑戰）</span>' : '') +
      '</div>';
    h += '<div class="buy hqbuy">';
    for (const p in SDAY_PREP) {
      const P = SDAY_PREP[p];
      if (!sdayPrepFits(P, ev)) continue;
      const c = sdayPrepCost(p, ev.lv),
        done = !!ev.prep[p];
      h +=
        '<button data-sdprep="' +
        p +
        '"' +
        (done || S.money < c ? ' disabled' : '') +
        (done ? ' class="on"' : '') +
        '><b>' +
        P.n +
        '</b> <span class="sub">' +
        (done ? '已啟動' : fmtMoney(c)) +
        '</span><br><span class="sub">' +
        P.d +
        '</span></button>';
    }
    h += '</div>';
    {
      const H = hrEnsure(),
        asked = H.stopFor === hrDisasterKey();
      h +=
        '<div class="shopg">停休命令</div><div class="buy hqbuy"><button data-hrplan="stop:1"' +
        (H.stop ? ' class="on"' : '') +
        '><b>下達停休命令</b><br><span class="sub">全體休假人員返隊上班，出勤量能大增；返隊時數計超勤，士氣承壓</span></button><button data-hrplan="stop:0"' +
        (!H.stop && asked ? ' class="on"' : '') +
        '><b>不下達</b><br><span class="sub">維持正常輪休，省超勤費</span></button></div>';
    }
  } else
    h +=
      '<div class="sub" style="margin-bottom:4px">目前無災害預警。特殊日約每 10～15 日隨機發生一次（地震無預警）；重大等級於第 20 日後出現。</div>';
  h +=
    '<div class="shopg">🪖 主動演訓：參與全國城鎮韌性防空演習 <span class="sub">（高壓壓力測試，不隨機強制觸發；車輛吃緊可於案件中「終止演習」）</span></div><div class="buy hqbuy">';
  for (let lv = 0; lv < 2; lv++) {
    const lock = !!ev || !!s.wrap || (lv && S.day < 20);
    h +=
      '<button data-sdgo="resilience:' +
      lv +
      '"' +
      (lock ? ' disabled' : '') +
      '><b>🪖 參與全國城鎮韌性防空演習' +
      (lv ? '（高壓測試）' : '') +
      '</b><br><span class="sub">' +
      (lv && S.day < 20
        ? '第 20 日後開放'
        : ev
          ? '災害或演習進行中'
          : s.wrap
            ? '上一場收尾中'
            : '動員預警 ' +
              SDAY.resilience.lead[lv] +
              ' 秒 · 持續約 ' +
              SDAY.resilience.dur[lv] +
              ' 秒 · UXO／空襲／紅軍反特攻／國軍悍馬聯防') +
      '</span></button>';
  }
  h += '</div>';
  h += sdayCompHQ(!!ev || !!s.wrap);
  const simOpen = !!UI_FOLD.sdaySim;
  h +=
    '<div class="shopg" style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
    '<span>🧪 模擬演練 <span class="sub">（原本可能隨機發生之歷史性重大災難／特殊日情境）</span></span>' +
    '<button class="fold-btn" data-fold="sdaySim" style="flex-shrink:0;white-space:nowrap">' +
    (simOpen ? '▴ 收合' : '▸ 展開') +
    '</button></div>';
  if (simOpen) {
    h += tacHistHqLaunchHTML();
    h +=
      '<div class="shopg">災害情境演練挑戰 <span class="sub">（立即發布預警；結算與隨機災害相同）</span></div><div class="buy hqbuy">';
    for (const k in SDAY) {
      if (k === 'resilience' || SDAY[k].sub) continue;
      for (let lv = 0; lv < 2; lv++) {
        const lock = !!ev || !!s.wrap || (lv && S.day < 20);
        h +=
          '<button data-sdgo="' +
          k +
          ':' +
          lv +
          '"' +
          (lock ? ' disabled' : '') +
          '><b>' +
          SDAY[k].ic +
          ' ' +
          sdayName(k, lv) +
          '</b><br><span class="sub">' +
          (lv && S.day < 20
            ? '第 20 日後開放'
            : ev
              ? '災害進行中'
              : s.wrap
                ? '上一場收尾中'
                : '預警 ' +
                  (k === 'quake' ? '無（25 秒後發生）' : SDAY[k].lead[lv] + ' 秒') +
                  ' · 持續約 ' +
                  SDAY[k].dur[lv] +
                  ' 秒') +
          '</span></button>';
      }
    }
    h += '</div>';
  }
  h += tacHistHqLogHTML();
  if (s.log.length) {
    h += '<div class="shopg">歷次災害結算</div><div class="sec-log">';
    for (const r of s.log) {
      h +=
        '<div class="sec-lr"><span>第 ' +
        r.day +
        ' 日 ' +
        sdayEvIc(r) +
        ' ' +
        sdayEvName(r) +
        (r.man ? '（演練）' : '') +
        ' · 處理 ' +
        r.ok +
        '/' +
        (r.ok + r.fail + (r.abort || 0)) +
        (r.abort ? '（終止 ' + r.abort + '）' : '') +
        (r.k === 'outage' ? ' · 疑似火警 ' + (r.sF + r.sR) + '（真 ' + r.sR + '）' : '') +
        (r.tc ? ' · T-CERT ' + r.tc : '') +
        '</span><span class="mono">' +
        r.grade +
        ' · +' +
        fmtMoney(r.money) +
        (r.rep ? ' · 評鑑 +' + r.rep : '') +
        '</span></div>';
    }
    h += '</div>';
  }
  return h;
}
