// 放棄搶救（守勢作戰）：結構撐不住或救不回來時，指揮官下令全員撤出、鳴撤離信號、逐隊點名、劃坍塌區，之後只從外圍射水、守住鄰棟
// 坍塌區取建物高度的 1.5 倍。火滅後由安全官評估，才准再進去
'use strict';

/** 一層樓多高、鐵皮廠房多高（公尺），坍塌區是高度的幾倍 */
const TAC_DEF_H = 3.3,
  TAC_DEF_TIN = 6,
  TAC_DEF_K = 1.5;
/** 手持水線打得到的距離（公尺）；坍塌區更寬就要改用砲塔與雲梯 */
const TAC_DEF_LINE = 20;
/** 點名：先等無線電淨空，再一組一組點（模擬秒） */
const TAC_DEF_PAR = 2,
  TAC_DEF_PER = 0.5;
/** 火滅多久（模擬秒）才由安全官評估解除 */
const TAC_DEF_COLD = 6;
/** 貼著牆作業、塌下來會被砸到的任務 */
const TAC_DEF_NEAR = new Set(['trans', 'force', 'dctrl', 'vent']);

/** 坍塌區寬度（公尺） @param {any} B */
const tacDefR = (B) => Math.round((B.steel ? TAC_DEF_TIN : TAC_DEF_H) * Math.max(1, B.F - B.bf) * TAC_DEF_K);
/** 現在是不是守勢作戰 @param {any} B */
const tacDefOn = (B) => !!(B.def && B.def.on);
/** 有建物可以守的案件（不含船舶、水域、山林與露天場地） @param {any} B */
const tacDefFit = (B) => !B.out && !B.ship && !B.water && !B.wild && !B.rtf && !B.psych && !B.hoax;
const tacDefFire = (/** @type {any} */ B) => B.cells.some((/** @type {any} */ x) => x.h > 0.05);

/** 已知位置、還救得到的人有幾個 @param {any} B */
function tacDefKnown(B) {
  let n = 0;
  for (const x of B.cells) if (x.vic > 0 && (x.srch >= 1 || x.rep) && x.h < 0.6) n += x.vic;
  for (const v of B.civs || []) if (v.revealed && !/^(rescued|dead|evac)$/.test(v.state)) n++;
  return n;
}
/** 不能下令放棄搶救的原因；可以就回傳空字串 @param {any} B */
function tacDefWhy(B) {
  if (!tacDefFit(B)) return '這裡沒有要守住的建物';
  if (tacDefOn(B)) return '已經改守外圍';
  if (!tacDefFire(B)) return '火已經滅了，不用放棄';
  if (B.dmg >= 0.8 || B.cz) return '';
  if (B.sq.some((/** @type {any} */ q) => q.down)) return '還有隊員倒在裡面，先救出來';
  const n = tacDefKnown(B);
  return n ? '已知裡面還有 ' + n + ' 人救得到，結構也還撐得住，先救人' : '';
}

/** 下令放棄搶救 @param {any} inc @param {any} B */
function tacDefGo(inc, B) {
  if (tacDefWhy(B)) return false;
  B.def = { on: 1, t: S.t, r: tacDefR(B), early: B.dmg < 0.5 && !B.cz ? 1 : 0, par: -1 };
  if (B.st.fwd) tacStnClose(inc, B, 'fwd', '撤到屋外');
  for (const q of B.sq)
    if (tacIn(q) && !q.down && q.ty !== 'robot' && !/^(carry|ritgo|exit)$/.test(q.task)) tacAiPull(q);
  tacStructHold(B);
  if (TAC.open && TAC.id === inc.id) sfxEvacHorn();
  radio(
    inc,
    '指揮官',
    '全員注意，放棄入室搶救，立刻撤出建物！各車鳴撤離信號。牆外 ' +
      B.def.r +
      ' 公尺劃為坍塌區，人車都不要進去，改由砲塔和雲梯從外圍射水、守住隔壁。',
  );
  tacEvt(inc, B, 'milestone', '放棄搶救，改守外圍（坍塌區 ' + B.def.r + ' 公尺）');
  return true;
}
/** 恢復入室 @param {any} inc @param {any} B */
function tacDefUndo(inc, B) {
  const why = tacDefBackWhy(B);
  if (why) {
    msg = why;
    return false;
  }
  B.def.on = 0;
  radio(inc, '指揮官', '安全官評估結構還撐得住，解除坍塌區，恢復入室搶救。');
  tacEvt(inc, B, 'milestone', '恢復入室搶救');
  return true;
}
/** 不能恢復入室的原因 @param {any} B */
function tacDefBackWhy(B) {
  if (!tacDefOn(B)) return '目前沒有放棄搶救';
  if (B.cz) return '建物已經坍塌，不能再派人進去';
  if (B.dmg >= 0.8) return '結構隨時會塌，不能再派人進去';
  return B.role.safety ? '' : '要先指派安全官評估結構，才能恢復入室';
}
/** 結構第二次警告：玩家指揮時跳決策卡 @param {any} inc @param {any} B */
function tacDefAsk(inc, B) {
  if (tacDefWhy(B)) return;
  tacDecide(inc, B, 'def', '結構快塌了，要不要放棄搶救？', '繼續讓人待在裡面，塌下來會被壓住。', [
    ['放棄搶救，改守外圍', '全員撤出、逐隊點名，牆外 ' + tacDefR(B) + ' 公尺不准靠近，用砲塔和雲梯射水', tacDefGo],
    [
      '只撤起火層以上',
      '下面樓層繼續作業，不劃坍塌區；貼著牆射水的人可能被砸到',
      (/** @type {any} */ _i, /** @type {any} */ b) => {
        for (const q of b.sq) if (tacIn(q) && !q.down && q.f >= b.of && q.task !== 'carry') tacAiPull(q);
        tacStructHold(b);
      },
    ],
  ]);
}

