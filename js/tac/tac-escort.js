// 可行動民眾的徒步引導、智慧撤退與關門待救（由 tac-lad-civ.js 拆出）
'use strict';
// ===== 3. 可行動民眾徒步引導（共生面罩）與智慧撤退 =====
// 可行動民眾無法通過的高溫區（無消防衣防護：火勢／熱煙層／閃燃）
function tacEscortHot(B, x) {
  if (!x) return false;
  return x.h >= 0.16 || (x.gh || 0) >= 0.26 || !!x.fl || tacHx(B, x) >= 0.18;
}
// 需要配戴共生面罩才能通過的濃煙／缺氧／低毒氣空間
function tacEscortSmoky(x) {
  if (!x) return false;
  return x.s >= 0.12 || x.o2 < 19.5 || (x.cz || 0) > 0.03;
}
// 小組是否配備 SCBA 可提供民眾共生面罩（一般義消、自衛消防編組、C 級濾毒與機器人無 SCBA）
function tacCanBuddyMask(q) {
  return !!(
    q &&
    q.ty !== 'robot' &&
    q.ty !== 'ladder' &&
    q.ty !== 'boat' &&
    q.sk !== 'vol' &&
    !q.sdb &&
    !q.tcert &&
    (q.ppe || 'F') !== 'C'
  );
}
// 房間內受困者是否具備自行行走能力（非臥床、非長背板／受夾、非高熱／瓦礫／化災污染、意識體力尚可）
function tacVicAmbulatory(x) {
  if (!x || x.vic <= 0) return false;
  if ((x.bedv || 0) > 0 || (x.lbv || 0) > 0 || (x.pin || 0) > 0 || x.rub) return false;
  if (x.h >= 0.25 || (x.vcz || 0) > 0.1 || (x.hz || 0) > 0) return false;
  return (x.vh === undefined ? 1 : x.vh) >= 0.55;
}
// 徒步引導可行動民眾撤離路徑（Dijkstra）：
// - 嚴格禁入高溫區（tacEscortHot）
// - 強烈傾向走無煙空間（濃煙區高懲罰，避免開啟共生面罩大幅耗氣）
// - 若全無無煙路線，具 SCBA 之小組可配戴共生面罩通過冷煙區
// - 自動納入已建立之固定雙節梯／雲梯出入口
function tacEscortExitPath(B, q) {
  if (!q || q.ty === 'robot' || q.f < 0) return [];
  const canBM = tacCanBuddyMask(q),
    ppeLim = tacPPEx(q, 'move');
  const key = (f, c) => (f < 0 ? -1 : f * B.W + c),
    start = key(q.f, q.c);
  const dist = new Map([[start, 0]]),
    prev = new Map([[start, null]]);
  const pq = [[0, q.f, q.c]];
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [d, f, c] = pq.shift(),
      k = key(f, c);
    if (d > (dist.get(k) ?? 1e9)) continue;
    if (f < 0) break;
    const nbs = tacAdj(B, f, c, q);
    for (const [nf, nc] of nbs) {
      let w = 1.5;
      if (nf >= 0) {
        const y = tacCel(B, nf, nc);
        // 嚴格禁止帶可行動民眾進入高溫區
        if (tacEscortHot(B, y)) continue;
        const smoky = tacEscortSmoky(y);
        // 無 SCBA 無法提供共生面罩：避免深入濃煙區
        if (!canBM && y.s > 0.25) continue;
        if (nf !== f) w += 1.2;
        // 有煙空間給予高權重懲罰，使隊員優先繞行無煙樓梯／走廊或架梯出入口
        if (smoky) w += 16 + y.s * 40;
        else w += y.s * 12;
        w += y.h * 35 + (y.gh || 0) * 24;
        if (B.chem) {
          const exHz = Math.max(0, (y.hz || 0) - ppeLim);
          if ((y.hz || 0) >= 2) continue;
          w += exHz * 90;
        }
      } else {
        const isDoor = f <= B.bf && B.ents.some((e) => e.c === c && tacEF(B, e) === f && !(e.shop && e.lock));
        w += isDoor ? 0 : 0.8;
      }
      const nk = key(nf, nc),
        nd = d + w;
      if (nd < (dist.get(nk) ?? 1e9)) {
        dist.set(nk, nd);
        prev.set(nk, [f, c]);
        pq.push([nd, nf, nc]);
      }
    }
  }
  if (!prev.has(-1)) return [];
  const out = [];
  let cur = [-1, 0];
  while (key(cur[0], cur[1]) !== start) {
    out.push(cur);
    cur = prev.get(key(cur[0], cur[1]));
    if (!cur) return [];
  }
  out.reverse();
  return out;
}
function tacNeedCleanRetreat(B, q) {
  if (!q || q.ty === 'robot' || q.f < 0) return false;
  const cl = tacCel(B, q.f, q.c);
  const ppeLim = tacPPEx(q, 'move');
  const stdPath = tacPath(B, q.f, q.c, -1, 0, true); // 純地面入口標準撤退線
  // 情境 A：化災情境且化防服能力不足（所在處或撤退路徑有超標毒化區）
  const chemUnder = !!(
    B.chem &&
    ((cl && (cl.hz || 0) > ppeLim) || stdPath.some((p) => p[0] >= 0 && (tacCel(B, p[0], p[1]).hz || 0) > ppeLim))
  );
  // 情境 B：無 SCBA（一般義消、資通／鳳凰義消、自衛消防編組、未配戴面罩或 C 級濾毒）且標準路徑需經過濃煙／高熱區
  const noScba =
    q.sk === 'vol' || q.sk === 'vol_log' || q.sk === 'vol_ems' || q.sdb || q.tcert || !q.mk || q.ppe === 'C';
  const smokeOnPath =
    noScba &&
    stdPath.some((p) => {
      if (p[0] < 0) return false;
      const y = tacCel(B, p[0], p[1]);
      return y.s > 0.25 || y.h > 0.08 || (y.gh || 0) > 0.18;
    });
  return chemUnder || smokeOnPath;
}
function tacCleanExitPath(B, q) {
  // Dijkstra 尋找對本組最安全乾淨的脫困路徑（含已開通之架梯立體出口，嚴格排除機器人）
  const noLad = q.ty === 'robot',
    ppeLim = tacPPEx(q, 'move');
  const key = (f, c) => (f < 0 ? -1 : f * B.W + c),
    start = key(q.f, q.c);
  const dist = new Map([[start, 0]]),
    prev = new Map([[start, null]]);
  const pq = [[0, q.f, q.c]];
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [d, f, c] = pq.shift(),
      k = key(f, c);
    if (d > (dist.get(k) ?? 1e9)) continue;
    if (f < 0) break;
    const nbs = tacAdj(B, f, c, noLad ? { ty: 'robot' } : q);
    for (const [nf, nc] of nbs) {
      let w = 1.5;
      if (nf >= 0) {
        const y = tacCel(B, nf, nc);
        const exHz = Math.max(0, (y.hz || 0) - ppeLim);
        w += y.s * 18 + y.h * 50 + (y.gh || 0) * 28 + exHz * 90;
        if (nf !== f) w += 1.2;
      } else {
        // 若此格有架梯出口，給輕微額外成本 0.6（若標準出口無煙則優先門，若標準出口有煙／化災則果斷走梯！）
        const isDoor = f <= B.bf && B.ents.some((e) => e.c === c && tacEF(B, e) === f && !(e.shop && e.lock));
        w += isDoor ? 0 : 0.6;
      }
      const nk = key(nf, nc),
        nd = d + w;
      if (nd < (dist.get(nk) ?? 1e9)) {
        dist.set(nk, nd);
        prev.set(nk, [f, c]);
        pq.push([nd, nf, nc]);
      }
    }
  }
  if (!prev.has(-1)) return [];
  const out = [];
  let cur = [-1, 0];
  while (key(cur[0], cur[1]) !== start) {
    out.push(cur);
    cur = prev.get(key(cur[0], cur[1]));
    if (!cur) return [];
  }
  out.reverse();
  return out;
}
function tacRetreatNext(B, q) {
  const isRet = q.f >= 0 && q.tf < 0 && (q.task === 'exit' || q.task === 'carry' || q.carryGas);
  if (!isRet) return undefined;
  const incObj = S.inc.find((i) => i.tac === B) || {};
  // 優先處理：徒步引導可行動民眾撤離（優先無煙路線、可配共生面罩過冷煙、嚴格禁入高溫區）
  if (q.escort && q.carry > 0) {
    const ep = tacEscortExitPath(B, q);
    if (ep.length) {
      q.escWait = 0;
      if (!q._escSay) {
        const std = tacPath(B, q.f, q.c, -1, 0, q);
        const stdDirty = std.some(
          (p) => p[0] >= 0 && (tacEscortSmoky(tacCel(B, p[0], p[1])) || tacEscortHot(B, tacCel(B, p[0], p[1]))),
        );
        const epDirty = ep.some((p) => p[0] >= 0 && tacEscortSmoky(tacCel(B, p[0], p[1])));
        const lastIn = ep.length >= 2 ? ep[ep.length - 2] : [q.f, q.c];
        const viaLad =
          tacLadderOpenAt(B, lastIn[0], lastIn[1]).length > 0 &&
          !(lastIn[0] <= B.bf && B.ents.some((e) => e.c === lastIn[1] && tacEF(B, e) === lastIn[0]));
        if (stdDirty && !epDirty) {
          q._escSay = 1;
          radio(
            incObj,
            q.cs,
            '引導可行動民眾避開濃煙／高溫，改走無煙路線' + (viaLad ? '由固定架梯窗口撤出！' : '下樓撤出！'),
          );
        } else if (epDirty && tacCanBuddyMask(q)) {
          q._escSay = 1;
          radio(incObj, q.cs, '撤出路徑有濃煙但溫度可控，將以共生面罩引導民眾通過（氣瓶消耗加快）！');
        }
      }
      return ep[0];
    }
    // 所有撤退路徑皆被高溫阻隔（或無 SCBA 被濃煙阻隔）：原地避熱待援，若本室變熱則先退入較安全鄰室
    q.escWait = 1;
    const cl = tacCel(B, q.f, q.c);
    if (!(q._escHotW > S.t)) {
      q._escHotW = S.t + 45;
      radio(
        incObj,
        q.cs,
        '撤離路線皆為高溫區，民眾無法通過！在' +
          tacNm(B, q.f, q.c) +
          '帶民眾原地避難待援，請儘速射水降溫或架設雙節梯／雲梯建立出口！',
      );
    }
    if (cl && tacEscortHot(B, cl)) {
      const safeNb = tacAdj(B, q.f, q.c, q)
        .filter((p) => p[0] >= 0 && !tacEscortHot(B, tacCel(B, p[0], p[1])))
        .sort((a, b) => {
          const ya = tacCel(B, a[0], a[1]),
            yb = tacCel(B, b[0], b[1]);
          return ya.h * 4 + ya.s - (yb.h * 4 + yb.s);
        })[0];
      if (safeNb) return safeNb;
    }
    return null;
  }
  if (tacNeedCleanRetreat(B, q)) {
    const cp = tacCleanExitPath(B, q);
    if (cp.length) {
      if (!q._clnSay) {
        q._clnSay = 1;
        const why =
          B.chem && (tacCel(B, q.f, q.c).hz || 0) > tacPPEx(q, 'move') ? '化防等級不足' : '無呼吸器避開濃煙區';
        const lastIn = cp.length >= 2 ? cp[cp.length - 2] : [q.f, q.c];
        const viaLad =
          tacLadderOpenAt(B, lastIn[0], lastIn[1]).length > 0 &&
          !(lastIn[0] <= B.bf && B.ents.some((e) => e.c === lastIn[1] && tacEF(B, e) === lastIn[0]));
        radio(incObj, q.cs, why + '，改採乾淨安全路線' + (viaLad ? '由架梯窗口脫困！' : '撤出！'));
      }
      return cp[0];
    }
  }
  // 一般情況：帶水線撤退時優先沿原入室水帶軌跡撤出（沿水帶撤退）
  if (q.line && q.hoseTrail && q.hoseTrail.length > 1) {
    const idx = q.hoseTrail.findIndex((p) => p[0] === q.f && p[1] === q.c);
    if (idx > 0) {
      const prevNode = q.hoseTrail[idx - 1];
      if (tacAdj(B, q.f, q.c, q).some((m) => m[0] === prevNode[0] && m[1] === prevNode[1])) return prevNode;
    }
    if (idx === 0 && q.inEnt && q.f === tacEF(B, q.inEnt) && q.c === q.inEnt.c) {
      const entOK = q.inEnt.isLad
        ? tacLadderOpenAt(B, q.f, q.c).some((l) => l.side === q.inEnt.side)
        : !(q.inEnt.shop && q.inEnt.lock);
      if (entOK) return [-1, 0];
    }
  }
  return undefined;
}
// ===== 4. 未起火樓層可自行移動民眾（關門待救＋相對安全區＋迷霧顯示） =====
function tacMobCivInit(inc, B) {
  B.civs = [];
  if (inc.train || B.out || B.hoax || tacNoFire(B) || B.F - B.bf < 2) return;
  const rooms = B.L.N.filter((n) => n.ty === 'room' && !n.court).map((n) => n.c);
  if (!rooms.length) return;
  // 篩選未起火之地上樓層（優先起火層以上，若起火在頂樓則選其下方樓層）
  const nonFire = [];
  for (let f = B.bf; f < B.F; f++) if (f !== B.of) nonFire.push(f);
  if (!nonFire.length) return;
  const hi = nonFire.filter((f) => f > B.of),
    poolF = hi.length ? hi : nonFire;
  const cnt = Math.min(3, Math.max(1, Math.floor((B.F - B.bf) / 2)));
  for (let i = 0; i < cnt; i++) {
    const f = poolF[i % poolF.length],
      c = pick(rooms);
    B.civs.push({
      id: 'mc' + (i + 1),
      f,
      c,
      state: 'alert',
      hp: 1,
      waitT: 5 + rng() * 8,
      moveT: 0,
      targetC: null,
      atWin: 0,
      winSide: null,
      revealed: 0,
      closedDoor: 0,
      announced: 0,
    });
  }
  B.vtot = (B.vtot || 0) + B.civs.length;
}
function tacPickSafeRoom(B, f, c0) {
  const rooms = B.L.N.filter((n) => n.ty === 'room' && !n.court);
  let best = null,
    bs = -999;
  for (const n of rooms) {
    const x = tacCel(B, f, n.c);
    if (!x || x.h > 0.1) continue;
    let sc = 0;
    if (n.wins && n.wins.length) sc += 30; // 優先有對外窗可呼吸與揮手求救
    sc -= x.s * 45 + x.h * 90;
    // 有可關上的完整房門加分
    const hasDoor = n.nb.some((o) => !tacOpn(B, n.c, o, f) && !tacDGone(B, tacDK(B, f, n.c, o)));
    if (hasDoor) sc += 18;
    sc -= tacGd(B, c0, n.c) * 2;
    if (sc > bs) {
      bs = sc;
      best = n.c;
    }
  }
  return best;
}
function tacMobCivStep(inc, B, dt) {
  if (!B.civs || !B.civs.length) return;
  for (const cv of B.civs) {
    if (cv.state === 'rescued' || cv.state === 'dead') continue;
    const x = tacCel(B, cv.f, cv.c);
    if (!x) continue;
    // 若有消防小組進入同一空間或已完成搜索，立刻解除迷霧顯示
    if (!cv.revealed && (x.srch >= 1 || B.sq.some((q) => tacIn(q) && q.f === cv.f && q.c === cv.c))) cv.revealed = 1;
    // 關門待救於相對安全區時，煙熱傷害大幅減輕
    const dmg = (x.h > 0.08 ? x.h * 0.045 : 0) + (x.s > 0.28 ? (x.s - 0.25) * 0.008 : 0);
    if (dmg > 0) {
      cv.hp -= dt * dmg * (cv.state === 'shelter' || cv.state === 'window' ? 0.45 : 1);
      if (cv.hp <= 0) {
        cv.hp = 0;
        cv.state = 'dead';
        cv.revealed = 1;
        B.lost++;
        S.rep -= 3;
        radio(inc, '受理', tacNm(B, cv.f, cv.c) + '一名待救民眾不治（評鑑 -3）。');
        tacEvt(inc, B, 'danger', '民眾罹難：' + tacNm(B, cv.f, cv.c));
        if (S.rep <= 0) {
          S.rep = 0;
          S.over = true;
        }
        continue;
      }
    }
    // 被救出檢查：若本室有消防小組（非機器人、未倒地、空手），可行動民眾改以徒步跟隨引導撤離（無行動力才改擔架搬運）
    const rescuer = B.sq.find(
      (q) =>
        tacIn(q) &&
        q.f === cv.f &&
        q.c === cv.c &&
        !q.down &&
        q.ty !== 'robot' &&
        !q.carry &&
        !q.carryGas &&
        (q.task === 'search' || q.task === 'search2' || q.task === 'move' || q.task === 'idle'),
    );
    if (rescuer && (x.srch >= 0.5 || cv.atWin || cv.revealed)) {
      const amb = cv.hp >= 0.35 && !tacEscortHot(B, x);
      const peers =
        amb && rescuer.n >= 4
          ? B.civs
              .filter(
                (v) =>
                  v !== cv &&
                  v.f === cv.f &&
                  v.c === cv.c &&
                  v.state !== 'rescued' &&
                  v.state !== 'dead' &&
                  v.hp >= 0.35,
              )
              .slice(0, 1)
          : [];
      const taken = [cv].concat(peers);
      let minHp = 1;
      for (const tv of taken) {
        tv.state = 'rescued';
        tv.revealed = 1;
        minHp = Math.min(minHp, tv.hp);
      }
      rescuer.carry = taken.length;
      rescuer.cbed = 0;
      rescuer.cvh = Math.max(0.65, minHp);
      rescuer.cvc = x.vcz || 0;
      rescuer.escort = amb ? 1 : 0;
      rescuer.buddyMask = amb && tacCanBuddyMask(rescuer) && tacEscortSmoky(x) ? 1 : 0;
      rescuer._escSay = 0;
      rescuer._bmSay = 0;
      rescuer._escHotW = 0;
      rescuer.escWait = 0;
      rescuer.task = 'carry';
      rescuer.tf = -1;
      rescuer.tc = 0;
      radio(
        inc,
        rescuer.cs,
        '在' +
          tacNm(B, cv.f, cv.c) +
          '接觸' +
          (amb ? '可行動' : '待救') +
          '民眾 ' +
          taken.length +
          ' 名，' +
          (amb ? '徒步引導撤出' + (rescuer.buddyMask ? '（已配戴共生面罩）' : '（優先走無煙路線）') : '擔架搬運撤出') +
          '！',
      );
      tacSay(rescuer, amb ? (rescuer.buddyMask ? 'buddy' : 'escort') : 'found', B);
      tacEvt(inc, B, 'victim', '接觸待救民眾 ' + taken.length + ' 名（' + tacNm(B, cv.f, cv.c) + '）');
      continue;
    }
    // 狀態機：警覺 → 移動往相對安全有窗房間 → 關門待救 → 臨窗呼救
    if (cv.state === 'alert') {
      cv.waitT -= dt;
      const flSmoke = B.cells.some((y) => y.f === cv.f && (y.s > 0.08 || y.h > 0.04)) || B.peak > 0;
      if (cv.waitT <= 0 && flSmoke) {
        cv.targetC = tacPickSafeRoom(B, cv.f, cv.c);
        cv.state = cv.targetC !== null && cv.targetC !== cv.c ? 'moving' : 'shelter';
      }
    } else if (cv.state === 'moving') {
      if (cv.c === cv.targetC || cv.targetC === null) {
        cv.state = 'shelter';
        continue;
      }
      const path = tacPath(B, cv.f, cv.c, cv.f, cv.targetC, true);
      const nx = path[0];
      if (!nx || nx[0] !== cv.f || tacCel(B, nx[0], nx[1]).h > 0.15) {
        cv.state = 'shelter';
        continue;
      }
      cv.moveT += dt;
      if (cv.moveT >= 2.2) {
        cv.moveT = 0;
        const pc = cv.c,
          nc = nx[1],
          dk = tacDK(B, cv.f, pc, nc);
        // 民眾可自行解開同層非變形的門，並於通過後隨手關門
        if (!tacOpn(B, pc, nc, cv.f) && !tacDGone(B, dk) && !(B.dm && B.dm.get(dk) && B.dm.get(dk).st === 'warp'))
          B.cd.add(dk);
        cv.c = nc;
        if (cv.c === cv.targetC) cv.state = 'shelter';
      }
    } else if (cv.state === 'shelter') {
      // 確實將本室所有可關閉的房門關上（關門待救）
      if (!cv.closedDoor) {
        for (const o of tacNb(B, cv.f, cv.c)) {
          if (tacOpn(B, cv.c, o, cv.f)) continue;
          const dk = tacDK(B, cv.f, cv.c, o);
          if (!tacDGone(B, dk) && !(B.fd && B.fd.get(dk) && B.fd.get(dk).t === 'gone')) B.cd.add(dk);
        }
        cv.closedDoor = 1;
        cv.waitT = 4 + rng() * 5;
      }
      const n = B.L.N[cv.c];
      if (n && n.wins && n.wins.length) {
        cv.waitT -= dt;
        if (cv.waitT <= 0) {
          cv.state = 'window';
          cv.atWin = 1;
          cv.winSide = n.wins[0];
          cv.revealed = 1;
          if (!cv.announced) {
            cv.announced = 1;
            radio(inc, '民眾', '（揮手呼救）我們在' + tacNm(B, cv.f, cv.c) + '已關門待救，請救救我們！');
            tacEvt(inc, B, 'victim', '臨窗呼救：' + tacNm(B, cv.f, cv.c) + '（關門待救）');
          }
        }
      }
    }
  }
}
// 雲梯救援同時可救出該房間臨窗呼救的可行動民眾
function tacRescueMobAtWin(inc, B, f, c, who) {
  if (!B.civs) return false;
  const cv = B.civs.find(
    (v) => v.f === f && v.c === c && v.state !== 'rescued' && v.state !== 'dead' && (v.atWin || v.revealed),
  );
  if (!cv) return false;
  cv.state = 'rescued';
  cv.revealed = 1;
  tacPatient(inc, B, Math.max(0.7, cv.hp), who, 0, cv.hp >= 0.35 ? { walk: 1 } : null);
  return true;
}
function tacMobCivLeft(B) {
  return ((B && B.civs) || []).filter((v) => v.state !== 'rescued' && v.state !== 'dead').length;
}
