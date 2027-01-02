// 戰術指揮：救助案件深化——受困者創傷惡化與醫療處置、擠壓症候群、破壞救援的器材與協同（累積進度）、
// 未爆氣囊、瓦礫中的生命探測（搜救犬、音響生命探測器）、脫困傷患以長背板搬運
'use strict';

Object.assign(TAC_TASK, { care: '醫療處置', locate: '生命探測' });
// 重物壓住（瓦礫、聯結車、遊覽車、列車）：惡化較快，長時間受壓會有擠壓症候群
const tacHeavy = (B, x) => !!x.rub || /cargo|bus|rcar|loco|cab/.test(tacK(B, x.f, x.c) || '');
const tacCared = (x) => x.careT > S.t;
// 被夾住、被壓住的受困者每秒惡化（醫療處置時減為四分之一，狀況差的會慢慢回穩）
function tacTrauma(B, x) {
  if (!(x.pin > 0)) return 0;
  const r = 0.0009 * (tacHeavy(B, x) ? 1.4 : 1);
  const one = tacCareSolo(x) ? EMT_SOLO : 1; // 救護組拆開時只有一個人，效果較差
  return tacCared(x) ? (x.vh < 0.55 ? -0.0012 * (x.careM ? 1.85 : 1) * one : (r * (x.careM ? 0.18 : 0.25)) / one) : r;
}
// 開場：倒塌、坍陷、吊車現場的瓦礫深處另有被埋的人（搜索找不到，要生命探測）
function tacRescInit(B) {
  if (!/^(collapse|crane|sink)$/.test(B.sc.k)) return 0;
  let n = 0;
  const rb = B.cells.filter((x) => x.rub && !x.edge).sort(() => rng() - 0.5);
  for (const x of rb) {
    if (n >= 2 || (n && rng() < 0.5)) break;
    x.hid = (x.hid || 0) + 1;
    if (!(x.vic > 0)) x.vh = 0.6 + rng() * 0.15;
    n++;
  }
  return n;
}
/**
 * 受傷就開始倒數（patient-model.js 的現場版）：有傷勢的待救者在原地也會慢慢惡化，
 * 不是搬到集結處才開始算。檢傷貼標、醫療處置都能壓下來；脫困後狀態一路帶著走。
 * @param {any} B @param {any} x
 */
