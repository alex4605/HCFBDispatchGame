// Doctor Car 與行動中風救護車（MSU）：由醫院派出，玩家無法主動派遣
// - 核定「Doctor Car 醫院派遣」後，分流護理師在極端救護個案向重度級醫院請求醫師車：
//   高存活機會的 OHCA（可電擊心律或急救先鋒已壓胸）、長時間受困、重大創傷大出血
// - 核定「行動中風救護車」後，疑似急性腦中風由分流護理師請求 MSU（全市一台）
// - 特搜醫療組（99）到場時同樣具備 Doctor Car 功能
// - 醫師到場：線上醫療指導改為現場直接授權（無延遲、無效果折扣），保留醫師把關降低失誤；
//   現場更正初判；開放須醫師執行的外科介入（環甲膜切開、手指胸腔減壓、RSI、ECPR、REBOA）
// 全部以距離計算到場時間，不消耗模擬亂數

/** 醫師車行駛：基本整備秒數＋每格秒數 */
const EMS_DC_BASE = 18;
const EMS_DC_PER = 0.9;

function emsDcEnsure() {
  if (!S.emsDc || typeof S.emsDc !== 'object') S.emsDc = { busy: {}, msu: 0, n: 0, nMsu: 0 };
  return S.emsDc;
}

/** 已不在案件清單的占用一律釋放（醫師車隨案件結束返院） */
function emsDcPrune() {
  const D = emsDcEnsure();
  const live = new Set(S.inc.map((x) => x.id));
  for (const k of Object.keys(D.busy)) if (!live.has(D.busy[k])) delete D.busy[k];
  if (D.msu && !live.has(D.msu)) D.msu = 0;
}

/** 分流護理師在席（請求 Doctor Car／MSU 的前提） */
function emsDcNurseOn() {
  return !!(S.cc && S.cc.nurse > 0 && S.cc.nurseOn);
}

/**
 * 是否屬於需要醫師到場的極端個案；回傳理由（空字串表示不需要）
 * @param {Incident} inc
 */
function emsDcNeed(inc) {
  const pm = inc.pm || {};
  const Kd = KIND[inc.k] || {};
  if (pm.dead || pm.fake || Kd.fake) return '';
  if (pm.ohca && !pm.ohcaRosc && emsOhcaWorthDc(inc))
    return pm.ohcaWit
      ? '有人目擊倒下且很快開始壓胸的 OHCA，ECPR 與高級救命術仍有機會'
      : 'OHCA 心律與壓胸時間條件尚可，值得醫師到場搶救';
  if (Kd.trap && (pm.trap || 0) > 0 && !Kd.fire && (pm.lvl || 0) >= 2)
    return '受困時間預估很長，需醫師在現場鎮痛與壓砸處置';
  {
    const ct = emsCaseTags(inc);
    if (ct.tags.has('traumaMajor') && ct.tags.has('hemorrhage') && ct.tags.has('shock'))
      return '重大創傷合併出血性休克，需現場輸血與止血介入';
    if (ct.tags.has('airway') && ct.lv >= 2) return '呼吸道完全阻塞，可能需要外科氣道';
  }
  return '';
}

/** 疑似急性腦中風（MSU 適應症） @param {Incident} inc */
function emsMsuNeed(inc) {
  const ct = emsCaseTags(inc);
  return ct.tags.has('stroke') && !ct.dead;
}

