// 民力事件：資料驅動的事件、效益套用、挑選與裁量結果（危機題庫見 civil-events.js）
'use strict';
// ===== 資料驅動的民力事件（正面機會、社區協力與一般行政議題）：選項以 fx 描述效果，由 civApplyFx 統一結算 =====
// fx：rel／prof／info／youth 為該板塊數值；pol／med 為議會／媒體；rep 評鑑；give 收入（萬）
const CIV_FX_N = { rel: '關係', prof: '專業', info: '資訊', youth: '青壯年', pol: '議會', med: '媒體', rep: '評鑑' };
function civFxTxt(fx) {
  const t = [];
  for (const k in CIV_FX_N)
    if (fx[k]) t.push(CIV_FX_N[k] + (fx[k] > 0 ? ' +' : ' ') + fx[k] + (k === 'youth' ? '%' : ''));
  if (fx.give) t.push('收入 +' + fx.give + '萬');
  return t.join('、');
}
/** @param {string} t @param {string} d @param {Record<string, number>} fx @param {string} tone @param {number} [cost] */
const civOpt = (k, t, d, fx, tone, cost) => ({ k, t, tone, cost, fx, sub: d + '（' + civFxTxt(fx) + '）' });
function civApplyFx(s, fx) {
  for (const k of ['rel', 'prof', 'info', 'youth']) if (fx[k]) s[k] = civClamp(+(s[k] + fx[k]).toFixed(2), 0, 100);
  if (fx.pol || fx.med) civAdjPolMed(fx.pol || 0, fx.med || 0);
  if (fx.rep) S.rep = Math.max(5, S.rep + fx.rep);
  if (fx.give) {
    S.money += fx.give;
    acctLog('civil', fx.give);
  }
  return civFxTxt(fx);
}
Object.assign(CIV_CRISES, {
  temple_parade: {
    tag: '社區協力',
    good: 1,
    title: '宮廟遶境主委邀請義消沿線協勤',
    desc: (secN) => secN + '板塊年度遶境預估湧入數萬信眾，主委透過里長邀請義消沿線設置救護站、協助交管與鞭炮火警警戒。',
    opts: [
      civOpt(
        'full',
        '全程沿線協勤',
        '義消排班跟隨陣頭，消防局派救護車待命',
        { rel: 6, prof: 1, pol: 2, med: 1 },
        'mid',
      ),
      civOpt('post', '只設固定救護站', '在廟埕與終點各設一站，兼做防火宣導', { rel: 3, med: 2 }, 'law'),
      civOpt('no', '婉拒，請主辦單位自聘保全', '避免占用勤務人力', { rel: -5, pol: -2 }, 'risk'),
    ],
  },
  hero_offduty: {
    tag: '好人好事',
    good: 1,
    title: '義消下班途中衝入火場救出獨居長者',
    desc: (secN) =>
      secN + '板塊一名義消下班騎車經過，發現民宅冒煙，以濕毛巾掩口鼻將受困長者背出，影片在網路瘋傳，媒體爭相採訪。',
    opts: [
      civOpt('press', '局長公開表揚並開記者會', '藉機宣導「小火快逃、濃煙關門」', { med: 5, rel: 4, youth: 2 }, 'mid'),
      civOpt('quiet', '低調頒發獎狀', '同時提醒未著裝入室的風險', { rel: 3, prof: 1 }, 'law'),
      civOpt('nation', '提報全國好人好事代表', '協助整理事蹟、安排受獎', { med: 3, youth: 3, rel: 2 }, 'mid', 10),
    ],
  },
  recruit_wave: {
    tag: '招募契機',
    good: 1,
    title: '重大災害後青年踴躍報名義消',
    desc: (secN) =>
      secN + '板塊在大型災害新聞後，一週內湧入上百份義消報名表，多數是大學生與年輕上班族，但訓練量能有限。',
    opts: [
      civOpt('wide', '擴大招募、全部錄取', '加開基礎訓練梯次', { youth: 6, prof: -3, rel: 1 }, 'risk', 40),
      civOpt('strict', '依體能與訓練成績擇優錄取', '寧缺勿濫', { youth: 2, prof: 2 }, 'law'),
      civOpt(
        'cadet',
        '成立青年預備隊',
        '先參與宣導與後勤，滿一年再升正式隊員',
        { youth: 5, rel: 2, prof: 1 },
        'mid',
        60,
      ),
    ],
  },
  school_cpr: {
    tag: '社區協力',
    good: 1,
    title: '國中小邀請義消到校教授 CPR＋AED',
    desc: (secN) => secN + '板塊多所學校響應「全民 CPR」，希望義消到校示範並讓學生實際操作安妮假人。',
    opts: [
      civOpt('teach', '派義消教官到校', '以分隊為單位認養學校', { prof: 2, med: 2, youth: 1 }, 'law'),
      civOpt('recruit', '結合義消招募說明會', '邀家長一起參加', { youth: 3, med: 1, rel: 1 }, 'mid', 10),
      civOpt('no', '人力不足，婉拒', '改提供教學影片', { med: -1 }, 'risk'),
    ],
  },
  typhoon_cleanup: {
    tag: '社區協力',
    title: '颱風過後里長請義消協助清理家園',
    desc: (secN) => secN + '板塊颱風過後多處淹水、倒樹，里長聯名請求義消協助清淤與搬運家具，但隊員已連續出勤多日。',
    opts: [
      civOpt('all', '全面動員協助清理', '義消輪班、局本部提供便當與保險', { rel: 3, pol: 4, prof: -1 }, 'mid', 15),
      civOpt('elder', '只支援獨居長者與身障家戶', '由社會局提供名單', { rel: 1, pol: 2, med: 2 }, 'law'),
      civOpt('epa', '轉請環保局與國軍支援', '讓隊員休息', { pol: -3, rel: -1 }, 'risk'),
    ],
  },
  uniform_rally: {
    tag: '行政中立',
    title: '義消穿著制服出席候選人造勢活動',
    desc: (secN) =>
      secN + '板塊數名義消幹部穿著義消制服站上候選人造勢舞台，照片被對手陣營貼上網，質疑消防局行政不中立。',
    opts: [
      civOpt('law', '依規定議處並重申行政中立', '當事幹部記過、停職一個月', { rel: -6, med: 4, pol: -1 }, 'law'),
      civOpt('warn', '發函全體義消提醒', '不點名處分，下不為例', { rel: -2, med: 1 }, 'mid'),
      civOpt('none', '個人行為，不予處理', '幹部私下表示感謝', { rel: 2, med: -5, pol: 1 }, 'risk'),
    ],
  },
  fund_dispute: {
    tag: '經費管理',
    title: '義消分隊樂捐款帳目不清遭隊員檢舉',
    desc: (secN) => secN + '板塊一個義消分隊多年收受地方樂捐，未入帳也未公開用途，隊員向議員陳情後，媒體開始追問。',
    opts: [
      civOpt('audit', '會計室查帳並公開結果', '建立樂捐款專戶', { rel: -4, med: 4, prof: 1 }, 'law', 20),
      civOpt('coach', '輔導建立帳冊、限期補正', '不追究過往', { rel: -1, med: 1 }, 'mid', 10),
      civOpt('inside', '由分隊長內部處理', '避免傷了義消士氣', { rel: 2, med: -4, rep: -1 }, 'risk'),
    ],
  },
  corp_vehicle: {
    tag: '企業捐贈',
    good: 1,
    title: '企業擬捐贈義消救災車並要求車身冠名',
    desc: (secN) => secN + '板塊在地企業願捐一輛四輪傳動救災車給義消，但希望車身漆上企業標誌與「愛心捐贈」字樣。',
    opts: [
      civOpt('name', '接受並以小字標示捐贈', '依捐贈規範保留消防局識別', { rel: 3, prof: 3, med: -1 }, 'mid'),
      civOpt('fund', '改捐義消訓練基金、不冠名', '企業同意折現', { give: 60, rel: 1 }, 'law'),
      civOpt('no', '婉拒，避免利益衝突疑慮', '感謝企業心意', { pol: -1, med: 1 }, 'risk'),
    ],
  },
});
// 依板塊數值挑一件資料驅動事件（正面機會在關係好時較常出現）
function civPickEvt(c, g) {
  const good = ['temple_parade', 'hero_offduty', 'recruit_wave', 'school_cpr', 'corp_vehicle'],
    other = ['typhoon_cleanup', 'uniform_rally', 'fund_dispute'];
  const pool = (g.rel >= 50 && civRoll(61) < 0.65 ? good : other.concat(good)).filter((t) => civCrisisReady(c, t));
  return pool.length ? pool[Math.floor(civRoll(62) * pool.length)] : '';
}