/** 守勢作戰中，這項任務為什麼不能做；可以就回傳空字串 @param {any} B @param {any} q @param {string} k @param {number} [f] */
function tacDefCan(B, q, k, f) {
  if (!tacDefOn(B) || f === undefined || f < 0 || q.ty === 'robot') return '';
  if (k === 'trans')
    return B.def.r > TAC_DEF_LINE ? '坍塌區有 ' + B.def.r + ' 公尺，手持水線打不到，改用車頂砲塔或雲梯射水' : '';
  if (k === 'sky' || k === 'master' || k === 'exit' || k === 'ritgo' || q.ty === 'ladder') return '';
  return '已放棄搶救，不能再進建物（要恢復入室，到「結構與設施」解除）';
}

/** 每一步：撤完後逐隊點名 @param {any} inc @param {any} B @param {number} dt */
function tacDefStep(inc, B, dt) {
  tacDefCold(inc, B, dt);
  tacLeakBuried(inc, B, dt);
  if (!tacDefOn(B)) return;
  const D = B.def,
    L = B.sq.filter((/** @type {any} */ q) => !q.gone && q.ty !== 'robot');
  if (D.par < 0) {
    if (!L.some((/** @type {any} */ q) => tacIn(q) && !q.down && q.task !== 'ritgo')) {
      D.par = 0;
      D.n = L.length;
      D.pt = TAC_DEF_PAR;
      radio(inc, '指揮站', '各隊注意，開始點名，叫到的回報人數。');
    }
  } else if (!D.ok) {
    D.pt -= dt;
    while (D.pt <= 0 && D.par < D.n) {
      D.par++;
      D.pt += TAC_DEF_PER;
    }
    if (D.par >= D.n) {
      const miss = L.filter((/** @type {any} */ q) => q.down);
      D.ok = 1;
      D.miss = miss.length;
      radio(
        inc,
        '指揮站',
        miss.length
          ? '點名完畢，' + miss.map((/** @type {any} */ q) => q.cs).join('、') + '沒有回應！RIT 立刻準備。'
          : '點名完畢，' +
              L.length +
              ' 組共 ' +
              L.reduce((/** @type {number} */ a, /** @type {any} */ q) => a + q.n, 0) +
              ' 人都在外面。',
      );
      tacEvt(
        inc,
        B,
        miss.length ? 'warn' : 'milestone',
        miss.length ? '點名少 ' + miss.length + ' 組' : '點名完成，全員都在外面',
      );
    }
  }
}
/** 火滅一陣子後由安全官評估：解除坍塌區，沒塌的樓層可以進去清查；火再大起來就重新封 @param {any} inc @param {any} B @param {number} dt */
function tacDefCold(inc, B, dt) {
  const shut = B.dmg >= 0.8 || !!B.cz;
  if (!tacDefOn(B) && !(shut && !B.sOk)) {
    if (B.sOk && B.cells.some((/** @type {any} */ x) => x.h > 0.3)) B.sOk = 0;
    return;
  }
  B.cold = tacDefFire(B) ? 0 : (B.cold || 0) + dt;
  if (B.cold < TAC_DEF_COLD) return;
  B.cold = 0;
  B.sOk = 1;
  if (B.def) B.def.on = 0;
  radio(
    inc,
    '安全官',
    B.cz
      ? '火已經滅了。塌掉的樓層一樣不准進去，其他地方我看過，可以進去清查。'
      : '火已經滅了，我看過結構，可以進去清查，動作快、不要停留。',
  );
  tacEvt(inc, B, 'milestone', '安全官評估後開放清查');
}

const TAC_LEAK_SHUT = 60; // 洩漏點被壓住時，從外面關斷要多久（秒）
/** 洩漏點在塌掉的樓層裡，誰都進不去：火滅、安全官看過之後，由廠方從外面把進料關掉，瓦礫上鋪吸附棉 @param {any} inc @param {any} B @param {number} dt */
function tacLeakBuried(inc, B, dt) {
  if (!B.cz || !B.sOk || !tacLeakOn(B) || !B.cz.has(B.leak.f)) return;
  const lk = B.leak;
  if (!lk.out) radio(inc, '安全官', '洩漏的地方壓在瓦礫下面，進不去。請廠方從外面把管線關掉。');
  lk.out = (lk.out || 0) + dt;
  if (lk.out < TAC_LEAK_SHUT) return;
  lk.on = 0;
  radio(inc, '安全官', '管線從外面關掉了，瓦礫上鋪了吸附棉，沒有再漏。');
  tacEvt(inc, B, 'milestone', '從外面關斷，洩漏停止');
}

