// 因公傷亡（戰略／AI 處理的案件）：火場、救助、救生、救護各有不同的職災型態
// - 因公受傷：結案時依案類、規模、證照、裝備、士氣抽一次；受傷車組返隊後報停
// - 因公殉職：執行搶救災害、冒險犯難而死亡（撫卹最高）；火場、救助、救生才會發生
// - 因公死亡：出勤往返途中車禍、執勤猝發疾病（過勞）等非冒險犯難死亡（撫卹次之）
// 戰術模式的隊員傷亡由 MAYDAY 與 RIT 機制決定，這裡不重複抽
'use strict';

const LOD_WATER_K = /^(drown|swift|mob|kayak|flood|shore)$/;
const LOD_VIOL_K = /brawl|drunk|psych|crisis|suicall|inmate|rant|armedfight|stab/;

/** 各類職災：基礎受傷率（每案）、受傷後殉職機率、受傷原因、殉職原因、降低風險的證照 */
const LOD_RISK = {
  fire: {
    n: '火場',
    p: 0.03,
    die: 0.035,
    inj: ['搶救中遭落下物砸傷', '火場高溫熱衰竭', '破壞入室時割傷', '水線操作扭傷', '濃煙吸入嗆傷'],
    lodd: ['火場內部搶救時遭閃燃波及殉職', '建物局部倒塌遭壓困殉職', '入室搜救空氣瓶耗盡殉職'],
    cert: [
      ['ff2', 0.35],
      ['iso', 0.15],
    ],
  },
  resc: {
    n: '救助',
    p: 0.02,
    die: 0.03,
    inj: ['破壞器材操作時夾傷', '車禍現場遭來車擦撞', '搬運傷患時腰部扭傷', '高處作業墜落受傷'],
    lodd: ['車禍救助時遭後方來車撞擊殉職', '倒塌現場二次崩塌殉職'],
    cert: [
      ['rsc', 0.3],
      ['veh', 0.1],
      ['iso', 0.1],
    ],
  },
  water: {
    n: '救生',
    p: 0.035,
    die: 0.06,
    inj: ['下水救援時遭漂流物撞傷', '急流中失溫', '救生艇操作時撞傷', '岸際搜索時滑落受傷'],
    lodd: ['下水救援時遭急流捲入殉職', '救生艇翻覆殉職'],
    cert: [
      ['r1', 0.3],
      ['r2', 0.15],
      ['irb', 0.1],
    ],
  },
  ems: {
    n: '救護',
    p: 0.01,
    die: 0,
    inj: ['搬運病患下樓時腰部扭傷', '處置時遭針扎（血液暴露）', '遭病患家屬推擠受傷', '車內照護時急煞撞傷'],
    cert: [['phtls', 0.15]],
  },
  emsViol: {
    n: '救護（暴力）',
    p: 0.05,
    die: 0.01,
    inj: ['遭酒醉病患毆打受傷', '遭精神病患攻擊受傷', '遭民眾持械攻擊受傷'],
    lodd: ['執行救護時遭持刀攻擊殉職'],
    cert: [
      ['cit', 0.35],
      ['tecc', 0.15],
    ],
  },
};

/** 案件屬於哪一類職災 */
function lodRiskCat(inc) {
  const d = KIND[inc.k];
  if (!d) return '';
  if (LOD_WATER_K.test(inc.k)) return 'water';
  if (d.cls === '火警') return 'fire';
  if (LOD_VIOL_K.test(inc.k)) return 'emsViol';
  if (d.cls === '救助') return 'resc';
  if (d.cls === '救護') return 'ems';
  return '';
}

/** 受傷那一車：依類別挑最可能在第一線的車種 */
function lodRiskUnit(inc, cat) {
  const us = onScene(inc).filter((u) => !u.ma && typeof u.si === 'number' && u.si >= 0);
  if (!us.length) return null;
  const want =
    cat === 'ems' || cat === 'emsViol'
      ? us.filter((u) => isAmb(u))
      : cat === 'water'
        ? us.filter((u) => isBoat(u.code) || !isAmb(u))
        : us.filter((u) => !isAmb(u));
  return pick(want.length ? want : us);
}

