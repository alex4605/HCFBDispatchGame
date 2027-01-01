// 車禍救助：車輛危害與脫困決策：
// 車輛本身的危害（翻覆、未爆氣囊、電動車高壓、電池熱失控）、戒護水線，以及受困者惡化時的脫困方式決策。
// 危害掛在受困位置 x.vhz（x.hz 已是化學危害等級）。亂數用道路模型的另一條序列 tacRdHzRng，不動到 tacRdRng 與場景亂數。
'use strict';

/** 電動車斷高壓後等電容放電（秒） */
const TAC_RD_HVW = 10;
/** 戒護水線佈設、充水（秒） */
const TAC_RD_CVLW = 15;
/** 戒護水線從幫浦車拉得到的距離（作業區外，m） */
const TAC_RD_CVLR = 40;
/** 熱失控要冷卻多久才停（秒）；沒人冷卻多久會起火（秒） */
const TAC_RD_TRCOOL = 60,
  /** 沒有冷卻時，起火後電池燒完的時間（秒） */
  TAC_RD_TRBURN = 120,
  TAC_RD_TRIGN = 40;
/** SOP 決定完整拆頂後，受困者危急到低於這個值就改快速脫困 */
const TAC_RD_DECV = 0.2;
/** 脫困方式 */
const TAC_RD_DEC = { fast: '快速脫困', full: '完整拆頂' };

/**
 * 危害機率（長時間模擬校正後）：小客車是電動車 0.15（市場占比偏高一點，讓玩家遇得到），
 * 氣囊未爆 0.35（受困事故多半已爆，側邊、膝部氣囊常未爆）
 */
const TAC_RD_PEV = 0.15,
  TAC_RD_PAB = 0.35;