function tacVicWait(B, x) {
  if (!(x.vic > 0) || x.pin > 0 || x.vh === undefined || x.vh >= 0.92) return 0;
  // 沒被夾住、也沒有煙熱的人撐得住：等待只會掉到「嚴重」，再差要有夾住、煙毒或搬運不當等真正的原因
  if (x.vh <= 0.55 && !tacCared(x)) return 0;
  if (tacCared(x)) return -0.0008 * (tacCareSolo(x) ? EMT_SOLO : 1);
  // 傷得愈重掉得愈快；貼過檢傷標（已打開呼吸道、壓迫止血）掉得較慢
  return 0.0004 * (x.vh < 0.5 ? 2 : 1) * (x.triT ? 0.45 : 1);
}
// 每幀：受困時間與待救者的傷勢倒數
function tacRescStep(inc, B, dt) {
  for (const x of B.cells) {
    if (x.pin > x.vic) x.pin = Math.max(0, x.vic);
    const w = tacVicWait(B, x);
    if (w) x.vh = Math.max(0.05, Math.min(1, x.vh - dt * w));
    if (x.pin > 0) {
      x.pT = (x.pT || 0) + dt;
      if (x.vh < 0.45 && x.vic > 0 && !x.redD) {
        x.redD = 1;
        if (B.traf && B.traf.rd && tacRdIsWreck(B, x)) tacRdRed(inc, B, x);
        else tacDecRed(inc, B, x);
      }
    }
  }
}
// ===== 新任務：醫療處置、生命探測 =====
function tacRescCan(B, q, k, f, c) {
  if (k !== 'care' && k !== 'locate') return null;
  if (q.ty === 'robot' || q.ty === 'ladder') return '此組無法執行';
  if (f === undefined || f < 0) return '請點選受困者所在的位置';
  const x = tacCel(B, f, c);
  if (k === 'care') {
    if (!(x.vic > 0)) return '這裡沒有受困者';
    if (q.ty === 'med' && !B.out) return '特搜醫療組在屋外支援，不進入建物';
    return '';
  }
  if (q.ty !== 'resc' && !q.usar) return '生命探測需要救助組（音響生命探測器）或特搜（搜救犬）';
  if (!x.rub) return '生命探測用在瓦礫、倒塌結構、土石中';
  if (x.loc && !(x.hid > 0)) return '這裡已經探測過';
  return '';
}
function tacRescTask(inc, B, q, k, cl, dt) {
  if (k === 'care') {
    if (!(cl.vic > 0)) {
      q.task = 'idle';
      q.cwS = 0;
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '受困者已救出，醫療處置結束。');
      return;
    }
    if (
      !q.pc &&
      cl.pin > 0 &&
      (!B.mach || !B.pwOn) &&
      (!cl.rub || cl.shore) &&
      q.ty !== 'med' &&
      // 救護組留在受困者身邊，除非集結處有人等著後送
      (q.ty !== 'ems' || B.pts.length > 0) &&
      !B.sq.some((y) => y !== q && y.tf === q.f && y.tc === q.c && /stab|extr|shore/.test(y.task) && !y.down)
    ) {
      q.task = 'idle';
      q.cwS = 0;
      return;
    }
    cl.careT = S.t + 1.5;
    // 兩組一起照顧時以處置能力高的為準，不會被後到的救護組蓋掉
    const cm = q.ty === 'med' ? (q.vcfg && (q.vcfg.bloodOn || q.vcfg.istatOn || q.vcfg.lucasOn) ? 2 : 1) : 0;
    if (cm >= (cl.careM || 0) || !(S.t - (cl.cmT ?? -9) < 1)) {
      cl.careM = cm;
      cl.cmT = S.t;
    }
    if (!q.cwS) {
      q.cwS = 1;
      const adv =
        q.vcfg && q.vcfg.bloodOn
          ? '、啟動加壓加溫全血輸注'
          : q.vcfg && q.vcfg.istatOn
            ? '、以 i-STAT 監測血鉀與血氣'
            : q.ty === 'med'
              ? '、建立靜脈管路輸液'
              : '';
      radio(
        inc,
        q.cs,
        '醫療處置：' +
          tacNm(B, q.f, q.c) +
          (KIND_SET.sickNotHurt.has(inc.k) ? '病患擺復甦姿勢、給氧' : '受困者頸椎保護、給氧') +
          adv +
          '，持續監測生命徵象。',
      );
    }
    return;
  }
  if (k === 'locate') {
    const d = dt * (q.vcfg ? q.vcfg.srchMult || 1 : 1);
    if (!tacTeamWk(inc, B, q, 'locate', tacTeamKey('locate', q.f, q.c), d, q.usar ? 10 : 22, dt)) return;
    cl.loc = 1;
    q.task = 'idle';
    if (cl.hid > 0) {
      const n = cl.hid;
      cl.vic += n;
      cl.hid = 0;
      cl.pin = (cl.pin || 0) + n;
      cl.rep = 1;
      if (!(cl.vh > 0)) cl.vh = 0.55;
      radio(
        inc,
        q.cs,
        (q.usar ? '搜救犬吠叫示警、' : '') +
          '生命探測器偵得回應：' +
          tacNm(B, q.f, q.c) +
          '下方有 ' +
          n +
          ' 名受困者被壓住！',
      );
      tacEvt(inc, B, 'victim', '生命探測：' + tacNm(B, q.f, q.c) + ' ' + n + ' 名');
    } else radio(inc, q.cs, tacNm(B, q.f, q.c) + '生命探測沒有發現生命跡象。');
  }
}
// ===== 破壞救援 =====
// 進度記在受困位置上，多組可以協同（同時作業進度相加）；器材：特搜最快、救助組次之、幫浦組（簡易破壞器材）最慢；倒塌結構要先支撐，較慢
// 沒先穩固：車體晃動、未爆氣囊突然爆開；長時間受壓的受困者釋放前沒有醫療處置（輸液）會發生擠壓症候群；脫困後以長背板搬運
const tacExtrRate = (q) => (q.usar ? 1 / 12 : q.ty === 'resc' ? 1 / 18 : 1 / 35) * (q.vcfg ? q.vcfg.extrMult || 1 : 1);
function tacExtrStep(inc, B, q, cl, dt) {
  if (!cl.stab && !cl.rub && !q.ex0) {
    q.ex0 = 1;
    const R = rng();
    if (R < 0.25) {
      const hm = tacHelmetDmgMult(q);
      cl.vh = Math.max(0.05, (cl.vh || 0.6) - 0.15);
      q.hp -= 0.1 * hm;
      radio(inc, '安全官', tacNm(B, q.f, q.c) + '車輛沒先穩固，破壞時車體晃動，受困者與隊員受傷！');
      tacEvt(inc, B, 'warn', '未先穩固車輛（' + q.cs + '）');
      (B.viol || (B.viol = {})).noStab = 1;
    } else if (R < 0.45 && !cl.ab) {
      const hm = tacHelmetDmgMult(q);
      cl.ab = 1;
      cl.vh = Math.max(0.05, (cl.vh || 0.6) - 0.1);
      q.hp -= 0.15 * hm;
      radio(
        inc,
        '安全官',
        tacNm(B, q.f, q.c) + '未爆的安全氣囊突然爆開，隊員受傷！破壞前要先穩固、斷電（拔鑰匙、斷電瓶）。',
      );
      tacEvt(inc, B, 'warn', '未爆氣囊爆開（' + q.cs + '）');
      (B.viol || (B.viol = {})).airbag = 1;
    }
  }
  const n = B.sq.filter((y) => y.task === 'extr' && y.f === q.f && y.c === q.c && !y.down).length;
  // 車禍道路場面：油壓／電池器材的取捨（js/tac/road/tac-road-ops.js）
  const rdM = B.traf && B.traf.rd ? tacRdExtrM(inc, B, q, cl, dt) * tacRdHzM(inc, B, q, cl) : 1;
  const r0 = tacExtrRate(q) * rdM;
  cl.exP =
    (cl.exP || 0) +
    ((dt * r0 * tacTeamF(inc, B, q, 'extr', tacTeamKey('extr', q.f, q.c), r0, dt) * tacHistQuietM(inc)) /
      (cl.rub ? 1.3 / (cl.clr ? TAC_EXC_RATE : 1) : 1)) *
      (cl.kidc ? 4 : 1);
  if (n > 1 && !cl.coW) {
    cl.coW = 1;
    radio(inc, q.cs, '兩組協同破壞救援' + tacNm(B, q.f, q.c) + '，一組撐開、一組剪切，進度加快。');
  }
  // 擠壓症候群的風險：長時間受壓又還沒醫療處置。玩家指揮的組只提醒；SOP／AI 的組在釋放前暫停等輸液（沒人來處置就由本組先給），最多等 60 秒
  const risk = tacHeavy(B, cl) && (cl.pT || 0) > 75 && !tacCared(cl);
  if (risk && q.pc && cl.exP > 0.7 && !cl.crW) {
    cl.crW = 1;
    radio(
      inc,
      '安全官',
      tacNm(B, q.f, q.c) +
        '受困者已受壓 ' +
        tacRF(cl.pT) +
        '，快要釋放了：釋放前先「醫療處置」（輸液），否則可能擠壓症候群。',
    );
  }
  if (risk && !q.pc && cl.exP >= 0.9) {
    cl.exP = 0.9;
    cl.holdT = (cl.holdT || 0) + dt;
    if (!cl.holdW) {
      cl.holdW = 1;
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '破壞完成、暫不釋放：受困者受壓已久，等醫療處置（輸液）後再頂開。');
    }
    const care = B.sq.some((y) => y.task === 'care' && y.tf === q.f && y.tc === q.c && !y.down);
    if (!care && cl.holdT > 25) {
      cl.careT = S.t + 1.5;
      if (!cl.selfC) {
        cl.selfC = 1;
        radio(inc, q.cs, '沒有醫療組可以支援，本組先給受困者輸液、監測生命徵象。');
      }
    }
    if (cl.holdT < 60 && !(cl.selfC && cl.holdT > 35)) return;
  }
  if (cl.exP < 1 && !(cl.holdT > 0 && cl.exP >= 0.9)) return;
  cl.exP = 0;
  q.ex0 = 0;
  cl.coW = 0;
  cl.holdT = 0;
  cl.holdW = 0;
  cl.selfC = 0;
  cl.crW = 0;
  // 擠壓症候群：受壓超過 90 秒、釋放前沒有醫療處置（若 99 特搜醫療組配備 i-STAT／全血加溫輸血器可及時攔截搶救）
  const crush = tacHeavy(B, cl) && (cl.pT || 0) > 90;
  const advMed = onScene(inc).some((u) => u.st === 'work' && u.vstats && (u.vstats.istatOn || u.vstats.bloodOn));
  if (crush && !tacCared(cl)) {
    if (advMed) {
      cl.vh = Math.max(0.18, (cl.vh || 0.6) - 0.08);
      radio(inc, '救護組', '特搜醫療組即時以 i-STAT 攔截高血鉀並啟動全血加溫輸血，成功穩住擠壓症候群休克！');
      tacEvt(inc, B, 'milestone', 'i-STAT／全血攔截擠壓症候群');
    } else {
      cl.vh = Math.max(0.02, (cl.vh || 0.6) - 0.35);
      (B.viol || (B.viol = {})).crush = 1;
      radio(
        inc,
        '救護組',
        '擠壓症候群！受困者長時間受壓、突然釋放後休克（血鉀上升、心律不整）。釋放前要先醫療處置（輸液）。',
      );
      tacEvt(inc, B, 'danger', '擠壓症候群（' + tacNm(B, q.f, q.c) + '）', 1);
    }
  } else if (crush) radio(inc, '救護組', '釋放前已預先輸液，受困者生命徵象穩定。');
  if (B.traf && B.traf.rd) tacRdRelease(inc, B, q, cl);
  cl.pin--;
  if (!cl.kidc) cl.lbv = (cl.lbv || 0) + 1;
  cl.pT = cl.pin > 0 ? cl.pT : 0;
  cl.srch = 1;
  cl.sl = Math.max(cl.sl || 0, 1);
  const exTool = q.vcfg && q.vcfg.extrMult > 1.15 ? '電動破壞剪、電動撐開器' : '油壓剪、擴張器';
  const liftN = q.vcfg && q.vcfg.liftAuto ? '以液壓／氣動自動頂舉系統同步頂升、破壞後' : '以碳纖氣墊頂升、破壞後';
  const spineN = B._bedSlowMult && B._bedSlowMult < 1 ? '，以抽吸式固定擔架穩固搬運。' : '，上長背板搬運。';
  radio(
    inc,
    q.cs,
    tacNm(B, q.f, q.c) +
      (cl.kidc
        ? '擊破離孩子最遠的車窗、開鎖後'
        : cl.rub
          ? liftN
          : B.mach
            ? '拆解機台（' + exTool + '、切斷滾輪軸）後'
            : '破壞救援（' + exTool + '）') +
      '救出 1 名受困者' +
      (cl.pin > 0 ? '，還有 ' + cl.pin + ' 名被夾住' : '') +
      (cl.kidc ? '，抱出交給救護人員降溫。' : spineN),
  );
  tacEvt(inc, B, 'victim', '破壞救援：' + tacNm(B, q.f, q.c));
  if (cl.kidc && cl.vic > 0) {
    q.pk = tacVicTake(cl, 1, 1);
    cl.vic--;
    q.carry = 1;
    q.cvh = cl.vh;
    q.cvc = cl.vcz || 0;
    q.cbed = 0;
    q.task = 'carry';
    q.tf = -1;
    q.tc = 0;
    return;
  }
  if (cl.pin <= 0) {
    q.task = 'search';
    q.tf = q.f;
    q.tc = q.c;
  }
}
// ===== 戰術 AI：生命探測、醫療處置、第二組協同破壞 =====
const TAC_NO_RESC = 240; // 開場就清查過的瓦礫，等救助組多久還沒有人能做生命探測，就改由一般小組找（秒）
/**
 * 瓦礫下還有人、要用生命探測，但現場沒有救助組能做（沒派、倒地、離場或正在擔任 RIT）：
 * 退回次級搜索，由一般小組以敲擊呼叫法找人 @param {TacticalState} B @param {any} x @returns {boolean} 已退回
 */
