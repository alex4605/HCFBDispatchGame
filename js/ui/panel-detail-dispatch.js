// 案件詳情面板的各區塊：回撥、岸際、通譯、護理分流、器材需求、外部單位與派遣組合
'use strict';
/** 回撥查證卡（報案講不清楚：小朋友報案、疑似惡作劇或謊報） */
function dCallback(inc) {
  if (!unclearCanCallback(inc)) return '';
  return (
    '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(148,163,184,.5);background:rgba(20,26,34,.85)">' +
    '<div style="color:#cbd5e1;font-weight:700;font-size:12px">📞 報案內容不清楚</div>' +
    '<div class="sub" style="margin:3px 0 6px">報案人講不清楚、斷線或可疑時，可回撥查證（耗時 12 秒）：可能有大人接聽說明病況、家長證實是惡作劇，也可能無人接聽或無法回撥。真的小朋友報案和惡作劇聽起來很像，寧可錯派也不要漏派。</div>' +
    '<button data-cb="1">回撥查證</button></div>'
  );
}
/** 岸際搜索卡：持續搜索或提早結束（提早結束扣評鑑，可能引來議員關切） */
function dShore(inc) {
  if (!inc || inc.k !== 'shore') return '';
  return (
    '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(96,165,250,.5);background:rgba(16,26,40,.85)">' +
    '<div style="color:#bfdbfe;font-weight:700;font-size:12px">🔎 岸際搜索（溺者未尋獲）</div>' +
    '<div class="sub" style="margin:3px 0 6px">溺者第一時間沒找到，家屬在岸邊等。搜索要持續一段時間，人車會被佔住；沒派、逾時或提早結束都會扣評鑑，並有中等機率引來議員關切。</div>' +
    '<button data-shend="1">提早結束搜索</button></div>'
  );
}

/** 語言不通卡：轉接三方通譯 */
function dLang(inc) {
  const pm = inc && inc.pm;
  if (!pm || !pm.lang || pm.langOk || inc.rev) return '';
  const L = LANG.find((x) => x.k === pm.lang.k);
  if (!L) return '';
  return (
    '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(250,204,21,.5);background:rgba(40,34,12,.85)">' +
    '<div style="color:#fde68a;font-weight:700;font-size:12px">🌐 語言不通（' +
    L.n +
    '）</div>' +
    '<div class="sub" style="margin:3px 0 6px">報案人是' +
    pm.lang.who +
    '，只聽得懂手機定位，病況與嚴重度不明。轉接' +
    L.via +
    '可問清楚，但要多花一點時間；也可以先派，到場再比手畫腳。</div>' +
    '<button data-lang="1">轉接三方通譯</button></div>'
  );
}