/** 風險倍率：規模、證照、士氣、疲勞、防護裝備 */
function lodRiskMult(inc, cat, u) {
  const R = LOD_RISK[cat];
  let n = 0;
  for (const g of inc.need || []) n += g.n || 0;
  let m = cat === 'ems' || cat === 'emsViol' ? 1 : 0.5 + 0.2 * Math.min(10, n);
  let cut = 0;
  if (typeof certFrac === 'function' && typeof certOpened === 'function')
    for (const [id, w] of R.cert) if (certOpened(id)) cut += w * certFrac(id, u.si);
  m *= 1 - Math.min(0.5, cut);
  const H = typeof hrEnsure === 'function' ? hrEnsure() : null;
  if (H && H.morale < 50) m *= 1 + (50 - H.morale) / 50; // 士氣低落、精神不集中
  const fat = typeof hrWeekHours === 'function' ? Math.max(0, hrWeekHours() - HR_FAT_WK) : 0;
  m *= 1 + fat / 40;
  if (cat === 'fire' && S.gear && S.gear.fire && S.gear.fire.suit === 'std') m *= 1.2;
  return m;
}

/** 結案時抽一次職災（AI 處理的案件） */
function lodRiskClose(inc) {
  if (!inc || inc.tac || inc.train || inc.drill || typeof lodRegister !== 'function') return null;
  const cat = lodRiskCat(inc);
  if (!cat) return null;
  const u = lodRiskUnit(inc, cat);
  if (!u) return null;
  const R = LOD_RISK[cat];
  if (rng() >= R.p * lodRiskMult(inc, cat, u)) return null;
  const dead = R.die > 0 && rng() < R.die;
  const why = pick(dead ? R.lodd : R.inj);
  // 高士氣：部分受傷是為了保護民眾（民意上升、網路聲援）
  const guard = !dead && typeof hrMoodGuard === 'function' ? hrMoodGuard(inc, cat) : null;
  return lodRiskHit(inc, u, dead ? 'lodd' : 'injury', guard || why);
}

/** 套用一件職災：立案、車組報停、評鑑 */
function lodRiskHit(inc, u, kind, why) {
  // 不在案件現場（車禍、猝發疾病）：每件各自立案，不與同車組舊案合併
  const src = inc || { id: 'x' + lodEnsure().nextId, nm: /交通/.test(why) ? '出勤途中' : '執勤中', addr: '轄區' };
  const c = lodRegister(src, null, { u: u.id, cs: u.cs, n: 1, downWhy: why }, kind, why);
  if (!c) return null;
  const oos = kind === 'injury' ? 150 + rng() * 120 : 900;
  if (u.st === 'idle') {
    u.st = 'oos';
    u.oosT = oos;
  } else u.oosAfter = oos;
  if (kind === 'lodd') {
    repLose(12);
    msg = '🕯️ 因公殉職：' + u.cs + ' 隊員' + why.replace(/殉職$/, '') + '，不幸殉職（評鑑 -12）';
  } else if (kind === 'death') {
    repLose(4);
    msg = '⚫ 因公死亡：' + u.cs + ' 隊員' + why + '，送醫不治（評鑑 -4）';
  } else msg = '🩹 因公受傷：' + u.cs + ' 隊員' + why + '，返隊後報停';
  if (inc && typeof radio === 'function')
    radio(inc, u.cs, kind === 'injury' ? '隊員' + why + '，已送醫。' : '隊員送醫急救中！');
  return c;
}

/** 出勤車禍：嚴重事故車組成員可能受傷，少數因公死亡 */
function lodRiskCrash(u, severe) {
  if (!severe || !u || typeof lodRegister !== 'function') return null;
  const r = rng();
  if (r < 0.03) return lodRiskHit(null, u, 'death', '出勤途中發生交通事故');
  if (r < 0.35) return lodRiskHit(null, u, 'injury', '出勤途中發生交通事故受傷');
  return null;
}

/** 每日：長期超時勤務與停休命令可能導致執勤猝發疾病（過勞猝死） */
function lodRiskDaily() {
  if (typeof hrWeekHours !== 'function' || typeof lodRegister !== 'function') return null;
  const H = hrEnsure();
  const fat = Math.max(0, hrWeekHours() - HR_FAT_WK);
  const p = (fat / 28) * 0.006 + (H.stop ? 0.004 : 0);
  if (p <= 0 || rng() >= p) return null;
  const us = S.units.filter((u) => typeof u.si === 'number' && u.si >= 0 && !u.ma && u.st !== 'oos');
  if (!us.length) return null;
  const u = pick(us);
  return lodRiskHit(null, u, 'death', '連續超時勤務後執勤中猝發心肌梗塞');
}
