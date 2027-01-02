// 戰術指揮：水線接續、水壓分配與流量
'use strict';

// 帶線搜索：初期搜索時手上帶著水線（較慢，但有水線掩護、可以邊搜邊射水降溫）
const tacHsr = (q) => q.task === 'search' && !!q.hsr && !q.carry;
/** 過渡射水暫停中，只持線警戒 @param {any} q */
const tacStandby = (q) => (q.task === 'trans' && q.tHold ? 1 : 0);
/** 這一組的瞄子現在真的有水出來：接著水線、有水壓，而且現場供水沒有中斷 @param {any} B @param {any} q */
const tacWetOn = (B, q) => !!q.line && q.pf > 0 && !(q.burst > 0) && !B.noW;
function tacLines(inc, B, dt) {
  B.wye = wyeOn(inc) ? 1 : 0;
  const L = tacCapAll(inc, B);
  if (B.hyd && !tacHydOK(inc, B) && !B.hydW && B.sq.some((q) => q.ty === 'pump')) {
    B.hydW = 1;
    radio(
      inc,
      '受理',
      tacHydN(B) +
        '在' +
        TAC_SDN[B.hyd.side] +
        '側，該側沒有幫浦車' +
        (B.hyd.draft ? '吸水' : '佔水') +
        '，目前只能用車上水箱，請移車過去。',
    );
  }
  if (tacHydOK(inc, B)) B.hydW = 0;
  const want = B.sq
    .filter(
      (q) =>
        (TAC_WET[q.task] ||
          tacHsr(q) ||
          (q.task === 'overhaul' &&
            q.tf >= 0 &&
            q.ty !== 'robot' &&
            (!q.vol || q.sk === 'volp' || B.out) &&
            tacOvhWet(B, tacCel(B, q.tf, q.tc)))) &&
        !q.down,
    )
    // 出水口不夠時，暫停射水、只在窗外警戒的線讓給要打火的小組
    .sort((a, b) => tacStandby(a) - tacStandby(b) || a.lt - b.lt);
  for (const q of B.sq) {
    q.line = 0;
    if (q.burst > 0) q.burst -= dt;
  }
  tacHoseKeep(inc, B);
  // 地上的水線仍接在出水口上，各佔一線
  let n = (B.dl || []).filter((d) => d.live).length,
    spN = 0,
    cut = 0; // 有小組因為線數上限拿不到水線
  for (const q of want) {
    if (tacHandLine(B, q) && !q.hl) {
      q.pf = 0;
      q.src = null;
      continue;
    }
    // 出水口都被地上的水線佔住：機關員關閉最早放下那條的出水口，改供手上有水線的小組（那條水帶就成了空水帶）
    if (n >= L && q.hl && tacHandLine(B, q)) {
      const d = (B.dl || []).find((x) => x.live);
      if (d) {
        d.live = 0;
        n--;
        radio(inc, '機關員', '關閉' + d.cs + '放下水線的出水口，改供' + q.cs + '。');
      }
    }
    if (n >= L) {
      cut = 1;
      break;
    }
    if (TAC_WET_HEAVY[q.task] && n + 2 > L) continue; // 砲塔要兩線的水量，不夠就先等，手持水線照出
    if (q.task === 'sky') {
      if (q.tmv || q.tside !== q.ws) continue;
      q.src = 'pump';
      q.len = 0;
      q.pf = 1;
      q.lu = q.u;
      q.lent = null;
      q.line = 1;
      n += 2;
      q.pfR = [['車頂砲塔直接由車上幫浦出水', 0]];
      continue;
    }
    if (q.task === 'trans') {
      if (q.side !== q.ws) continue;
      const p = q.vol
        ? B.sq.find((x) => x.u === q.lu && x.ty === 'pump' && !x.tmv && !x.down) || tacVolPump(B, q.ws)
        : q;
      if (!p || p.tmv || p.down) {
        q.pf = 0;
        q.src = null;
        continue;
      }
      q.src = 'pump';
      q.len = tacOutLen(p.tside, q.ws) + 1 + (p.xh || 0);
      q.pf = q.vol ? Math.max(0.55, 0.95 - 0.03 * Math.max(0, q.len - 3)) : 0.95;
      q.lu = p.u;
      q.lent = null;
      q.line = 1;
      n++;
      q.pfR = [
        [
          (q.vol ? '自 ' + p.cs + ' 拉 ' : '') + '2.5 吋線 ' + q.len + ' 條 −' + Math.round((1 - q.pf) * 100) + '%',
          q.pf - 1,
        ],
      ];
      continue;
    }
    if (q.task === 'cover') {
      if (q.vol) {
        if (q.ws && q.side !== q.ws) continue;
        const p =
          B.sq.find((x) => x.u === q.lu && x.ty === 'pump' && !x.tmv && !x.down) || tacVolPump(B, q.ws, q.cside);
        if (!p) {
          q.pf = 0;
          q.src = null;
          continue;
        }
        q.src = 'pump';
        q.len = tacOutLen(p.tside, q.ws || q.side) + 2 + (p.xh || 0);
        q.pf = Math.max(0.55, 0.9 - 0.03 * Math.max(0, q.len - 4));
        q.lu = p.u;
        q.lent = null;
        q.line = 1;
        n++;
        q.pfR = [['自 ' + p.cs + ' 拉 2.5 吋線 ' + q.len + ' 條 −' + Math.round((1 - q.pf) * 100) + '%', q.pf - 1]];
        continue;
      }
      if (q.tmv) continue;
      q.src = 'pump';
      q.len = 4;
      q.pf = 0.9;
      q.lu = q.u;
      q.lent = null;
      q.line = 1;
      n++;
      q.pfR = [['2.5 吋線 4 條 −10%', -0.1]];
      continue;
    }
    if (q.ty === 'ladder') {
      // 雲梯射水由同側幫浦車供水，沒有則壓力不足
      if (q.lside === undefined) continue;
      const pp = B.sq.some((x) => x.ty === 'pump' && x.tside === q.tside && !x.tmv);
      q.src = 'pump';
      q.len = 3;
      q.pf = pp ? 0.9 : 0.5;
      q.line = 1;
      n++;
      q.pfR = pp ? [['雲梯立管與高度 −10%', -0.1]] : [['同側沒有幫浦車送水，只靠雲梯車自身 −50%', -0.5]];
      continue;
    }
    // 水線跟著小組：以目前位置計算；還在屋外時以目標計算
    const f = q.f >= 0 ? q.f : q.tf,
      c = q.f >= 0 ? q.c : q.tc;
    if (f < 0) continue;
    const ln = tacLineTo(B, q, f, c);
    if (!ln || (ln.src === 'sp' && spN >= TAC_SPMAX)) {
      q.pf = 0;
      q.src = null;
      continue;
    }
    if (ln.src === 'sp') spN++;
    q.line = 1;
    n += TAC_WET_HEAVY[q.task] ? 2 : 1;
    q.src = ln.src;
    q.len = ln.len;
    q.pf = ln.pf;
    q.lent = ln.ent;
    q.lu = ln.u;
    q.pfR = tacPfWhy(B, ln, f);
    // 經過高溫空間的水帶可能燒破
    if (ln.src === 'pump' && q.f >= 0 && !q.burst) {
      const path = tacPath(B, tacEF(B, ln.ent), ln.ent.c, q.f, q.c);
      if (path.some((p) => tacCel(B, p[0], p[1]).h > 0.7) && rng() < dt * 0.025) {
        q.burst = 8;
        radio(inc, q.cs, '水帶遭高溫燒破，出水中斷，更換水帶中。');
      }
    }
    if (q.burst > 0) {
      q.pf = 0;
      q.pfR = [['水帶燒破，更換中', -1]];
    }
  }
  wyeMark(B);
  tacFlowShare(inc, B);
  if (n > 0 && !tacWaterSfxSeen.has(B) && TAC.open && TAC.id === inc.id) {
    tacWaterSfxSeen.add(B);
    sfxWater();
  }
  inc.brk = inc.burst > 0 && cut && L >= tacCap(inc) ? 1 : 0;
  inc.lines = Math.max(1, n); // 用水量依實際出水線數與瞄子開度計算
  B.nOpen = n > 0 ? wagDuty(B, n) * n : 0;
  inc.duty = B.nOpen / Math.max(1, n);
  return L;
}
const tacWaterSfxSeen = new WeakSet();
// 流量分享：需求超過供水能力時，同一來源的各線一起掉壓（以一般 1.5 吋攻擊線為 1）
// 需求：車頂砲塔 2、雲梯射水 1.6、2.5 吋線（過渡射水、周界防護）1.3
// 幫浦能力：小型幫浦車 1.4、一般幫浦車 2.4、泡沫車 3、機場／特化消防車 4；只用車上水箱時 ×0.85；連結送水管 2.4
// 消防栓：可供線數由供水計畫決定（栓級、分流、供水管線長度與中繼，見 tacHydCap），佔水的幾輛車共用（超過就一起掉壓）；
// TAC_HYDCAP 只在沒有供水計畫的特殊場景當預設值
const TAC_FLOWD = { overhaul: 0.5, sky: 2, master: 1.6, trans: 1.3, cover: 1.3, guard: 1.3 },
  TAC_PCAP = { 16: 1.4, 11: 2.4, 57: 3, 機: 4 },
  TAC_HYDCAP = 4;