function civCrisisReady(c, typeKey) {
  const last = (c.crisisHistory && c.crisisHistory[typeKey]) || -99;
  return S.day - last >= CIV_CRISIS_TOPIC_CD;
}

function civTriggerCrisis(typeKey, secKey) {
  const c = civEnsure();
  if (c.crisis) return false;
  const def = CIV_CRISES[typeKey];
  if (!def) return false;
  c.crisis = {
    id: uid++,
    type: typeKey,
    sec: secKey,
    day: S.day,
  };
  if (!c.crisisHistory) c.crisisHistory = {};
  c.crisisHistory[typeKey] = S.day;
  const secN = CIV_SEC_META[secKey].short;
  civLogAdd('【' + def.tag + '】' + secN + '板塊：' + def.title, def.good ? 'good' : 'warn');
  msg = (def.good ? '✨ 民力運用科：' : '⚠ 民力運用科急件：') + def.title + '（請至局本部「民力運用科」裁示）';
  return true;
}

/** 玩家針對民力危機作出三～四選一裁示 */
function civDecideCrisis(optKey) {
  const c = civEnsure();
  if (!c.crisis) return '目前沒有待裁示的民力危機';
  const cr = c.crisis;
  const def = CIV_CRISES[cr.type];
  const opt = def && def.opts.find((o) => o.k === optKey);
  if (!def || !opt) return '無效的裁示選項';
  if (opt.cost && S.money < opt.cost) return '經費不足（需 ' + fmtMoney(opt.cost) + '）';
  if (opt.cost) {
    S.money -= opt.cost;
    acctLog('civil', -opt.cost);
  }

  const s = c.sectors[cr.sec];
  const secN = CIV_SEC_META[cr.sec].short;
  let summary = '';

  if (cr.type === 'leak_photo') {
    c.lastLeakDay = S.day;
    s.leakHeat = 0;
    if (optKey === 'strict') {
      s.info = civClamp(s.info - 16, 15, 100);
      s.rel = civClamp(s.rel - 14, 0, 100);
      summary = '嚴懲洩密並收回私群權限（資訊 -16、關係 -14、' + civAdjPolMed(3, 6) + '）';
    } else if (optKey === 'tier') {
      s.info = civClamp(s.info - 10, 15, 100);
      s.rel = civClamp(s.rel - 4, 0, 100);
      summary = '改制分級唯讀推播並完成講習（資訊 -10、關係 -4、' + civAdjPolMed(0, -2) + '）';
    } else if (optKey === 'hush') {
      s.rel = civClamp(s.rel + 3, 0, 100);
      S.rep = Math.max(5, S.rep - 3);
      summary = '低調壓下風波（關係 +3、評鑑 -3、' + civAdjPolMed(-6, -8) + '）';
    } else {
      s.info = civClamp(s.info - 8, 15, 100);
      s.prof = civClamp(s.prof + 3, 0, 100);
      s.rel = civClamp(s.rel - 2, 0, 100);
      summary = '公開致歉並推動資安自律公約（資訊 -8、專業 +3、關係 -2、' + civAdjPolMed(2, 4) + '）';
    }
  } else if (cr.type === 'leak_media') {
    c.lastLeakDay = S.day;
    s.leakHeat = 0;
    if (optKey === 'audit') {
      s.info = civClamp(s.info - 14, 15, 100);
      s.rel = civClamp(s.rel - 10, 0, 100);
      s.prof = civClamp(s.prof + 2, 0, 100);
      summary = '完成群組實名稽核（資訊 -14、關係 -10、專業 +2、' + civAdjPolMed(0, 5) + '）';
    } else if (optKey === 'delay') {
      s.info = civClamp(s.info - 9, 15, 100);
      s.rel = civClamp(s.rel - 3, 0, 100);
      summary = '建立統一發言與延遲細項推播（資訊 -9、關係 -3、' + civAdjPolMed(0, 2) + '）';
    } else if (optKey === 'coord') {
      s.rel = civClamp(s.rel + 2, 0, 100);
      S.rep = Math.max(5, S.rep - 2);
      summary = '協調撤稿更正（關係 +2、評鑑 -2、' + civAdjPolMed(-5, -6) + '）';
    } else {
      s.info = civClamp(s.info - 6, 15, 100);
      s.rel = civClamp(s.rel - 6, 0, 100);
      c.noPushUntil[cr.sec] = S.day + 3;
      summary = '暫停' + secN + '即時文字推播 3 日（資訊 -6、關係 -6、' + civAdjPolMed(2, 0) + '）';
    }
  } else if (cr.type === 'cadre_revolt') {
    if (optKey === 'firm') {
      s.prof = civClamp(s.prof + 4, 0, 100);
      s.rel = civClamp(s.rel - 8, 0, 100);
      summary = '堅持火場認證紅線（專業 +4、關係 -8、' + civAdjPolMed(-6, 3) + '）';
    } else if (optKey === 'advisor') {
      s.rel = civClamp(s.rel + 13, 0, 100);
      summary = '設立資深督導與顧問組分流安置（關係 +13、' + civAdjPolMed(2, 0) + '）';
    } else if (optKey === 'relax') {
      s.rel = civClamp(s.rel + 15, 0, 100);
      s.prof = civClamp(s.prof - 8, 0, 100);
      s.certBonus = Math.max(0, (s.certBonus || 0) - 5);
      summary = '放寬考核門檻平息退隊潮（關係 +15、專業 -8、' + civAdjPolMed(3, 0) + '）';
    } else {
      s.rel = civClamp(s.rel + 11, 0, 100);
      c.cds[cr.sec + ':hell_drill'] = Math.max(c.cds[cr.sec + ':hell_drill'] || 0, S.day + 5);
      summary = '親自溝通並暫緩魔鬼訓（關係 +11、' + civAdjPolMed(0, 1) + '）';
    }
  } else if (cr.type === 'pol_lobby') {
    if (optKey === 'refuse') {
      s.prof = civClamp(s.prof + 3, 0, 100);
      s.rel = civClamp(s.rel - 5, 0, 100);
      S.rep += 2;
      summary = '依規回絕關說並公開遴選（專業 +3、評鑑 +2、關係 -5、' + civAdjPolMed(-7, 4) + '）';
    } else if (optKey === 'honor') {
      s.rel = civClamp(s.rel + 6, 0, 100);
      summary = '改聘榮譽顧問委員化解施壓（關係 +6、' + civAdjPolMed(2, 0) + '）';
    } else if (optKey === 'yield') {
      s.rel = civClamp(s.rel + 5, 0, 100);
      s.prof = civClamp(s.prof - 6, 0, 100);
      S.money += 80;
      acctLog('bonus', 80);
      S.rep = Math.max(5, S.rep - 3);
      summary = '順水推舟換取配合款 +80萬（關係 +5、專業 -6、評鑑 -3、' + civAdjPolMed(7, -6) + '）';
    } else {
      s.rel = civClamp(s.rel + 4, 0, 100);
      s.info = civClamp(s.info + 3, 0, 100);
      summary = '交付總隊評議會合議審查（關係 +4、資訊 +3、' + civAdjPolMed(-2, 0) + '）';
    }
  } else if (cr.type === 'rural_gap') {
    if (optKey === 'subsidy') {
      s.youth = civClamp(s.youth + 9, 15, 85);
      s.info = civClamp(s.info + 4, 0, 100);
      s.rel = civClamp(s.rel - 2, 0, 100);
      summary = '啟動返鄉青農招募補貼專案（鄉間青壯年 +9%、資訊 +4、關係 -2）';
    } else if (optKey === 'cross') {
      s.rel = civClamp(s.rel + 4, 0, 100);
      s.youth = civClamp(s.youth + 2, 15, 85);
      c.crossSupportUntil = S.day + 10;
      summary = '簽署 10 日都市義消+ 與搜救跨區協防協議（鄉間關係 +4、青壯年 +2%）';
    } else {
      s.youth = civClamp(s.youth + 6, 15, 85);
      s.prof = civClamp(s.prof + 5, 0, 100);
      s.rel = civClamp(s.rel + 8, 0, 100);
      summary = '推動資深義消+ 教官帶徒制暨傳承表揚（鄉間青壯年 +6%、專業 +5、關係 +8）';
    }
  } else if (cr.type === 'vol_injury') {
    if (optKey === 'full') {
      s.rel = civClamp(s.rel + 12, 0, 100);
      s.youth = civClamp(s.youth + 1, 15, 85);
      summary = '專案核發全額慰問與醫療補助（關係 +12、青壯年 +1%、' + civAdjPolMed(2, 4) + '）';
    } else if (optKey === 'insure') {
      s.rel = civClamp(s.rel + 10, 0, 100);
      s.prof = civClamp(s.prof + 3, 0, 100);
      s.youth = civClamp(s.youth + 3, 15, 85);
      summary = '常態加保高風險協勤團體意外險（關係 +10、專業 +3、青壯年 +3%、' + civAdjPolMed(0, 3) + '）';
    } else if (optKey === 'statutory') {
      s.rel = civClamp(s.rel - 9, 0, 100);
      s.youth = civClamp(s.youth - 2, 15, 85);
      summary = '依現行法定標準核辦（關係 -9、青壯年 -2%、' + civAdjPolMed(0, -3) + '）';
    } else {
      s.rel = civClamp(s.rel + 6, 0, 100);
      s.info = civClamp(s.info + 2, 0, 100);
      summary = '媒合企業與宮廟專戶慰問（關係 +6、資訊 +2、' + civAdjPolMed(3, -1) + '）';
    }
  } else if (cr.type === 'phoenix_scope') {
    if (optKey === 'sop') {
      s.prof = civClamp(s.prof + 6, 0, 100);
      s.rel = civClamp(s.rel - 2, 0, 100);
      summary = '會同醫療指導醫師重訂鳳凰授權 SOP（專業 +6、關係 -2、' + civAdjPolMed(0, 3) + '）';
    } else if (optKey === 'dual') {
      s.prof = civClamp(s.prof + 5, 0, 100);
      s.rel = civClamp(s.rel + 5, 0, 100);
      s.info = civClamp(s.info - 3, 15, 100);
      summary = '建立正職與鳳凰雙人核對簽章制（專業 +5、關係 +5、資訊 -3、' + civAdjPolMed(2, 0) + '）';
    } else if (optKey === 'restrict') {
      s.rel = civClamp(s.rel - 8, 0, 100);
      s.youth = civClamp(s.youth - 2, 15, 85);
      s.prof = civClamp(s.prof - 3, 0, 100);
      summary = '暫時限縮鳳凰志工處置範圍（關係 -8、青壯年 -2%、專業 -3、' + civAdjPolMed(0, 2) + '）';
    } else {
      s.rel = civClamp(s.rel + 7, 0, 100);
      s.youth = civClamp(s.youth + 2, 15, 85);
      s.prof = civClamp(s.prof - 4, 0, 100);
      summary = '公開力挺鳳凰志工熱忱（關係 +7、青壯年 +2%、專業 -4、' + civAdjPolMed(-3, -6) + '）';
    }
  } else if (cr.type === 'daytime_employer') {
    if (optKey === 'labor') {
      s.youth = civClamp(s.youth + 4, 15, 85);
      s.rel = civClamp(s.rel + 7, 0, 100);
      summary = '會同勞工局依法重申公假並表揚友善企業（青壯年 +4%、關係 +7、' + civAdjPolMed(-2, 5) + '）';
    } else if (optKey === 'stipend') {
      s.youth = civClamp(s.youth + 5, 15, 85);
      s.rel = civClamp(s.rel + 9, 0, 100);
      summary = '核發重大災害日間協勤補貼（青壯年 +5%、關係 +9、' + civAdjPolMed(2, 0) + '）';
    } else if (optKey === 'shift') {
      s.prof = civClamp(s.prof + 3, 0, 100);
      s.rel = civClamp(s.rel + 4, 0, 100);
      s.youth = civClamp(s.youth + 2, 15, 85);
      s.info = civClamp(s.info + 2, 0, 100);
      summary = '推行日間機動＋下班接力彈性排班制（專業 +3、關係 +4、青壯年 +2%、資訊 +2）';
    } else {
      s.youth = civClamp(s.youth - 4, 15, 85);
      s.rel = civClamp(s.rel - 7, 0, 100);
      summary = '未介入民間勞資爭議（青壯年 -4%、關係 -7、' + civAdjPolMed(0, -3) + '）';
    }
  } else if (def.opts[0].fx) {
    summary = def.title + '：' + opt.t + '（' + civApplyFx(s, opt.fx) + '）';
  } else if (cr.type === 'equip_turf') {
    const u = c.sectors.urban;
    const r = c.sectors.rural;
    if (optKey === 'match') {
      u.rel = civClamp(u.rel + 4, 0, 100);
      r.rel = civClamp(r.rel + 12, 0, 100);
      u.prof = civClamp(u.prof + 3, 0, 100);
      r.prof = civClamp(r.prof + 3, 0, 100);
      summary = '自籌配合款補足鄉間裝備（鄉間關係 +12、都市關係 +4、雙板塊專業 +3、' + civAdjPolMed(3, 0) + '）';
    } else if (optKey === 'pool') {
      r.rel = civClamp(r.rel + 8, 0, 100);
      u.rel = civClamp(u.rel - 6, 0, 100);
      r.prof = civClamp(r.prof + 4, 0, 100);
      summary = '說服捐贈方改由局本部統籌調撥（鄉間關係 +8、專業 +4、都市關係 -6、' + civAdjPolMed(-2, 3) + '）';
    } else if (optKey === 'honor_donor') {
      u.rel = civClamp(u.rel + 7, 0, 100);
      r.rel = civClamp(r.rel - 11, 0, 100);
      r.prof = civClamp(r.prof - 2, 0, 100);
      summary = '依企業指定全數配發都市（都市關係 +7、鄉間關係 -11、鄉間專業 -2、' + civAdjPolMed(2, 0) + '）';
    } else {
      u.prof = civClamp(u.prof + 4, 0, 100);
      r.prof = civClamp(r.prof + 4, 0, 100);
      r.rel = civClamp(r.rel + 4, 0, 100);
      u.rel = civClamp(u.rel + 2, 0, 100);
      s.info = civClamp(s.info + 3, 0, 100);
      summary = '建置跨區聯防共用裝備庫（雙板塊專業 +4、鄉間關係 +4、都市關係 +2、資訊 +3）';
    }
  }

  c.crisis = null;
  c.crisisDoneDay = S.day;
  civLogAdd('裁示結案（' + secN + '）：' + summary, 'good');
  msg = '民力運用科裁示完成：' + summary;
  return '';
}