/** 最近且有空的重度級醫院 @param {Incident} inc */
function emsDcPickHosp(inc) {
  const D = emsDcEnsure();
  let best = -1,
    bd = 1e18;
  for (let i = 0; i < HOSP.length; i++) {
    const meta = EMOC_HOSP_META[i];
    if (!meta || meta.tier !== 'heavy' || D.busy[i] !== undefined) continue;
    const h = HOSP[i],
      hp = h.p || [h.x, h.y];
    const d = Math.hypot(hp[0] - inc.x, hp[1] - inc.y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best < 0 ? null : { i: best, d: bd };
}

/** 派出後過了幾秒（含整備）；整備時間內醫師車還在醫院 @param {Incident} inc @param {number} hi */
function emsDcElapsed(inc, hi) {
  const hp = HOSP[hi].p;
  return EMS_DC_BASE + Math.hypot(hp[0] - inc.x, hp[1] - inc.y) * EMS_DC_PER - (inc.dcT || 0);
}

/** MSU 駐地：第一家重度級醫院 */
function emsMsuHome() {
  const i = EMOC_HOSP_META.findIndex((m) => m.tier === 'heavy');
  return i < 0 ? 0 : i;
}

/** 每案每 tick：分流護理師判斷是否請求，並推進到場倒數 @param {Incident} inc @param {number} dt */
function emsDcTick(inc, dt) {
  if (inc.train || !isEmsCase(inc)) return;
  // 到場倒數
  if (inc.dc === DOC_ST.going) {
    inc.dcT = (inc.dcT || 0) - dt;
    if (inc.dcT <= 0) {
      inc.dc = DOC_ST.here;
      radio(inc, 'Doctor Car', (inc.dcH || '醫院') + ' Doctor Car 到場，醫師接手現場醫療指揮。');
    }
  }
  if (inc.msu === DOC_ST.going) {
    inc.msuT = (inc.msuT || 0) - dt;
    if (inc.msuT <= 0) {
      inc.msu = DOC_ST.here;
      radio(inc, '行動中風救護車', 'MSU 到場，車上電腦斷層準備掃描，神經內科遠距會診連線中。');
    }
  }
  // 請求：須分流護理師在席、已派車；每案只判斷一次
  if (!emsDcNurseOn() || !S.units.some((u) => u.inc === inc.id)) return;
  const P = emsProtoEnsure().unlocked;
  if (!inc.dc && P.doctor_car) {
    const why = emsDcNeed(inc);
    if (why) {
      emsDcPrune();
      const h = emsDcPickHosp(inc);
      if (h) {
        const D = emsDcEnsure();
        D.busy[h.i] = inc.id;
        D.n++;
        inc.dc = DOC_ST.going;
        inc.dcT = EMS_DC_BASE + h.d * EMS_DC_PER;
        inc.dcH = HOSP[h.i].n || (EMOC_HOSP_META[h.i] && EMOC_HOSP_META[h.i].name) || '醫院';
        radio(
          inc,
          '分流護理師',
          why + '，已向' + inc.dcH + '請求 Doctor Car 支援，醫師預估 ' + Math.ceil(inc.dcT) + ' 秒到場。',
        );
      } else {
        inc.dc = DOC_ST.busy;
        radio(inc, '分流護理師', why + '，但各重度級醫院的 Doctor Car 都在其他現場，無法支援。');
      }
    }
  }
  if (!inc.msu && P.msu && emsMsuNeed(inc)) {
    emsDcPrune();
    const D = emsDcEnsure();
    if (!D.msu) {
      const hi = emsMsuHome(),
        h = HOSP[hi],
        hp = h.p || [h.x, h.y];
      D.msu = inc.id;
      D.nMsu++;
      inc.msu = DOC_ST.going;
      inc.msuT = EMS_DC_BASE + Math.hypot(hp[0] - inc.x, hp[1] - inc.y) * EMS_DC_PER;
      radio(
        inc,
        '分流護理師',
        '疑似急性腦中風，已請求行動中風救護車（MSU）支援，預估 ' + Math.ceil(inc.msuT) + ' 秒到場。',
      );
    } else {
      inc.msu = DOC_ST.busy;
      radio(inc, '分流護理師', '疑似急性腦中風，但 MSU 正在其他現場，請依中風流程直送醫院。');
    }
  }
}

/**
 * 現場是否有醫師：Doctor Car、MSU 到場，或特搜醫療組（核定 Doctor Car 後具同等功能）
 * @param {Incident | null | undefined} inc @param {Unit[]} units
 */
function emsCaseHasDoctor(inc, units) {
  if (inc && (inc.dc === DOC_ST.here || inc.msu === DOC_ST.here)) return true;
  const P = emsProtoEnsure().unlocked;
  return !!P.doctor_car && units.some((u) => u.code === '99' && u.st !== 'idle' && u.docH == null);
}
