// 火災預防的突發事件與防火獎項
'use strict';
// ===== 預防科社區事件：不綁定列管場所的日常議題（多為正面機會），每件 3 日內回覆，逾期自然失效 =====
// 選項 [代碼, 標題, 說明, fx, 色調]；fx：cost 經費、give 收入、med／pol 媒體／議會、rep 評鑑、
// camp 免費辦一場宣導（FI_ACT 鍵）、comp {t 列管類型, d 合規增減}
const FI_EVT_D = 3;
const FI_EVT = {
  night_market: {
    n: '夜市桶裝瓦斯聯合稽查',
    ic: '🏮',
    d: '市場處邀請消防局會同稽查夜市攤商的桶裝瓦斯：常見鋼瓶未固定、軟管龜裂、緊鄰炭火。',
    opts: [
      ['joint', '會同市場處稽查', '逐攤檢查並當場改善', { cost: 2, med: 2, comp: { t: 'lpg', d: 0.05 } }, 'law'],
      ['flyer', '發放安全宣導單', '請攤商自主檢查', { camp: 'unattended', med: 1 }, 'mid'],
      ['no', '人力不足，婉拒', '', { pol: -1 }, 'risk'],
    ],
  },
  alarm_donate: {
    n: '企業捐贈住警器',
    ic: '🔔',
    good: 1,
    d: '在地企業響應「住警器救命」，捐贈 500 顆住宅用火災警報器，希望消防局協助安裝。',
    opts: [
      ['elder', '優先裝進高齡獨居戶', '由分隊人員逐戶安裝並說明', { camp: 'smoke', med: 3 }, 'law'],
      ['li', '交由里長統籌發放', '省人力，也做了地方人情', { camp: 'smoke', pol: 3 }, 'mid'],
      ['store', '暫時入庫', '', { med: -1 }, 'risk'],
    ],
  },
  hospital_drill: {
    n: '醫院夜間避難演練觀摩',
    ic: '🏥',
    good: 1,
    d: '區域醫院依評鑑要求辦理夜間病房避難演練，邀請火災預防科到場指導評核。',
    opts: [
      ['guide', '派員現場指導並評核', '同步向周邊社區示範避難', { cost: 1, med: 2, rep: 0.5, camp: 'escape' }, 'law'],
      ['doc', '提供書面演練範本', '', { med: 1 }, 'mid'],
    ],
  },
  firecracker: {
    n: '鐵皮屋囤放爆竹檢舉',
    ic: '🧨',
    d: '節慶前民眾檢舉巷內鐵皮屋大量囤放爆竹煙火，疑似超量儲存，附近都是木造老屋。',
    opts: [
      ['raid', '會同警方查緝', '依法沒入並裁處', { cost: 2, med: 3, rep: 1 }, 'law'],
      ['letter', '發函限期清除', '', { med: -1 }, 'mid'],
      ['pass', '轉請環保局處理', '', { pol: 1, med: -2 }, 'risk'],
    ],
  },
  escooter: {
    n: '機車行室內違規充電',
    ic: '🛵',
    d: '多家電動機車行在騎樓與店內密集充電、堆放廢電池，里長擔心夜間起火。',
    opts: [
      ['coach', '輔導改善並辦充電安全宣導', '', { camp: 'ev', med: 2 }, 'mid'],
      ['fine', '依法裁處', '', { give: 3, med: 1, pol: -1 }, 'law'],
      ['skip', '列入下月例行檢查', '', { med: -1 }, 'risk'],
    ],
  },
  fire_door: {
    n: '管委會想把防火門改常開',
    ic: '🚪',
    d: '老舊大樓管委會反映住戶嫌防火門太重，想用門擋固定常開，詢問是否可行。',
    opts: [
      ['visit', '到場說明並示範關門阻煙', '', { cost: 1, med: 1, camp: 'escape' }, 'law'],
      ['letter', '發函說明法規', '', {}, 'mid'],
    ],
  },
  tv_show: {
    n: '電視節目邀請談居家防火',
    ic: '📺',
    good: 1,
    d: '生活節目邀請消防局上節目，談冬季電暖器、延長線與住警器。',
    opts: [
      ['go', '派科長上節目', '', { med: 4, pol: 1 }, 'law'],
      ['clip', '提供宣導短片', '', { med: 2 }, 'mid'],
      ['no', '婉拒', '', {}, 'risk'],
    ],
  },
  bess_neighbor: {
    n: '儲能案場鄰居陳情',
    ic: '🔋',
    d: '新設儲能貨櫃旁的住戶連署陳情，擔心鋰電池起火、要求說明應變計畫。',
    opts: [
      ['brief', '召開說明會並要求熱失控演練', '', { cost: 2, med: 3, comp: { t: 'bess', d: 0.06 } }, 'law'],
      ['insp', '加排安全檢查', '', { pol: -1, comp: { t: 'bess', d: 0.04 } }, 'mid'],
      ['skip', '請業者自行說明', '', { med: -2 }, 'risk'],
    ],
  },
  student_art: {
    n: '國小防火繪畫比賽',
    ic: '🎨',
    good: 1,
    d: '教育局邀請合辦全市國小防火宣導繪畫比賽，得獎作品將在捷運站展出。',
    opts: [
      ['host', '主辦並辦理展覽', '', { cost: 3, med: 3, rep: 0.5 }, 'law'],
      ['co', '協辦並提供獎品', '', { cost: 1, med: 1 }, 'mid'],
    ],
  },
};
// 效果文字
function fiEvtFx(fx) {
  const t = [];
  if (fx.cost) t.push('經費 -' + fx.cost + ' 萬');
  if (fx.give) t.push('罰鍰 +' + fx.give + ' 萬');
  if (fx.camp) t.push('免費辦理「' + FI_ACT[fx.camp].n.replace(/（.*$/, '') + '」');
  if (fx.comp) t.push(HAZ_T[fx.comp.t].n + '合規 +' + Math.round(fx.comp.d * 100) + '%');
  if (fx.med) t.push('媒體 ' + (fx.med > 0 ? '+' : '') + fx.med);
  if (fx.pol) t.push('議會 ' + (fx.pol > 0 ? '+' : '') + fx.pol);
  if (fx.rep) t.push('評鑑 +' + fx.rep);
  return t.join('、') || '無其他影響';
}
// 每日：逾期失效；無待辦時約 18% 出現一件（同一事件 10 日內不重複）
function fiEvtDaily() {
  const F = fiEnsure();
  if (F.evt) {
    if (S.day - F.evt.day >= FI_EVT_D) {
      fiLog(FI_EVT[F.evt.k].n + '：未於期限內回覆，事件結束');
      F.evt = null;
    }
    return;
  }
  if (S.day < 2 || rng() >= 0.18) return;
  const H = (F.evtH = F.evtH || {});
  const ks = Object.keys(FI_EVT).filter((k) => !(S.day - (H[k] ?? -99) < 10));
  if (!ks.length) return;
  const k = ks[Math.floor(rng() * ks.length)];
  F.evt = { k, day: S.day };
  H[k] = S.day;
  fiLog((FI_EVT[k].good ? '✨ ' : '') + FI_EVT[k].n + '：待回覆');
  msg = '火災預防科：' + FI_EVT[k].ic + ' ' + FI_EVT[k].n + '（請至局本部「火災預防」頁回覆）';
}
// 回覆社區事件；回傳訊息（錯誤時以「無法」開頭）
function fiEvtDecide(opt) {
  const F = fiEnsure(),
    e = F.evt && FI_EVT[F.evt.k];
  if (!e) return '';
  const o = e.opts.find((x) => x[0] === opt);
  if (!o) return '';
  const fx = o[3];
  if (fx.cost && S.money < fx.cost) return '無法辦理：經費不足（需 ' + fx.cost + ' 萬）';
  if (fx.cost) {
    S.money -= fx.cost;
    acctLog('prev', -fx.cost);
  }
  if (fx.give) {
    S.money += fx.give;
    acctLog('fine', fx.give);
  }
  if (fx.camp) fiCampAt(fx.camp, e.n);
  if (fx.comp && S.hz)
    for (const x of S.hz.sites) if (x.t === fx.comp.t) x.comp = +Math.min(0.97, x.comp + fx.comp.d).toFixed(2);
  if (S.hz) {
    if (fx.med) hazRel('med', Math.sign(fx.med) * Math.max(1, Math.round(Math.abs(fx.med) / 2)));
    if (fx.pol) hazRel('pol', fx.pol);
  }
  if (fx.rep) repGain(fx.rep, '火災預防事件');
  F.evt = null;
  const t = e.n + '：' + o[1] + '（' + fiEvtFx(fx) + '）';
  fiLog(t);
  return t;
}
// 金安獎：每 30 日評比一次火災預防成績（只有獎勵，沒有懲罰）
const FI_AWARD_D = 30;
function fiAward() {
  const F = fiEnsure(),
    H = S.hz,
    per = F.per || { done: 0, fail: 0, save: 0 },
    avg = H && H.sites.length ? H.sites.reduce((a, s) => a + s.comp, 0) / H.sites.length : 0.5,
    demo = H ? H.sites.filter((s) => s.demo).length : 0;
  const pts = per.done * 2 + per.save * 2 + demo - per.fail * 3 + (avg >= 0.7 ? 3 : 0);
  /** @type {[string,number,number]|null} */
  const tier = pts >= 10 ? ['特優', 30, 3] : pts >= 5 ? ['優等', 15, 1.5] : null;
  if (tier) {
    S.money += tier[1];
    acctLog('budget', tier[1]);
    const g = repGain(tier[2], '金安獎');
    if (H) hazRel('med', 5);
    fiLog('金安獎評比「' + tier[0] + '」：公務預算 +' + tier[1] + ' 萬（評鑑 +' + g.toFixed(1) + '）');
    msg = '🏅 火災預防科獲金安獎「' + tier[0] + '」，公務預算 +' + tier[1] + ' 萬';
  } else fiLog('金安獎評比：本期未獲獎（調查 ' + per.done + ' 件、宣導救援 ' + per.save + ' 件）');
  (F.awards = F.awards || []).push({ day: S.day, tier: tier ? tier[0] : '', pts });
  F.per = { done: 0, fail: 0, save: 0 };
}
