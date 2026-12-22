// 軌道、崩塌、高空與大量傷病患場景的每幀更新、拒絕、任務、AI、民眾與繪製
// 由 tac-major.js 拆出：載入順序緊接在 tac-major.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// ===== 每幀：電力、墜落、人群、二次崩塌、變電箱 =====
function tacMajorStep(inc, B, dt) {
  const sc = B.sc && B.sc.k;
  if (!sc) return;
  B.pwOn = !!B.pwScn && inc.pow !== 2;
  if (sc === 'ledge')
    for (const x of B.cells) {
      if (!x.ledge || !(x.vic > 0)) continue;
      if (x.pin) x.pin = Math.min(x.pin, x.vic);
      const sec = B.sq.some(
        (q) =>
          (tacIn(q) && q.f === x.f && q.c === x.c && !q.down) ||
          (q.ty === 'ladder' && q.lf === x.f && q.lc === x.c && q.ext >= 1) ||
          (q.task === 'rope' && q.rT && q.rT.f === x.f && q.rT.c === x.c && q.f === q.tf && q.c === q.tc),
      );
      if (sec) {
        if (!x.secW) {
          x.secW = 1;
          radio(inc, '現場', '已接觸到受困者，安撫、繫上安全帶，暫時不會墜落。');
        }
        continue;
      }
      if (rng() < dt * (B.kid ? 0.0022 : 0.0011) * (1 + (S.t - B.t0) / 300)) {
        x.vic--;
        if (x.pin) x.pin--;
        if (B.cush && x.f - B.bf <= 7) {
          tacPatient(inc, B, 0.45, '救生氣墊');
          radio(inc, '安全官', '受困者墜落，落在救生氣墊上！受傷送醫。');
          tacEvt(inc, B, 'warn', '受困者墜落（救生氣墊接住）');
        } else {
          B.lost++;
          repLose(3, '受困者罹難', inc);
          radio(
            inc,
            '安全官',
            '受困者從' +
              tacFlr(B, x.f) +
              '墜落' +
              (B.cush ? '（高度超過救生氣墊的安全範圍）' : '，現場沒有救生氣墊') +
              '，傷重不治（評鑑 -3）。',
          );
          tacEvt(inc, B, 'danger', '受困者墜落罹難', 1);
        }
      }
    }
  if (sc === 'crowd') {
    for (const x of B.cells) {
      if (x.crowd > 0.3 && x.vic > 0) x.vh -= dt * 0.0015 * x.crowd;
      if (inc.pol === POL_ST.here && x.crowd > 0.3) x.crowd = Math.max(0.28, x.crowd - dt * 0.008);
    }
  }
  if (sc === 'elec' && B.ebx !== undefined) {
    const x = tacCel(B, 0, B.ebx);
    if (B.pwOn && x.fu > 0 && !(x.co2T > S.t)) x.h = Math.max(x.h, 0.3);
  }
  if (sc === 'sink' && B.L.var === 'slide') {
    B.slT = (B.slT || 0) - dt;
    if (B.slT <= 0) {
      B.slT = 1;
      if (rng() < 0.0012) {
        const tg = B.cells.filter((x) => x.rub && !x.shore);
        if (tg.length) {
          radio(inc, '安全官', '邊坡又滑落一波土石！');
          tacEvt(inc, B, 'danger', '二次崩塌', 1, [tg[0].f, tg[0].c]);
          for (const q of B.sq)
            if (tacIn(q) && !q.down && tg.some((x) => x.f === q.f && x.c === q.c)) {
              const hm = tacHelmetDmgMult(q);
              q.hp -= 0.3 * hm;
              if (q.hp < 0.3) tacDown(inc, B, q, '二次崩塌');
            }
        }
      }
    }
  }
}
// ===== 拒絕：帶電、人群 =====
function tacMajorRefuse(B, q, k, f, c, rt) {
  const sc = B.sc && B.sc.k;
  if (!sc || k === 'exit') return '';
  if (
    sc === 'rail' &&
    B.pwOn &&
    rt.some((p) => {
      const n = B.L.N[p[1]];
      return n.trk || /rcar|loco/.test(n.kind);
    })
  )
    return '拒絕：' + tacRailPw(B) + '還沒斷電，進入軌道有觸電危險；先通知斷電（側欄）';
  if (sc === 'elec' && B.pwOn && c === B.ebx && /attack|sky|trans|confine|master|hydro|guard/.test(k))
    return '拒絕：變電箱帶電，禁止射水（觸電危險）；改用滅火器，或等電力公司斷電';
  if (sc === 'crowd' && k !== 'clear') {
    const x = tacCel(B, f, c);
    if (x.crowd > 0.5) return '拒絕：' + tacNm(B, f, c) + '人潮太擠進不去，先人潮疏導';
  }
  return '';
}
// ===== 新任務：救生氣墊、繩索救援、滅火器、人潮疏導 =====
function tacMajorCan(B, q, k, f, c) {
  if (!/^(cush|rope|extg|clear)$/.test(k)) return null;
  if (q.ty === 'robot' || q.ty === 'ladder') return '此組無法執行';
  if (k === 'cush') {
    if (!B.ledgeSc) return '沒有需要救生氣墊的情況';
    if (B.cush) return '救生氣墊已架設';
    if (tacIn(q)) return '人員在室內';
    return '';
  }
  if (f === undefined || f < 0) return '請點選目標';
  const x = tacCel(B, f, c);
  if (k === 'rope') {
    if (q.ty !== 'resc' && !q.usar) return '繩索救援需要救助組或特搜的繩索器材';
    if (!x.ledge || !(x.vic > 0)) return '請點選懸在外牆的受困者';
    return '';
  }
  if (k === 'extg') {
    if (!(x.h > 0.03)) return '這裡沒有火';
    return '';
  }
  if (k === 'clear') {
    if (!(x.crowd > 0.3)) return '這裡的人群已經疏散';
    return '';
  }
  return '';
}
function tacMajorRopeOrder(inc, B, q, f, c, quiet) {
  const why = tacMajorCan(B, q, 'rope', f, c);
  if (why) {
    if (!quiet) tacNo(inc, q, why);
    return false;
  }
  const tf = Math.min(B.F - 1, f + 1);
  q.prev = null;
  q.wk = 0;
  q.task = 'rope';
  q.tf = tf;
  q.tc = c;
  q.rT = { f, c };
  q.lt = S.t;
  q.ent = tacBestEnt(B, q.side, tf, c, false);
  if (!quiet)
    radio(inc, q.cs, '收到，到' + tacFlr(B, tf) + '窗口架設繩索系統，垂降救援' + tacNm(B, f, c) + '外的受困者。');
  return true;
}
function tacMajorTask(inc, B, q, k, cl, dt) {
  if (k === 'rope') {
    const T = q.rT,
      x = T && tacCel(B, T.f, T.c);
    if (!x || !(x.vic > 0)) {
      q.task = 'idle';
      return;
    }
    q.wk += dt * (q.vcfg && q.vcfg.ropeMult ? q.vcfg.ropeMult : 1);
    if (q.wk < (q.usar ? 16 : 20)) return;
    q.wk = 0;
    x.vic--;
    if (x.pin) x.pin = Math.min(x.pin, x.vic);
    q.carry = 1;
    q.cvh = x.vh;
    q.cvc = 0;
    q.task = 'carry';
    q.tf = -1;
    q.tc = 0;
    radio(
      inc,
      q.cs,
      (q.vcfg && q.vcfg.ropeElec ? '以電動上升器＋複合三腳架完成垂降拉升' : '繩索垂降救援成功') +
        '，受困者已拉進' +
        tacFlr(B, q.f) +
        '窗內，搬運下樓。',
    );
    tacEvt(inc, B, 'victim', '繩索救援（' + tacNm(B, T.f, T.c) + '）');
    return;
  }
  if (k === 'extg') {
    if (!(cl.h > 0.03)) {
      q.task = 'idle';
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '以滅火器撲滅。');
      return;
    }
    cl.h = Math.max(0, cl.h - dt * 0.03 * (cl.k === 'ebox' ? 1.5 : cl.rfKind === 'solar' ? 1.6 : 1));
    cl.co2T = S.t + 6;
    if (rng() < dt * 0.05) tacSay(q, 'attack', B);
    return;
  }
  if (k === 'clear') {
    cl.crowd = Math.max(0, cl.crowd - dt * 0.025 * Math.min(1.3, q.n / 3) * (inc.pol === POL_ST.here ? 1.6 : 1));
    if (cl.crowd <= 0.3) {
      q.task = 'idle';
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '人潮疏導完成，可以進入搜救。');
      tacEvt(inc, B, 'milestone', '人潮疏導：' + tacNm(B, q.f, q.c));
    }
    return;
  }
}
/** 現場最好的救生氣墊（含已在作業的車）@param {any} inc @param {Squad | null} q */
function tacCushBest(inc, q) {
  let spd = (q && q.vcfg && q.vcfg.cushSpd) || 1,
    fire = q && q.vcfg && q.vcfg.cushFire ? 1 : 0;
  for (const u of onScene(inc))
    if (u.st === 'work' && u.vstats) {
      spd = Math.max(spd, u.vstats.cushSpd || 1);
      if (u.vstats.cushFire) fire = 1;
    }
  return { spd, fire };
}
function tacMajorCush(inc, B, q, dt) {
  const { spd: cSpd, fire: cFire } = tacCushBest(inc, q);
  q.wk += dt * cSpd;
  if (q.wk < 15) return;
  q.wk = 0;
  B.cush = cFire ? 2 : 1;
  q.task = 'idle';
  radio(
    inc,
    q.cs,
    (cFire ? '阻燃快充救生氣墊' : cSpd > 1.1 ? '快充救生氣墊' : '救生氣墊') +
      '架設完成（窗戶正下方），可承接約 7 層以下的墜落。',
  );
  tacEvt(inc, B, 'milestone', '救生氣墊架設');
}
// ===== 側欄：電力、救生氣墊、人群 =====
function tacMajorHTML(inc, B) {
  const sc = B.sc && B.sc.k;
  if (!sc) return '';
  let h = '';
  const rw = (a, b) => '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>';
  if (B.pwScn)
    h += rw(
      B.mach
        ? '機電力公司源（上鎖掛牌）'
        : B.rtcPow
          ? '事故電桿／高壓電（電力公司）'
          : B.wire !== undefined
            ? '掉落電線（電力公司）'
            : sc === 'elec'
              ? '變電箱電力'
              : tacRailPw(B),
      inc.pow === 2
        ? '<b style="color:var(--grn)">已斷電</b>'
        : inc.pow === 1
          ? '斷電中 ' + tacRS(inc.powT) + ''
          : '<b style="color:var(--red)">帶電</b> <button data-tpow="1">通知斷電</button>',
    );
  if (B.ledgeSc)
    h += rw('救生氣墊', B.cush ? '<b style="color:var(--grn)">已架設</b>' : '<b style="color:var(--amb)">未架設</b>');
  if (sc === 'crowd') {
    const m = Math.max(0, ...B.cells.map((x) => x.crowd || 0));
    h += rw(
      '人群密度',
      m > 0.5 ? '<b style="color:var(--red)">' + Math.round(m * 100) + '%（進不去）</b>' : Math.round(m * 100) + '%',
    );
  }
  return h ? '<div class="hd mt">現場狀況</div><div class="twater">' + h + '</div>' : '';
}
function tacPowReq(inc, B, quiet) {
  if (inc.pow) return;
  inc.pow = 1;
  inc.powT = inc.train ? 10 : 30 + rng() * 30;
  radio(
    inc,
    '受理',
    (B.mach
      ? '通知廠方機台斷電、上鎖掛牌（LOTO）'
      : B.sc && B.sc.k === 'rail'
        ? '通知' + (B.L.var === 'mrt' ? '捷運行控中心' : '鐵路調度中心') + '斷電'
        : '通知電力公司斷電') +
      '，預估 ' +
      tacRS(inc.powT) +
      '完成。',
  );
}
// ===== 戰術 AI =====
function tacMajorAI(inc, B, free, take) {
  const sc = B.sc && B.sc.k;
  if (!sc) return;
  if (B.pwScn && !inc.pow) tacPowReq(inc, B, 1);
  if (sc === 'ledge') {
    const needCush = B.cells.some((x) => x.ledge && x.vic > 0 && x.f - B.bf <= 7);
    const soleResc =
      free.length === 1 && !B.sq.some((q) => q.ty === 'ladder') && B.cells.some((x) => x.ledge && x.vic > 0);
    if (needCush && !soleResc && !B.cush && !B.sq.some((q) => q.task === 'cush')) {
      const r = free.find((q) => !tacIn(q) && q.ty !== 'ladder' && q.ty !== 'robot');
      if (r && tacOrder(inc, r, 'cush', -1, 0, 1)) {
        take(r);
        radio(inc, r.cs, '於窗下架設救生氣墊。');
      }
    }
    for (const x of B.cells) {
      if (
        !x.ledge ||
        !(x.vic > 0) ||
        B.sq.some(
          (q) => q.task === 'rope' || (q.ty === 'ladder' && q.lf === x.f && q.lc === x.c && q.task === 'ladder'),
        )
      )
        continue;
      const l = free.find((q) => q.ty === 'ladder' && !tacCan(B, q, 'ladder', x.f, x.c));
      if (l && tacOrder(inc, l, 'ladder', x.f, x.c, 1)) {
        take(l);
        continue;
      }
      if (x.ledge === 2) {
        const r = free.find((q) => (q.ty === 'resc' || q.usar) && q.air > 0.6);
        if (r && tacMajorRopeOrder(inc, B, r, x.f, x.c, 1)) take(r);
      }
    }
  }
  if (sc === 'crowd') {
    const cs = B.cells.filter(
      (x) => x.crowd > 0.5 && !B.sq.some((q) => q.task === 'clear' && q.tf === x.f && q.tc === x.c),
    );
    for (const x of cs) {
      const r = free.find((q) => q.ty !== 'ladder' && q.ty !== 'robot' && !q.line);
      if (r && tacOrder(inc, r, 'clear', x.f, x.c, 1)) {
        take(r);
        radio(inc, r.cs, '前往' + tacNm(B, x.f, x.c) + '疏導人潮。');
      }
    }
    if (tacTriWant(inc, B)) tacStnOpen(inc, B, 'triage', 1);
  }
  if (sc === 'elec' && B.pwOn && B.ebx !== undefined) {
    const x = tacCel(B, 0, B.ebx);
    if (x.h > 0.03 && !B.sq.some((q) => q.task === 'extg')) {
      const r = free.find((q) => q.ty !== 'ladder' && q.ty !== 'robot');
      if (r && tacOrder(inc, r, 'extg', 0, B.ebx, 1)) {
        take(r);
        radio(inc, r.cs, '以 CO₂ 滅火器壓制變電箱火勢（斷電前禁止射水）。');
      }
    }
  }
}
// ===== 現場民眾 =====
function tacMajorCiv(inc, B, k) {
  const sc = B.sc && B.sc.k;
  if (!/^(rail|sink|ledge|air|elec|crowd)$/.test(sc || '')) return undefined;
  const rWho =
    B.L.var === 'derail' || (B.T && B.T.subchem)
      ? '車廂裡還有人出不來，有人被卡住！'
      : B.T && B.T.lrt
        ? '輕軌跟機車在路口撞上，騎士卡在車底！車廂乘客都安全下車了。'
        : B.L.var === 'cross'
          ? '平交道上有汽車被列車撞到，車裡的人出不來！列車乘客沒事。'
          : B.L.var === 'line'
            ? '軌道旁邊有人被列車擦撞倒在地上！列車乘客沒事。'
            : '有人從月台掉進軌道被列車撞到了！車廂裡的乘客站務員都已經疏散到月台。';
  const C = {
    rail: {
      who: rWho,
      fire: '沒有起火。',
      gas: '沒有聞到怪味。',
      lock: B.L.var === 'derail' ? '車門變形打不開。' : '月台與軌道目前封鎖中。',
      layout: '列車停在軌道上，' + (B.L.var === 'mrt' ? '月台在旁邊。' : '旁邊是平交道。'),
    },
    sink: {
      who: '有' + (B.L.var === 'slide' ? '車子跟房子被土埋了！' : '車子掉進坑裡了！'),
      fire: '沒有起火。',
      gas: '好像有水管破掉在噴水。',
      lock: '—',
      layout: '洞的邊緣還一直在掉。',
    },
    ledge: {
      who: B.kid ? '是我鄰居的小孩，大人好像不在家！' : '是洗窗戶的工人，吊籠卡住了！',
      fire: '沒有起火。',
      gas: '沒有。',
      lock: B.kid ? '門鎖著，我們進不去！' : '大樓管理員有鑰匙。',
      layout: '在 ' + tacFlr(B, B.of) + ' 外面，靠馬路這邊。',
    },
    air: {
      who: '機艙裡還有人沒出來！',
      fire: B.cells.some((x) => x.h > 0.05) ? '機翼在燒！' : '沒有起火，但一直在漏油。',
      gas: '很濃的燃油味。',
      lock: '有幾個逃生門打不開。',
      layout: '大家都從滑梯下來跑到草坪。',
    },
    elec: {
      who: '旁邊沒有人受傷。',
      fire: '變電箱一直冒火花，還有爆炸聲！',
      gas: '有燒焦味。',
      lock: '—',
      layout: '變電箱就在路邊，旁邊停滿車。',
    },
    crowd: {
      who: '下面還壓著好幾個人！',
      fire: '沒有起火。',
      gas: '沒有。',
      lock: '—',
      layout: '人都擠在舞台前面，出口那邊比較空。',
    },
  };
  return (C[sc] || {})[k];
}
// 軌道電源名稱：輕軌（港都環狀輕軌為車載超級電容）、捷運第三軌、國鐵電車線
const tacRailPw = (B) =>
  B.T && B.T.lrt ? '輕軌車輛電源' : B.L.var === 'mrt' && !(B.T && B.T.tra) ? '第三軌' : '電車線';