/** 每日跨日結算：自然老化、高齡幹部關係底盤、外洩／失衡／斷層與多元行政危機檢定（含 6 日同題冷卻） */
function civDaily() {
  const c = civEnsure();
  const u = c.sectors.urban;
  const r = c.sectors.rural;

  // 1) 緩慢人口自然老化（鄉間老化壓力較明顯；建置戰術訓練基地後老化減半）
  u.youth = civClamp(+(u.youth - (c.baseBuilt ? 0.07 : 0.15)).toFixed(2), 18, 85);
  r.youth = civClamp(+(r.youth - (c.baseBuilt ? 0.17 : 0.35)).toFixed(2), 18, 85);

  // 2) 高齡資深幹部為總隊關係度提供穩定底盤
  for (const k of /** @type {const} */ (['urban', 'rural'])) {
    const s = c.sectors[k];
    const senior = 100 - s.youth;
    if (senior >= 50) {
      const floor = Math.min(72, 50 + (senior - 50) * 0.45);
      if (s.rel < floor) s.rel = civClamp(+(s.rel + 0.9).toFixed(2), 0, 100);
    }
  }

  // 3) 議會關係連動
  const g = civGlobalMetrics();
  if (g.rel >= 72 && civRoll(11) < 0.45) civAdjPolMed(1, 0);
  else if (g.rel <= 35) civAdjPolMed(-2, 0);

  // 4) 資訊外洩熱度累積
  for (const k of /** @type {const} */ (['urban', 'rural'])) {
    const M = CIV_SEC_META[k];
    const s = c.sectors[k];
    if (s.info >= M.leakThr && (c.noPushUntil[k] || 0) < S.day) {
      s.leakHeat = Math.min(100, (s.leakHeat || 0) + (s.info - M.leakThr) * 4 + 14);
    } else {
      s.leakHeat = Math.max(0, (s.leakHeat || 0) - 10);
    }
  }

  // 4.5) 科長自動代理（依玩家設定大方向執行當日排程與選擇性代批事件）
  civChiefDaily();

  // 5) 未處理危機逾期懲罰
  if (c.crisis) {
    const cd = CIV_CRISES[c.crisis.type];
    if (cd && cd.good) {
      // 正面機會不扣分：3 日未回覆就自然失效
      if (S.day - c.crisis.day >= 3) {
        civLogAdd('機會已過期：' + cd.title, 'info');
        c.crisis = null;
        c.crisisDoneDay = S.day;
      }
      return;
    }
    if (S.day - c.crisis.day >= 2) {
      civAdjPolMed(-2, -2);
      civLogAdd('待裁示危機已逾期，議會與媒體評價持續流失', 'warn');
    }
    return;
  }

  // 6) 新危機觸發檢定（結案後至少緩衝 2 日，且每項議題具備 6 日同題冷卻）
  if (S.day <= 1 || S.day - (c.crisisDoneDay || 0) < 2) return;

  // 優先檢查資訊外洩
  for (const k of /** @type {const} */ (['urban', 'rural'])) {
    const M = CIV_SEC_META[k];
    const s = c.sectors[k];
    if (s.info >= M.leakThr && (c.noPushUntil[k] || 0) < S.day) {
      const leakOpts = ['leak_photo', 'leak_media'].filter((t) => civCrisisReady(c, t));
      if (!leakOpts.length) continue;
      const p = civClamp(0.22 + (s.leakHeat || 0) * 0.006, 0.22, 0.78);
      if (civRoll(k === 'urban' ? 21 : 22) < p) {
        const pick =
          leakOpts.length === 2
            ? s.info >= M.leakThr + 6 && civRoll(23) < 0.5
              ? 'leak_media'
              : 'leak_photo'
            : leakOpts[0];
        civTriggerCrisis(pick, k);
        return;
      }
    }
  }

  // 次之檢查關係失衡（幹部反彈／公傷爭議／議員關說）
  for (const k of /** @type {const} */ (['rural', 'urban'])) {
    const s = c.sectors[k];
    if (s.rel <= 32 && civRoll(k === 'rural' ? 31 : 32) < 0.5) {
      const relOpts = ['cadre_revolt', 'vol_injury', 'pol_lobby'].filter((t) => civCrisisReady(c, t));
      if (relOpts.length) {
        civTriggerCrisis(relOpts[Math.floor(civRoll(33) * relOpts.length)], k);
        return;
      }
    }
  }

  // 檢查鄉間青壯年接班斷層
  if (r.youth <= 30 && civRoll(41) < 0.45) {
    if (civCrisisReady(c, 'rural_gap')) {
      civTriggerCrisis('rural_gap', 'rural');
      return;
    }
    if (civCrisisReady(c, 'daytime_employer')) {
      civTriggerCrisis('daytime_employer', 'rural');
      return;
    }
  }

  // 常態多元行政議題輪動（公傷保障、鳳凰處置界線、在職公假、企業捐贈分配、議員關說）
  if (S.day >= 3 && civRoll(51) < 0.24) {
    const pool = /** @type {Array<[string, 'urban'|'rural']>} */ ([]);
    const randSec = () => (civRoll(52) < 0.52 ? 'urban' : 'rural');
    if (civCrisisReady(c, 'vol_injury')) pool.push(['vol_injury', randSec()]);
    if (civCrisisReady(c, 'daytime_employer')) pool.push(['daytime_employer', civRoll(53) < 0.6 ? 'urban' : 'rural']);
    if (civCrisisReady(c, 'equip_turf')) pool.push(['equip_turf', 'rural']);
    if (civCrisisReady(c, 'pol_lobby')) pool.push(['pol_lobby', civRoll(54) < 0.55 ? 'rural' : 'urban']);
    if (((u.specs && u.specs.ems) || (r.specs && r.specs.ems)) && civCrisisReady(c, 'phoenix_scope')) {
      const pSec =
        u.specs && u.specs.ems && r.specs && r.specs.ems
          ? civRoll(55) < 0.6
            ? 'urban'
            : 'rural'
          : u.specs && u.specs.ems
            ? 'urban'
            : 'rural';
      pool.push(['phoenix_scope', pSec]);
    }
    // 社區協力、好人好事、招募契機等資料驅動事件與行政議題同池輪動，降低危機比重
    const ev = civPickEvt(c, g);
    if (ev) pool.push([ev, randSec()], [ev, randSec()]);
    if (pool.length) {
      const [pickType, pickSec] = pool[Math.floor(civRoll(56) * pool.length)];
      civTriggerCrisis(pickType, pickSec);
    }
  }
}
