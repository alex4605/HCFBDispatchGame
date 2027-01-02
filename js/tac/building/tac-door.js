// 戰術指揮：門的材質與狀態、門控進入（脈衝射水）
// 材質：塑膠門／木門／具通風口門／玻璃門／玻璃窗門／鐵門；狀態：完整（關）／開啟／破壞／燒毀／熔毀／變形
// 受熱：塑膠門很快熔毀、玻璃門受熱破裂、木門約一分鐘燒穿；鐵門不會燒穿（煙熱過不去），但高溫會變形卡死、打不開，要破壞
// 有通風口（百葉）、玻璃窗門或已被破壞的門：關著也是無效的防火區隔，煙熱會從開口、破洞穿過
'use strict';
const TAC_DMN = { plas: '塑膠門', wood: '木門', louv: '具通風口門', glass: '玻璃門', gwin: '玻璃窗門', steel: '鐵門' };
const TAC_DSN = { ok: '完整', open: '開啟', brk: '破壞', burn: '燒毀', melt: '熔毀', warp: '變形' };
// 依兩側空間的用途決定門的材質
function tacDoorMat(B, f, a, b, key) {
  const L = B.L,
    na = L.N[a],
    nb = L.N[b],
    r = rng();
  if (B.fd.has(key) || na.ty === 'stair' || nb.ty === 'stair') return 'steel'; // 樓梯間防火門
  if ((na.uent && nb.ty !== 'room') || (nb.uent && na.ty !== 'room')) return r < 0.85 ? 'steel' : 'wood'; // 住宅戶門多為鋼製門
  const rm = na.ty === 'room' ? na : nb.ty === 'room' ? nb : null;
  if (!rm) return 'wood';
  const k = tacK(B, f, rm.c);
  if (k === 'bath' || k === 'wc') return r < 0.3 ? 'louv' : 'plas';
  if (k === 'store' || k === 'mech')
    return r < 0.35 ? 'louv' : KIND_SET.steelDoor.has(B.k || '') || k === 'mech' ? 'steel' : 'wood';
  if (/^(shop|mart|shelf|food|lobby|stall)$/.test(k)) return r < 0.8 ? 'glass' : 'gwin';
  if (/^(office|yoff|clinic|nurse|act)$/.test(k)) return r < 0.4 ? 'gwin' : r < 0.55 ? 'glass' : 'wood';
  if (/^(ward|care)$/.test(k)) return r < 0.45 ? 'gwin' : 'wood';
  if (/^(ware|dock|machine|rack|park|drum|plastic|paper|metal|ewaste|cylz|shack|cont)$/.test(k)) return 'steel';
  if (k === 'kitchen') return r < 0.15 ? 'gwin' : 'wood';
  return r < 0.08 ? 'plas' : 'wood';
}
function tacDoorInit(inc, B) {
  B.dm = new Map();
  if (B.out) return;
  const L = B.L;
  for (let f = 0; f < B.F; f++)
    for (const n of L.N)
      for (const o of tacNb(B, f, n.c)) {
        if (o < n.c || tacOpn(B, n.c, o, f)) continue;
        const key = tacDK(B, f, n.c, o);
        B.dm.set(key, { m: tacDoorMat(B, f, n.c, o, key), st: 'ok' });
      }
}
// 關著卻擋不住煙熱：具通風口、玻璃窗門、或已被破壞
const tacDLeak = (d) => !!d && (d.m === 'louv' || d.m === 'gwin' || d.st === 'brk');
// 已經不存在的門（燒毀、熔毀）：關不起來
const tacDGone = (B, key) => {
  const d = B.dm && B.dm.get(key);
  return !!d && (d.st === 'burn' || d.st === 'melt');
};
// 兩空間之間是否仍有可操作的門扇（排除無門開口、燒毀／熔毀、已拆除防火門、門板破開）
function tacHasDoor(B, f, a, b) {
  if (B.out || tacOpn(B, a, b, f)) return false;
  const key = tacDK(B, f, a, b);
  if (tacDGone(B, key)) return false;
  const fd = B.fd && B.fd.get(key);
  if (fd && fd.t === 'gone') return false;
  const d = B.dm && B.dm.get(key);
  if (d && d.panel) return false;
  return true;
}
// 確保上鎖的門必然處於關閉狀態（且不應鎖在無門開口或已燒毀／拆除的門上）
function tacDoorSyncLock(B) {
  if (!B.lk) return;
  for (const k of [...B.lk]) {
    if (tacDGone(B, k) || (B.fd && B.fd.has(k) && B.fd.get(k).t === 'gone') || (!B.out && B.dm && !B.dm.has(k))) {
      B.lk.delete(k);
      continue;
    }
    B.cd.add(k);
  }
}
// 煙層極低且有爆燃／閃燃前兆：即便門已開啟，只要門還在仍須關門執行門控脈衝降溫
function tacDoorRisk(B, x) {
  if (!x || tacOpenAir(B, x)) return '';
  if (tacLayV(x) > 0.32) return '';
  const bd = tacVL(x);
  const fo = !!x.fl || (!x.vv && x.s > 0.55 && (x.h >= 0.52 || (x.gh || 0) >= 0.58));
  return bd && fo ? '爆燃／閃燃' : bd ? '爆燃' : fo ? '閃燃' : '';
}
// 關著且確實隔絕煙熱
function tacSeal(B, f, a, b) {
  const key = tacDK(B, f, a, b);
  return !!B.cd && B.cd.has(key) && !tacDLeak(B.dm && B.dm.get(key));
}
// 關著但會漏（煙熱交換約為開門的六成）
function tacLeakC(B, f, a, b) {
  const key = tacDK(B, f, a, b);
  return !!B.cd && B.cd.has(key) && tacDLeak(B.dm && B.dm.get(key));
}
// 門的狀態文字（提示框）
function tacDoorTxt(B, f, a, b) {
  const key = tacDK(B, f, a, b),
    d = B.dm && B.dm.get(key);
  if (!d) return null;
  const fdd = B.fd && B.fd.get(key);
  let st = d.st === 'ok' ? (B.cd.has(key) ? '完整' : '開啟') : TAC_DSN[d.st];
  if (d.st === 'brk' && !B.cd.has(key)) st = d.panel ? '門板破開' : '破壞、開啟';
  if (B.hoseDoor && B.hoseDoor.has(key) && !B.cd.has(key)) st += '（水線卡門）';
  if (fdd && fdd.t === 'gone') return ['防火門已拆除', '#ff6a5a'];
  const lk = B.lk.has(key) && B.cd.has(key) && d.st !== 'warp' && B.lkK && B.lkK.has(key) ? '、上鎖' : '';
  const bad = d.st === 'melt' || d.st === 'burn' || d.st === 'warp' || d.st === 'brk',
    leak = B.cd.has(key) && tacDLeak(d);
  return [
    (fdd ? '防火門（' + TAC_DMN[d.m] + '）' : TAC_DMN[d.m]) + '（' + st + lk + '）' + (leak ? ' ⚠ 煙熱會穿過' : ''),
    bad || leak ? '#e9a13b' : '#9d9a92',
  ];
}
// 受熱：關著的門被火烤（x 為受熱側），依材質熔毀、破裂、燒穿或變形
function tacDoorHeat(inc, B, x, cc, dt) {
  const key = tacDK(B, x.f, x.c, cc),
    d = (B.dm && B.dm.get(key)) || { m: 'wood', st: 'ok' },
    bt = B.dbt || (B.dbt = {});
  if (d.st === 'warp' || d.st === 'melt' || d.st === 'burn') return;
  const P = {
    plas: [0.5, 20],
    glass: [0.55, 12],
    wood: [0.7, 60],
    louv: [0.65, 45],
    gwin: [0.6, 50],
    steel: [0.88, 90],
  }[d.m] || [0.7, 60];
  if (x.h < P[0]) return;
  bt[key] = (bt[key] || 0) + dt;
  if (bt[key] < P[1]) return;
  const nm = tacNm(B, x.f, x.c) + '通往' + tacNm(B, x.f, cc);
  if (d.m === 'steel') {
    d.st = 'warp';
    B.cd.add(key);
    B.lk.add(key);
    (B.lkK || (B.lkK = new Set())).add(key);
    radio(inc, '安全官', nm + '的鐵門受熱變形卡死：煙熱過不去，但打不開，要破壞才能通過。');
    return;
  }
  d.st = d.m === 'plas' ? 'melt' : d.m === 'glass' ? 'brk' : 'burn';
  if (d.st === 'brk') tacSfx(B, 'glassB');
  B.cd.delete(key);
  B.lk.delete(key);
  radio(
    inc,
    '安全官',
    nm + '的' + TAC_DMN[d.m] + (d.st === 'melt' ? '熔毀' : d.st === 'brk' ? '受熱破裂' : '被燒穿') + '，火勢擴大！',
  );
}
// 破壞進入：門鎖、門框或門板被破壞，之後關上也擋不住煙熱；panel=1 代表直接破開門板
function tacDoorBrk(B, key, panel) {
  const d = B.dm && B.dm.get(key);
  if (d && d.st !== 'melt' && d.st !== 'burn') {
    d.st = 'brk';
    if (panel) d.panel = 1;
  }
  // 鐵撬連撬三下＋門框裂開；破開門板（斧頭）較重
  tacSfx(B, 'forceD', !!panel);
}
// 變形的鐵門破壞較久
const tacDoorHard = (B, key) => {
  const d = B.dm && B.dm.get(key);
  return d && d.st === 'warp' ? 2 : d && d.m === 'steel' ? 1.3 : 1;
};
const tacDoorPanelMult = (B, key) => {
  const d = B.dm && B.dm.get(key);
  return d && d.m === 'steel' ? 0.9 : 0.62;
};
// ===== 門控進入（脈衝射水）=====
// 門後有熱或濃煙：在門口反覆「開門 → 短促射水冷卻煙層 → 關門」（每輪 1.5 秒＝現場約 15 秒，開門 0.3 秒＝約 3 秒），
// 門後溫度（以天花板附近煙層計）降到該組耐熱上限的 75%（正職約 340 °C、義消約 275 °C）且無爆燃／閃燃風險才進去；最多 28 輪（現場約 7 分鐘）仍降不下來就直接入室攻擊。
// 煙層極低且有爆燃／閃燃前兆時，即便門原本是開的，只要門還在也會先關門執行門控脈衝，直到降溫至無爆燃／閃燃風險。
// 短促射水冷卻上方的熱煙、煙層升高；門後已經不熱還繼續打，會產生蒸汽、破壞熱平衡讓煙層掉下來
const TAC_DP = { cyc: 1.5, open: 0.3, max: 8, fire: 4 }; // 一輪、開門時間（模擬秒）、最多輪數；一輪約現場 15 秒，火點還在燒時溫度降不下來，最多約 2 分鐘就入室直接打
function tacDPClear(q) {
  q.dpK = null;
  q.dpO = 0;
  q.dpRisk = 0;
  q.dpOpen = 0;
}
function tacDPulse(inc, B, q, y, key, dt, info) {
  if (q.ty === 'robot' || q.task === 'exit' || q.sdb || q.tcert) {
    tacDPClear(q);
    return false;
  }
  if (q.dpDone === key) {
    tacDPClear(q);
    return false;
  }
  if (info && !info.e && !tacHasDoor(B, info.f, info.a, info.b)) {
    tacDPClear(q);
    return false;
  }
  if (y.dpc && S.t - y.dpc < 8 && q.dpK !== key) {
    tacDPClear(q);
    return false;
  }
  if (!(y.h > 0.2 || y.s > 0.5 || (y.gh || 0) > 0.35)) {
    if (q.dpK === key) {
      const hadR = q.dpRisk;
      q.dpDone = key;
      y.dpc = S.t;
      tacDPClear(q);
      radio(
        inc,
        q.cs,
        tacNm(B, y.f, y.c) +
          '溫度已降至約 ' +
          tacParam(B, y).temp +
          ' °C' +
          (hadR ? '，已無爆燃／閃燃風險，入室。' : '，可以進入，入室。'),
      );
      return false;
    }
    tacDPClear(q);
    return false;
  }
  const wet = q.line && q.pf > 0,
    goal = tacHotLim(q) * 0.75;
  if (q.dpK !== key) {
    const rsk = tacDoorRisk(B, y);
    const wasOpen = info && info.e ? q.ent && q.ent.open : !B.cd.has(key);
    q.dpK = key;
    q.dpT = 0;
    q.dpN = 0;
    q.dpI = info;
    q.dpS = 0;
    q.dpRisk = rsk ? 1 : 0;
    q.dpOpen = wasOpen ? 1 : 0;
    // 門原本開著但煙層極低且有爆燃／閃燃前兆（且有水線可降溫）：立即先關門再脈衝降溫
    if (wasOpen && wet) {
      if (info && info.e) {
        if (q.ent) q.ent.open = 0;
      } else {
        B.cd.add(key);
        if (B.hoseDoor) B.hoseDoor.delete(key);
      }
    }
  }
  q.dpT += dt;
  q.mt = 0;
  if (!wet) {
    if (q.dpT < TAC_DP.cyc * 2) {
      q.dpO = 1;
      return true;
    }
    q.dpDone = key;
    tacDPClear(q);
    return false;
  }
  const ph = q.dpT % TAC_DP.cyc,
    cyc = Math.floor(q.dpT / TAC_DP.cyc);
  // 每一輪開門的瞬間：開門→短促射水→關門
  if (ph < TAC_DP.open && !q.dpO) tacSfx(B, 'dpulse');
  q.dpO = ph < TAC_DP.open;
  if (!q.dpS) {
    q.dpS = 1;
    const rsk = tacDoorRisk(B, y);
    if (q.dpOpen && rsk)
      radio(
        inc,
        q.cs,
        '警告！' +
          tacNm(B, y.f, y.c) +
          '煙層極低（約 ' +
          tacLayM(y) +
          ' 公尺）且有' +
          rsk +
          '前兆，雖門是開的仍先關門執行門控脈衝降溫（約 ' +
          tacParam(B, y).temp +
          ' °C）！',
      );
    else
      radio(
        inc,
        q.cs,
        '門控進入：在' +
          tacNm(B, y.f, y.c) +
          '門口反覆開關門、短促射水冷卻煙層（門後約 ' +
          tacParam(B, y).temp +
          ' °C）。',
      );
    tacSay(q, 'dpulse', B);
  }
  if (cyc > q.dpN) {
    q.dpN = cyc;
    const safe = y.h <= goal && (y.gh || 0) <= goal + 0.08 && !y.fl && !tacVL(y);
    if (safe && q.dpN >= 1) {
      const hadR = q.dpRisk;
      q.dpDone = key;
      y.dpc = S.t;
      tacDPClear(q);
      radio(
        inc,
        q.cs,
        tacNm(B, y.f, y.c) +
          '溫度降到約 ' +
          tacParam(B, y).temp +
          ' °C' +
          (hadR ? '，已無爆燃／閃燃風險，入室。' : '，可以進入，入室。'),
      );
      return false;
    }
    // 火點就在這一間、又沒有爆燃前兆：沖幾下就該進去直接打火，不要在門口耗
    if (q.dpN >= (y.h > 0.5 && !q.dpRisk ? TAC_DP.fire : TAC_DP.max)) {
      q.dpDone = key;
      y.dpc = S.t;
      tacDPClear(q);
      radio(inc, q.cs, tacNm(B, y.f, y.c) + '脈衝射水溫度降不下來，火點還在燒，直接入室攻擊。');
      return false;
    }
    if (rng() < 0.4) tacSay(q, 'dpulse', B);
  }
  if (ph < TAC_DP.open) {
    const w = tacTeamF(inc, B, q, 'force', 'dp:' + key, q.pf * q.n, dt),
      pw = (dt / TAC_DP.open) * q.pf * Math.min(1.2, q.n / 3) * w;
    y.h = Math.max(0, y.h - pw * 0.11);
    y.gh = Math.max(0, (y.gh || 0) - pw * 0.12);
    if (y.fl && y.h < 0.25) y.fl = 0;
    if (y.h > 0.3)
      y.lay = Math.min(1, tacLayV(y) + pw * 0.12); // 冷卻熱煙：煙層升高
    else {
      y.lay = Math.max(0, tacLayV(y) - pw * 0.1);
      y.s = Math.min(1, y.s + pw * 0.05);
    } // 不熱了還打：蒸汽擾亂煙層
    y.o2 = Math.min(20.9, y.o2 + pw * 0.6);
  } else if (info && !info.e && !B.lk.has(key) && tacHasDoor(B, info.f, info.a, info.b)) B.cd.add(key);
  return true;
}
// ===== 無門開口：入室前掃射天花板 =====
// 沒有門（無牆開口、門已燒毀／熔毀／拆除／門板破開）時，帶水線人員入室前先以水柱掃射天花板，將上方燒損掉落物掃下來並冷卻頂層熱煙
const TAC_CSWP_T = 1.8;
function tacCeilSweep(inc, B, q, y, key, dt, info) {
  if (
    q.ty === 'robot' ||
    q.task === 'exit' ||
    q.sdb ||
    q.tcert ||
    q.sk === 'vol' ||
    !(q.line && q.pf > 0) ||
    !y ||
    B.out ||
    tacOpenAir(B, y)
  ) {
    q.cSwpK = null;
    q.cSwpI = null;
    return false;
  }
  if (q.cSwpDone === key) {
    q.cSwpK = null;
    q.cSwpI = null;
    return false;
  }
  if (q.cSwpK !== key && y.cSwp && !(y.h >= 0.45 && y.cSwpT && S.t - y.cSwpT > 60)) {
    q.cSwpK = null;
    q.cSwpI = null;
    return false;
  }
  const hazard =
    y.h >= 0.12 || (y.gh || 0) >= 0.22 || y.s >= 0.4 || (y.char || 0) >= 0.15 || !!y.rub || (B.dmg || 0) >= 0.35;
  // 僅在尚未開始掃射前檢查門檻；一旦開始掃射必須跑完並標記完成，避免降溫到門檻邊緣後中斷又反覆重啟卡死在門口
  if (q.cSwpK !== key && !hazard) {
    q.cSwpK = null;
    q.cSwpI = null;
    return false;
  }
  if (q.cSwpK !== key) {
    q.cSwpK = key;
    q.cSwpT = 0;
    q.cSwpI = info;
    // 幾組同時掃同一處，只由第一組報
    q.cSwpSay = tacSayGap(B, 'cs' + y.f + '_' + y.c, 30);
    if (q.cSwpSay)
      radio(
        inc,
        q.cs,
        tacNm(B, y.f, y.c) +
          (y.ty === 'room' ? '沒有門，入室前' : '煙層還熱，通過前') +
          '先掃射天花板，將上方掉落物掃落並冷卻煙層。',
      );
    tacSay(q, 'csweep', B);
  }
  q.cSwpT += dt;
  q.mt = 0;
  const w = tacTeamF(inc, B, q, 'force', 'dp:' + key, q.pf * q.n, dt),
    pw = dt * q.pf * Math.min(1.2, q.n / 3) * w;
  y.gh = Math.max(0, (y.gh || 0) - pw * 0.1);
  y.h = Math.max(0, y.h - pw * 0.04);
  if (y.h > 0.3) y.lay = Math.min(1, tacLayV(y) + pw * 0.08);
  if (q.cSwpT < TAC_CSWP_T) return true;
  y.cSwp = 1;
  y.cSwpT = S.t;
  q.cSwpDone = key;
  q.cSwpK = null;
  q.cSwpI = null;
  q.cSwpT = 0;
  if (q.cSwpSay) radio(inc, q.cs, tacNm(B, y.f, y.c) + '天花板掉落物已掃落，安全入室。');
  return false;
}
// 繪製：脈衝射水中的門（開門的瞬間畫成開著，水霧往門內噴）與無門入室前掃射天花板
function tacDPulseDraw(g, G, B, vf, T) {
  for (const q of B.sq) {
    if (q.down) continue;
    if (q.dpK && q.dpO && q.dpI) {
      const I = q.dpI,
        wet = q.line && q.pf > 0;
      let m, d;
      if (I.e) {
        if (vf !== B.bf) continue;
        m = tacDoor(G, I.e);
        d = TAC_SDV[I.e].map((v) => -v);
      } else {
        if (I.f !== vf) continue;
        m = tacDoorMid(G, I.a, I.b);
        const c = G.ctr(I.b);
        const l = Math.hypot(c[0] - m[0], c[1] - m[1]) || 1;
        d = [(c[0] - m[0]) / l, (c[1] - m[1]) / l];
      }
      if (wet) {
        // 一開一關的短噴：每一下由弱到強再收掉
        g.save();
        g.globalAlpha *= 0.35 + 0.65 * Math.abs(Math.sin(T * 5));
        tacWaterJet(g, m[0], m[1], m[0] + d[0] * 32, m[1] + d[1] * 32, 3, 0, T, tacUidN(q.u), true);
        g.restore();
      }
      g.fillStyle = wet ? '#7db3e8' : '#e9a13b';
      g.font = '600 9px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(wet ? '脈衝' : '觀察', m[0], m[1] - 6);
    }
    if (q.cSwpK && q.cSwpI && q.cSwpI.f === vf) {
      const I = q.cSwpI,
        m = tacDoorMid(G, I.a, I.b),
        c = G.ctr(I.b);
      const l = Math.hypot(c[0] - m[0], c[1] - m[1]) || 1,
        dx = (c[0] - m[0]) / l,
        dy = (c[1] - m[1]) / l;
      const sw = Math.sin(T * 10) * 0.5,
        rx = dx - dy * sw,
        ry = dy + dx * sw;
      tacWaterJet(g, m[0], m[1], m[0] + rx * 34, m[1] + ry * 34, 2.6, 0, T, tacUidN(q.u));
      for (let k = 0; k < 4; k++) {
        const ph = (T * 2 + k / 4) % 1,
          ox = (k - 1.5) * 7;
        g.fillStyle = 'rgba(165,140,115,' + (0.8 * (1 - ph)).toFixed(2) + ')';
        g.fillRect(m[0] + dx * 18 - dy * ox - 1.5, m[1] + dy * 18 + dx * ox + ph * 8 - 1.5, 3, 3);
      }
      g.fillStyle = '#91cdf5';
      g.font = '600 9px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText('掃天花板', m[0], m[1] - 6);
    }
  }
}