const tacMajorDone = (B) =>
  ({
    rail: '受困者都已救出、傷患後送完畢',
    sink: '受困者都已救出',
    ledge: '受困者已救下',
    air: '火勢撲滅、乘客都已救出後送',
    elec: '變電箱火勢撲滅',
    crowd: '傷患都已救出、後送完畢',
  })[B.sc && B.sc.k] || '';
// ===== 繪製 =====
function tacMajorDraw(g, G, B, n, x, r, k, dark) {
  const t = G.t;
  if (n.trk) {
    g.strokeStyle = '#8a857a';
    g.lineWidth = 2;
    for (const yy of [0.35, 0.65]) {
      g.beginPath();
      g.moveTo(r[0], r[1] + r[3] * yy);
      g.lineTo(r[0] + r[2], r[1] + r[3] * yy);
      g.stroke();
    }
    g.strokeStyle = 'rgba(138,133,122,.5)';
    g.lineWidth = 2;
    for (let xx = r[0] + 4; xx < r[0] + r[2]; xx += 9) {
      g.beginPath();
      g.moveTo(xx, r[1] + r[3] * 0.28);
      g.lineTo(xx, r[1] + r[3] * 0.72);
      g.stroke();
    }
    if (B.pwOn) {
      g.strokeStyle = 'rgba(233,193,59,.55)';
      g.setLineDash([3, 5]);
      g.beginPath();
      g.moveTo(r[0], r[1] + r[3] * 0.15);
      g.lineTo(r[0] + r[2], r[1] + r[3] * 0.15);
      g.stroke();
      g.setLineDash([]);
    }
  }
  if (n.plat) {
    g.fillStyle = 'rgba(233,193,59,.7)';
    g.fillRect(r[0], r[1] + 2, r[2], 3);
  }
  if (k === 'rcar' || k === 'loco') {
    tacTrainDraw(g, B, n, r, k, dark);
    return true;
  }
  if (k === 'sink') {
    g.fillStyle = '#0d0b09';
    g.beginPath();
    g.ellipse(r[0] + r[2] / 2, r[1] + r[3] / 2, r[2] * 0.45, r[3] * 0.42, 0, 0, TAU);
    g.fill();
    g.strokeStyle = '#5a4a3a';
    g.lineWidth = 2;
    g.stroke();
    if (x.vic > 0) tacCarDraw(g, r[0] + r[2] * 0.3, r[1] + r[3] * 0.35, r[2] * 0.4, r[3] * 0.3, '#6a7a8a', false, dark);
    return true;
  }
  if (k === 'edge') {
    g.strokeStyle = 'rgba(160,130,90,.7)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(r[0] + r[2] * (0.1 + 0.2 * i), r[1] + 4);
      g.lineTo(r[0] + r[2] * (0.2 + 0.18 * i), r[1] + r[3] * 0.5);
      g.lineTo(r[0] + r[2] * (0.12 + 0.2 * i), r[1] + r[3] - 4);
      g.stroke();
    }
    return true;
  }
  if (k === 'slope') {
    g.fillStyle = '#4a3a2a';
    g.fillRect(r[0], r[1], r[2], r[3]);
    for (let i = 0; i < 12; i++) {
      const a = ((n.c * 17 + i * 31) % 97) / 97,
        b = ((n.c * 7 + i * 13) % 89) / 89;
      g.fillStyle = i % 2 ? '#6a5a48' : '#5a4a38';
      g.beginPath();
      g.arc(r[0] + r[2] * a, r[1] + r[3] * b, t * 0.05 + (i % 3) * 2, 0, TAU);
      g.fill();
    }
    return true;
  }
  if (k === 'nose' || k === 'fuse' || k === 'tail') {
    g.fillStyle = dark ? '#1a1816' : '#d8dce2';
    const rr =
      k === 'nose'
        ? [r[0] + r[2] * 0.2, r[1] + r[3] * 0.2, r[2] * 0.8, r[3] * 0.6]
        : [r[0], r[1] + r[3] * 0.2, r[2], r[3] * 0.6];
    g.fillRect(rr[0], rr[1], rr[2], rr[3]);
    if (k !== 'tail') {
      g.fillStyle = 'rgba(60,90,130,.7)';
      for (let xx = rr[0] + 6; xx < rr[0] + rr[2] - 4; xx += 8) g.fillRect(xx, rr[1] + 3, 4, 4);
    }
    if (k === 'tail') {
      g.fillStyle = dark ? '#1a1816' : '#c8332c';
      g.fillRect(r[0] + r[2] * 0.5, r[1], r[2] * 0.3, r[3]);
    }
    return true;
  }
  if (k === 'wing') {
    g.fillStyle = dark ? '#1a1816' : '#b8bcc4';
    g.beginPath();
    g.moveTo(r[0], r[1] + r[3] * 0.8);
    g.lineTo(r[0] + r[2], r[1] + r[3] * 0.35);
    g.lineTo(r[0] + r[2], r[1] + r[3] * 0.6);
    g.lineTo(r[0], r[1] + r[3]);
    g.closePath();
    g.fill();
    return true;
  }
  if (k === 'crowd' || k === 'venue' || k === 'gate') {
    if (k === 'gate') {
      g.fillStyle = '#3a3833';
      g.fillRect(r[0], r[1], 3, r[3]);
      g.fillRect(r[0] + r[2] - 3, r[1], 3, r[3]);
    }
    const d = x.crowd || 0,
      nn = Math.round(6 + d * 40);
    for (let i = 0; i < nn; i++) {
      const a = ((n.c * 31 + i * 17) % 101) / 101,
        b = ((n.c * 13 + i * 29) % 97) / 97;
      g.fillStyle = ['#c8b48a', '#8aa0c8', '#c88a8a', '#9ac88a'][i % 4];
      g.beginPath();
      g.arc(r[0] + r[2] * (0.05 + 0.9 * a), r[1] + r[3] * (0.08 + 0.84 * b), 2.2, 0, TAU);
      g.fill();
    }
    if (d > 0.3) {
      g.fillStyle = d > 0.5 ? 'rgba(226,86,79,.9)' : 'rgba(233,161,59,.9)';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText('人群 ' + Math.round(d * 100) + '%', r[0] + r[2] / 2, r[1] + 14);
    }
    return true;
  }
  if (k === 'stage') {
    g.fillStyle = dark ? '#1a1816' : '#3a2a4a';
    g.fillRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    g.fillStyle = 'rgba(233,193,59,.6)';
    for (let i = 0; i < 4; i++) g.fillRect(r[0] + r[2] * (0.15 + i * 0.2), r[1] + 6, 4, 4);
    return true;
  }
  if (k === 'ebox') {
    g.fillStyle = dark ? '#1a1816' : '#6a6e74';
    g.fillRect(r[0] + r[2] * 0.3, r[1] + r[3] * 0.25, r[2] * 0.4, r[3] * 0.5);
    g.fillStyle = B.pwOn ? '#e9c13b' : '#5a5e64';
    g.font = '700 ' + Math.round(t * 0.2) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('⚡', r[0] + r[2] / 2, r[1] + r[3] / 2);
    return true;
  }
  return false;
}
// 繪製：懸在窗外（外牆吊籠、陽台欄杆外）的受困者
function tacMajorLedgeDraw(g, G, B, vf, T) {
  if (!B.ledgeSc || vf >= B.F) return;
  for (const n of B.L.N) {
    const x = tacCel(B, vf, n.c);
    if (!x.ledge || !n.wins || !n.wins.length) continue;
    const sd =
        n.wins.find((w) => B.sd[w] && B.sd[w].road && B.sd[w].big) ||
        n.wins.find((w) => B.sd[w] && B.sd[w].road) ||
        n.wins[0],
      w = tacWinPt(G, n.c, sd),
      dv = TAC_SDV[sd],
      px = w[0] + dv[0] * 14,
      py = w[1] + dv[1] * 14,
      sw = Math.sin(T * 3) * 2;
    tacCushUnder(g, B, w[0] + dv[0] * 26, w[1] + dv[1] * 26, dv[0] ? Math.PI / 2 : 0, T);
    if (!(x.vic > 0)) continue;
    if (x.ledge === 2) {
      g.strokeStyle = '#9a958a';
      g.lineWidth = 1.5;
      g.strokeRect(px - 9 + dv[1] * 4, py - 6 + dv[0] * 4, 18, 12);
    }
    tacVicDraw(g, px + sw * dv[1], py + sw * dv[0], tacPR(G.t), Math.atan2(-dv[1], -dv[0]), {
      pose: 'stand',
      wave: 1,
      coat: '#ff8a6a',
      seed: n.c + 7,
      T,
    });
    g.fillStyle = '#ff8a6a';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(x.ledge === 2 ? '外牆受困' : '陽台外', px + dv[0] * 26, py + dv[1] * 18 + (dv[1] ? 0 : -12));
  }
}
// 俯視火車：車頂（集電弓、冷氣機、車頂走道）、兩側色帶、車廂間連結通道；車頭在列車外側那端（斜削的車鼻與擋風玻璃）；
// 捷運沒有機車頭，第一節是同色系的駕駛車廂；出軌車廂歪斜
function tacTrainDraw(g, B, n, r, k, dark) {
  const VS = TAC.vs || 8,
    mates = B.L.N.filter((m) => m.vid && m.vid === n.vid && !!m.drl === !!n.drl).sort((a, b) => a.gx - b.gx),
    i = mates.indexOf(n),
    first = i === 0,
    last = i === mates.length - 1;
  const mrt = B.L.var === 'mrt',
    cab = k === 'loco' && (first || last),
    nL = cab && first,
    nR = cab && last && !first;
  const wid = Math.min(r[3] * 0.62, 3.2 * VS),
    x0 = r[0] + (first ? 4 : 1),
    len = r[2] - (first ? 4 : 1) - (last ? 4 : 1),
    y0 = r[1] + (r[3] - wid) / 2,
    nose = len * 0.16;
  g.save();
  if (n.drl) {
    g.translate(r[0] + r[2] / 2, r[1] + r[3] / 2);
    g.rotate(-0.22);
    g.translate(-(r[0] + r[2] / 2), -(r[1] + r[3] / 2));
  }
  const shape = () => {
    g.beginPath();
    g.moveTo(x0 + (nL ? nose : 0), y0);
    g.lineTo(x0 + len - (nR ? nose : 0), y0);
    if (nR) {
      g.lineTo(x0 + len, y0 + wid * 0.28);
      g.lineTo(x0 + len, y0 + wid * 0.72);
    }
    g.lineTo(x0 + len - (nR ? nose : 0), y0 + wid);
    g.lineTo(x0 + (nL ? nose : 0), y0 + wid);
    if (nL) {
      g.lineTo(x0, y0 + wid * 0.72);
      g.lineTo(x0, y0 + wid * 0.28);
    }
    g.closePath();
  };
  g.save();
  g.translate(2, 2);
  shape();
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fill();
  g.restore();
  shape();
  g.fillStyle = dark ? '#1e1c19' : k === 'loco' && !mrt ? '#c8732c' : mrt ? '#b8c0c8' : '#a8adb4';
  g.fill();
  if (dark) {
    g.restore();
    return;
  }
  // 兩側色帶（國鐵電聯車藍色、捷運綠色、機車頭白色）
  const sx = x0 + (nL ? nose : 0),
    sl = len - (nL || nR ? nose : 0),
    sw = Math.max(1.5, wid * 0.09);
  g.fillStyle = k === 'loco' && !mrt ? '#f0ece4' : mrt ? '#3a9a6a' : '#2f5fb0';
  g.fillRect(sx, y0, sl, sw);
  g.fillRect(sx, y0 + wid - sw, sl, sw);
  // 車頂中央走道與分段線
  g.strokeStyle = 'rgba(40,40,44,.35)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x0 + 6, y0 + wid / 2);
  g.lineTo(x0 + len - 6, y0 + wid / 2);
  g.stroke();
  for (let s = 1; s < 4; s++) {
    g.beginPath();
    g.moveTo(x0 + (len * s) / 4, y0 + wid * 0.15);
    g.lineTo(x0 + (len * s) / 4, y0 + wid * 0.85);
    g.stroke();
  }
  // 冷氣機（車廂兩具；捷運駕駛車廂也有）
  if (k === 'rcar' || mrt) {
    g.fillStyle = '#d8dce2';
    for (const u of [0.3, 0.7]) g.fillRect(x0 + len * u - len * 0.08, y0 + wid * 0.28, len * 0.16, wid * 0.44);
  }
  // 擋風玻璃
  g.fillStyle = 'rgba(30,40,55,.85)';
  if (nL) g.fillRect(x0 + len * 0.08, y0 + wid * 0.22, len * 0.07, wid * 0.56);
  if (nR) g.fillRect(x0 + len * 0.85, y0 + wid * 0.22, len * 0.07, wid * 0.56);
  // 集電弓（國鐵機車頭與第二節；捷運走第三軌沒有）
  if (!mrt && (k === 'loco' || i === 1 || i === mates.length - 2)) {
    const px = x0 + len * (nL ? 0.6 : nR ? 0.4 : 0.5),
      py = y0 + wid / 2,
      pw = wid * 0.34;
    g.strokeStyle = B.pwOn ? '#e9c13b' : '#4a4a4a';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(px - pw, py);
    g.lineTo(px, py - pw * 0.8);
    g.lineTo(px + pw, py);
    g.lineTo(px, py + pw * 0.8);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.moveTo(px - pw * 1.2, py);
    g.lineTo(px + pw * 1.2, py);
    g.stroke();
  }
  // 連結通道
  g.fillStyle = '#3a3a3e';
  if (!last) g.fillRect(x0 + len - 1, y0 + wid * 0.3, 3, wid * 0.4);
  if (!first) g.fillRect(x0 - 2, y0 + wid * 0.3, 3, wid * 0.4);
  g.restore();
}

registerTacScenario({
  id: 'major',
  priority: 40,
  lay: tacMajorLay,
  init: tacMajorInit,
  step: tacMajorStep,
  can: tacMajorCan,
  refuse: tacMajorRefuse,
  preOrder: (inc, B, q, k, f, c, quiet) => (k === 'rope' ? tacMajorRopeOrder(inc, B, q, f, c, quiet) : null),
  outTask: (inc, B, q, k, dt) => {
    if (k === 'cush') {
      tacMajorCush(inc, B, q, dt);
      return true;
    }
    return false;
  },
  task: (inc, B, q, k, cl, dt) => {
    if (k === 'rope' || k === 'extg' || k === 'clear') {
      tacMajorTask(inc, B, q, k, cl, dt);
      return true;
    }
    return false;
  },
  ai: tacMajorAI,
  civ: tacMajorCiv,
  done: tacMajorDone,
  structHTML: tacMajorHTML,
  draw: tacMajorDraw,
  overlay: tacMajorLedgeDraw,
});
