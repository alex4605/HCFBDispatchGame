// 歷史案件：降落場、志工指派、通聯、每幀營運、警示、結案報告與案件啟動
// 由 tac-hist-ops.js 拆出：載入順序緊接在 tac-hist-ops.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// ===== 降落場（Landing Zone / Helipad）：重症空中後送 & 緊急空投補給 =====
function tacHistLzCall(inc, mode, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.lz) return false;
  const lzSp = tacHistLiveOf(inc, 'lz');
  if (!lzSp) {
    if (!silent)
      msg = tacHistSpaceOf(inc, 'lz')
        ? '降落場仍在搭設中，完成後才能起降'
        : '請先將「降落場」配置於開闊空間（操場／停車場／體育館／碼頭等）';
    return false;
  }
  const need = tacHistSpacePolNeed(lzSp);
  if ((lzSp.police || 0) < need) {
    if (!silent) msg = '降落場淨空警力不足（需 ' + need + ' 組警力管制周邊，避免旋翼下洗氣流傷及民眾）';
    return false;
  }
  const heli = H.lz.heli;
  if (heli.st !== 'idle') {
    if (!silent) msg = '空勤直升機正在執行任務中（' + (heli.mode === 'airlift' ? '空中後送' : '空運補給') + '）';
    return false;
  }
  if (heli.cd > 0) {
    if (!silent) msg = '空勤直升機航程整備冷卻中（剩 ' + Math.ceil(heli.cd) + ' 秒）';
    return false;
  }
  if (mode === 'airlift') {
    const cand = H.med.queue
      .filter((p) => !(p.cont > 0))
      .sort((a, b) => TAC_SEVP[a.sev] - TAC_SEVP[b.sev] || (b.pri || 0) - (a.pri || 0) || a.hp - b.hp)[0];
    if (!cand) {
      if (!silent) msg = '醫療站目前無可空運之待送傷患';
      return false;
    }
    heli.st = 'inbound';
    heli.p = 0;
    heli.mode = 'airlift';
    heli.pid = cand.id;
    if (!silent) {
      msg = '🚁 已申請空勤直升機降落，執行傷患 #' + cand.id + '（' + TAC_SEVN[cand.sev] + '）重症空中後送';
      radio(
        inc,
        '降落場',
        '降落場已淨空，空勤直升機預計數秒內進場，準備空中後送傷患 #' + cand.id + '（不受地面塞車影響）！',
      );
    }
  } else {
    heli.st = 'inbound';
    heli.p = 0;
    heli.mode = 'supply';
    heli.pid = null;
    if (!silent) {
      msg = '🚁 已呼叫空運緊急輜重補給直飛降落場';
      radio(inc, '降落場', '空運緊急補給直升機進場中，將攜帶高壓氣瓶、大傷血漿耗材與飲水空投至降落場。');
    }
  }
  tSideH = '';
  return true;
}

