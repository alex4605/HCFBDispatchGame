// 歷史案件：降落場、志工指派、通聯、每幀營運、警示、結案報告與案件啟動
// 由 tac-hist-ops.js 拆出：載入順序緊接在 tac-hist-ops.js 之後（同一個全域範圍，函式與常數照原順序）
// 接續檔：tac-hist-report.js（警示、結案報告、紀錄與案件啟動）
'use strict';

// ===== 降落場（Landing Zone / Helipad）：重症空中後送 =====
function tacHistLzCall(inc) {
  const H = tacHistEnsure(inc);
  if (!H || !H.lz) return false;
  const lzSp = tacHistLiveOf(inc, 'lz');
  if (!lzSp) {
    msg = tacHistSpaceOf(inc, 'lz')
      ? '降落場仍在搭設中，完成後才能起降'
      : '請先將「降落場」配置於開闊空間（操場／停車場／體育館／碼頭等）';
    return false;
  }
  const need = tacHistSpacePolNeed(lzSp);
  if ((lzSp.police || 0) < need) {
    msg = '降落場淨空警力不足（需 ' + need + ' 組警力管制周邊，避免旋翼下洗氣流傷及民眾）';
    return false;
  }
  const heli = H.lz.heli;
  if (heli.st !== 'idle') {
    msg = '空勤直升機正在執行任務中';
    return false;
  }
  if (heli.cd > 0) {
    msg = '空勤直升機航程整備冷卻中（剩 ' + Math.ceil(heli.cd) + ' 秒）';
    return false;
  }
  const cand = H.med.queue
    .filter((p) => !(p.cont > 0))
    .sort((a, b) => TAC_SEVP[a.sev] - TAC_SEVP[b.sev] || (b.pri || 0) - (a.pri || 0) || a.hp - b.hp)[0];
  if (!cand) {
    msg = '醫療站目前無可空運之待送傷患';
    return false;
  }
  heli.st = 'inbound';
  heli.p = 0;
  heli.mode = 'airlift';
  heli.pid = cand.id;
  msg = '🚁 已申請空勤直升機降落，執行傷患 #' + cand.id + '（' + TAC_SEVN[cand.sev] + '）重症空中後送';
  radio(
    inc,
    '降落場',
    '降落場已淨空，空勤直升機預計數秒內進場，準備空中後送傷患 #' + cand.id + '（不受地面塞車影響）！',
  );
  tSideH = '';
  return true;
}

// ===== 待命集結區志工集結與指派（醫療／照護／家屬） =====
function tacHistVolAssign(inc, role, delta) {
  const H = tacHistEnsure(inc);
  if (!H || !H.vol || !H.vol.asg || !(role in H.vol.asg)) return false;
  const V = H.vol;
  const roleNm = { med: '醫療輔助', rehab: '照護補水', family: '家屬接待' };
  if (delta > 0) {
    if (V.pool <= 0) {
      msg = '集結區目前沒有可指派的待命志工';
      return false;
    }
    V.pool--;
    V.asg[role]++;
  } else if (delta < 0) {
    if (V.asg[role] <= 0) return false;
    V.asg[role]--;
    V.pool++;
  }
  msg = '已調整「' + roleNm[role] + '」志工為 ' + V.asg[role] + ' 名（集結待命 ' + V.pool + ' 名）';
  tSideH = '';
  return true;
}