function dNurseTriage(inc) {
  const nt = inc && inc.nurseTriage;
  if (!nt || inc.rev) return '';
  if (nt.action === 'escalated') {
    return (
      '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(239,68,68,.55);background:rgba(48,14,18,.78)">' +
      '<div style="color:#fca5a5;font-weight:700;font-size:12px">⚠ 分流護理師複評警示</div>' +
      '<div class="sub" style="margin-top:3px">病患複評時症狀加劇，已中止非緊急勸導，請立即派遣救護車！</div></div>'
    );
  }
  if (nt.nonUrgent) {
    return (
      '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(93,202,165,.55);background:rgba(12,32,28,.82)">' +
      '<div class="row" style="padding:0"><span style="color:#86efac;font-weight:700;font-size:12px">🩺 分流護理師檢傷 · TTAS 第 ' +
      nt.ttas +
      ' 級</span><span class="tag" style="background:#1a6b54;color:#ecfdf5">不緊急建議</span></div>' +
      '<div class="sub" style="margin:4px 0 6px">' +
      esc(nt.reason) +
      '</div>' +
      (nt.action === 'defer'
        ? '<div class="sub" style="color:#86efac;margin-bottom:5px">✓ 已列為次優先緩派（時限已延長 +120 秒）</div>'
        : '') +
      '<div class="row" style="padding:0;gap:6px;flex-wrap:wrap">' +
      '<button data-ntriage="advise" class="on">線上衛教勸導自行就醫（免派車）</button>' +
      (nt.action !== 'defer' ? '<button data-ntriage="defer">列為次優先緩派（+120s）</button>' : '') +
      '</div></div>'
    );
  }
  if (nt.flaggedCrit) {
    return (
      '<div class="card" style="margin:6px 0;padding:7px 10px;border:1px solid rgba(251,191,36,.48);background:rgba(36,24,10,.78)">' +
      '<div style="color:#fde68a;font-weight:700;font-size:12px">🩺 分流護理師預警 · TTAS 第 ' +
      nt.ttas +
      ' 級</div>' +
      '<div class="sub" style="margin-top:2px">' +
      esc(nt.reason) +
      '</div></div>'
    );
  }
  return '';
}
function dEqNeeds(inc, fw) {
  let h = '';
  // 現場器材需求
  const doneN = inc.need.filter((g, i) => fw[i] >= g.n).length;
  h += fh('eqneed', '現場器材需求 ' + doneN + '/' + inc.need.length + ' 項', 1);
  const seenK = {};
  inc.need.forEach((g, i) => {
    const bk = g.k || 'other';
    if (!seenK[bk]) {
      seenK[bk] = 1;
      h +=
        '<div class="sub" style="margin:6px 0 2px;color:var(--fg3)">' + ((EQK[bk] && EQK[bk].l) || '其他') + '</div>';
    }
    const ok = fw[i] >= g.n,
      codes = g.c.join('/'),
      cTxt = g.c.length >= 12 ? '各類車輛' : codes;
    h +=
      '<div class="row" style="padding:2px 0;align-items:baseline"><span class="mono" style="flex:none;white-space:nowrap;color:' +
      (ok ? 'var(--grn)' : 'var(--fg)') +
      '">' +
      g.l +
      '</span><span class="mono" style="min-width:0;text-align:right;overflow-wrap:anywhere;color:' +
      (ok ? 'var(--grn)' : 'var(--amb)') +
      '" title="' +
      esc(codes) +
      '">' +
      fw[i] +
      '/' +
      g.n +
      '<span class="sub"> (' +
      cTxt +
      ')</span></span></div>';
  });
  h += '</div>';
  return h;
}
function dExternal(inc) {
  let h = '';
  // 外部支援與線上指導
  const Kx = KIND[inc.k];
  h +=
    fh('ext', '外部支援', 1) + '<div class="row" style="padding:0;gap:6px;justify-content:flex-start;flex-wrap:wrap">';
  h +=
    inc.pol === POL_ST.none
      ? '<button data-ext="pol"' + (inc.rev && Kx.pol ? ' class="on"' : '') + '>轉報 110</button>'
      : inc.pol === POL_ST.going
        ? '<span class="tag" style="background:var(--amb)">警方出動中 ' + Math.ceil(inc.polT) + ' 秒</span>'
        : '<span class="tag" style="background:var(--grn)">警方已到場</span>';
  h +=
    inc.pow === 0
      ? '<button data-ext="pow"' + (inc.rev && Kx.pow ? ' class="on"' : '') + '>通報電力公司斷電</button>'
      : inc.pow === 1
        ? '<span class="tag" style="background:var(--amb)">電力公司處理中 ' + Math.ceil(inc.powT) + ' 秒</span>'
        : '<span class="tag" style="background:var(--grn)">已確認斷電</span>';
  h += maHTML(inc);
  h += !inc.epa
    ? '<button data-ext="epa"' +
      (EPA_K(inc.k) ? ' class="on"' : '') +
      ' title="環境部毒化災應變隊：所有案件皆可主動呼叫，集結約 5～8 分鐘，精通化物辨識、氣體偵檢、止漏與除污">呼叫毒化災應變隊</button>'
    : inc.epa === EPA_ST.muster
      ? '<span class="tag" style="background:#7f77dd;color:#fff">毒化隊集結中 ' + fmt(inc.epaT) + '</span>'
      : inc.epa === EPA_ST.going
        ? '<span class="tag" style="background:#7f77dd;color:#fff">毒化隊前往中 ' + Math.ceil(inc.epaT) + ' 秒</span>'
        : '<span class="tag" style="background:var(--grn)">毒化災應變隊已到場</span>';
  if (EPA_K(inc.k) && !inc.epa)
    h += '<span class="sub">建議呼叫毒化災應變隊（集結約 5～8 分鐘，精通化物辨識、止漏與除污）</span>';
  if (Kx.defl && !inc.defl && !inc.train) h += '<button data-defl="1">轉報' + Kx.defl + '</button>';
  if (Kx.police) h += '<span class="sub">本案由警方轉報，現場已有警力</span>';
  if (inc.rev && Kx.pol && inc.pol < POL_ST.here) {
    const citPre = tacIsCitKind(inc.k);
    const preMsg =
      inc.k === 'dv'
        ? '警方未到場前可先行進入戰術指揮，但施暴方尚未隔離、直接接觸受傷風險極高；請儘速轉報 110 協助隔離施暴方'
        : citPre
          ? '警方未到場前可先行進入戰術指揮，但缺乏警力保護遇攻擊受傷風險大增；警方到場時衛生局將同步抵達'
          : '此類案件須警方到場才能繼續處置';
    h += '<span class="sub" style="color:var(--amb)">' + preMsg + '</span>';
  }
  if (inc.rev && Kx.pow && inc.pow < 2) h += '<span class="sub" style="color:var(--amb)">未確認斷電前不得射水</span>';
  const deadCase = inc.pm.cc !== undefined && MED[inc.pm.cc] && MED[inc.pm.cc].dead;
  if (!inc.dai) {
    if (deadCase) h += '<button data-dai="dead">確認明顯死亡徵象</button>';
    else if (Kx.cls === '救護') h += '<button data-dai="cpr">轉接 DA-CPR</button>';
    if (inc.k === 'birth') h += '<button data-dai="birth">線上生產指導</button>';
    if (Kx.cls === '救助' && !deadCase) h += '<button data-dai="bleed">線上止血指導</button>';
    if (Kx.fire || Kx.hoax) h += '<button data-dai="esc">指導疏散避難</button>';
  } else h += '<span class="tag" style="background:var(--blu)">線上指導中</span>';
  if (Kx.cls === '救護' && !deadCase) {
    h +=
      inc.pio === 0
        ? '<button data-ext="pio" title="向周邊志願 CPR／AED 人員發送推播，提前到場壓胸">推播急救先鋒</button>'
        : inc.pio === 1
          ? '<span class="tag" style="background:var(--amb)">急救先鋒前往中 ' +
            Math.ceil(inc.pioT) +
            ' 秒' +
            (inc.pioAed ? '（AED）' : '') +
            '</span>'
          : inc.pio === 2
            ? '<span class="tag" style="background:var(--grn)">急救先鋒壓胸中' +
              (inc.pioAed ? '（AED）' : '') +
              '</span>'
            : '<span class="tag" style="background:#3a3a35;color:var(--fg2)">急救先鋒無響應／已解除</span>';
    // Doctor Car／MSU：由分流護理師向醫院請求，玩家無法主動派遣
    const dcTag = (v, t, nm, col) =>
      v === DOC_ST.going
        ? '<span class="tag" style="background:' + col + '">' + nm + ' 前往中 ' + Math.ceil(t || 0) + ' 秒</span>'
        : v === DOC_ST.here
          ? '<span class="tag" style="background:var(--grn)">' + nm + ' 到場</span>'
          : v === DOC_ST.busy
            ? '<span class="tag" style="background:#3a3a35;color:var(--fg2)">' + nm + ' 無法支援</span>'
            : '';
    h += dcTag(inc.dc, inc.dcT, '🩺 Doctor Car', '#be185d') + dcTag(inc.msu, inc.msuT, '🧠 MSU', '#7c3aed');
  }
  h += '</div></div>';
  return h;
}
function dPackages(inc, d) {
  let h = '';
  // 分類派遣（ARR 編組）
  h += fh('pkg', '分類派遣（ARR 編組）', 1);
  const apInc = isAirportInc(inc);
  const availOf = (pk) => {
    let need = 0,
      got = 0;
    const opt = { lim: pk.lim, st: pk.st },
      used = new Set();
    for (const it of pk.l) {
      const codes = ALT[it[0]] || [it[0]];
      need += it[1];
      let n2 = 0;
      for (const u of S.units) {
        if (used.has(u.id) || u.st !== 'idle') continue;
        const arffSub =
          apInc && u.code === '機' && codes.some((c) => c === '11' || c === '16' || c === '57' || c === '51');
        if (codes.indexOf(u.code) < 0 && !arffSub && !(u.usar && codes.indexOf('搜') >= 0)) continue;
        if (!limOK(u, codes, opt, inc)) continue;
        if (it[2] && isAmb(u) && tpFree(u.si) <= 0 && !civHasPhoenix(u.si)) continue;
        if (etaTo(u, inc) === null) continue;
        used.add(u.id);
        n2 += u.code === '95' && codes.indexOf('91') >= 0 ? Math.min(3, it[1] - n2) : 1;
        if (n2 >= it[1]) break;
      }
      got += Math.min(it[1], n2);
    }
    return [got, need];
  };
  const fwA = fill(inc, 0),
    unmet = inc.need.filter((g2, i2) => fwA[i2] < g2.n); // 以未滿足需求計算各編組涵蓋度，挑出最佳建議
  // 模擬把編組逐車派到現場：每輛車補上它能滿足的未滿足需求列（BLS 救護車不算補到 ALS 需求）；
  // 補不到任何缺口的車算「多派」，用來壓低派太多車的編組（例：明顯死亡只需一輛 BLS）
  const fitOf = (pk) => {
    const rem = unmet.map((g2) => g2.n - fwA[inc.need.indexOf(g2)]);
    let gain = 0,
      waste = 0,
      alsWaste = 0;
    for (const it of pk.l) {
      const codes = ALT[it[0]] || [it[0]];
      for (let k = 0; k < it[1]; k++) {
        let hit = 0,
          alsHit = 0;
        unmet.forEach((g2, j) => {
          if (rem[j] <= 0 || (g2.als && !it[2]) || !codes.some((cd) => g2.c.indexOf(cd) >= 0)) return;
          rem[j]--;
          gain += 1 / Math.max(1, g2.c.length);
          hit = 1;
          if (g2.als) alsHit = 1;
        });
        if (!hit) waste++;
        else if (it[2] && !alsHit) alsWaste++;
      }
    }
    return { gain, waste, alsWaste };
  }; // 涵蓋度依器材專屬程度加權：越少車種有的器材越重要
  const sizeOf = (pk) => pk.l.reduce((a, it) => a + it[1], 0);
  const tags = new Set();
  if (d.mci) tags.add('mci');
  if (d.hz) tags.add('hz');
  if (['tanker', 'chemfire', 'gasstn'].indexOf(inc.k) >= 0) tags.add('hzf');
  if (d.tac) tags.add('tac');
  if (d.road) tags.add('road');
  if (inc.k === 'evfire' || inc.k === 'solarfire') tags.add('ev');
  if (inc.k === 'grassfire' || inc.k === 'forest') tags.add('grass');
  if (inc.k === 'forest' || (d.fire && d.z === 'forest')) tags.add('mtn');
  if (d.cls === '公務') tags.add('duty');
  if (['drown', 'swift', 'mob', 'kayak', 'fishing', 'diveacc'].indexOf(inc.k) >= 0) tags.add('water');
  if (['collapse', 'slide', 'majorind', 'gasblast'].indexOf(inc.k) >= 0) tags.add('usar');
  if (inc.k === 'ship') tags.add('ship');
  if (['aircraft', 'airlanding'].indexOf(inc.k) >= 0) tags.add('air');
  if (inc.k === 'tunnel') tags.add('tunnel');
  if (['psych', 'crisis', 'selfharm', 'suicall', 'dv', 'campus'].indexOf(inc.k) >= 0) tags.add('behav');
  if (inc.pm && (inc.pm.ohca || (inc.k === 'traumaohca' && !inc.pm.dead))) tags.add('ohca');
  const portInc = isPortInc(inc);
  if (apInc) tags.add('arff');
  if (portInc) tags.add('port');
  const scoreOf = (pk) => {
    // 港務／機場消防只在港區、機場案件建議（仍可手動呼叫）
    if ((pk.lim === 'port' && !portInc) || (pk.lim === 'arff' && !apInc)) return -1;
    const f = fitOf(pk);
    if (f.gain <= 0) return -1;
    return (
      f.gain +
      (pk.cls.indexOf(d.cls) >= 0 ? 0.6 : 0) +
      (pk.tag ? (tags.has(pk.tag) ? 0.9 : -0.8) : 0) -
      0.35 * f.waste -
      0.15 * f.alsWaste -
      0.02 * sizeOf(pk)
    );
  };
  let bestPkg = -1,
    bestV = 0;
  PKG.forEach((pk0, i) => {
    const pk = i < 3 ? lvPk(i, inc.al | 0) : pk0;
    const v = scoreOf(pk);
    const av = availOf(pk);
    if (av[0] > 0 && v > bestV) {
      bestV = v;
      bestPkg = i;
    }
  });
  const upBtn = () => {
    const al = inc.al | 0,
      on = al >= 1 && al < 3,
      av = availOf(lvPk(Math.min(al, 2), al));
    return (
      '<button data-up="1" style="grid-column:1/-1;border-color:var(--amb)"' +
      (on && av[0] > 0 ? '' : ' disabled') +
      '>▲ 升級' +
      (on
        ? ' → ' + LVN[al + 1] + '火警（' + av[0] + '/' + av[1] + ' 可用）'
        : al < 1
          ? '（請先派遣一級火警）'
          : '（已達三級）') +
      '</button>'
    );
  };
  // 案類 ARR：依案類（與報案主訴）預設的初派編組，可在救災救護指揮中心自訂
  {
    const ak = arrKey(inc),
      al = arrRemain(inc),
      part = al.length && onScene(inc).length > 0, // 已派出一部分：按鈕只補差額
      av = availOf({ l: al }),
      cus = arrCustom(ak);
    h +=
      '<div class="pkg"><button data-arrsend="1" style="grid-column:1/-1;border-color:var(--grn)"' +
      (av[0] === 0 ? ' disabled' : '') +
      ' title="在局本部「救災救護指揮中心」可自訂各案類 ARR"><b>' +
      (!al.length ? '✓ ARR 已派齊' : part ? '依 ARR 補派差額' : '依 ARR 派遣') +
      '</b> <span class="sub">' +
      // 首車到場確認前只寫報案類別，不寫出真正案類
      esc(ARR_VIRT[ak] ? arrName(ak) : inc.rev ? caseNm(inc) : d.cls + '類報案') +
      (cus ? '（自訂）' : '') +
      '</span><br><span class="sub">' +
      (al.length
        ? esc(arrText(al)) +
          ' · <span style="color:' +
          (av[0] >= av[1] ? 'var(--grn)' : av[0] > 0 ? 'var(--amb)' : 'var(--fg3)') +
          '">' +
          av[0] +
          '/' +
          av[1] +
          ' 可用</span>'
        : esc(arrText(arrFor(inc))) + ' · 還要加派請用下方編組或逐輛出動') +
      '</span></button></div>';
  }
  PKGG.forEach((gname) => {
    h +=
      '<div class="sub" style="margin:5px 0 3px;color:var(--fg3)">' +
      gname +
      '</div><div class="pkg">' +
      (gname === '火警分級' && d.fire ? upBtn() : '');
    const order = PKG.map((pk, i) => i)
      .filter((i) => PKG[i].g === gname)
      .sort((a, b2) => (a < 3 ? -1e9 + a : -scoreOf(PKG[a])) - (b2 < 3 ? -1e9 + b2 : -scoreOf(PKG[b2])));
    order.forEach((i) => {
      const pk = i < 3 ? lvPk(i, inc.al | 0) : PKG[i];
      const av = availOf(pk),
        rel = pk.cls && pk.cls.indexOf(d.cls) >= 0,
        best = i === bestPkg;
      const dis = av[0] === 0 ? ' disabled' : '';
      const col = av[0] >= av[1] ? 'var(--grn)' : av[0] > 0 ? 'var(--amb)' : 'var(--fg3)';
      h +=
        '<button data-pkg="' +
        i +
        '"' +
        dis +
        (rel ? ' style="border-color:var(--line2);box-shadow:inset 2px 0 0 var(--blu)"' : '') +
        ' title="' +
        pk.l.map((x) => LB[x[0]] + '×' + x[1] + (x[2] ? '(ALS)' : '')).join('、') +
        '">' +
        (best
          ? '<span style="color:#111110;background:var(--grn);border-radius:3px;padding:0 4px;font-size:10px;margin-right:3px">建議</span>'
          : '') +
        pk.n +
        '<br><span class="sub" style="color:' +
        col +
        '">' +
        (av[1] ? av[0] + '/' + av[1] + ' 可用' : '已派遣') +
        '</span></button>';
    });
    h += '</div>';
  });
  h += '</div>';
  return h;
}
function dOnScene(inc) {
  let h = '';
  // 現場編組
  const asg = onScene(inc);
  if (asg.length) {
    h += '<div class="hd mt">現場編組 ' + asg.length + ' 輛</div>';
    asg.forEach((u) => {
      const cap = CODE[u.code].cap;
      const cov = inc.need.filter((g) => match(g, u)).map((g) => g.l);
      const miss = !cov.length && inc.need.some((g) => g.c.indexOf(u.code) >= 0 && g.als && !u.tp);
      h +=
        '<div class="row"><span class="mono">' +
        u.cs +
        (u.lead ? ' <span style="color:#d9a93a">帶隊官</span>' : '') +
        ' <span class="sub">' +
        CODE[u.code].n +
        (cov.length
          ? ' · 支援 ' + cov.join('、')
          : miss
            ? ' · <span style="color:var(--amb)">車上無 EMT-P，未計入 ALS 需求</span>'
            : '') +
        (cap ? ' · ' + Math.round(u.tank) + '/' + cap + 'L' : '') +
        (u.mode
          ? ' · ' +
            u.mode +
            ' ' +
            u.crew +
            ' 人' +
            (u.volEms ? '（🦅鳳凰義消·Scoop&Run）' : u.tp ? '、EMT-P' : '、無 P')
          : '') +
        ' · ' +
        unitStName(u) +
        (u.jam >= 2 ? '（塞車）' : u.jam === 1 ? '（緩行）' : '') +
        (u.turn > 0 ? '（整裝）' : '') +
        '</span></span><button data-rc="' +
        u.id +
        '">撤回</button></div>';
    });
  }
  return h;
}
function dIndividual(inc) {
  let h = '';
  // 個別派遣
  const sg = suggested(inc),
    apInc = isAirportInc(inc),
    portInc = isPortInc(inc);
  const idle = S.units
    .filter((u) => u.st === 'idle' && (u.lim !== 'port' || portInc))
    .map((u) => ({
      u,
      e: etaTo(u, inc),
      ok: sg.some((g) => match(g, u)),
      near: sg.some((g) => g.c.indexOf(u.code) >= 0),
      ap: (apInc && u.lim === 'arff') || (portInc && u.lim === 'port') ? 1 : 0,
    }))
    .sort((a, b) => b.ap - a.ap || b.ok - a.ok || (a.e === null ? 9999 : a.e) - (b.e === null ? 9999 : b.e));
  h += fh('indiv', '個別派遣 · 待命 ' + idle.length + ' 輛', 1) + '<div class="indivg">';
  idle.slice(0, 18).forEach((o) => {
    const u = o.u,
      unreach = o.e === null;
    let btn;
    if (unreach) btn = '<span class="sub">無法進場</span>';
    else if (isAmb(u)) {
      const free = tpFree(u.si);
      const hasPh = free <= 0 && civHasPhoenix(u.si);
      const canAls = free > 0 || hasPh;
      const wantA = sg.some((g) => g.als && (g.c.indexOf('91') >= 0 || g.c.indexOf('95') >= 0));
      btn =
        '<span style="display:flex;gap:4px"><button data-send="' +
        u.id +
        '" data-mode="BLS"' +
        (o.ok && !wantA ? ' class="on"' : '') +
        '>BLS</button><button data-send="' +
        u.id +
        '" data-mode="ALS"' +
        (hasPh ? ' title="由鳳凰救護義消第三人隨車協勤升級 3 人 ALS 編組"' : '') +
        (!canAls ? ' disabled' : wantA ? ' class="on"' : '') +
        '>' +
        (hasPh ? 'ALS·鳳凰' : 'ALS') +
        '</button></span>';
    } else btn = '<button data-send="' + u.id + '"' + (o.ok ? ' class="on"' : '') + '>出動</button>';
    const cov = sg.filter((g) => match(g, u)).map((g) => g.l.replace('（ALS）', ''));
    const needALS = isAmb(u) && !o.ok && o.near && sg.some((g) => g.als);
    h +=
      '<div class="row"><span class="mono" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' +
      esc(u.cs + ' ' + stName(u) + ' ' + CODE[u.code].n + (cov.length ? ' · 可補 ' + cov.join('、') : '')) +
      '">' +
      u.cs +
      vehOldTag(u) +
      ' <span class="sub">' +
      CODE[u.code].n +
      (cov.length
        ? ' · <span style="color:var(--grn)">' + cov[0] + '</span>'
        : needALS
          ? ' · <span style="color:var(--amb)">需ALS</span>'
          : '') +
      ' · ' +
      (unreach ? '—' : o.e + 's') +
      '</span></span>' +
      btn +
      '</div>';
  });
  h += '</div></div>';
  return h;
}