function tacRubbleBack(B, x) {
  if (!x.rub || !((x.sl || 0) >= 2) || x.loc || !(x.hid > 0)) return false;
  if (!x.hidW && S.t - (B.t0 || 0) < TAC_NO_RESC) return false;
  if (B.sq.some((q) => (q.ty === 'resc' || q.usar) && !q.down && !q.gone && q.task !== 'rit')) return false;
  x.sl = 1;
  x.s2 = 0;
  x.hidW = 0;
  return true;
}
function tacRescAI(inc, B, free, take) {
  for (const x of B.cells) {
    if (!x.rub || (x.loc && !(x.hid > 0)) || B.sq.some((q) => q.task === 'locate' && q.tf === x.f && q.tc === x.c))
      continue;
    const r = free.find((q) => q.usar) || free.find((q) => q.ty === 'resc' && q.air > 0.5);
    if (r && tacOrder(inc, r, 'locate', x.f, x.c, 1)) {
      take(r);
      radio(inc, r.cs, '前往' + tacNm(B, x.f, x.c) + '生命探測。');
    }
  }
  for (const x of B.cells) {
    if (
      !(x.pin > 0) ||
      !(x.vic > 0) ||
      x.ledge || // 懸在窗外的人室內搆不到
      (x.pT || 0) < 15 ||
      B.sq.some((q) => q.task === 'care' && q.tf === x.f && q.tc === x.c) ||
      (x.careQ && x.careQ.task === 'care' && !x.careQ.down) ||
      S.t - (x.careO || -99) < 40
    )
      continue;
    const hasEx = B.sq.some((q) => q.tf === x.f && q.tc === x.c && /stab|extr|shore/.test(q.task) && !q.down);
    const exFree = free.filter((q) => q.ty === 'resc' || q.usar || (q.ty === 'pump' && !q.line));
    const r =
      free.find((q) => q.ty === 'med') ||
      (hasEx || exFree.length >= 2
        ? free.find((q) => q.ty === 'pump' && !q.line && !q.vol) ||
          free.find((q) => q.ty !== 'robot' && q.ty !== 'ladder' && !q.line)
        : null);
    if (r && tacOrder(inc, r, 'care', x.f, x.c, 1)) {
      take(r);
      x.careQ = r;
      x.careO = S.t;
      radio(inc, r.cs, '前往' + tacNm(B, x.f, x.c) + '醫療處置（受困者狀況不穩）。');
    }
  }
  for (const x of B.cells) {
    if (!(x.pin > 0) || (x.rub && !x.shore) || (!x.rub && !x.stab)) continue;
    const n = B.sq.filter((q) => q.task === 'extr' && q.tf === x.f && q.tc === x.c).length;
    if (n !== 1) continue;
    const r = free.find((q) => q.usar) || free.find((q) => q.ty === 'resc');
    if (r && tacOrder(inc, r, 'extr', x.f, x.c, 1)) {
      take(r);
      radio(inc, r.cs, '支援' + tacNm(B, x.f, x.c) + '協同破壞救援。');
    }
  }
}
/**
 * 沒有專屬情境的現場也會有瓦礫（氣爆）：次級搜索回報「瓦礫深處要用生命探測」之後，由這裡接手探測、支撐與破壞救援。
 * 現場已經沒有救助組可派時，把該處退回次級搜索，由一般小組以敲擊呼叫法找人，避免永遠沒人去找
 * @param {Incident} inc @param {TacticalState} B @param {Squad[]} free @param {Function} take
 */