// ===== 總覽與站點模式實時無線電 Chatter（不消耗模擬 rng()，僅於總覽／站點模式輕量播放） =====
function tacHistChatterStep(inc, dt, activePlayer) {
  const H = inc && inc.hist;
  if (!H || !H.chatter || !activePlayer || dt <= 0) return;
  if (H.view !== 'ov' && H.view !== 'stn') return;
  H.chatter.nextT -= dt;
  if (H.chatter.nextT > 0) return;
  H.chatter.nextT = 9.5 + (H.chatter.idx % 5) * 1.1;

  const lines = [];
  const M = H.med;
  const R = H.routes;
  const Bs = tacHistBoards(inc);

  if (M && M.intake.length > 0) {
    lines.push(['二次檢傷官', '醫療站入口接收作業區送出傷患 ' + M.intake.length + ' 名，正進行二次檢傷分流。']);
  }
  if (M && M.queue.some((p) => p.sev === 'red')) {
    const rn = M.queue.filter((p) => p.sev === 'red').length;
    lines.push(['紅區醫療官', '紅區目前照護 ' + rn + ' 名危急傷患，已建立靜脈輸液，請後送官優先排車。']);
  }
  if (R && R.ambActors && R.ambActors.length > 0) {
    const a = R.ambActors[0];
    lines.push([
      a.cs,
      a.st === 'out'
        ? '已載運傷患駛離醫療站，沿出場道前往' + (a.hospNm || '目標醫院') + '。'
        : a.st === 'load'
          ? '已停靠醫療站裝載車道，正配合後送官上擔架。'
          : '正沿進場車道接近醫療站，請交管協助淨空路口。',
    ]);
  }
  if (H.family) {
    const famSp = tacHistLiveOf(inc, 'family');
    if (!famSp && H.family.intrusionRisk > 0.35) {
      lines.push(['醫療站', '多名焦急家屬在醫療站入口詢問傷患名單，建議開設家屬等候區引導。']);
    } else if (famSp) {
      lines.push(['家屬等候區', '家屬均已引導至等候區查核名單，現場情緒平穩。']);
    }
  }
  if (H.lz && tacHistLiveOf(inc, 'lz')) {
    const hs = H.lz.heli.st;
    lines.push([
      '降落場',
      hs === 'idle'
        ? '降落場淨空警戒維持中，風向袋與標線正常，隨時可接應直升機。'
        : '注意下洗氣流！空勤直升機正在進場起降作業！',
    ]);
  }
  if (H.vol && H.vol.total > 0) {
    lines.push(['集結官', '目前有 ' + H.vol.total + ' 名志工於現場報到協助，待命 ' + H.vol.pool + ' 名可隨時調派。']);
  }
  for (let i = 0; i < Bs.length; i++) {
    const B = Bs[i];
    if (!B.done && tacSecLeft(B) > 0) {
      lines.push([
        String.fromCharCode(65 + i) + '區指揮',
        tacHistSecShort(inc, B) + '持續搜救中，尚有 ' + tacSecLeft(B) + ' 名受困待援，救出後直轉總覽醫療站。',
      ]);
      break;
    }
  }
  if (!lines.length) {
    lines.push(['總指揮站', '各站點與作業區無線電通聯正常，持續監控風向與後送動線。']);
  }

  const pick = lines[H.chatter.idx % lines.length];
  H.chatter.idx++;
  H.chatter.last = { cs: pick[0], s: pick[1], t: S.t };
  chatSay(pick[0], pick[1], { urgent: pick[0] === '紅區醫療官' || pick[0] === '降落場' });
}

// 掃描各 AI 代理分區是否有緊急狀況需向總指揮求助
function tacHistScanEsc(inc) {
  const H = tacHistEnsure(inc);
  const E = tacHistEvEnsure(inc);
  if (!H || !E) return;
  const Bs = tacHistBoards(inc);
  let sec = -1,
    why = '';
  for (let i = 0; i < Bs.length; i++) {
    const B = Bs[i];
    if (B.done || tacHistCmdOf(inc, B) !== 'ai') continue;
    if (B.mayday) {
      sec = i;
      why = '發生 MAYDAY 人員受困，請求總指揮立即接管或增援！';
      break;
    }
    if (B.pts && B.pts.length >= 6 && tacAmbFree(inc, B) === 0) {
      sec = i;
      why = '傷患積壓 ' + B.pts.length + ' 名且救護車不足，請求由集結區調派救護支援！';
      break;
    }
    if (tacSecFire(B) >= 2.2 && tacCombatN(B) < 3) {
      sec = i;
      why = '火勢猛烈但現場兵力偏少，請求自集結區增派幫浦組或親自接管！';
      break;
    }
    if (
      B.sc &&
      B.sc.k === 'collapse' &&
      B.cells.some((x) => x.rub && !x.shore && x.vic > 0) &&
      !B.sq.some((q) => !q.down && (q.ty === 'resc' || q.usar))
    ) {
      sec = i;
      why = '瓦礫區尚未完成支撐且缺乏救助／特搜組，請求自集結區調派救助車支援！';
      break;
    }
  }
  E.escSec = sec;
  E.escWhy = why;
}