function tacFlowShare(inc, B) {
  const by = {};
  B.fsh = {};
  for (const q of B.sq) {
    if (!q.line || q.down) continue;
    let k = q.src === 'sp' ? 'sp' : q.lu;
    if (q.ty === 'ladder') {
      const p = B.sq.find((x) => x.ty === 'pump' && x.tside === q.tside && !x.tmv);
      if (!p) continue;
      k = p.u;
    }
    if (k === undefined || k === null) continue;
    (by[k] = by[k] || []).push(q);
  }
  const dem = (q) =>
    q.task === 'trans' && q.tHold
      ? 0.1
      : (TAC_FLOWD[q.ty === 'ladder' ? 'master' : q.task] || 1) * (q.wyP ? WYE_USE / 2 : 1);
  // 消防栓那一側佔水的車共用消防栓水量
  // 還沒接好、還沒出水時不算接消防栓，照樣用車上水箱
  const hcap = tacHydCap(inc, B),
    hydP = B.hyd && hcap > 0 ? B.sq.filter((x) => x.ty === 'pump' && x.tside === B.hyd.side && !x.tmv) : [],
    hydD =
      hydP.reduce((a, p) => a + (by[p.u] || []).reduce((b, q) => b + dem(q), 0), 0) +
      (by.sp && B.sp && hydP.some((p) => p.u === B.sp.u) ? by.sp.reduce((b, q) => b + dem(q), 0) : 0);
  const hf = hydD > hcap ? Math.pow(hcap / hydD, 0.7) : 1;
  if (hf < 0.85 && !(B.fshHW > S.t)) {
    B.fshHW = S.t + 120;
    radio(
      inc,
      '水源組',
      tacHydN(B) +
        '同時供 ' +
        hydD.toFixed(1) +
        ' 線的水量，超過' +
        (B.hyd.draft ? '吸水' : '消防栓') +
        '能力，各線水壓下降！請減少線數或另找水源。',
    );
  }
  for (const k in by) {
    const qs = by[k],
      D = qs.reduce((a, q) => a + dem(q), 0);
    const p = B.sq.find((x) => String(x.u) === k),
      onH = k === 'sp' ? B.sp && hydP.some((x) => x.u === B.sp.u) : p && hydP.includes(p);
    const pCap = (TAC_PCAP[p && p.code] || 2.2) * (p && p.vcfg ? p.vcfg.pumpMult || 1 : 1);
    const cap =
        (k === 'sp' ? 2.4 : pCap * (onH || (!B.hyd && !wspHooks(inc)) ? 1 : 0.85)) +
        (tacRelayOK(B, k === 'sp' ? 'sp' : p && p.u) ? 0.8 : 0),
      f = (D > cap ? Math.pow(cap / D, 0.7) : 1) * (onH ? hf : 1);
    B.fsh[k] = { D, cap, f, n: qs.length };
    const fp = D > cap ? Math.pow(cap / D, 0.7) : 1;
    for (const q of qs) {
      q.pf *= f;
      q.fs = f;
      if (!q.pfR) q.pfR = [];
      if (fp < 0.99)
        q.pfR.push([
          (k === 'sp' ? '連結送水管' : p ? p.cs : '本車') +
            '同時供 ' +
            qs.length +
            ' 線（需求 ' +
            D.toFixed(1) +
            '／能力 ' +
            cap.toFixed(1) +
            '）−' +
            Math.round((1 - fp) * 100) +
            '%',
          fp - 1,
        ]);
      if (onH && hf < 0.99)
        q.pfR.push([
          tacHydN(B) + '過載（同時供 ' + hydD.toFixed(1) + ' 線）−' + Math.round((1 - hf) * 100) + '%',
          hf - 1,
        ]);
      if (k !== 'sp' && !onH && B.hyd && p) q.pfR.push(['未接' + tacHydN(B) + '，用車上水箱（幫浦能力打 85 折）', 0]);
      if (k !== 'sp' && tacRelayOK(B, p && p.u)) q.pfR.push(['中繼車加壓', 0]);
    }
    if (D > cap && f < 0.85 && p && !(B.fshW && B.fshW[k] > S.t)) {
      (B.fshW = B.fshW || {})[k] = S.t + 90;
      radio(
        inc,
        p.cs,
        '本車同時供 ' +
          qs.length +
          ' 線（需求 ' +
          D.toFixed(1) +
          '、能力 ' +
          cap.toFixed(1) +
          '），超過幫浦能力，各線水壓下降！',
      );
    }
  }
  for (const q of B.sq) if (!q.line) q.fs = 1;
}
