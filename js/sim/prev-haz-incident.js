// 危險物品：場所出事的機率、案件內容與戰術現場
'use strict';
// 單一場所的風險倍率：合規 0.5 → 1.0；0.95 → 0.46；0.15 → 1.42
const hazRisk = (s) => (s.shut ? 0.1 : 0.4 + 1.2 * (1 - s.comp));
// 案類 k 的發生權重倍率（所有同類場所平均）；非列管案類回傳 1
function hazKindMult(k) {
  const H = S && S.hz;
  if (!H) return 1;
  const ts = Object.keys(HAZ_T).filter((t) => HAZ_T[t].k.includes(k));
  if (!ts.length) return 1;
  const ss = H.sites.filter((s) => ts.includes(s.t));
  if (!ss.length) return 1;
  return ss.reduce((a, s) => a + hazRisk(s), 0) / ss.length;
}
// 列管案類發生時，依類型機率改發生在某個列管場所（合規越差越容易被抽中）
function hazSpawn(k) {
  const H = hazEnsure();
  if (!H) return null;
  const t = Object.keys(HAZ_T).find((t) => HAZ_T[t].k.includes(k));
  if (!t) return null;
  const ss = H.sites.filter((s) => s.t === t && !s.shut && !S.inc.some((i) => i.hzSite === s.id));
  if (!ss.length || rng() >= HAZ_T[t].p) return null;
  const tot = ss.reduce((a, s) => a + hazRisk(s), 0);
  let r = rng() * tot,
    s = ss[ss.length - 1];
  for (const x of ss) {
    r -= hazRisk(x);
    if (r <= 0) {
      s = x;
      break;
    }
  }
  const inc = makeInc(k, [s.x, s.y], [s.ax, s.ay], zoneOf(s.x, s.y), true, { ax: s.ax, ay: s.ay });
  if (!inc) return null;
  inc.hzSite = s.id;
  inc.nm = KIND[k].n + '（' + s.n + '）';
  const fresh = s.demo || (s.comp >= 0.7 && s.last && S.day - s.last <= HAZ_FRESH_D);
  if (fresh) {
    inc.hzInfo = 1;
    inc.dur *= s.demo ? 0.75 : 0.85;
    if (s.demo) {
      inc.hzDemo = 1;
      inc.fiEsc = Math.max(inc.fiEsc || 0, 0.5);
    }
  } else if (s.comp < 0.35) inc.dur *= 1.15;
  hazRadio(inc);
  hazBlame(inc, s);
  return inc;
}
// 受理時的列管資料提示（無線電）
function hazRadio(inc) {
  const s = inc.hzSite && hazSite(inc.hzSite);
  if (!s) return;
  radio(
    inc,
    '受理',
    inc.hzInfo
      ? '本址為列管' +
          HAZ_T[s.t].n +
          '，第 ' +
          s.last +
          ' 日檢查合格：已掌握危險物品種類、存量與緊急遮斷位置，資料已傳送出勤單位。'
      : s.comp < 0.35
        ? '本址為列管' +
          HAZ_T[s.t].n +
          '，近期檢查紀錄不良（合規 ' +
          Math.round(s.comp * 100) +
          '%），可能有超量儲存或安全設備失效，請提高警覺！'
        : '本址為列管' + HAZ_T[s.t].n + '，列管資料已逾期，到場後請先確認危險物品種類。',
  );
}
// 戰術畫面：依火災預防科列管與安檢結果，實質影響現場設備、門鎖、可燃物與化學品資訊
function hazTacInit(inc, B) {
  const s = inc.hzSite ? hazSite(inc.hzSite) : null;
  if (!s) return;
  /** @type {Array<{n:string, fx:string, bad?:number}>} */
  const fx = [];
  B.hzFx = fx;
  if (inc.hzDemo) {
    if (B.chem && !B.chemK) B.chemK = 1;
    if (B.spk) B.spk.ok = true;
    if (B.sys) {
      for (const k in B.sys) {
        B.sys[k].ok = true;
        if (k === 'smx') B.sys[k].auto = true;
      }
    }
    let damped = 0;
    for (const x of B.cells) {
      if (x.h > 0 || x.s > 0) {
        x.h *= 0.75;
        x.s *= 0.78;
        damped++;
      }
    }
    if (B.gasL && B.gasL.t > 60) B.gasL.t = 60;
    if (B.gas !== undefined) B.gasK = 1;
    if (!B.out) {
      B.lk.clear();
      for (const e of B.ents || []) e.lock = 0;
      tacDoorSyncLock(B);
    }
    const items = ['門禁全開、圖資齊全'];
    if (damped) items.push('自衛編組初期壓制（火煙 −25%）');
    if (B.spk) items.push('自動撒水正常');
    if (B.chem) items.push('化學品免辨識');
    fx.push({ n: '🏅 自主管理示範場所', fx: items.join('、') });
    radio(
      inc,
      '受理',
      '本址為自主管理示範場所：業者自衛消防編組已啟動初期滅火、開啟各處門禁並於門口提供平面圖' +
        (B.chem ? '（場內為' + B.chem.n + '，免再化物辨識）' : '') +
        '。',
    );
    return;
  }
  if (inc.hzInfo) {
    const items = [];
    if (B.chem && !B.chemK) {
      B.chemK = 1;
      items.push('化學品免辨識（' + B.chem.n + '）');
    }
    if (B.spk) {
      B.spk.ok = true;
      items.push('撒水設備正常');
    }
    if (B.gas !== undefined) {
      B.gasK = 1;
      items.push('鋼瓶位置已掌握');
    }
    if (!items.length) items.push('近期安檢合格，危物資料與配置已掌握');
    fx.push({ n: '✅ 近期安檢合格', fx: items.join('、') });
    if (B.chem)
      radio(inc, '受理', '依危險物品列管資料：場內為' + B.chem.n + '，免再執行化物辨識，請依建議防護等級進入。');
    return;
  }
  // 違規失管／遭關說放水場所：實體負面後果（消防設備失效、安全門違規上鎖、超量堆置可燃物／未申報鋼瓶）
  const lob = !!(inc.hzLob || s.lob),
    hide = !!(inc.hzHide || s.hide),
    grace = !!inc.hzGrace,
    tip = !!inc.hzTip;
  if (s.comp < 0.45 || lob || hide || grace || tip) {
    const reasons = [];
    if (B.spk) {
      B.spk.ok = false;
      reasons.push('自動撒水閥遭關閉／失效');
    }
    if (B.sys) {
      const sk = Object.keys(B.sys)[0];
      if (sk) {
        B.sys[sk].ok = false;
        B.sys[sk].auto = false;
        reasons.push('場所排煙／自設故障');
      }
    }
    if (!B.out) {
      let locked = 0;
      for (const n of B.L.N) {
        if (locked >= 2 || n.ty !== 'room' || n.court) continue;
        for (const o of n.nb) {
          if (B.L.N[o].ty !== 'room' && tacHasDoor(B, B.of, n.c, o)) {
            const key = tacDK(B, B.of, n.c, o);
            if (!B.lk.has(key)) {
              B.lk.add(key);
              B.cd.add(key);
              locked++;
              break;
            }
          }
        }
      }
      const unlkEnt = (B.ents || []).find((e) => !e.lock);
      if (unlkEnt) {
        unlkEnt.lock = 1;
        locked++;
      }
      if (locked) {
        tacDoorSyncLock(B);
        reasons.push('逃生與通道門違規上鎖');
      }
    }
    let boosted = 0;
    for (const x of B.cells) {
      if (x.f === B.of && x.ty === 'room' && x.fu > 0) {
        x.fu = Math.min(1.45, x.fu * 1.25);
        boosted++;
      }
    }
    let addedGas = 0;
    if (!B.out && !tacNoFire(B) && B.gas === undefined) {
      const cand = B.L.N.find((n) => n.ty === 'room' && !n.court && n.c !== B.oc);
      if (cand) {
        B.gas = cand.c;
        B.gasF = B.of;
        B.gasK = 0;
        addedGas = 1;
      }
    }
    if (boosted || addedGas) reasons.push('違規超量堆置可燃物' + (addedGas ? '與未申報瓦斯鋼瓶' : ''));
    if (B.chem && !B.chemK) reasons.push('危物種類逾期未申報');
    const badTag =
      lob || hide || grace || tip
        ? '🚨 安檢放水後果（' + (lob ? '關說免罰' : hide ? '隱匿名單' : grace ? '寬限未改善' : '檢舉未稽查') + '）'
        : '⚠ 安檢不良場所（合規 ' + Math.round(s.comp * 100) + '%）';
    fx.push({ n: badTag, fx: reasons.join('、'), bad: 1 });
    radio(
      inc,
      '安全官',
      '現場查報：本址' +
        (lob
          ? '先前遭民代關說免罰、違規未改善'
          : hide
            ? '先前隱匿違規名單、管理鬆散'
            : grace
              ? '尚在寬限期間、缺失未改善'
              : tip
                ? '民眾檢舉違規未即時稽查'
                : '安檢合規率偏低') +
        '，實測發現' +
        reasons.join('、') +
        '，各組入室務必提高警覺！',
    );
  }
}