function tacRubbleAI(inc, B, free, take) {
  for (const x of B.cells) {
    if (!x.hidW || x.loc || !(x.hid > 0) || x.h >= 0.45) continue;
    if (B.sq.some((q) => q.task === 'locate' && q.tf === x.f && q.tc === x.c)) continue;
    const r = free.find((q) => q.usar) || free.find((q) => q.ty === 'resc' && q.air > 0.5);
    if (r && tacOrder(inc, r, 'locate', x.f, x.c, 1)) {
      take(r);
      radio(inc, r.cs, '前往' + tacNm(B, x.f, x.c) + '生命探測。');
    }
  }
  if (B.cells.some((x) => (x.pin || 0) > 0 && x.vic > 0)) tacPinAI(inc, B, free, take);
}
// ===== 顯示 =====
const tacVicCond = (vh) =>
  vh < 0.45 ? ['紅（危急）', '#ff6a5a'] : vh < 0.8 ? ['黃（嚴重）', '#e9a13b'] : ['綠（輕傷）', '#5dcaa5'];
function tacRescRows(B, x) {
  if (!(x.pin > 0) || !(x.vic > 0)) return [];
  const c = tacVicCond(x.vh);
  return [
    [
      '受困 ' +
        x.vic +
        ' 名（夾住 ' +
        x.pin +
        '）· ' +
        c[0] +
        ' · 受困 ' +
        tacRF(x.pT || 0) +
        (tacCared(x) ? ' · 醫療處置中' : ''),
      c[1],
    ],
  ].concat(
    tacHeavy(B, x) && (x.pT || 0) > 60 && !tacCared(x)
      ? [['⚠ 長時間受壓：釋放前要先醫療處置（擠壓症候群）', '#ff6a5a']]
      : [],
  );
}
function tacRescHTML(B) {
  const xs = B.cells.filter((x) => (x.pin || 0) > 0 && x.vic > 0);
  if (!xs.length) return '';
  return (
    '<div class="hd mt">受困者（被夾、被壓）</div>' +
    xs
      .map((x) => {
        const c = tacVicCond(x.vh);
        return tacFocusRow(
          B,
          x.f,
          x.c,
          tacNm(B, x.f, x.c) + ' · 夾住 ' + x.pin + ' 人' + (x.vic > x.pin ? '，另有 ' + (x.vic - x.pin) + ' 人' : ''),
          '<b style="color:' +
            c[1] +
            '">' +
            c[0] +
            '</b> · 已受困 ' +
            tacRS(x.pT || 0) +
            ' · ' +
            (x.exP
              ? '破壞 ' + Math.round(x.exP * 100) + '%'
              : x.rub
                ? x.shore
                  ? '已支撐'
                  : '未支撐'
                : x.stab
                  ? '已穩固'
                  : '未穩固') +
            (tacCared(x) ? ' · 醫療處置中' : '') +
            tacRdHzTag(B, x),
        );
      })
      .join('')
  );
}
function tacRescRep(B, sc, notes) {
  const v = B.viol || {};
  if (v.crush) {
    sc.safe -= 10;
    notes.push('長時間受壓的受困者釋放前沒有醫療處置，發生擠壓症候群');
  }
  if (v.airbag) {
    sc.safe -= 5;
    notes.push('破壞前沒有穩固、斷電，未爆氣囊爆開');
  }
  if (v.noStab) {
    sc.safe -= 5;
    notes.push('破壞救援前沒有先穩固車輛');
  }
  sc.safe = Math.max(0, sc.safe);
}