/** 塌下來那一刻：沒劃坍塌區時，貼著牆作業的人會被砸到 @param {any} inc @param {any} B */
function tacDefFall(inc, B) {
  if (tacDefOn(B)) {
    B.def.fell = 1;
    return;
  }
  for (const q of B.sq) {
    if (tacIn(q) || q.down || !q.line || !TAC_DEF_NEAR.has(q.task)) continue;
    q.hp = Math.max(0.35, q.hp - 0.3 * tacHelmetDmgMult(q));
    tacAiPull(q);
    B.wallHit = (B.wallHit || 0) + 1;
    radio(inc, q.cs, '牆往外倒下來！我們被碎塊砸到，正在往後退！');
  }
}

/** 結案評等 @param {any} B @param {Record<string, number>} sc @param {string[]} notes */
function tacDefGrade(B, sc, notes) {
  const D = B.def;
  if (B.wallHit) {
    sc.safe = Math.max(0, sc.safe - 10 * B.wallHit);
    notes.push('坍塌時還有人貼著牆作業被砸傷：結構快塌時要放棄搶救、劃坍塌區');
  }
  if (!D) return;
  if (D.fell) {
    sc.loss = Math.min(100, sc.loss + 10);
    notes.push('坍塌前已放棄搶救' + (D.ok && !D.miss ? '，全員撤出並點名完畢' : ''));
  } else if (D.early) {
    sc.loss = Math.max(0, sc.loss - 15);
    notes.push('結構還很穩就放棄搶救，多燒了不少地方');
  }
}

/** 側欄「結構與設施」的一列 @param {any} B */
function tacDefHTML(B) {
  const D = B.def;
  if (!tacDefOn(B)) {
    if (!tacDefFit(B) || !tacDefFire(B)) return '';
    const why = tacDefWhy(B);
    return (
      '<div class="row"><span>打法</span><span>入室搶救 <button data-tdef="go" title="' +
      esc(why || '全員撤出、鳴撤離信號、逐隊點名，牆外 ' + tacDefR(B) + ' 公尺劃為坍塌區，之後只從外圍射水') +
      '"' +
      (why ? ' disabled' : '') +
      '>放棄搶救</button></span></div>' +
      (why ? '<div class="sub">' + esc(why) + '</div>' : '')
    );
  }
  const back = tacDefBackWhy(B);
  return (
    '<div class="row"><span>打法</span><span><b style="color:var(--amb)">已放棄搶救，守外圍</b> <button data-tdef="back" title="' +
    esc(back || '安全官評估後解除坍塌區，恢復入室') +
    '"' +
    (back ? ' disabled' : '') +
    '>恢復入室</button></span></div><div class="row"><span>坍塌區</span><span>牆外 ' +
    D.r +
    ' 公尺</span></div><div class="row"><span>點名</span><span>' +
    (D.ok
      ? D.miss
        ? '<b style="color:var(--red)">少 ' + D.miss + ' 組</b>'
        : '<b style="color:var(--grn)">全員到齊</b>'
      : D.par < 0
        ? '等裡面的人撤出來'
        : D.par + '／' + D.n + ' 組') +
    '</span></div>'
  );
}

/** 俯視圖：建物外圍的坍塌區（畫面放不下時貼著路邊畫，實際寬度寫在標示上） */
function tacDefDraw(/** @type {any} */ g, /** @type {any} */ G, /** @type {any} */ B) {
  if (!tacDefOn(B)) return;
  const lim = G.band && G.band.s ? Math.max(12, G.band.s[1] - (G.by + G.bh) + G.band.s[3] * 0.18) : 24,
    m = Math.min((B.def.r / 5) * G.t, lim),
    x = G.bx - m,
    y = G.by - m,
    w = G.bw + m * 2,
    h = G.bh + m * 2;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.rect(G.bx, G.by, G.bw, G.bh);
  g.clip('evenodd');
  g.fillStyle = 'rgba(214,64,44,.16)';
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(240,96,66,.4)';
  g.lineWidth = 2;
  g.beginPath();
  for (let k = -h; k < w; k += 14) {
    g.moveTo(x + k, y + h);
    g.lineTo(x + k + h, y);
  }
  g.stroke();
  g.restore();
  g.save();
  g.strokeStyle = '#f0603f';
  g.lineWidth = 2;
  g.setLineDash([8, 5]);
  g.strokeRect(x, y, w, h);
  g.setLineDash([]);
  g.font = '700 12px ' + FONT;
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.lineWidth = 4;
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(15,8,6,.85)';
  g.fillStyle = '#ffb39c';
  const s = '坍塌區 ' + B.def.r + ' 公尺・人車勿入';
  g.strokeText(s, x + w - 6, y + h - Math.min(m, 18) / 2);
  g.fillText(s, x + w - 6, y + h - Math.min(m, 18) / 2);
  g.restore();
}
