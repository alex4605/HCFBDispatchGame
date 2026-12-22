// 特殊日：災害解除與結算、演習課目、進線、每幀、存讀檔、HUD 與地圖
// 由 sday.js 拆出：載入順序緊接在 sday.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// 災害解除：道路恢復、義消解編；本次案件全部結案或逾時後才結算（收尾期上限 SDAY_WRAP_MAX 秒，配合電腦處置工時校正後的長案件）
const SDAY_WRAP_MAX = 600;
function sdayEnd() {
  const s = sdayS(),
    cur = s.cur;
  if (!cur) return;
  s.cur = null;
  SDS = null;
  SDIMG = null;
  cur.tw = S.t;
  s.wrap = cur;
  if (cur.k === 'wildfire') {
    for (const ic of S.inc) {
      if (ic.sd === cur.id && ic.wf) {
        ic.wf.rain = 1;
        radio(ic, '氣象署', '鋒面雲系移入山區並降下間歇雨勢，火勢延燒與飛火顯著趨緩，請各分區加緊收尾！');
      }
    }
  }
  msg =
    sdayEvIc(cur) +
    ' ' +
    sdayEvName(cur) +
    (cur.k === 'wildfire' ? '鋒面降雨移入，' : cur.k === 'resilience' ? '演習時段結束，' : '解除，') +
    (cur.k === 'resilience' ? '演習課目收尾中（尚有 ' : '災害案件收尾中（尚有 ') +
    S.inc.filter((i) => i.sd === cur.id).length +
    ' 件），全部處理完畢後結算';
}
function sdaySettle() {
  const s = sdayS(),
    cur = s.wrap;
  if (!cur) return;
  s.wrap = null;
  const st = cur.st,
    done = st.ok + st.fail,
    abort = st.abort || 0,
    denom = done + abort,
    rate = denom ? st.ok / denom : 1;
  // 複合災害波數多、時間長，達標獎勵加倍
  const big = cur.comp || cur.lv,
    cm = cur.comp ? 2 : 1;
  let money = st.ok * (big ? 40 : 25),
    rg = 0;
  if (denom && rate >= 0.9) {
    money += (big ? 600 : 300) * cm;
    rg = repGain((big ? 8 : 4) * cm);
  } else if (denom && rate >= 0.75) rg = repGain((big ? 3 : 1.5) * cm);
  S.money += money;
  acctLog('sday', money);
  // 撐過災害：表現好全隊有成就感；表現差則挫折（停休命令的辛苦另計）
  if (typeof hrMoraleEv === 'function' && denom && !cur.man) {
    if (rate >= 0.9) hrMoraleEv(cur.lv ? 5 : 3, '撐過災害');
    else if (rate < 0.75) hrMoraleEv(-3, '災害應變挫敗');
  }
  const r = {
    k: cur.k,
    lv: cur.lv,
    man: cur.man,
    day: S.day,
    n: st.n,
    ok: st.ok,
    fail: st.fail,
    abort,
    sF: st.sF,
    sR: st.sR,
    tc: st.tc || 0,
    money,
    rep: Math.round(rg * 10) / 10,
    grade: rate >= 0.9 ? 'A' : rate >= 0.75 ? 'B' : rate >= 0.5 ? 'C' : 'D',
  };
  if (cur.comp) {
    r.comp = cur.comp;
    sdayCompAfter(cur, r.grade);
  }
  s.log.unshift(r);
  s.log.length = Math.min(s.log.length, 8);
  msg =
    sdayEvIc(cur) +
    ' ' +
    sdayEvName(cur) +
    '結算：處理 ' +
    st.ok +
    '/' +
    denom +
    ' 件' +
    (abort ? '（終止演習 ' + abort + ' 件）' : '') +
    '，評等 ' +
    r.grade +
    '，中央災害準備金 +' +
    fmtMoney(money) +
    (rg ? '，評鑑 +' + r.rep : '');
}
// 城鎮韌性演習案件標記：設定課目名稱、UXO／紅軍假想敵旗標與憲警加速
const SDAY_DRILL_NM = {
  hazmat: '【演習】無人機撞擊・未爆彈 UXO',
  mfire: '【演習】空襲模擬・建物火警',
  collapse: '【演習】空襲模擬・建物坍塌',
  tactical: '【演習】重要設施反特攻（紅軍）',
  terror: '【演習】關鍵設施複合反特攻（紅軍）',
  mci: '【演習】空襲戰傷・大量傷患救護',
  chem: '【演習】關鍵設施毒化防護',
  powerline: '【演習】空襲配電受損・電線垂落',
  ventpwr: '【演習】戰備停電・居家維生器材',
  lift: '【演習】空襲斷電・避難電梯受困',
};
function sdayTagDrill(inc, cur) {
  inc.drill = 1;
  inc.nm = SDAY_DRILL_NM[inc.k] || '【演習】' + inc.nm;
  if (cur.prep.res_opfor) inc.drillPolFast = 1;
  if (inc.k === 'hazmat') inc.drillKind = 'uxo';
  if (inc.k === 'tactical' || inc.k === 'terror') inc.drillOpfor = 1;
}
// 計算中途「終止演習」的評鑑／議會／媒體代價；若轄區同時有真實急迫災情，代價大幅減免（甚至獲媒體正面肯定）
function sdayAbortCost(inc) {
  const s = S.sday,
    cur = s && (s.cur && s.cur.id === inc.sd ? s.cur : s.wrap && s.wrap.id === inc.sd ? s.wrap : null);
  const lv = cur ? cur.lv : 0;
  const hasMed = !!(cur && cur.prep && cur.prep.res_med);
  const realInc = S.inc.filter((x) => !x.drill && x.id !== inc.id);
  const realBusy =
    realInc.some((x) => {
      const K = KIND[x.k];
      return (K && (K.fire || K.cls === '火警' || K.cls === '搶救' || K.cls === '化災')) || x.pen >= 10;
    }) || realInc.length >= 2;
  if (realBusy) return { rep: -0.5, pol: -1, med: 1, realBusy: true };
  const major = inc.k === 'terror' || inc.k === 'tactical' || inc.k === 'collapse' || inc.k === 'mci';
  let rep = -(major ? 2.5 : 1.5) - (lv ? 0.5 : 0);
  let pol = -(major ? 6 : 4) - (lv ? 2 : 0);
  let med = -(major ? 5 : 3) - (lv ? 2 : 0);
  if (hasMed) {
    pol = Math.round(pol * 0.5);
    med = Math.round(med * 0.5);
  }
  return { rep, pol, med, realBusy: false };
}
// 立即終止單一演習課目並釋放所有出勤車輛
function sdayAbortDrill(inc) {
  if (!inc || !inc.drill) return false;
  const ac = sdayAbortCost(inc);
  for (const u of S.units) {
    if (u.inc !== inc.id) continue;
    u.inc = null;
    if (typeof crewDown === 'function') crewDown(u);
    home(u);
  }
  if (typeof TAC !== 'undefined' && TAC.open && TAC.id === inc.id && typeof tacClose === 'function') tacClose();
  const idx = S.inc.indexOf(inc);
  if (idx >= 0) S.inc.splice(idx, 1);
  if (sel === inc.id) sel = null;
  S.rep = Math.max(0, Math.round((S.rep + ac.rep) * 10) / 10);
  const H = typeof hazEnsure === 'function' ? hazEnsure() : S.hz;
  if (H && H.rel) {
    polAdd(ac.pol);
    H.rel.med = Math.max(0, Math.min(100, H.rel.med + ac.med));
  }
  const s = S.sday,
    cur = s && (s.cur && s.cur.id === inc.sd ? s.cur : s.wrap && s.wrap.id === inc.sd ? s.wrap : null);
  if (cur) cur.st.abort = (cur.st.abort || 0) + 1;
  msg =
    '⏹ 已終止演習「' +
    inc.nm +
    '」並釋放所有車輛（評鑑 ' +
    ac.rep +
    '、議會 ' +
    ac.pol +
    '、媒體 ' +
    (ac.med > 0 ? '+' : '') +
    ac.med +
    (ac.realBusy ? '；因轄區真實急迫災情減免代價' : '') +
    '）';
  return true;
}
// 依權重挑選案類並在對應位置進線；應變措施調整時限與作業時間
function sdaySpawn(cur, forceK) {
  // 複合災害：後面幾波混入前一波的餘波案件
  const ek = !forceK && cur.comp && cur.pk && rng() < SDAY_COMP_MIX ? cur.pk : cur.k;
  const E = SDAY[ek],
    P = cur.prep;
  let e;
  if (forceK) {
    e = E.pool.find((x) => x[0] === forceK) || [forceK, 1];
  } else {
    const ent = [];
    let tot = 0;
    for (const x of E.pool) {
      if (x[3] && !cur.lv) continue;
      let w = x[1];
      if (P.care && x[0] === 'ventpwr') w *= 0.4;
      if (P.care && x[0] === 'co') w *= 0.5;
      ent.push([x, w]);
      tot += w;
    }
    let r = rng() * tot;
    e = ent[0][0];
    for (const [x, w] of ent) {
      r -= w;
      if (r <= 0) {
        e = x;
        break;
      }
    }
  }
  const k = e[0],
    D = sdayFloodMap();
  const where =
    e[2] === 'w'
      ? (x, y) => D[K(x, y)] <= 3
      : e[2] === 'm'
        ? (x, y) => {
            const z = zoneOf(x, y);
            return z === 'forest' || z === 'rural';
          }
        : e[2] === 'f'
          ? (x, y) => D[K(x, y)] <= (cur.lv ? 5 : 3) && (cur.lv || inCity(x, y))
          : e[2] === 'i'
            ? (x, y) => zoneOf(x, y) === 'industry'
            : cur.area
              ? (x, y) => sdayInArea(cur, x, y) && inCity(x, y)
              : (x, y) => inCity(x, y);
  const ov = { pm: {} },
    dl = SDAY_DLG[ek] && SDAY_DLG[ek][k];
  if (k === 'smokerep') {
    const real = rng() < (cur.lv ? 0.22 : 0.18);
    ov.pm.real = real ? 1 : 0;
    const r2 = rng();
    ov.sc = pick(
      real
        ? r2 < 0.55
          ? SDAY_SMOKE.r
          : r2 < 0.9
            ? SDAY_SMOKE.a
            : SDAY_SMOKE.f
        : r2 < 0.6
          ? SDAY_SMOKE.f
          : SDAY_SMOKE.a,
    );
  } else if (dl) ov.sc = pick(dl);
  if (cur.k === 'resilience') ov.drill = 1;
  let inc = null;
  for (let t = 0; t < 3 && !inc; t++) inc = spawn({ k, where, ov });
  if (!inc) return null;
  inc.sd = cur.id;
  if (cur.k === 'resilience') sdayTagDrill(inc, cur);
  cur.st.n++;
  let lm = (P.eoc ? 1.3 : 1) * (cur.k === 'resilience' && P.res_civ ? 1.35 : 1),
    dm = 1;
  const tcP = (SDAY_TCERT[cur.k] || 0) * (cur.k === 'resilience' && P.res_civ ? 2 : 1);
  if (rng() < Math.min(0.85, tcP)) {
    inc.tcert = 1;
    lm *= 1.2;
    cur.st.tc = (cur.st.tc || 0) + 1;
    const vil = pick(['興中', '光華', '民權', '忠孝', '福德', '仁愛', '中正', '復興', '大同', '和平']) + '里';
    inc.tcertN = vil;
    inc.log.push({
      w: '民',
      s: '（' + vil + ' T-CERT 防災士）' + sdayTcert(k) + '。',
      t: (inc.log.length ? inc.log[inc.log.length - 1].t : 0) + 3,
    });
  }
  for (const p in SDAY_BOOST)
    if (P[p] && SDAY_BOOST[p].includes(k)) {
      lm *= 1.4;
      dm *= p === 'boat' ? 0.7 : 0.75;
    }
  if (lm !== 1) {
    inc.left = Math.round(inc.left * lm);
    inc.max = inc.left;
  }
  if (dm !== 1) inc.dur = Math.max(4, Math.round(inc.dur * dm));
  return inc;
}
// 每幀：預警倒數、災害期間額外進線、解編返隊的義消車
function sdayStep(dt) {
  if (typeof TRAIN !== 'undefined' && TRAIN.inc) return;
  const s = S.sday;
  if (!s) return;
  for (const u of S.units) {
    if (u.tempEnd && (u.st === 'idle' || u.st === 'oos')) u.gone = 1;
    if (u.vol && u.st === 'work' && !u.volOn) {
      u.volOn = 1;
      const ic = S.inc.find((i) => i.id === u.inc);
      if (ic) {
        ic.left = Math.min(ic.max + 60, ic.left + 12 * u.volG);
        ic.max = Math.max(ic.max, ic.left);
        ic.dur = Math.max(4, Math.round(ic.dur * 0.88));
        radio(ic, u.cs, '義消 ' + u.volG + ' 組到場，協助人力搬運、照明、交通管制與民眾安置。');
      }
    }
  }
  if (s.wrap && (S.t - s.wrap.tw > SDAY_WRAP_MAX || !S.inc.some((i) => i.sd === s.wrap.id))) sdaySettle();
  if (s.sched && S.t >= s.sched.at) sdayBegin();
  const cur = s.cur;
  if (!cur) return;
  if (!SDS) sdayGrid(cur);
  if (S.t >= cur.t1) {
    if (cur.comp && sdayCompStep(cur)) return;
    sdayEnd();
    return;
  }
  const p = (S.t - cur.t0) / Math.max(1, cur.t1 - cur.t0);
  const f =
    cur.k === 'quake' ? Math.pow(1 - p, 1.5) * 1.6 : cur.k === 'outage' ? 1.5 - p : 0.5 + 0.8 * Math.sin(Math.PI * p);
  cur.sp -= dt * Math.max(0.15, f);
  if (cur.sp <= 0) {
    sdaySpawn(cur);
    cur.sp = (SDAY[cur.k].iv[cur.lv] * (0.6 + rng() * 0.8) * (cur.prep.warn ? 1.33 : 1)) / sdayScale();
  }
}
// 結案／逾時統計（sim-incident.js 呼叫）
function sdayDone(inc, ok) {
  const s = S.sday,
    cur = s && (s.cur && s.cur.id === inc.sd ? s.cur : s.wrap && s.wrap.id === inc.sd ? s.wrap : null);
  if (!cur) return;
  if (ok) cur.st.ok++;
  else cur.st.fail++;
}
// 停電疑似火警首車到場：多數為發電機白煙，少數為真火警需增援
function sdayReveal(inc, u) {
  if (inc.sd) {
    const s = S.sday,
      c = s && (s.cur && s.cur.id === inc.sd ? s.cur : s.wrap && s.wrap.id === inc.sd ? s.wrap : null);
    if (c && c.prep.vol && !inc.volSent && !u.vol) {
      inc.volSent = 1;
      sdayVolSend(inc, c);
    }
    if (inc.tcert && !inc.tcertR) {
      inc.tcertR = 1;
      if (!inc.tac && inc.work < inc.dur * 0.08) inc.work = Math.min(inc.dur * 0.08, inc.dur * 0.06);
      radio(
        inc,
        inc.tcertN + ' T-CERT',
        '我們是社區防災士，正在現場進行初期輕搜救——' +
          sdayTcert(inc.k, inc.k === 'smokerep' ? !!inc.pm.real : undefined) +
          '；我們裝備與能力有限，請消防隊接手主攻！',
      );
    }
  }
  if (inc.k !== 'smokerep') return false;
  inc.rev = 1;
  const s = S.sday,
    cur = s && (s.cur && s.cur.id === inc.sd ? s.cur : s.wrap && s.wrap.id === inc.sd ? s.wrap : null),
    st = cur ? cur.st : null;
  if (!inc.pm.real) {
    inc.dur = Math.min(inc.dur, 6);
    inc.pay = Math.round(inc.pay * 0.5);
    if (st) st.sF++;
    radio(
      inc,
      u.cs,
      '到達現場，' +
        pick([
          '住戶的發電機久未運轉，啟動時排出大量白煙，非火災，已協助移至戶外通風處。',
          '為店家柴油發電機排氣，無火光、無燃燒跡象，已宣導發電機勿置於室內。',
          '頂樓備用發電機積碳冒煙，現場無延燒，已請管委會關機檢修。',
        ]),
    );
    return true;
  }
  const why = pick([
    ['蠟燭', '蠟燭倒落引燃窗簾'],
    ['延長線', '延長線串接發電機過載起火'],
    ['發電機', '發電機置於室內，排氣管引燃雜物'],
    ['復電', '復電瞬間電器短路起火'],
  ]);
  if (st) st.sR++;
  inc.nm = '民宅火警（' + why[0] + '）';
  const add = sdayFlat('smokerep', [GB('water', 2), GB('ems', 1)]);
  for (const r of add) {
    const same = inc.need.find((x) => x.item === r.item);
    if (same) same.n = Math.max(same.n, r.n);
    else inc.need.push(r);
  }
  inc.dur = Math.round(inc.dur * 2.6);
  inc.pay = Math.round(inc.pay * 3);
  inc.pen += 8;
  inc.max += 30;
  inc.left += 30;
  inc.phs = ['到場查看', '佈線滅火', '殘火處理', '排煙通風', '衛教說明'];
  radio(inc, u.cs, '到達現場，確認為' + why[1] + '，火勢侷限室內，請求增派幫浦車與救護車。');
  return true;
}
function sdayFlat(k, groups) {
  const flat = [];
  for (const g of groups) {
    if (!g.k) {
      flat.push(g);
      continue;
    }
    for (const r of mkItems(g.k, g.n, g.als, (KITEM[k] && KITEM[k][g.k]) || g.items)) {
      const same = flat.find((x) => x.item === r.item);
      if (same) same.n = Math.max(same.n, r.n);
      else flat.push(r);
    }
  }
  return flat;
}
// 存檔讀回：進行中案件不保存，因此進行中的災害直接結束（不結算），預警保留
function sdayAfterLoad() {
  const s = S.sday;
  SDS = null;
  SDIMG = null;
  if (!s) return;
  if (s.cur && s.cur.comp && !s.sched) s.sched = sdayCompResume(s.cur);
  s.cur = null;
  s.wrap = null;
  if (s.sched && s.sched.at < S.t) s.sched.at = S.t + 20;
}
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
    if (typeof hrStopOrder === 'function') {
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
  const simOpen = typeof UI_FOLD !== 'undefined' && !!UI_FOLD.sdaySim;
  h +=
    '<div class="shopg" style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
    '<span>🧪 模擬演練 <span class="sub">（原本可能隨機發生之歷史性重大災難／特殊日情境）</span></span>' +
    '<button class="fold-btn" data-fold="sdaySim" style="flex-shrink:0;white-space:nowrap">' +
    (simOpen ? '▴ 收合' : '▸ 展開') +
    '</button></div>';
  if (simOpen) {
    if (typeof tacHistHqLaunchHTML === 'function') h += tacHistHqLaunchHTML();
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
  if (typeof tacHistHqLogHTML === 'function') h += tacHistHqLogHTML();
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
// 特殊日道路減速（豪雨／颱風視線不良與停電號誌停擺）：具 AEB 環景或 V2X 智慧防撞的車輛可減緩部分行車降速（地震橋檢不減免）
function sdayUnitSlow(u, tk) {
  if (!SDS || modeOf(u.code) === 2) return 1;
  const raw = SDS[tk];
  if (!(raw < 1)) return raw;
  const cur = S.sday && S.sday.cur;
  if (!cur || (cur.k !== 'rain' && cur.k !== 'typhoon' && cur.k !== 'outage' && cur.k !== 'wildfire')) return raw;
  const st = u.vstats && u.vstats.safetyTier;
  if (st === 'adas_pro') return raw + (1 - raw) * (cur.k === 'outage' ? 0.55 : 0.45);
  if (st === 'adas') return raw + (1 - raw) * 0.25;
  return raw;
}
// 特殊日豪雨／颱風／停電號誌停擺／山火濃煙之額外行車事故防護係數（具備 AEB／V2X 於惡劣天候與視線不良時額外降低事故機率）
function sdayCrashFactor(u) {
  const cur = S.sday && S.sday.cur;
  if (!cur || (cur.k !== 'outage' && cur.k !== 'typhoon' && cur.k !== 'rain' && cur.k !== 'wildfire')) return 1;
  const st = u.vstats && u.vstats.safetyTier;
  if (st === 'adas_pro') return cur.k === 'outage' ? 0.45 : 0.55;
  if (st === 'adas') return 0.75;
  return 1;
}