// ===== 待命集結區志工集結與指派（搬運／醫療／照護／家屬） =====
function tacHistVolAssign(inc, role, delta, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.vol || !H.vol.asg || !(role in H.vol.asg)) return false;
  const V = H.vol;
  const roleNm = { haul: '輜重搬運', med: '醫療輔助', rehab: '照護補水', family: '家屬接待' };
  if (delta > 0) {
    if (V.pool <= 0) {
      if (!silent) msg = '集結區目前沒有可指派的待命志工';
      return false;
    }
    V.pool--;
    V.asg[role]++;
  } else if (delta < 0) {
    if (V.asg[role] <= 0) return false;
    V.asg[role]--;
    V.pool++;
  }
  if (!silent) msg = '已調整「' + roleNm[role] + '」志工為 ' + V.asg[role] + ' 名（集結待命 ' + V.pool + ' 名）';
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
  const ld = typeof tacHistLogiDist === 'function' ? tacHistLogiDist(inc) : null;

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
  if (ld && ld.airSp) {
    lines.push([
      '輜重組',
      ld.warnFar
        ? '氣瓶暨輜重區距部分站點較遠，推車搬運耗時增加，建議調整位置或增派搬運志工。'
        : '輜重推車正穩定往返醫療站、照護區與作業區補充氣瓶與耗材。',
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
        tacHistSecShort(inc, B, i) + '持續搜救中，尚有 ' + tacSecLeft(B) + ' 名受困待援，救出後直轉總覽醫療站。',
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
  if (typeof chatSay === 'function') {
    chatSay(pick[0], pick[1], { urgent: pick[0] === '紅區醫療官' || pick[0] === '降落場' });
  }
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
    if (B.pts && B.pts.length >= 6 && typeof tacAmbFree === 'function' && tacAmbFree(inc, B) === 0) {
      sec = i;
      why = '傷患積壓 ' + B.pts.length + ' 名且救護車不足，請求由集結區調派救護支援！';
      break;
    }
    if (tacSecFire(B) >= 2.2 && B.sq.length < 3) {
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
  const L = H.logi;
  if (L && (L.air <= 0 || L.med <= 0 || L.rehab <= 0)) E.dryAny = 1;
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
  if (typeof tacHistPolSupEnsure === 'function') {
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
        if (heli.mode === 'airlift') {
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
        } else if (heli.mode === 'supply') {
          L.air = 100;
          L.med = 100;
          L.rehab = 100;
          L.warnA = L.warnM = L.warnR = 0;
          heli.supplyN++;
          radio(inc, '空勤直升機', '緊急空運輜重物資已於降落場卸載完成，全戰區氣瓶／醫療／飲水補滿至 100%！');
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
  const maxMediaPool = TAC_HIST_MEDIA_INC.length + tacHistScenIncPool(inc).length;
  if (!E.mediaInc && !E.press && hasActivity && E.mediaIncUsed.length < maxMediaPool) {
    E.mediaIncT = Math.max(0, E.mediaIncT - dt);
    if (E.mediaIncT <= 0) tacHistTriggerMediaInc(inc);
  }
}

// 總覽與聯訪處側欄頂部：聯訪記者會決策卡 ＋ 聯訪突發事件卡 ＋ 分區 AI 緊急求助橫幅
function tacHistOpsAlertsHTML(inc) {
  const H = tacHistEnsure(inc);
  const E = tacHistEvEnsure(inc);
  if (!H || !E) return '';
  let h = '';
  if (E.press) {
    const P = E.press;
    h +=
      '<div class="tdec th-alert-amber">' +
      '<b>' +
      esc(P.title) +
      '</b><div class="sub">' +
      esc(P.desc) +
      '</div>' +
      P.opts
        .map(
          (o, i) =>
            '<button data-thpress="' +
            i +
            '">' +
            (i + 1) +
            '. ' +
            esc(o[0]) +
            '<span>' +
            esc(o[1]) +
            '</span></button>',
        )
        .join('') +
      '</div>';
  }
  if (E.mediaInc) {
    const MI = E.mediaInc;
    h +=
      '<div class="tdec th-alert-violet">' +
      '<b>' +
      esc(MI.title) +
      '</b><div class="sub">' +
      esc(MI.desc) +
      '</div>' +
      MI.opts
        .map(
          (o, i) =>
            '<button data-thminc="' + i + '">' + (i + 1) + '. ' + esc(o[0]) + '<span>' + esc(o[1]) + '</span></button>',
        )
        .join('') +
      '</div>';
  }
  if (E.escSec >= 0) {
    const Bs = tacHistBoards(inc);
    const B = Bs[E.escSec];
    if (B) {
      h +=
        '<div class="th-esc"><div><b>📣 分區指揮官求助 · ' +
        String.fromCharCode(65 + E.escSec) +
        ' 區（' +
        esc(tacHistSecShort(inc, B, E.escSec)) +
        '）</b><span>' +
        esc(E.escWhy) +
        '</span></div><button data-thtake="' +
        E.escSec +
        '" class="th-btn-take">⚔ 立即接管</button></div>';
    }
  }
  return h;
}

// ===== 歷史性案件戰區總指揮 AAR 評分（第五維 sc.hist ＋ 檢討 ＋ 全戰區彙總） =====
function tacHistReport(inc, B, sc, notes) {
  const H = tacHistEnsure(inc);
  const E = tacHistEvEnsure(inc);
  if (!H || !E) return null;
  const Bs = tacHistBoards(inc);
  let hs = 75;
  const R = H.routes && H.routes.metrics;
  const oneWayOk = !!(R && R.validIn && R.validOut && R.overlaps.length === 0);
  const sepEvac = oneWayOk || !!(H.evacSide && H.evacSide !== H.stageSide);
  if (oneWayOk) {
    hs += 12;
    notes.push('✓ 手拉單向分離進出場救護動線（' + R.status + '），大傷後送效率優異');
  } else if (R && R.overlaps && R.overlaps.length > 0) {
    hs -= 6;
    notes.push('進出場救護路線存在 ' + R.overlaps.length + ' 格重疊交錯，造成救護車動線打結');
  } else if (sepEvac) {
    hs += 10;
    notes.push('✓ 劃設獨立救護引導後送路線（' + TAC_SDN[H.evacSide] + '側），大傷後送流暢');
  } else if (!H.evacSide) {
    hs -= 5;
    notes.push('未指定救護引導後送路線，建議於總指揮總覽規劃進出場單向動線');
  } else {
    notes.push('救護後送路線與集結區設於同側，建議分流以減少擁擠');
  }
  const dwN = E.downWarnN || 0;
  if (dwN === 0) {
    hs += 8;
  } else {
    hs -= Math.min(16, dwN * 8);
    notes.push('有站點曾設於下風處受煙毒影響（' + dwN + ' 次警告），應隨時依風向移至上風側或室內空間');
  }
  const totLost = Bs.reduce((a, b) => a + (b.lost || 0), 0);
  const morgSp = typeof tacHistSpaceOf === 'function' ? tacHistSpaceOf(inc, 'morgue') : null;
  const clash = (H.morgue.open && H.zones.media === H.zones.morgue) || !!(morgSp && morgSp.exposure === 'high');
  if (totLost > 0) {
    if (H.morgue.open && H.morgue.exposed === 0 && !clash) {
      hs += 7;
      notes.push('✓ 遺體暫時放置處妥善搭設於低曝光空間並與聯訪處分離');
    } else {
      hs -= 10;
      notes.push(
        clash
          ? '遺體暫置處曝光度過高或與聯訪處重疊，造成媒體畫面外洩風險'
          : '現場出現罹難者但未及時開設遺體暫置處妥善安置',
      );
    }
  }
  if (H.family && tacHistLiveOf(inc, 'family')) {
    hs += 4;
    notes.push('✓ 開設家屬等候區妥善引導查核名單，避免家屬湧入醫療站');
  }
  if (H.lz && H.lz.heli && (H.lz.heli.airliftN > 0 || H.lz.heli.supplyN > 0)) {
    hs += 4;
    notes.push('✓ 善用降落場空勤支援（空運後送 ' + H.lz.heli.airliftN + ' 人／空投 ' + H.lz.heli.supplyN + ' 次）');
  }
  if (E.dryAny) {
    hs -= 8;
    notes.push('戰區輜重曾耗盡歸零，影響前線換瓶或穩傷效率');
  } else {
    hs += 5;
  }
  if (E.pressGood) hs += 5;
  sc.hist = Math.max(0, Math.min(100, Math.round(hs)));

  const totResc = Bs.reduce((a, b) => a + (b.resc || 0), 0);
  const totTx = Bs.reduce((a, b) => a + (b.tx || 0), 0);
  const takeN = Bs.filter((b, i) => (H.cmds && H.cmds[i]) === 'player').length;
  return {
    sum: [
      ['戰區分區／親自接管', Bs.length + ' 區（接管 ' + takeN + ' 區）'],
      ['全區總救出／送醫', totResc + ' / ' + totTx + (totLost ? '（罹難 ' + totLost + '）' : '')],
      ['引導後送路線', H.evacSide ? TAC_SDN[H.evacSide] + '側' + (sepEvac ? '（獨立分流）' : '（同側）') : '未指定'],
      ['戰區輜重補給', (H.logi.calls || 0) + ' 次' + (E.dryAny ? '（曾斷鏈）' : '（穩定）')],
    ],
  };
}

// 紀錄歷史性案件結案戰史至 S.histLog（相容存檔）
function tacHistLogRecord(inc, rep) {
  if (!inc || !rep) return;
  if (!Array.isArray(S.histLog)) S.histLog = [];
  if (S.histLog.some((x) => x.id === inc.id)) return;
  const Bs = tacHistBoards(inc);
  S.histLog.push({
    id: inc.id,
    day: S.day,
    k: inc.k,
    nm: inc.nm || (KIND[inc.k] && KIND[inc.k].n) || inc.k,
    grade: rep.grade,
    avg: rep.avg,
    histSc: rep.sc && rep.sc.hist !== undefined ? rep.sc.hist : rep.avg,
    resc: Bs.reduce((a, b) => a + (b.resc || 0), 0),
    tx: Bs.reduce((a, b) => a + (b.tx || 0), 0),
    lost: Bs.reduce((a, b) => a + (b.lost || 0), 0),
    secs: Bs.length,
  });
  if (S.histLog.length > 20) S.histLog.shift();
}

// ===== 局本部：歷史性重大災難專案模擬啟動與戰史檔案 =====
function tacHistLaunchScenario(key) {
  const def = TAC_HIST_SCENARIOS.find((x) => x.k === key);
  if (!def) return '未知的歷史性案件情境';
  const kind = def.kind || def.k;
  if (S.inc.some((i) => i.k === kind && (!def.secs || (i.pm && i.pm.secs === def.secs))))
    return '場上已有相同類型的歷史性案件正在處置中';
  const apArea = typeof AP !== 'undefined' ? AP : null;
  const where =
    kind === 'airlanding' && apArea
      ? (x, y) => x >= apArea.x0 && x <= apArea.x1 && y >= apArea.y0 && y <= apArea.y1
      : null;
  /** @type {Incident | null} */
  let inc = null;
  for (let t = 0; t < 8 && !inc; t++) {
    const c = spawn({ k: kind, where: t < 4 ? where : null });
    if (c && c.k !== kind) S.inc.splice(S.inc.indexOf(c), 1);
    else if (c) inc = c;
  }
  if (!inc) return '目前地圖暫無合適的臨路災點可生成此歷史性案件';
  if (def.secs) {
    inc.pm.secs = def.secs;
    inc.nm = def.n;
  }
  sel = inc.id;
  msg = '🏛 已啟動歷史性案件模擬：' + def.n + '（請由戰略地圖派遣人車，首車到場後進入總指揮！）';
  radio(inc, '119', '【歷史性重大災害通報】' + def.n + '，請立即調派先遣部隊趕赴現場並準備啟動總指揮！');
  return '';
}

function tacHistHqLaunchHTML() {
  let h =
    '<div class="shopg">🏛 歷史性重大災難模擬啟動 <span class="sub">（免經費・直接於戰略地圖出題，體驗空間總覽、9 站配置、二次檢傷與後送排程）</span></div><div class="buy hqbuy">';
  for (const sc of TAC_HIST_SCENARIOS) {
    const kind = sc.kind || sc.k;
    const busy = S.inc.some((i) => i.k === kind && (!sc.secs || (i.pm && i.pm.secs === sc.secs)));
    h +=
      '<button data-hlaunch="' +
      sc.k +
      '"' +
      (busy ? ' disabled' : '') +
      '><b>' +
      sc.ic +
      ' ' +
      sc.n +
      '</b><br><span class="sub">' +
      (busy ? '此情境已在場上處置中' : sc.d) +
      '</span></button>';
  }
  h += '</div>';
  return h;
}

function tacHistHqLogHTML() {
  const logs = Array.isArray(S.histLog) ? S.histLog : [];
  if (!logs.length) return '';
  let h =
    '<div class="shopg">📜 本局歷史性案件戰史紀錄 <span class="sub">（共 ' +
    logs.length +
    ' 場）</span></div><div class="twater" style="margin-bottom:8px">';
  for (const r of logs.slice(-6).reverse()) {
    h +=
      '<div class="row"><span>第 ' +
      r.day +
      ' 日 · <b>' +
      esc(r.nm) +
      '</b>（' +
      r.secs +
      ' 分區）</span><span><b>' +
      r.grade +
      ' 級</b>（' +
      r.avg +
      ' 分 · 總指揮 ' +
      r.histSc +
      '）· 救 ' +
      r.resc +
      '／送 ' +
      r.tx +
      (r.lost ? '／亡 ' + r.lost : '') +
      '</span></div>';
  }
  h += '</div>';
  return h;
}
