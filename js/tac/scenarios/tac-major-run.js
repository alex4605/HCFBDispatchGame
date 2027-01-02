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
    if (B.pwOn && x.fu > 0 && !((x.co2T || 0) > S.t)) x.h = Math.max(x.h, 0.3);
  }
  if (sc === 'sink' && B.L.var === 'slide') {
    B.slT = (B.slT || 0) - dt;
    if (B.slT <= 0) {
      B.slT = 1;
      if (rng() < 0.0012) {
        const tg = B.cells.filter((x) => x.rub && !x.shore);
        if (tg.length) {
          B.slA = S.t; // 畫面：一波土石衝下來（tacRsSlFall）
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
    return '拒絕：' + tacRailPw(B) + '還沒斷電，進入軌道有觸電危險；先通知斷電（在「概況」）';
  if (sc === 'elec' && B.pwOn && c === B.ebx && /attack|sky|trans|confine|master|hydro|guard/.test(k))
    return '拒絕：變電箱帶電，禁止射水（觸電危險）；改用滅火器，或等電力公司斷電';
  if (sc === 'crowd' && k !== 'clear') {
    const x = tacCel(B, f, c);
    if ((x.crowd || 0) > 0.5) return '拒絕：' + tacNm(B, f, c) + '人潮太擠進不去，先人潮疏導';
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
    if (!((x.crowd || 0) > 0.3)) return '這裡的人群已經疏散';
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
    q.pk = tacVicTake(x, 1, 1);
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
    const w = tacTeamF(inc, B, q, 'extg', tacTeamKey('extg', q.f, q.c), 1, dt);
    cl.h = Math.max(0, cl.h - dt * 0.03 * w * (cl.k === 'ebox' ? 1.5 : cl.rfKind === 'solar' ? 1.6 : 1));
    cl.co2T = S.t + 6;
    if (rng() < dt * 0.05) tacSay(q, 'attack', B);
    return;
  }
  if (k === 'clear') {
    const r = Math.min(1.3, q.n / 3),
      w = tacTeamF(inc, B, q, 'clear', tacTeamKey('clear', q.f, q.c), r, dt);
    cl.crowd = Math.max(0, cl.crowd - dt * 0.025 * r * w * (inc.pol === POL_ST.here ? 1.6 : 1));
    if (cl.crowd <= 0.3) {
      q.task = 'idle';
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '人潮疏導完成，可以進入搜救。');
      tacEvt(inc, B, 'milestone', '人潮疏導：' + tacNm(B, q.f, q.c));
    }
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
  if (!B.cush && !tacTeamWk(inc, B, q, 'cush', 'cush', dt * cSpd, 15, dt)) return;
  if (B.cush) {
    q.task = 'idle';
    q.wk = 0;
    return;
  }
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
        ? '機台電源（上鎖掛牌）'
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
// ===== 戰術 AI =====
function tacMajorAI(inc, B, free, take) {
  const sc = B.sc && B.sc.k;
  if (!sc) return;
  if (B.pwScn) powCall(inc, '現場請求斷電，');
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
        // 會繩索救援的只有編成 RIT 的那一組時，解除待命先去救人（現場沒有火，人懸在牆外會墜落）
        const r =
          free.find((q) => (q.ty === 'resc' || q.usar) && q.air > 0.6) ||
          B.sq.find((q) => (q.ty === 'resc' || q.usar) && q.task === 'rit' && !q.pc && !q.down);
        const rit = r && r.task === 'rit';
        if (r && tacMajorRopeOrder(inc, B, r, x.f, x.c, 1)) {
          take(r);
          if (rit) radio(inc, r.cs, '解除 RIT 待命，改執行繩索救援。');
        }
      }
    }
  }
  if (sc === 'crowd') {
    const cs = B.cells.filter(
      (x) => (x.crowd || 0) > 0.5 && !B.sq.some((q) => q.task === 'clear' && q.tf === x.f && q.tc === x.c),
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
