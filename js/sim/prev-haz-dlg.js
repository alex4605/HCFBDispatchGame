// 危物列管的兩難事項：內容、裁示與火災後的責任歸屬
'use strict';

// 行政裁量難題（三難／四難）：第一個選項一律為「依法」處理，逾期未裁示時採用；中段提供開限改單、折衷減罰、寬限附條件等實務緩衝方案
const HAZ_DLG = {
  lobby: {
    n: '民代關說',
    ic: '⚖',
    opt: [
      ['law', '依法全額裁處', '收取全額罰鍰並限期改善；明日公務預算 -8 萬，議會關係 -12，媒體信任 +2', 'law'],
      [
        'half',
        '折衷裁處最低額罰鍰',
        '罰鍰減半（至少 2 萬）並開限改單 3 日複查；明日預算 -3 萬，議會關係 -3，不記舊案',
        'mid',
      ],
      [
        'notice',
        '先開限期改善通知單',
        '本次免罰鍰，開立正式限改單 3 日複查並督導改善；議會關係 +2，媒體信任 -1，不記舊案',
        'mid',
      ],
      [
        'soft',
        '從輕發落（免罰免複查）',
        '免罰、不列複查，議會關係 +10；記為舊案：日後出事或遭媒體翻出時評鑑 -8／-6（媒體信任低時加重）',
        'risk',
      ],
    ],
  },
  grace: {
    n: '業者請求寬限',
    ic: '⏳',
    opt: [
      [
        'law',
        '駁回並勒令停工 3 日',
        '再處罰鍰並停工改善 3 日（停工期不會出事）；業者陳情，評鑑 -0.5，議會關係 -4',
        'law',
      ],
      [
        'cond',
        '限改單＋減量營運寬限 5 日',
        '折衷罰鍰減半、要求減量存放並 5 日複查，合規 +8%；議會關係 +1，期間出事評鑑 -2',
        'mid',
      ],
      [
        'short',
        '給予短期寬限 3 日',
        '暫不處罰，僅給 3 日緩衝並預排複查，合規 +3%；議會關係 +2，期間出事評鑑 -3',
        'mid',
      ],
      ['grace', '同意完整寬限 7 日', '暫不處罰，7 日後複查，議會關係 +3；寬限期間若發生事故，評鑑 -5', 'risk'],
    ],
  },
  gift: {
    n: '業者送禮',
    ic: '🎁',
    opt: [
      ['law', '退回並簽報政風', '嚴正拒絕並通報政風登錄；評鑑 +0.5，媒體信任 +4，議會關係 -1', 'law'],
      [
        'return',
        '婉拒退回、口頭告誡',
        '原封退還禮品、照常依規複查，不擴大簽報；評鑑 +0.2，媒體信任 +1，不記舊案',
        'mid',
      ],
      [
        'take',
        '收下，人情世故',
        '未來 10 日檢查放水「合格」但實際未改善；記為舊案，可能遭政風檢舉或媒體翻出（評鑑 -5 起，媒體信任 -10）',
        'risk',
      ],
    ],
  },
  appeal: {
    n: '業者提起訴願',
    ic: '📜',
    opt: [
      ['law', '維持原處分應訴', '法務作業 -2 萬，議會關係 -2；約 80% 駁回，20% 撤銷退費（評鑑 -1）', 'law'],
      [
        'recheck',
        '派員會同複查、折衷減罰',
        '重勘達成和解，退還半數罰鍰並維持限改單，合規 +5%；免訴訟風險，議會 +1，媒體 +1',
        'mid',
      ],
      [
        'convert',
        '改開限期改善通知單',
        '撤銷罰鍰退費，改以正式限改單 3 日複查；合規不降、免應訴，議會關係 +2，媒體信任 -1',
        'mid',
      ],
      [
        'drop',
        '自行撤銷處分免複查',
        '全額退還罰鍰且不複查，議會關係 +3；業者認罰則可談，合規 -5%，媒體信任 -2',
        'risk',
      ],
    ],
  },
  tip: {
    n: '民眾檢舉',
    ic: '📞',
    opt: [
      ['law', '立即夜間突擊檢查', '加班費 -3 萬，媒體信任 +4；約 70% 當場查獲重罰並限期改善', 'law'],
      ['day', '隔日日間專案稽查', '行政費 -1 萬（免夜間加班），約 50% 查獲違規裁罰並限改，媒體信任 +2', 'mid'],
      [
        'notice',
        '發函開立限期改善單',
        '免經費，立即發函限改 3 日後複查，合規 +4%；媒體信任 -1，3 日內出事評鑑 -2',
        'mid',
      ],
      ['skip', '排入例行檢查', '不需加班；合規 -8%，媒體信任 -3；5 日內該場所出事時評鑑 -4（檢舉未處理）', 'risk'],
    ],
  },
  pub: {
    n: '媒體詢問違規名單',
    ic: '📰',
    opt: [
      [
        'law',
        '全數公布業者名稱',
        '同類場所合規 +6%（嚇阻效果），媒體信任 +8；公會透過民代抗議，明日預算 -5 萬，議會關係 -5',
        'law',
      ],
      [
        'anon',
        '公布業別與缺失態樣（去識別化）',
        '公開該類常見缺失與限改進度、不點名商號；同類場所合規 +3%，媒體信任 +2，議會關係 -1，不記舊案',
        'mid',
      ],
      ['hide', '不予公布', '媒體信任 -4；記為舊案：日後出事或遭追蹤報導時被指隱匿，評鑑 -3 起', 'risk'],
    ],
  },
};
function hazDlg(t, s, f, txt, who) {
  const H = hazEnsure();
  H.dlg.push({ id: uid++, t, site: s.id, fine: f, txt, day: S.day, who: who || '' });
  H.dlgDay = S.day;
  hazLog(s, txt + '（待局長裁示）');
  msg = '火災預防科：' + s.n + ' ' + HAZ_DLG[t].n + '，請至局本部「火災預防」頁裁示';
}
// 裁示（opt 為 HAZ_DLG 選項代碼）；回傳訊息
function hazDecide(id, opt) {
  const H = hazEnsure(),
    i = H ? H.dlg.findIndex((g) => g.id === id) : -1;
  if (i < 0) return '';
  const g = H.dlg[i],
    s = hazSite(g.site);
  H.dlg.splice(i, 1);
  if (!s) return '';
  switch (g.t + ':' + opt) {
    case 'lobby:law':
      hazFine(s, g.fine, '拒絕關說，依法全額裁處：罰鍰 ' + g.fine + ' 萬，限期 ' + HAZ_RE_D + ' 日改善');
      H.budCut = (H.budCut || 0) + 8;
      hazRel('pol', -12);
      hazRel('med', 2);
      return '已依法全額裁處 ' + s.n + '（罰鍰 ' + g.fine + ' 萬），民代揚言刪減預算（議會 -12、媒體 +2）';
    case 'lobby:half': {
      const hf = Math.max(2, Math.round(g.fine / 2));
      hazFine(s, hf, '折衷依最低額裁處：罰鍰 ' + hf + ' 萬，開立限期 ' + HAZ_RE_D + ' 日改善通知單');
      H.budCut = (H.budCut || 0) + 3;
      hazRel('pol', -3);
      return '已折衷裁處 ' + s.n + ' 最低罰鍰 ' + hf + ' 萬並開立限改單（議會 -3）';
    }
    case 'lobby:notice':
      s.re = S.day + HAZ_RE_D;
      s.comp = +Math.max(s.comp, 0.55).toFixed(2);
      hazRel('pol', 2);
      hazRel('med', -1);
      hazLog(s, '先開立限期改善通知單（免此次罰鍰），限第 ' + s.re + ' 日前完成改善並複查');
      return '已對 ' + s.n + ' 開立限期改善通知單（3 日內複查，議會 +2）';
    case 'lobby:soft':
      s.lob = 1;
      s.re = 0;
      hazOld('lob', s, g.who);
      hazRel('pol', 10);
      hazLog(s, '局長裁示從輕發落：免罰、不列複查');
      return '已從輕發落 ' + s.n + '（議會關係 +10）';
    case 'grace:law':
      hazFine(s, g.fine, '駁回寬限，依法處分：罰鍰 ' + g.fine + ' 萬，勒令停工改善 3 日');
      s.shut = S.day + 3;
      s.re = S.day + 3;
      repLose(0.5, '列管場所裁示');
      hazRel('pol', -4);
      return '已勒令 ' + s.n + ' 停工改善 3 日（罰鍰 ' + g.fine + ' 萬）';
    case 'grace:cond': {
      const hf = Math.max(2, Math.round(g.fine / 2));
      hazFine(s, hf, '折衷開立限改單並要求減量營運：罰鍰 ' + hf + ' 萬，寬限 5 日複查');
      s.re = S.day + 5;
      s.grace = S.day + 5;
      s.gracePen = 2;
      s.comp = +Math.min(0.95, s.comp + 0.08).toFixed(2);
      hazRel('pol', 1);
      return '已要求 ' + s.n + ' 減量營運並開限改單（罰鍰 ' + hf + ' 萬，寬限 5 日）';
    }
    case 'grace:short':
      s.re = S.day + 3;
      s.grace = S.day + 3;
      s.gracePen = 3;
      s.comp = +Math.min(0.95, s.comp + 0.03).toFixed(2);
      hazRel('pol', 2);
      hazLog(s, '同意短期寬限 3 日，排定第 ' + s.re + ' 日複查');
      return '已給予 ' + s.n + ' 短期寬限 3 日（到期必複查）';
    case 'grace:grace':
      s.re = S.day + 7;
      hazRel('pol', 3);
      s.grace = S.day + 7;
      s.gracePen = 5;
      hazLog(s, '同意寬限至第 ' + s.re + ' 日複查');
      return '已同意 ' + s.n + ' 寬限 7 日';
    case 'gift:law':
      repAdd(0.5, '列管場所裁示');
      hazRel('med', 4);
      hazRel('pol', -1);
      hazLog(s, '禮品退回並簽報政風室');
      return '已退回 ' + s.n + ' 的禮品並簽報政風（評鑑 +0.5）';
    case 'gift:return':
      repAdd(0.2, '列管場所裁示');
      hazRel('med', 1);
      hazLog(s, '當場婉拒退回禮品並口頭告誡，照常排定安檢');
      return '已婉拒退回 ' + s.n + ' 禮品並告誡業者（評鑑 +0.2）';
    case 'gift:take':
      s.gift = S.day + 10;
      hazOld('gift', s);
      hazLog(s, '檢查人員收下業者禮品');
      return '檢查人員收下 ' + s.n + ' 的禮品';
    case 'appeal:law': {
      const c = Math.min(S.money, 2);
      S.money -= c;
      acctLog('fine', -c);
      hazRel('pol', -2);
      if (rng() < 0.8) {
        hazLog(s, '訴願駁回，維持原處分');
        return s.n + ' 訴願駁回，維持原處分（法務 -2 萬）';
      }
      S.money -= g.fine;
      acctLog('fine', -g.fine);
      H.fineTot -= g.fine;
      repLose(1, '業者訴願成立');
      hazLog(s, '訴願成立，原處分撤銷並退還罰鍰 ' + g.fine + ' 萬（評鑑 -1）');
      return s.n + ' 訴願成立，退還罰鍰 ' + g.fine + ' 萬（評鑑 -1）';
    }
    case 'appeal:recheck': {
      const ref = Math.floor(g.fine / 2);
      S.money -= ref;
      acctLog('fine', -ref);
      H.fineTot -= ref;
      s.re = S.day + HAZ_RE_D;
      s.comp = +Math.min(0.95, s.comp + 0.05).toFixed(2);
      hazRel('pol', 1);
      hazRel('med', 1);
      hazLog(s, '派員會同複查達成和解：退還半數罰鍰 ' + ref + ' 萬，維持限改單');
      return '已會同複查 ' + s.n + ' 並減罰和解（退還 ' + ref + ' 萬，議會 +1、媒體 +1）';
    }
    case 'appeal:convert':
      S.money -= g.fine;
      acctLog('fine', -g.fine);
      H.fineTot -= g.fine;
      s.re = S.day + HAZ_RE_D;
      hazRel('pol', 2);
      hazRel('med', -1);
      hazLog(s, '退還罰鍰 ' + g.fine + ' 萬，改開立正式限期改善通知單（第 ' + s.re + ' 日複查）');
      return '已對 ' + s.n + ' 改開限期改善通知單（退還罰鍰，維持複查）';
    case 'appeal:drop':
      S.money -= g.fine;
      hazRel('pol', 3);
      hazRel('med', -2);
      acctLog('fine', -g.fine);
      H.fineTot -= g.fine;
      s.re = 0;
      s.comp = Math.max(0.15, +(s.comp - 0.05).toFixed(2));
      hazLog(s, '自行撤銷處分並免複查，退還罰鍰 ' + g.fine + ' 萬');
      return '已撤銷 ' + s.n + ' 的處分';
    case 'tip:law': {
      S.money -= Math.min(S.money, 3);
      acctLog('staff', -3);
      hazRel('med', 4);
      s.last = S.day;
      s.nInsp++;
      if (rng() < 0.7) {
        const f = Math.round(10 + rng() * 8);
        s.nViol++;
        hazDemoLose(s, '查獲違規');
        hazFine(s, f, '夜間突擊檢查當場查獲違規灌裝：罰鍰 ' + f + ' 萬，限期 ' + HAZ_RE_D + ' 日改善');
        return '夜間突擊檢查 ' + s.n + ' 查獲違規，罰鍰 ' + f + ' 萬';
      }
      hazLog(s, '夜間突擊檢查未發現違規');
      return '夜間突擊檢查 ' + s.n + ' 未發現違規';
    }
    case 'tip:day': {
      S.money -= Math.min(S.money, 1);
      acctLog('staff', -1);
      hazRel('med', 2);
      s.last = S.day;
      s.nInsp++;
      if (rng() < 0.5) {
        const f = Math.round(6 + rng() * 6);
        s.nViol++;
        hazDemoLose(s, '查獲違規');
        hazFine(s, f, '日間專案稽查查獲違規：罰鍰 ' + f + ' 萬，開立限期 ' + HAZ_RE_D + ' 日改善單');
        return '日間專案稽查 ' + s.n + ' 查獲違規，罰鍰 ' + f + ' 萬';
      }
      s.comp = +Math.min(0.95, s.comp + 0.06).toFixed(2);
      hazLog(s, '日間專案稽查現場已完成整備，未發現明顯違規');
      return '日間專案稽查 ' + s.n + ' 未發現違規（業者受警惕）';
    }
    case 'tip:notice':
      s.re = S.day + HAZ_RE_D;
      s.comp = +Math.min(0.95, s.comp + 0.04).toFixed(2);
      s.tipIgn = S.day + 3;
      s.tipPen = 2;
      hazRel('med', -1);
      hazLog(s, '依檢舉內容發函開立限期改善單，排定第 ' + s.re + ' 日複查');
      return '已發函對 ' + s.n + ' 開立限期改善單（3 日後複查）';
    case 'tip:skip':
      hazRel('med', -3);
      s.comp = Math.max(0.15, +(s.comp - 0.08).toFixed(2));
      s.tipIgn = S.day + 5;
      s.tipPen = 4;
      hazLog(s, '檢舉排入例行檢查');
      return '檢舉已排入例行檢查';
    case 'pub:law':
      for (const x of H.sites) if (x.t === s.t) x.comp = +Math.min(0.97, x.comp + 0.06).toFixed(2);
      H.budCut = (H.budCut || 0) + 5;
      hazRel('med', 8);
      hazRel('pol', -5);
      hazLog(s, '公布違規業者名稱，同業加強自主管理');
      return '已公布違規名單，同類場所合規提升';
    case 'pub:anon':
      for (const x of H.sites) if (x.t === s.t) x.comp = +Math.min(0.97, x.comp + 0.03).toFixed(2);
      hazRel('med', 2);
      hazRel('pol', -1);
      hazLog(s, '公布該業別常見缺失與限改進度（去識別化），未公開個別商號');
      return '已發布去識別化缺失說明（同類場所合規 +3%、不記隱匿）';
    case 'pub:hide':
      s.hide = 1;
      hazOld('hide', s);
      hazRel('med', -4);
      hazLog(s, '不公布違規業者名稱');
      return '不公布違規名單';
  }
  return '';
}
// 列管場所發生事故時的追究（由 hazSpawn 呼叫）
// 關說、隱匿屬於「被揭露」的追究：依媒體信任加重或減輕，並記入關係；寬限、檢舉未處理屬於行政疏失，固定扣分
function hazBlame(inc, s) {
  const pen = (n, t) => {
    repLose(n, '列管場所事故追究');
    hazLog(s, t + '（評鑑 -' + n + '）');
    msg = t + '：' + s.n + '（評鑑 -' + n + '）';
  };
  const H = hazEnsure(),
    old = (t) => {
      const i = H.old.findIndex((x) => x.t === t && x.site === s.id);
      if (i >= 0) H.old.splice(i, 1);
    };
  if (s.lob) {
    inc.hzLob = 1;
    s.lob = 0;
    old('lob');
    pen(Math.round(8 * hazMedK()), '發生事故，媒體揭露先前遭關說免罰');
    hazRel('med', -10);
    hazRel('pol', -8);
    radio(inc, '受理', '媒體已披露本場所先前違規遭關說免罰，輿論譁然！');
  } else if (s.grace && S.day <= s.grace) {
    inc.hzGrace = 1;
    pen(s.gracePen || 5, '寬限期間發生事故');
  }
  if (s.tipIgn && S.day <= s.tipIgn) {
    inc.hzTip = 1;
    s.tipIgn = 0;
    pen(s.tipPen || 4, '民眾檢舉尚未實地複查即發生事故');
  }
  if (s.hide) {
    inc.hzHide = 1;
    s.hide = 0;
    old('hide');
    pen(Math.round(3 * hazMedK()), '事故後遭批隱匿違規名單');
    hazRel('med', -6);
  }
}
