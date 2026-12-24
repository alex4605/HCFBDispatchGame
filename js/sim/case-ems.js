// 救護案件：生命徵象、OHCA 狀態、檢傷分級與主訴
'use strict';
function vsOf(m, round2, improved) {
  const j = (x, d) => Math.max(0, Math.round(x + (rng() * 2 - 1) * d));
  if (m.lv === 2 || m.dead) return { bt: m.dead ? '—' : m.bt, hr: 0, bp: '0/0', sp: 0, av: 'U' };
  const k = round2 ? (improved ? 1 : -1) : 0;
  const hr = j(m.hr - k * 6, 3),
    sp = Math.min(100, j(m.sp + k * 3, 1));
  const sys = Math.round(parseInt(m.bp) + k * 4 + (rng() * 8 - 4));
  const dia = Math.round(parseInt(m.bp.split('/')[1]) + k * 2);
  return { bt: (m.bt + (rng() * 0.2 - 0.1)).toFixed(1), hr, bp: sys + '/' + dia, sp, av: m.av };
}
// OHCA 恢復自發性循環（ROSC）後之真實回傳生命徵象（含 ETCO₂ 上升）
function vsRosc(m) {
  const baseBt = m && m.bt ? Number(m.bt) : 35.6;
  const hr = 74 + Math.floor(rng() * 34);
  const sys = 96 + Math.floor(rng() * 28);
  const dia = 58 + Math.floor(rng() * 20);
  const sp = 93 + Math.floor(rng() * 6);
  const etco2 = 34 + Math.floor(rng() * 10);
  const av = rng() < 0.35 ? 'V' : 'P';
  return { bt: (baseBt + 0.2 + rng() * 0.4).toFixed(1), hr, bp: sys + '/' + dia, sp, etco2, av };
}
// 初始化 OHCA 心律型態與五階段急救狀態機（arrest / pioneer / cpr_shock / cpr_nonshock / rosc）
function initOhcaState(inc) {
  if (!inc || !inc.pm || !inc.pm.ohca || inc.pm.dead) return;
  if (inc.pm.ohcaStage) return;
  const M = inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
  const fTxt = M && M.f ? M.f : '';
  let rhythm;
  let shockable;
  if (/心室顫動/.test(fTxt)) {
    rhythm = rng() < 0.25 ? 'pvt' : 'vf';
    shockable = 1;
  } else if (/心搏停止/.test(fTxt)) {
    rhythm = 'asystole';
    shockable = 0;
  } else if (/無脈性電氣活動/.test(fTxt)) {
    rhythm = 'pea';
    shockable = 0;
  } else {
    const r = rng();
    rhythm = r < 0.38 ? 'vf' : r < 0.52 ? 'pvt' : r < 0.78 ? 'pea' : 'asystole';
    shockable = rhythm === 'vf' || rhythm === 'pvt' ? 1 : 0;
  }
  inc.pm.ohcaRhythm = rhythm;
  inc.pm.ohcaShockable = shockable;
  inc.pm.ohcaStage = inc.pio === 2 ? 'pioneer' : 'arrest';
  inc.pm.ohcaShocks = 0;
  inc.pm.ohcaRosc = 0;
  inc.pm.ohcaRoscRolled = 0;
  inc.pm.ohcaChkT = 0;
  inc.pm.roscVs = null;
  emsOhcaInit(inc);
}
// 讀取 OHCA 目前五態：arrest | pioneer | cpr_shock | cpr_nonshock | rosc
function ohcaStageOf(inc) {
  if (!inc || !inc.pm || !inc.pm.ohca) return 'arrest';
  if (inc.pm.ohcaRosc || inc.pm.ohcaStage === 'rosc') return 'rosc';
  if (inc.pm.ohcaStage) return inc.pm.ohcaStage;
  if (inc.rev && (inc.work || 0) > 0) return inc.pm.ohcaShockable === 0 ? 'cpr_nonshock' : 'cpr_shock';
  if (inc.pio === 2) return 'pioneer';
  return 'arrest';
}
// 判定是否為一般戰略層 EMS 救護案件（無線電採精簡通聯規範）
function isEmsCase(inc) {
  if (!inc || inc.tac) return false;
  const d = KIND[inc.k];
  return !!(d && d.cls === '救護');
}
// 判定是否為需到院前預告之危急 EMS 個案（OHCA / ROSC / ALS / lv>=1）
function isEmsCritical(inc) {
  if (!isEmsCase(inc)) return false;
  const d = KIND[inc.k];
  const pm = inc.pm || {};
  if (inc.k === 'doa' || inc.k === 'doacrime' || pm.dead || d.fake || pm.fake) return false;
  if (pm.ohca || pm.ohcaRosc || pm.als) return true;
  // 小朋友說不清楚：到場或回撥前看不出嚴重度
  if (pm.unk && !inc.rev) return false;
  if (pm.cc !== undefined && MED[pm.cc] && MED[pm.cc].lv >= 1) return true;
  if ((d.lv || 0) >= 1) return true;
  return inc.k === 'birth' || inc.k === 'choke' || inc.k === 'gyn' || inc.k === 'electro' || inc.k === 'overdose';
}
/** 送醫前預告請醫院準備的團隊；病況（MED）與案類（KIND）以 team 欄位指定，不從文字猜 */
const EMS_TEAM = {
  cath: '心導管室',
  stroke: '腦中風團隊',
  trauma: '創傷小組',
  cvs: '心臟血管外科',
  ob: '產房與新生兒小組',
  gyn: '婦產科與手術室',
  tox: '急救室與毒物諮詢',
  hbo: '急救室與高壓氧中心',
  burn: '燒燙傷小組',
};
/** 沒有特定團隊時回傳空字串，通報只請醫院備急救室 */
function emsPrepTeam(inc, M) {
  const pm = (inc && inc.pm) || {};
  if (pm.ohca || pm.ohcaRosc) return '急救室與 OHCA 小組';
  return EMS_TEAM[(M && M.team) || KIND[inc.k].team] || '';
}
// 分流護理師主動檢傷（TTAS 1-5 級）：篩出不緊急救護供衛教免派車或緩派，並對危急案提出早期預警
function evalNurseTriage(inc) {
  if (!inc || inc.train || inc.rev || inc.nurseTriage) return null;
  if (!S || !S.cc || !(S.cc.nurse > 0 && S.cc.nurseOn)) return null;
  if (!isEmsCase(inc)) return null;
  const d = KIND[inc.k];
  const pm = inc.pm || {};
  if (!d || d.police || d.pol || d.fake || pm.fake || pm.dead || inc.k === 'doa' || inc.k === 'doacrime') return null;
  // 惡作劇／謊報不給護理師檢傷；小朋友報案要回撥確認病況後才能檢傷
  if (d.prank || (d.call && !pm.cbOk)) return null;
  // 語言不通：通譯前不知道病況
  if (pm.lang && !pm.langOk) return null;
  const M = pm.cc !== undefined ? MED[pm.cc] : null;
  if (isEmsCritical(inc)) {
    inc.nurseTriage = {
      nonUrgent: 0,
      flaggedCrit: 1,
      ttas: pm.ohca ? 1 : 2,
      reason: pm.ohca
        ? 'TTAS 第 1 級（復甦急救）：高度疑似 OHCA，建議立即啟動 DA-CPR 與急救先鋒並派遣 ALS！'
        : 'TTAS 第 2 級（危急）：主訴具高度潛在風險（' + (M ? M.n : d.n) + '），建議優先配置 ALS（EMT-P）救護車。',
      hiddenCrit: 0,
      action: null,
    };
    return inc.nurseTriage;
  }
  const nonUrgKinds = {
    kidfever: 1,
    sport: 1,
    hypervent: 1,
    heat: 1,
    dogbite: 1,
    faint: 1,
    ltc: 1,
    watch: 1,
    homefall: 1,
    moto: 1,
    burn: 1,
    clinic: 1,
  };
  const eligible =
    (inc.k === 'ems' && !pm.als && !pm.ohca && (!M || M.lv === 0)) || (!!nonUrgKinds[inc.k] && (!M || M.lv === 0));
  if (!eligible) return null;
  const ttas5 =
    (M && M.nu === 5) ||
    inc.k === 'sport' ||
    inc.k === 'kidfever' ||
    inc.k === 'ltc' ||
    inc.k === 'hypervent' ||
    (M && /擦挫|扭傷|滑脫|過度換氣|發燒/.test(M.n + M.imp));
  const ttas = ttas5 && !(M && M.nu === 4) ? 5 : 4;
  // 稍不緊急主訴可能藏著危急病況（頭暈其實是小腦中風、首次癲癇、孕婦宮縮早產）；資深護理師較能察覺
  const hid = (M && M.hid) || 0;
  const hiddenCrit = rng() < (S.cc.nurse >= 2 ? 0.02 + hid * 0.5 : 0.08 + hid) ? 1 : 0;
  const reason =
    'TTAS 第 ' +
    ttas +
    ' 級（' +
    (ttas === 5 ? '非緊急' : '次緊急') +
    '）：病患意識清楚、無立即生命危象（' +
    (M ? M.n : d.n) +
    '），可線上衛教勸導自行就醫以保留救護量能，或列為次優先緩派。';
  inc.nurseTriage = { nonUrgent: 1, flaggedCrit: 0, ttas, reason, hiddenCrit, action: null };
  if (inc.log) {
    inc.log.push({
      w: '台',
      s: '（分流護理師）線上檢傷研判屬 TTAS 第 ' + ttas + ' 級不緊急案件，建議勸導自行就醫或列為次優先緩派。',
      t: Math.max(0.5, S.t - inc.t0),
    });
  }
  return inc.nurseTriage;
}
function mkMed() {
  const r = rng(),
    tier = r < 0.55 ? 0 : r < 0.86 ? 1 : 2;
  // 依權重抽主訴（差分病況權重較低，避免胸痛／中風洗版）
  const pool = medFit(MED.filter((m) => m.lv === tier && m.a));
  let wr = rng() * pool.reduce((s, x) => s + (x.w || 1), 0);
  let m = pool[pool.length - 1];
  for (const x of pool) {
    wr -= x.w || 1;
    if (wr < 0) {
      m = x;
      break;
    }
  }
  const ci = MED.indexOf(m);
  if (tier === 2)
    return {
      need: [G(['91'], 1, '救護 ALS', 1), GB('manpower', 1)],
      pm: { als: 1, ohca: 1, cc: ci },
      dur: 18,
      pay: 1800,
      pen: 18,
    };
  return {
    need: [G(['91'], 1, tier ? '救護 ALS' : '救護 BLS', tier ? 1 : 0)],
    pm: { als: tier === 1, cc: ci },
    dur: tier ? 14 : 8,
    pay: tier ? 900 : 480,
    pen: tier ? 12 : 8,
  };
}
