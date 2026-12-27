// 局本部人物與事件頭像：名稱、配色、頭像與橫幅（人物長相在 portraits-cast.js，畫法在 portrait-kit.js）
'use strict';

const HQ_PORTRAIT_META = {
  civ_chief: { n: '民力運用科科長', col: '#7dd3fc', brd: 'rgba(56,189,248,.55)', bg: 'rgba(15,32,48,.75)' },
  cc_chief: { n: '救災救護指揮科科長', col: '#93c5fd', brd: 'rgba(96,165,250,.55)', bg: 'rgba(14,26,46,.78)' },
  acct_chief: { n: '會計人事科科長', col: '#6ee7b7', brd: 'rgba(52,211,153,.5)', bg: 'rgba(12,34,28,.78)' },
  rescue_chief: { n: '災害搶救科科長', col: '#fca5a5', brd: 'rgba(248,113,113,.55)', bg: 'rgba(38,16,14,.78)' },
  ems_chief: { n: '緊急救護科科長', col: '#7dd3fc', brd: 'rgba(56,189,248,.55)', bg: 'rgba(10,32,44,.78)' },
  mgmt_chief: { n: '災害管理科科長', col: '#86efac', brd: 'rgba(74,222,128,.5)', bg: 'rgba(14,34,22,.78)' },
  prev_chief: { n: '火災預防科科長', col: '#fdba74', brd: 'rgba(251,146,60,.55)', bg: 'rgba(38,22,12,.78)' },
  insp_chief: { n: '督察室主任', col: '#d8b4fe', brd: 'rgba(192,132,252,.5)', bg: 'rgba(30,16,30,.78)' },
  med_dir: { n: '消防局醫療指導醫師', col: '#5eead4', brd: 'rgba(45,212,191,.55)', bg: 'rgba(10,36,38,.78)' },
  fire_inv: { n: '火災預防科火災調查官', col: '#fcd34d', brd: 'rgba(217,164,65,.55)', bg: 'rgba(32,24,14,.78)' },
  inspector: { n: '督察室職安調查官', col: '#fca5a5', brd: 'rgba(248,113,113,.55)', bg: 'rgba(34,18,22,.75)' },
  prev_insp: { n: '火災預防科安檢官', col: '#fdba74', brd: 'rgba(251,146,60,.55)', bg: 'rgba(34,24,16,.75)' },
  councilor: { n: '市議員服務處', col: '#d8b4fe', brd: 'rgba(192,132,252,.55)', bg: 'rgba(28,18,38,.75)' },
  reporter: { n: '新聞媒體記者', col: '#fde047', brd: 'rgba(250,204,21,.55)', bg: 'rgba(34,28,14,.75)' },
  vol_cadre: { n: '義消總隊幹部', col: '#fb923c', brd: 'rgba(249,115,22,.55)', bg: 'rgba(36,22,16,.75)' },
  owner: { n: '列管場所業者／企業代表', col: '#93c5fd', brd: 'rgba(147,197,253,.5)', bg: 'rgba(18,26,38,.75)' },
  sec_chief: { n: '主任秘書', col: '#a7f3d0', brd: 'rgba(52,211,153,.5)', bg: 'rgba(14,32,28,.75)' },
  tc_instr: { n: '訓練中心總教官', col: '#fca5a5', brd: 'rgba(239,68,68,.5)', bg: 'rgba(36,16,16,.78)' },
  city_sec: { n: '市長室幕僚', col: '#fcd34d', brd: 'rgba(217,164,65,.55)', bg: 'rgba(36,28,14,.78)' },
  depot_chief: { n: '教育訓練中心保養股股長', col: '#fdba74', brd: 'rgba(251,146,60,.55)', bg: 'rgba(32,24,16,.78)' },
  vol_sec: { n: '義消總隊總幹事', col: '#86efac', brd: 'rgba(74,222,128,.5)', bg: 'rgba(16,32,24,.78)' },
  vol_chief: { n: '義消總隊總隊長', col: '#fb923c', brd: 'rgba(249,115,22,.55)', bg: 'rgba(36,20,14,.78)' },
  pol_liaison: { n: '警察局聯絡官', col: '#93c5fd', brd: 'rgba(59,130,246,.55)', bg: 'rgba(14,24,44,.78)' },
  doh_liaison: { n: '衛生局聯絡窗口', col: '#5eead4', brd: 'rgba(45,212,191,.55)', bg: 'rgba(10,36,36,.78)' },
  doh_review: { n: '衛生局預立醫囑審查主管', col: '#a5b4fc', brd: 'rgba(129,140,248,.5)', bg: 'rgba(20,24,46,.78)' },
  cga_liaison: { n: '海巡署聯絡官', col: '#7dd3e8', brd: 'rgba(80,180,210,.55)', bg: 'rgba(10,30,42,.78)' },
};