/** 危害用的亂數（和 tacRdRng 分開，避免改變後方來車撞入等既有的判定） @param {TacRoad} rd */
function tacRdHzRng(rd) {
  if (rd.hsd === undefined) rd.hsd = (rd.sd ^ 0x2545f491) | 0;
  let t = (rd.hsd = (rd.hsd + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** 受困位置是不是事故車（車禍場景） @param {TacticalState} B @param {Cell} x */
const tacRdIsWreck = (B, x) =>
  !!x &&
  !x.rub &&
  (tacRdHas(B) ? tacRdWv(B).some((w) => w.c === x.c) : /^(car|cab|bus|cargo)$/.test((B.L.N[x.c] || {}).kind || ''));

/** 開場評估：每輛有人受困的事故車抽危害 @param {Incident} inc @param {RoadBoard} B */
function tacRdHzInit(inc, B) {
  const rd = B.traf.rd;
  rd.hzI = 1;
  // 兒童受困車內是停好的車，沒有翻覆、電池受損或未爆氣囊
  if (inc.k === 'kidcar') return;
  const notes = [];
  for (const x of B.cells) {
    if (!((x.pin || 0) > 0) || !tacRdIsWreck(B, x)) continue;
    const kd = B.L.N[x.c].kind,
      car = kd === 'car',
      bus = kd === 'bus';
    /** @type {TacVehHz} */
    const v = {};
    if (tacRdHzRng(rd) < (bus ? 0.15 : 0.2)) v.roll = 1;
    if (tacRdHzRng(rd) < (car ? TAC_RD_PEV : bus ? 0.15 : 0)) v.ev = 1;
    if (v.ev && tacRdHzRng(rd) < 0.4) {
      v.bat = 1;
      v.trT = Math.round(50 + 80 * tacRdHzRng(rd));
    }
    if (!x.ab && tacRdHzRng(rd) < TAC_RD_PAB) v.ab = 1;
    if (!v.roll && !v.ev && !v.ab) continue;
    x.vhz = v;
    const t = [];
    if (v.roll) t.push(bus ? '側翻' : '翻覆側躺');
    if (v.ev) t.push(v.bat ? '電動車，底盤電池受損' : '電動車');
    if (v.ab) t.push('氣囊未爆');
    notes.push(tacNm(B, x.f, x.c) + t.join('、'));
  }
  if (notes.length)
    radio(
      inc,
      '現場指揮',
      '車輛狀況：' +
        notes.join('；') +
        '。' +
        (B.cells.some((x) => x.vhz && x.vhz.roll) ? '翻覆車輛穩固比較久；' : '') +
        (B.cells.some((x) => x.vhz && x.vhz.ev) ? '電動車要先斷高壓、等電容放電才能破壞；' : '') +
        (B.cells.some((x) => x.vhz && x.vhz.bat) ? '受損電池可能熱失控，建議先佈戒護水線。' : ''),
    );
  else if (tacRdFuelOn(B)) radio(inc, '現場指揮', '有車輛漏油，破壞時的火花可能點燃，建議幫浦組佈戒護水線。');
}

/** 車輛油料外洩中 @param {RoadBoard} B */
const tacRdFuelOn = (B) => !!(B.leak && B.leak.on && B.chem && B.chem.veh);

/** 現在充好水的戒護水線（同時清掉離開任務的組的狀態） @param {RoadBoard} B */
function tacRdCvl(B) {
  let on = null;
  for (const q of B.sq) {
    if (q.task !== 'cvl') {
      q.cvlOn = 0;
      continue;
    }
    if (q.cvlOn && !q.down && !on) on = q;
  }
  return on;
}

/** 穩固所需時間（秒）：翻覆、側翻的車要多點支撐、絞盤固定 @param {Cell} cl */
const tacRdStabT = (cl) => (cl && cl.vhz && cl.vhz.roll ? 14 : 6);

/** 穩固完成：回報危害處置，電動車開始斷高壓 @param {Incident} inc @param {RoadBoard} B @param {Squad} q @param {Cell} cl */
function tacRdStabDone(inc, B, q, cl) {
  const v = cl.vhz;
  if (!v) return '';
  const t = [];
  if (v.roll) t.push('翻覆車輛以支撐桿、絞盤固定');
  if (v.ev) {
    cl.hvT = TAC_RD_HVW;
    t.push('電動車已拉維修開關、斷 12V，等電容放電約 ' + TAC_RD_HVW + ' 秒');
  }
  if (v.ab && !cl.ab) t.push('車內有未爆氣囊，剪切要避開氣囊與氣體產生器，破壞較慢');
  return t.length ? '（' + t.join('；') + '）' : '';
}

/**
 * 危害與脫困方式對破壞速度的倍率（在 tacRdExtrM 之後相乘）
 * @param {Incident} inc @param {RoadBoard} B @param {Squad} q @param {Cell} cl
 */
function tacRdHzM(inc, B, q, cl) {
  const v = cl.vhz;
  let m = 1;
  if (v) {
    if (v.tr) return 0;
    if ((cl.hvT || 0) > 0) return 0;
    if (v.ab && !cl.ab) m *= 0.75;
    if (v.ev && !cl.stab && !q.evW) {
      q.evW = 1;
      if (tacRdHzRng(B.traf.rd) < 0.3) {
        const hm = tacHelmetDmgMult(q);
        q.hp -= 0.2 * hm;
        (B.viol || (B.viol = {})).ev = 1;
        radio(inc, '安全官', tacNm(B, q.f, q.c) + '電動車沒先斷高壓就破壞，剪到高壓線，隊員觸電！');
        tacEvt(inc, B, 'warn', '電動車未斷電（' + q.cs + '）');
      }
    }
  }
  if (cl.dec === 'fast') m *= 1.6;
  else if (cl.dec === 'full') m *= 0.8;
  return m;
}

/** 救出 1 名時：快速脫困可能造成二次傷害（決策沿用到同一輛車的其他受困者） @param {Incident} inc @param {RoadBoard} B @param {Squad} q @param {Cell} cl */
function tacRdRelease(inc, B, q, cl) {
  if (cl.dec === 'fast') {
    if (tacRdHzRng(B.traf.rd) < 0.35) {
      cl.vh = Math.max(0.05, (cl.vh || 0.5) - 0.12);
      radio(inc, '救護組', '快速脫困拉出時脊椎沒能完全保護，受困者疼痛加劇、下肢麻木，疑似二次傷害。');
      tacEvt(inc, B, 'warn', '快速脫困二次傷害（' + tacNm(B, q.f, q.c) + '）');
    } else radio(inc, '救護組', '快速脫困順利，受困者已上長背板，馬上送醫療站。');
  } else if (cl.dec === 'full') radio(inc, '救護組', '完整拆頂後平移救出，脊椎保護完整。');
}

/**
 * 指揮官決定脫困方式
 * @param {Incident} inc @param {RoadBoard} B @param {number} i 受困位置在 B.cells 的索引 @param {string} k fast／full @param {number} [auto]
 */
function tacRdDecide(inc, B, i, k, auto) {
  const x = B.cells[i];
  if (!x || !((x.pin || 0) > 0) || !TAC_RD_DEC[k]) return '';
  x.dec = k;
  x.decA = auto ? 1 : 0;
  radio(
    inc,
    auto ? '現場指揮' : '指揮官',
    tacNm(B, x.f, x.c) +
      '改' +
      TAC_RD_DEC[k] +
      (k === 'fast' ? '：直接撐開車門拉出，速度優先。' : '：拆掉車頂、整個平移，避免二次傷害。') +
      (auto ? '（依 SOP）' : ''),
  );
  return TAC_RD_DEC[k];
}

/**
 * 事故車受困者轉危急（取代一般的「受困者轉危急」決策點，tac-resc.js 呼叫）：
 * 指揮官親自指揮時跳決策點選脫困方式；否則依 SOP 完整拆頂（危急時再改快速脫困）
 * @param {Incident} inc @param {RoadBoard} B @param {Cell} x
 */
function tacRdRed(inc, B, x) {
  const i = B.cells.indexOf(x),
    cr = tacCared(x);
  const care = (inc, B) => {
    const r = tacDecQ(B, (q) => q.ty === 'med') || tacDecQ(B, (q) => q.ty !== 'ladder');
    if (r && !cr) tacOrder(inc, r, 'care', x.f, x.c);
  };
  const ask = tacDecide(
    inc,
    B,
    'rdx' + i,
    '受困者轉危急：脫困方式',
    tacNm(B, x.f, x.c) +
      '受困者生命徵象轉差（紅色），受困 ' +
      tacRF(/** @type {any} */ (x).pT || 0) +
      (cr ? '，醫療處置中' : '，還沒有醫療處置') +
      '。救護組請指揮官決定脫困方式。',
    [
      [
        '快速脫困',
        '撐開車門直接拉出，1.6 倍快；約三成二次傷害',
        (inc, B) => {
          tacRdDecide(inc, B, i, 'fast');
          if (!B.sq.some((q) => q.task === 'extr' && q.tf === x.f && q.tc === x.c)) tacDecExtr(inc, B, x);
        },
      ],
      [
        cr ? '完整拆頂' : '完整拆頂，派員醫療處置',
        '拆頂平移，0.8 倍、安全' + (cr ? '' : '；另派一組給氧輸液'),
        (inc, B) => {
          tacRdDecide(inc, B, i, 'full');
          care(inc, B);
        },
      ],
      ['完整拆頂，不調整人力', '0.8 倍、安全', (inc, B) => tacRdDecide(inc, B, i, 'full')],
    ],
    1,
  );
  if (!ask) tacRdDecide(inc, B, i, 'full', 1);
}

/** 每秒：危害、戒護水線、脫困決策（在 tacRoadOpsStep 呼叫） @param {Incident} inc @param {RoadBoard} B */
function tacRoadHazStep(inc, B) {
  const rd = B.traf.rd;
  if (!rd.hzI) tacRdHzInit(inc, B);
  const cv = tacRdCvl(B);
  const work = (x) => B.sq.some((q) => q.task === 'extr' && q.f === x.f && q.c === x.c && !q.down);
  for (let i = 0; i < B.cells.length; i++) {
    const x = B.cells[i];
    if (!x) continue;
    const v = x.vhz;
    if (x.hvT && x.hvT > 0 && --x.hvT <= 0)
      radio(inc, '救助組', tacNm(B, x.f, x.c) + '高壓已斷開、電容放電完成，可以破壞。');
    // 電池熱失控
    // 受困者都救出後，電池交給拖吊與電池處理單位（不在戰術範圍內再起火）
    if (v && v.bat && !((x.pin || 0) > 0) && !v.done) {
      v.tr = 0;
      v.done = 1;
    }
    if (v && v.bat && !v.tr && !v.done && (v.trT = (v.trT || 0) - 1) <= 0) {
      v.tr = 1;
      v.trC = 0;
      v.trU = 0;
      radio(
        inc,
        '安全官',
        tacNm(B, x.f, x.c) + '電池熱失控！底盤冒白煙、噴出可燃氣體：破壞暫停、人員退開，要大量水長時間冷卻。',
      );
      tacEvt(inc, B, 'danger', '電池熱失控（' + tacNm(B, x.f, x.c) + '）', 1);
    }
    if (v && v.tr) {
      if (x.vic > 0) x.vh = Math.max(0.05, x.vh - 0.004);
      if (cv) {
        if ((v.trC = (v.trC || 0) + 1) >= TAC_RD_TRCOOL) {
          v.tr = 0;
          if (!v.re && tacRdHzRng(rd) < 0.25) {
            v.re = 1;
            v.trT = Math.round(30 + 40 * tacRdHzRng(rd));
            radio(inc, cv.cs, tacNm(B, x.f, x.c) + '電池溫度下降，可以繼續破壞；電池還可能復燃，戒護水線不要撤。');
          } else {
            v.done = 1;
            radio(inc, cv.cs, tacNm(B, x.f, x.c) + '電池冷卻完成，溫度穩定，可以繼續破壞。');
          }
        }
      } else if ((v.trU = (v.trU || 0) + 1) === TAC_RD_TRIGN) {
        x.h = Math.max(x.h || 0, 0.35);
        radio(inc, '安全官', tacNm(B, x.f, x.c) + '熱失控的電池起火！沒有水線可以壓制，請馬上佈水線。');
        tacEvt(inc, B, 'danger', '電池起火（' + tacNm(B, x.f, x.c) + '）', 1);
      } else if ((v.trU || 0) >= TAC_RD_TRIGN + TAC_RD_TRBURN) {
        // 一直沒有冷卻：電池模組燒完，火勢趨緩後才能恢復破壞（受困者已經拖了很久）
        v.tr = 0;
        v.done = 1;
        radio(inc, '安全官', tacNm(B, x.f, x.c) + '電池模組燒得差不多了，溫度開始下降，可以恢復破壞。');
      }
    }
    // 戒護水線壓制事故車的火勢
    if (cv && x.h > 0 && (tacRdIsWreck(B, x) || x.fuel)) {
      x.h = Math.max(0, x.h - 0.08);
      if (!B.cvlK) {
        B.cvlK = 1;
        radio(inc, cv.cs, '戒護水線立即壓制' + tacNm(B, x.f, x.c) + '的火勢。');
      }
    }
    // SOP 決定完整拆頂後受困者危急：改快速脫困
    if ((x.pin || 0) > 0 && x.dec === 'full' && x.decA && x.vh < TAC_RD_DECV) {
      radio(inc, '救護組', tacNm(B, x.f, x.c) + '受困者快撐不住了，來不及完整拆頂！');
      tacRdDecide(inc, B, i, 'fast', 1);
    }
  }
  // 破壞的火花點燃漏油
  if (B.leak && tacRdFuelOn(B) && B.cells.some((x) => (x.pin || 0) > 0 && work(x))) {
    const lc = tacCel(B, B.leak.f, B.leak.c);
    if (lc && !lc.foam && !lc.cover && !(lc.h > 0.03) && tacRdHzRng(rd) < 0.003) {
      lc.h = 0.3;
      radio(inc, '安全官', '破壞器材的火花點燃' + tacNm(B, lc.f, lc.c) + '的漏油！' + (cv ? '' : '沒有戒護水線！'));
      tacEvt(inc, B, 'danger', '漏油起火（' + tacNm(B, lc.f, lc.c) + '）', 1);
    }
  }
}

// ===== 戒護水線 =====
/** 能不能下戒護水線 @param {TacticalState} B @param {Squad} q @param {number} f @param {number} c */
function tacRdCvlCan(B, q, f, c) {
  if (!tacRdHas(B)) return '戒護水線用在車禍現場';
  if (q.ty !== 'pump') return '戒護水線要由幫浦組（車上有水與泡沫）佈設';
  if (f === undefined || f < 0) return '請點選事故車';
  if (!tacRdCvlOk(B, f, c)) return '請點選事故車或漏油處';
  if (B.sq.some((y) => y !== q && y.task === 'cvl' && !y.down)) return '已經有一條戒護水線';
  return '';
}
/** 目標是事故車或漏油處 @param {RoadBoard} B @param {number} f @param {number} c */
function tacRdCvlOk(B, f, c) {
  const x = tacCel(B, f, c);
  return tacRdIsWreck(B, x) || !!(B.leak && B.leak.f === f && B.leak.c === c);
}
/** 戒護水線拉得到：作業區兩端 40 m 內的封閉車道、作業車道或路肩 @param {TacRoad} rd @param {{x:number, ln:number}} p */
const tacRdCvlReach = (rd, p) =>
  Math.abs(p.x) <= rd.Z + TAC_RD_CVLR && (p.ln < 0 || tacRdClosed(rd, p.ln) || rd.wk.includes(p.ln));
/** 每幀：佈設、充水後持續戒護（水箱車要停在作業區旁） @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {number} dt */
function tacRdCvlTask(inc, B, q, dt) {
  const rd = tacRdHas(B) ? B.traf.rd : undefined;
  let p = rd && rd.pos[q.u];
  // 自動配置的車：先移到作業區旁（路肩或作業車道），玩家拖過的車才回報拉不到
  if (rd && p && tacRdHas(B) && !tacRdCvlReach(rd, p) && !p.man) {
    rd.pos[q.u] = { x: rd.Z - 4, ln: rd.shd ? -1 : rd.wk[0], a: 0, man: 1 };
    tacRoadAuto(inc, B);
    p = rd.pos[q.u];
    radio(inc, q.cs, '幫浦車移到作業區旁，準備佈戒護水線。');
  }
  const at = rd && tacRdAt(rd, q.u);
  if (at && at.mv) return; // 車還在移：停好才能拉水線
  if (rd && p && !tacRdCvlReach(rd, p)) {
    if (!q.cvlW) {
      q.cvlW = 1;
      radio(inc, q.cs, '幫浦車停太遠，戒護水線拉不到：請把車停到作業區旁的封閉車道或路肩。');
    }
    return;
  }
  if (q.cvlOn) return;
  q.wk += dt;
  if (q.wk < TAC_RD_CVLW) return;
  q.wk = 0;
  q.cvlOn = 1;
  radio(inc, q.cs, '戒護水線佈設完成、已充水，泡沫待命，在事故車旁戒護。');
}
/** 戰術 AI：有漏油或受損電池、又有閒置的幫浦組，就佈戒護水線 @param {Incident} inc @param {TacticalState} B @param {Squad[]} free @param {(q:Squad)=>void} take */
function tacRdCvlAI(inc, B, free, take) {
  if (!tacRdHas(B) || B.sq.some((q) => q.task === 'cvl' && !q.down)) return;
  const bat = B.cells.find((x) => x.vhz && x.vhz.bat && !x.vhz.done && (x.pin || 0) > 0);
  if (!bat && !tacRdFuelOn(B)) return;
  const p = free.find((q) => q.ty === 'pump' && !q.line && !q.vol);
  if (!p) return;
  const at = bat || B.leak;
  if (!at) return;
  const f = at.f,
    c = at.c;
  if (tacOrder(inc, p, 'cvl', f, c, 1)) {
    take(p);
    radio(inc, p.cs, '在' + tacNm(B, f, c) + '旁佈設戒護水線。');
  }
}

/** 受困者列的危害標記與脫困方式 @param {RoadBoard} B @param {Cell} x */
function tacRdHzTag(B, x) {
  const v = x.vhz;
  let h = '';
  if (v) {
    if (v.roll) h += ' · 翻覆';
    if (v.ev) h += (x.hvT || 0) > 0 ? ' · 斷高壓中' : ' · 電動車';
    if (v.tr) h += ' · <b style="color:#ef4444">熱失控</b>';
    if (v.ab && !x.ab) h += ' · 氣囊未爆';
  }
  if (x.dec) h += ' · ' + TAC_RD_DEC[x.dec];
  return h ? '<div class="sub" style="text-align:left">' + h.slice(3) + '</div>' : '';
}