// 每幀由 tacHistStep 呼叫的 Phase 3 + 延伸系統動態更新
function tacHistOpsStep(inc, dt, activePlayer) {
  const H = tacHistEnsure(inc);
  const E = tacHistEvEnsure(inc);
  if (!H || !E) return;
  E.downWarnN = Math.max(E.downWarnN || 0, Object.keys(H.windWarn || {}).length);
  tacHistScanEsc(inc);
  if (dt <= 0) return;

  const Bs = tacHistBoards(inc);

  // 1) 集結區志工陸續集結報到（上限 12 人，設於捷運站／學校／廣場更快）
  if (H.vol && tacHistLiveOf(inc, 'stage') && H.vol.total < (H.vol.max || 12)) {
    const stgSp = tacHistLiveOf(inc, 'stage');
    const rate = stgSp && (stgSp.ty === 'mrtplaza' || stgSp.ty === 'school' || stgSp.ty === 'plaza') ? 1.35 : 1;
    H.vol.musterT -= dt * rate;
    if (H.vol.musterT <= 0) {
      H.vol.total++;
      H.vol.pool++;
      H.vol.musterT = 22;
    }
  }

  // 1.5) 警力隨時間自動增援（轄區分局波次）＋ 申請之交通隊／保安大隊／義交到場結算
  {
    const P = tacHistPolSupEnsure(inc);
    if (P) {
      if (P.reqTrafficCd > 0) P.reqTrafficCd = Math.max(0, P.reqTrafficCd - dt);
      if (P.reqBaoCd > 0) P.reqBaoCd = Math.max(0, P.reqBaoCd - dt);
      if (P.reqYijiaoCd > 0) P.reqYijiaoCd = Math.max(0, P.reqYijiaoCd - dt);

      // 隨時間自動抵達之轄區警力增援（最多 4 波，每波 +2 組空間警力）
      if (P.autoWaves < 4) {
        P.autoT = (P.autoT || 55) - dt;
        if (P.autoT <= 0) {
          P.autoWaves++;
          P.baseBonus = (P.baseBonus || 0) + 2;
          P.autoT = 65;
          // 自動補位至尚缺警力的已開站空間，減輕玩家微操負擔
          let rem = 2;
          if (H.map && H.map.spaces) {
            for (const sp of H.map.spaces) {
              if (rem <= 0) break;
              const need = tacHistSpacePolNeed(sp);
              if (sp.stations.length > 0 && sp.police < need) {
                const add = Math.min(rem, need - sp.police);
                sp.police += add;
                rem -= add;
              }
            }
          }
          radio(
            inc,
            '轄區警力',
            '第 ' +
              P.autoWaves +
              ' 波分局增援警力（+2 組）已抵達現場報到，全戰區管制上限提升至 ' +
              tacHistPoliceCap(inc) +
              ' 組！',
          );
          tSideH = tBotH = '';
        }
      }

      // 申請中增援單位（交通隊／保安大隊／義交）倒數抵達
      for (let i = P.pending.length - 1; i >= 0; i--) {
        const item = P.pending[i];
        item.eta -= dt;
        if (item.eta <= 0) {
          P.pending.splice(i, 1);
          if (item.kind === 'traffic') {
            P.trafficCap = (P.trafficCap || 0) + item.qty;
            radio(inc, '交通大隊', '增援交通警察 ' + item.qty + ' 組已到場，可派駐動線路口指揮交通消除塞車！');
          } else if (item.kind === 'bao') {
            P.baoCap = (P.baoCap || 0) + item.qty;
            if (H.family) H.family.intrusionRisk = Math.max(0, H.family.intrusionRisk - 0.3);
            radio(
              inc,
              '保安大隊',
              '增援保安大隊 ' + item.qty + ' 組已抵達（空間封鎖力 +' + item.qty * 2 + '、強化防闖入與維安）！',
            );
          } else if (item.kind === 'yijiao') {
            P.yijiaoCap = (P.yijiaoCap || 0) + item.qty;
            radio(inc, '義交中隊', '增援義交人員 ' + item.qty + ' 名已集結報到，可立即支援外圍路口疏導！');
          }
          tSideH = tBotH = '';
        }
      }
      // 保安大隊在場時持續協助壓低家屬闖入風險
      if (P.baoCap > 0 && H.family && H.family.intrusionRisk > 0) {
        H.family.intrusionRisk = Math.max(0, H.family.intrusionRisk - dt * 0.025 * P.baoCap);
      }
    }
  }

  // 2) 家屬等候區動態（隨救出／傷亡出現焦急家屬；未設家屬區會升高醫療站闖入風險）
  if (H.family) {
    const F = H.family;
    if (F.cd > 0) F.cd = Math.max(0, F.cd - dt);
    const famSp = tacHistLiveOf(inc, 'family');
    const totCase = Bs.reduce((a, b) => a + (b.resc || 0) + (b.lost || 0), 0) + (H.med ? H.med.queue.length : 0);
    const targetFam = Math.min(10, Math.floor(totCase * 0.45));
    if (F.waiting + F.reunited < targetFam) {
      F._arrT = (F._arrT || 0) + dt;
      if (F._arrT >= 8) {
        F._arrT = 0;
        F.waiting++;
      }
    }
    if (famSp) {
      const volFam = H.vol && H.vol.asg ? H.vol.asg.family || 0 : 0;
      const indoorBon = famSp.indoor ? 1.35 : 1;
      F.intrusionRisk = Math.max(0, F.intrusionRisk - dt * 0.06 * indoorBon * (1 + volFam * 0.4));
      if (volFam > 0 && F.waiting > 0) {
        F._volT = (F._volT || 0) + dt * volFam;
        if (F._volT >= 14) {
          F._volT = 0;
          F.waiting--;
          F.reunited++;
        }
      }
    } else if (F.waiting > 0) {
      F.intrusionRisk = Math.min(1, F.intrusionRisk + dt * 0.018 * Math.min(3, F.waiting));
    }
  }

  // 3) 降落場直升機航程動畫與任務完成
  if (H.lz && H.lz.heli) {
    const heli = H.lz.heli;
    if (heli.cd > 0) heli.cd = Math.max(0, heli.cd - dt);
    if (heli.st === 'inbound') {
      heli.p = Math.min(1, heli.p + dt * 0.22);
      if (heli.p >= 1) {
        heli.st = 'landed';
        heli.p = 0;
      }
    } else if (heli.st === 'landed') {
      heli.p = Math.min(1, heli.p + dt * 0.28);
      if (heli.p >= 1) {
        const idx = H.med.queue.findIndex((p) => p.id === heli.pid);
        const pat = idx >= 0 ? H.med.queue.splice(idx, 1)[0] : H.med.queue.shift();
        if (pat) {
          if (pat.pairId) for (const x of H.med.queue) if (x.pairId === pat.pairId) x.pairId = 0;
          const oB = Bs[pat.secIdx] || Bs[0];
          if (oB) oB.tx = (oB.tx || 0) + 1;
          H.med.txTotal++;
          heli.airliftN++;
          radio(
            inc,
            '空勤直升機',
            '傷患 #' + pat.id + '（' + TAC_SEVN[pat.sev] + '）已登機起飛，直飛醫學中心創傷病房！',
          );
        }
        heli.st = 'outbound';
        heli.p = 0;
      }
    } else if (heli.st === 'outbound') {
      heli.p = Math.min(1, heli.p + dt * 0.26);
      if (heli.p >= 1) {
        heli.st = 'idle';
        heli.p = 0;
        heli.pid = null;
        heli.cd = 32;
      }
    }
  }

  // 3.5) 全區靜音：敲擊聲定位期間破壞與搜索暫停
  if (E.quietT > 0) {
    E.quietT = Math.max(0, E.quietT - dt);
    if (E.quietT === 0) {
      radio(inc, '特搜組', '靜音結束，敲擊聲方位已標定，恢復開挖與破壞作業。');
      tSideH = tBotH = '';
    }
  }

  // 4) 總覽與站點模式無線電 Chatter
  tacHistChatterStep(inc, dt, activePlayer);

  if (!activePlayer) return;
  if (!E.windDone && tacHistHasPlume(inc)) {
    E.windT = Math.max(0, E.windT - dt);
    if (E.windT <= 0) tacHistWindShift(inc);
  }
  const hasActivity =
    Bs.some((B) => B.resc > 0 || B.lost > 0 || (B.pts && B.pts.length > 0)) || (H.med && H.med.queue.length > 0);
  if (!E.pressDone && !E.press && !E.mediaInc && hasActivity) {
    E.pressT = Math.max(0, E.pressT - dt);
    if (E.pressT <= 0) tacHistTriggerPress(inc);
  }
  // 一案最多出四題，不再一路追問到結案
  const maxMediaPool = Math.min(4, TAC_HIST_MEDIA_INC.length + tacHistScenIncPool(inc).length);
  if (!E.mediaInc && !E.press && hasActivity && E.mediaIncUsed.length < maxMediaPool) {
    E.mediaIncT = Math.max(0, E.mediaIncT - dt);
    if (E.mediaIncT <= 0) tacHistTriggerMediaInc(inc);
  }
}