/** 畫過的人物留著，畫面每次更新不必重組 @type {Record<string, string>} */
const HQ_ART_MEMO = {};
/** mood 為同一個人的另一種表情（HQ_CAST_MOOD） @param {string} role @param {string} [mood] */
function hqArtOf(role, mood) {
  const v = mood && HQ_CAST_MOOD[role] && HQ_CAST_MOOD[role][mood],
    id = v ? role + '_' + mood : role;
  return HQ_ART_MEMO[id] || (HQ_ART_MEMO[id] = pkArt(id, v ? { ...HQ_CAST[role], ...v } : HQ_CAST[role]));
}

/** 立繪框 @param {string} body @param {{ n: string, brd: string }} m @param {number} s */
const portraitFrameSVG = (body, m, s) =>
  '<svg viewBox="0 0 96 96" width="' +
  s +
  '" height="' +
  s +
  '" style="flex:0 0 auto;border-radius:6px;border:1px solid ' +
  m.brd +
  '" aria-label="' +
  m.n +
  '頭像">' +
  body +
  '</svg>';

/** @param {string} role @param {number} [sz] @param {string} [mood] */
function portraitHqAvatarSVG(role, sz, mood) {
  return portraitFrameSVG(
    hqArtOf(HQ_CAST[role] ? role : 'prev_insp', mood),
    HQ_PORTRAIT_META[role] || HQ_PORTRAIT_META.prev_insp,
    sz || 58,
  );
}

/** 立繪橫幅：左邊人物，右邊職稱、說的話與補充 @param {{ col: string, brd: string, bg: string }} m @param {string} svg @param {string} label @param {string} headlineHtml @param {string} [subHtml] */
const portraitBannerHTML = (m, svg, label, headlineHtml, subHtml) =>
  '<div class="pt-ban" style="background:' +
  m.bg +
  ';border-color:' +
  m.brd +
  '">' +
  svg +
  '<div class="pt-txt"><div class="pt-n" style="color:' +
  m.col +
  '">' +
  esc(label) +
  '</div><div class="pt-say">' +
  headlineHtml +
  '</div>' +
  (subHtml ? '<div class="sub">' + subHtml + '</div>' : '') +
  '</div></div>';

function portraitHqBannerHTML(role, headlineHtml, subHtml, opt) {
  opt = opt || {};
  const m = HQ_PORTRAIT_META[role] || HQ_PORTRAIT_META.prev_insp;
  return portraitBannerHTML(
    m,
    portraitHqAvatarSVG(role, opt.sz || 56, opt.mood),
    opt.roleLabel || m.n,
    headlineHtml,
    subHtml,
  );
}

function portraitHazDlgRole(t) {
  if (t === 'lobby') return 'councilor';
  if (t === 'pub' || t === 'tip') return 'reporter';
  if (t === 'grace' || t === 'gift' || t === 'appeal') return 'owner';
  return 'prev_insp';
}

function portraitFiEvtRole(k) {
  if (k === 'tv_show') return 'reporter';
  if (k === 'alarm_donate' || k === 'hospital_drill' || k === 'bess_neighbor') return 'owner';
  return 'fire_inv';
}

function portraitCivCrisisRole(type) {
  if (type === 'pol_lobby') return 'councilor';
  if (type === 'leak_photo' || type === 'leak_media' || type === 'hero_offduty') return 'reporter';
  if (type === 'daytime_employer' || type === 'corp_vehicle') return 'owner';
  return 'vol_cadre';
}
