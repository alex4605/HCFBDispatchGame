// @ts-check
// 歷史性案件站點 2D 視圖主繪製與場內點擊操作
'use strict';
// 進入某已設置站點的專屬 2D 俯視圖
function tacHistOpenStation(inc, stnKey) {
  const H = tacHistEnsure(inc);
  if (!H) return false;
  tacHistMapEnsure(inc);
  const sp = tacHistSpaceOf(inc, stnKey);
  if (!sp) {
    const meta = tacHistStnMeta(stnKey);
    msg = '請先將「' + (meta ? meta.n : stnKey) + '」拖放至周邊空間，再進入 2D 視圖';
    return false;
  }
  H.view = 'stn';
  H.stnView = stnKey;
  TAC.sq = null;
  TAC.ms = [];
  TAC.ord = null;
  TAC.pin = null;
  TAC.hov = null;
  tTopH = tWarnH = tSideH = tBotH = '';
  return true;
}

// ===== 站點專屬 2D 俯視圖主繪製函式 =====
function tacHistDrawStationView(g, W, H, inc, T) {
  const HS = tacHistEnsure(inc);
  if (!HS) return;
  tacHistMapEnsure(inc);
  const stnKey = HS.stnView || 'icp';
  const meta = tacHistStnMeta(stnKey) || { k: stnKey, ic: '🏛', n: '站點視圖', col: '#38bdf8' };
  const sp = tacHistSpaceOf(inc, stnKey);
  TAC.hits = [];

  g.fillStyle = '#0b1118';
  g.fillRect(0, 0, W, H);

  // 頂部導覽列幾何
  const hdrH = 44;
  const pad = 14;
  const radioH = 22;
  const botAreaY = H - radioH - 8;

  // 主 2D 場地矩形：依場地真實尺寸（公尺）取最大可容比例尺，場地維持真實長寬比置中；
  // 四周保留至少一段人行道＋鄰房，南側（大門）保留人行道與聯外道路可視帶
  const vm = (sp && tacHistVenueM(sp)) || [60, 40];
  // 兩側與後方各保留：人行道 3 m＋巷道 6 m＋鄰房 8 m；南側保留人行道 3 m＋半條聯外道路 7 m
  const fit = Math.max(1, Math.min((W - 8) / (vm[0] + 34), (botAreaY - hdrH - 4) / (vm[1] + 3 + 6 + 8 + 3 + 7))),
    // 醫療站拉近到看得清楚傷患與處置（tac-hist-medstn-draw.js），比例仍是真實尺寸
    near =
      sp && (stnKey === 'treat' || stnKey === 'treat2')
        ? tacHistMedZoom(sp, stnKey, vm, fit, W, botAreaY - hdrH)
        : null,
    ppm = near ? near.ppm : fit;
  TAC_HIST_PPM = ppm;
  const aw = vm[0] * ppm,
    ah = vm[1] * ppm;
  const ax = (W - aw) / 2 + (near ? near.dx : 0);
  const ay = near ? botAreaY - TAC_MST.road * ppm - ah + near.dy : Math.max(hdrH + 17 * ppm, botAreaY - 10 * ppm - ah);
  const V0 = { ax, ay, aw, ah };
  TAC_HIST_GATE = { x: ax + aw / 2, y: ay + ah };
  TAC_HIST_OUTDOOR = !!(sp && !sp.indoor);
  // 北側不可用帶（公尺）：碼頭水域＋岸緣、貨櫃堆疊、變電設備禁入區
  V0.resM = sp ? { pier: 10, containeryard: 15, substation: vm[1] * 0.32 }[sp.ty] || 0 : 0;
  const Mm = (m) => m * ppm;

  // 繪製站點外部真實都市街景（鄰近無關民宅屋頂＋前方聯外馬路＋斑馬線＋警戒巡邏車）
  if (sp) {
    tacHistDrawStnSurroundings(g, sp, W, H, hdrH, botAreaY, ax, ay, aw, ah, T);
  }

  // 頂部導覽列
  g.fillStyle = 'rgba(15,23,34,.96)';
  g.fillRect(0, 0, W, hdrH);
  g.strokeStyle = 'rgba(56,189,248,.35)';
  g.beginPath();
  g.moveTo(0, hdrH);
  g.lineTo(W, hdrH);
  g.stroke();

  const backW = 128,
    backH = 28;
  g.save();
  g.fillStyle = 'rgba(30,41,59,.96)';
  scRR(g, pad, 8, backW, backH, 6);
  g.fill();
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = '#e0f2fe';
  g.font = '700 11.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('← 返回總指揮總覽', pad + backW / 2, 22);
  g.restore();
  TAC.hits.push({ t: 'hstn_back', x: pad, y: 8, w: backW, h: backH });

  g.fillStyle = '#f8fafc';
  g.font = '700 13.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(meta.ic + ' ' + meta.n + ' · 2D 俯視作業圖', pad + backW + 14, 15);
  if (sp) {
    const need = tacHistSpacePolNeed(sp);
    const ws = tacHistWindStatus(inc, sp.side);
    const wTxt = ws === 'up' ? '上風' : ws === 'down' ? (sp.indoor ? '下風（室內抗煙）' : '⚠下風露天') : '側風';
    g.fillStyle = '#94a3b8';
    g.font = '11px ' + FONT;
    tacTxtFit(
      g,
      sp.ic +
        ' ' +
        sp.name +
        '（' +
        TAC_SDN[sp.side] +
        '側 · ' +
        wTxt +
        '） · 容量 ' +
        sp.stations.length +
        '/' +
        sp.size +
        ' · 曝光' +
        TAC_HIST_EXP_N[sp.exposure] +
        ' · ' +
        sp.exits +
        '出口 · 警力 ' +
        sp.police +
        '/' +
        need,
      pad + backW + 14,
      32,
      W - pad * 2 - backW - 18,
    );
  }

  if (!sp) {
    g.fillStyle = '#94a3b8';
    g.font = '600 14px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('此站點目前尚未設置，請返回總指揮總覽拖放至周邊空間', W / 2, H / 2);
    return;
  }

  // 拉近時場地比畫面大，不要蓋到上方導覽列與底部無線電
  g.save();
  g.beginPath();
  g.rect(0, hdrH, W, botAreaY - hdrH);
  g.clip();
  tacHistDrawSpaceShell(g, sp, ax, ay, aw, ah, T);
  tacSkyHistStn(g, inc, sp, [ax, ay, aw, ah], W, hdrH, botAreaY);
  if (TAC_HIST_OUTDOOR) skyScene(g, 'h' + inc.id + sp.id, null, 0.6); // 四角有照明燈

  const Bs = tacHistBoards(inc);

  // 同空間共駐：切分作業分區，本站使用自己的分區 VS，其他站以淡化實景呈現
  const slots = tacHistCoSlots(sp, V0, ppm);
  const VS = (slots && slots[stnKey]) || V0;
  if (slots) {
    tacHistDrawCoDividers(g, slots, ppm);
    for (const k of slots._order) if (k !== stnKey) tacHistDrawCoGhost(g, k, slots[k], inc, T, Bs[0], ppm, sp);
    // 本站分區外框
    g.save();
    g.strokeStyle = meta.col || '#38bdf8';
    g.lineWidth = 1.5;
    g.setLineDash([6, 4]);
    g.strokeRect(VS.ax + 1, VS.ay + 1, VS.aw - 2, VS.ah - 2);
    g.setLineDash([]);
    g.restore();
    if (stnKey === 'lz' && (VS.wm < 45 || VS.hm < 45)) {
      g.save();
      g.fillStyle = 'rgba(127,29,29,.9)';
      scRR(g, VS.ax + 6, VS.ay + VS.ah - 30, VS.aw - 12, 22, 4);
      g.fill();
      g.fillStyle = '#fecaca';
      g.font = '700 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      tacTxtFit(
        g,
        '⚠ 分區僅 ' + Math.round(VS.wm) + '×' + Math.round(VS.hm) + ' m，不足 45 m 安全區：旋翼下洗恐吹動鄰區帳篷',
        VS.ax + VS.aw / 2,
        VS.ay + VS.ah - 19,
        VS.aw - 20,
      );
      g.restore();
    }
  }

  // 各站點的 2D 俯視圖（tac-hist-stn-views.js）
  const X = { HS, stnKey, meta, sp, hdrH, botAreaY, ppm, aw, ax, ay, V0, Mm, Bs, slots, VS };
  if (stnKey === 'icp') tacHistStnIcp(g, W, H, inc, T, X);
  else if (stnKey === 'treat' || stnKey === 'treat2') tacHistStnTreat(g, W, H, inc, T, X);
  else if (stnKey === 'rehab') tacHistStnRehab(g, W, H, inc, T, X);
  else if (stnKey === 'stage') tacHistStnStage(g, W, H, inc, T, X);
  else if (stnKey === 'media') tacHistStnMedia(g, W, H, inc, T, X);
  else if (stnKey === 'morgue') tacHistStnMorgue(g, W, H, inc, T, X);
  else if (stnKey === 'air') tacHistStnAir(g, W, H, inc, T, X);
  else if (stnKey === 'family') tacHistStnFamily(g, W, H, inc, T, X);
  else if (stnKey === 'lz') tacHistStnLz(g, W, H, inc, T, X);

  tacSkyHistStnRain(g, sp, [ax, ay, aw, ah], W, hdrH, botAreaY);
  g.restore();

  // 站點視圖底部即時無線電 Chatter 條
  const rY = H - radioH - 6;
  const lastC = HS.chatter && HS.chatter.last;
  const rText = lastC ? '📻 [' + lastC.cs + '] ' + lastC.s : '📻 [總指揮站] 各站點與作業區無線電通聯正常';
  g.save();
  g.fillStyle = 'rgba(15,23,34,.92)';
  scRR(g, pad, rY, W - pad * 2, radioH, 5);
  g.fill();
  g.strokeStyle = 'rgba(56,189,248,.28)';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = '#bae6fd';
  g.font = '600 10.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  tacTxtFit(g, rText, pad + 10, rY + radioH / 2, W - pad * 2 - 20);
  g.restore();
}

// ===== 站點 2D 視圖畫布點擊處理 =====
function tacHistStnCanvasClick(inc, hit) {
  if (!hit || !inc) return false;
  const H = tacHistEnsure(inc);
  if (!H) return false;
  if (hit.t === 'hstn_back') {
    tacHistOpenOverview(inc);
    tacUI();
    return true;
  }
  if (hit.t === 'hstn_co') {
    if (tacHistOpenStation(inc, hit.k)) tacUI();
    return true;
  }
  if (hit.t === 'hstn_pat') {
    if (H.med) {
      H.med.selPid = hit.pid;
      if (hit.sev) H.med.medTab = hit.sev;
      msg = '已選取傷患 #' + hit.pid + '（請於右側醫療官／後送官面板操作穩傷、併車與排程）';
    }
    tSideH = '';
    tacUI();
    return true;
  }
  if (hit.t === 'hstn_stg') {
    const u = S.units.find((x) => x.id === hit.uid && x.inc === inc.id);
    if (u) {
      const idx = tacHistPickBestSec(inc, u);
      tacHistSendFromStage(inc, u.id, idx);
      tacUI();
    }
    return true;
  }
  return false;
}

// 戰區全域切換某 ICS 幕僚
function tacHistToggleRoleAll(inc, roleKey) {
  const Bs = tacHistBoards(inc);
  if (!Bs.length) return false;
  const cur = Bs.some((B) => B.role && B.role[roleKey]);
  const nxt = !cur;
  let ok = false;
  for (const B of Bs) {
    if (!B.st || !B.st.icp) continue;
    if (nxt) {
      if (B.staffOff) delete B.staffOff[roleKey];
      tacRoleSet(inc, B, roleKey, true);
      if (B.role && B.role[roleKey]) ok = true;
    } else {
      (B.staffOff || (B.staffOff = {}))[roleKey] = 1;
      tacRoleSet(inc, B, roleKey, false);
      ok = true;
    }
  }
  tSideH = tBotH = '';
  return ok;
}

// 照護區一鍵召回所有疲勞過高且空閒的小組至屋外休整
function tacHistRecallFatigued(inc) {
  const Bs = tacHistBoards(inc);
  let n = 0;
  for (const B of Bs) {
    for (const q of B.sq) {
      if (!q.down && !q.carry && tacIn(q) && q.fat >= 0.55) {
        if (tacOrder(inc, q, 'exit', -1, 0, true)) n++;
      }
    }
  }
  msg = n ? '已令 ' + n + ' 組疲勞小組退勤前往後勤照護區降溫休整' : '目前室內無疲勞超過 55% 之小組需立即退勤';
  if (n) radio(inc, '後勤照護區', '已通知 ' + n + ' 組高疲勞人員退勤至後勤照護區補水降溫。');
  tSideH = '';
  return n;
}
