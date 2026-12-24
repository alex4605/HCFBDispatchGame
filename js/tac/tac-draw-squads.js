// 戰術現場繪圖：小組人員、頭燈胸燈、名牌與對話泡泡（進度條與水柱在 tac-draw-hud.js）
'use strict';

/** 這個位置在哪個房間 @param {number[]} p @returns {number[] | null} x, y, w, h, 房間編號 */
function tacRoomAt(B, G, p) {
  for (const n of B.L.N) {
    const r = G.r(n.c);
    if (p[0] >= r[0] && p[1] >= r[1] && p[0] <= r[0] + r[2] && p[1] <= r[1] + r[3]) return [...r, n.c];
  }
  return null;
}
/** 各小組：人員、器材、名牌與進度 */
/** 氣量燈的顏色：過半綠、過四分之一黃、以下紅 @param {number} air 0–1 */
const tacAirCol = (air) => (air >= 0.5 ? '74,222,128' : air >= 0.25 ? '251,191,36' : '248,72,66');
/** 最高級背架（數位氣量顯示＋遙測 SCBA）背上的氣量燈：同伴從後面一眼看出剩多少氣；低於四分之一快閃 */
function tacAirLed(g, x, y, a, r, air, T) {
  const low = air < 0.25;
  if (low && (T * 3) % 1 > 0.55) return;
  const lx = x - Math.cos(a) * r * 0.86,
    ly = y - Math.sin(a) * r * 0.86,
    c = tacAirCol(air);
  for (const [k, al] of [
    [low ? 0.75 : 0.55, 0.3],
    [0.25, 1],
  ]) {
    g.fillStyle = 'rgba(' + c + ',' + al + ')';
    g.beginPath();
    g.arc(lx, ly, r * k, 0, TAU);
    g.fill();
  }
}
function tacDrawSquads(g, inc, B, G, TP, vf, t, T) {
  skyCrewChest(g, 't' + inc.id + '|' + vf);
  // 小組
  const fr = tacPR(t),
    slot = {};
  TAC.sqp = {};
  const LBL = (TAC.lblPre || []).slice(); // LBL：這一幀已畫的名牌框（避免屋外小組名牌疊在一起；含車名與畫面外標示）
  // 顯示位置平滑追隨目標位置（換位、換樓層時不瞬移），朝向依實際移動方向平滑轉動
  // RTF／精神急症高危現場：防彈裝備取在場車輛最高等級（與 tac-rtf.js 減傷計算一致）
  const hiRisk = !!(B.rtf || B.psych);
  let rtfArm = 0;
  if (hiRisk) {
    for (const q of B.sq) if (q.vcfg && q.vcfg.rtfArmor > rtfArm) rtfArm = q.vcfg.rtfArmor;
    for (const u of onScene(inc))
      if (u.st === 'work' && u.vstats && u.vstats.rtfArmor > rtfArm) rtfArm = u.vstats.rtfArmor;
  }
  const armKind = rtfArm >= 0.7 ? 'plate' : rtfArm > 0 ? 'iiia' : '';
  const gsD = hqGearStats();
  const now = performance.now(),
    fdt = Math.min(0.1, (now - (TAC.vt || now)) / 1000);
  TAC.vt = now;
  TAC.vis = TAC.vis || {};
  for (const q of B.sq) {
    if (q.ty === 'ladder') continue;
    const key = q.f < 0 ? 'out' + q.side : q.f + ',' + q.c,
      k = (slot[key] = (slot[key] || 0) + 1);
    const p0 = tacSqPos(B, G, q, k - 1);
    if (!p0) {
      delete TAC.vis[q.u];
      continue;
    }
    let v = TAC.vis[q.u];
    if (!v || v.vf !== TAC.vf || Math.hypot(p0[0] - v.x, p0[1] - v.y) > t * (q.task === 'decon' ? 10 : 3))
      v = TAC.vis[q.u] = { x: p0[0], y: p0[1], a: -Math.PI / 2, sp: 0, vf: TAC.vf };
    const kk = 1 - Math.exp(-fdt * (TAC.spd >= 1 ? 14 : 9)),
      nx = v.x + (p0[0] - v.x) * kk,
      ny = v.y + (p0[1] - v.y) * kk,
      sp = fdt > 0 ? Math.hypot(nx - v.x, ny - v.y) / fdt : 0;
    if (sp > 6) {
      const ta = Math.atan2(ny - v.y, nx - v.x);
      let da = ta - v.a;
      while (da > Math.PI) da -= TAU;
      while (da < -Math.PI) da += TAU;
      v.a += da * Math.min(1, fdt * 10);
    }
    v.x = nx;
    v.y = ny;
    v.sp = v.sp + (sp - v.sp) * Math.min(1, fdt * 8);
    const p = [v.x, v.y];
    const n = Math.min(4, q.n),
      sel = TAC.sq === q.u || TAC.ms.indexOf(q.u) >= 0,
      moving = q.mt > 0 || q.wkS > 0 || v.sp > 6;
    TAC.sqp[q.u] = p;
    const tgt = q.f === q.tf && q.c === q.tc && q.f >= 0 ? G.ctr(q.c) : null;
    let a = moving ? v.a : q.f >= 0 ? v.a : -Math.PI / 2;
    const qun = tacUidN(q.u);
    // 精神急症：救護組在患者身旁作業時面向患者
    {
      const P = B.psych;
      if (P && !moving && P.pat && P.pat.f === q.f && P.pat.c === q.c && P.pat.vgx !== undefined)
        a = Math.atan2(G.by + P.pat.vgy * G.t - p[1], G.bx + P.pat.vgx * G.t - p[0]);
    }
    if (q.task === 'attack' && q.line && tgt) a = -Math.PI / 2 + Math.sin(T * 0.7 + qun) * 0.9;
    if (sel) {
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(p[0], p[1], fr * 3.2, 0, TAU);
      g.stroke();
    }
    if (q.down) {
      const pul = 0.5 + 0.5 * Math.sin(T * 8);
      g.fillStyle = 'rgba(226,86,79,' + (0.3 + 0.35 * pul).toFixed(2) + ')';
      g.beginPath();
      g.arc(p[0], p[1], fr * 4, 0, TAU);
      g.fill();
    }
    if (q.ty === 'robot') {
      g.save();
      g.translate(p[0], p[1]);
      g.rotate(a);
      g.fillStyle = '#6b7f96';
      scRR(g, -fr * 1.6, -fr * 1.1, fr * 3.2, fr * 2.2, 2);
      g.fill();
      g.fillStyle = '#222';
      g.fillRect(-fr * 1.6, -fr * 1.4, fr * 3.2, fr * 0.4);
      g.fillRect(-fr * 1.6, fr * 1, fr * 3.2, fr * 0.4);
      g.fillStyle = '#c9d3e0';
      g.fillRect(fr * 0.8, -fr * 0.25, fr * 1.4, fr * 0.5);
      g.restore();
    } else if (q.ty === 'boat') {
      g.save();
      g.translate(p[0], p[1]);
      g.rotate(a);
      g.fillStyle = 'rgba(186,230,253,.35)';
      g.beginPath();
      g.ellipse(-fr * 2.2, 0, fr * 1.4, fr * 0.8, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#ea580c';
      scRR(g, -fr * 2.4, -fr * 1.3, fr * 4.8, fr * 2.6, fr * 1.2);
      g.fill();
      g.strokeStyle = '#fef3c7';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#1e293b';
      scRR(g, -fr * 1.4, -fr * 0.7, fr * 2.6, fr * 1.4, fr * 0.4);
      g.fill();
      if (q.bCarry && q.bCarry.length) {
        g.fillStyle = '#fde047';
        g.beginPath();
        g.arc(fr * 0.4, 0, fr * 0.55, 0, TAU);
        g.fill();
      }
      g.restore();
    } else {
      const pr0 = tacTaskProg(inc, B, q),
        gear = tacGearing(B, q),
        isEms = q.ty === 'ems' || q.ty === 'med',
        isTc = !!q.tcert,
        role = isTc ? 'tcert' : q.ty === 'resc' ? 'rescue' : isEms ? 'ems' : 'fire',
        hazLv = isTc || q.sdb ? '' : q.ppe || '',
        lampBox = q.f >= 0 && !B.out && q.f < B.F && !q.mil ? tacRoomAt(B, G, p) : null,
        lampX = lampBox && tacCel(B, vf, lampBox[4]),
        lampK = lampBox ? skyRoomDark(B, vf, lampX, tacPowerOn(inc), tacRoomLit(inc, B, vf, lampBox[4])) : 0;
      for (let i = 0; i < n; i++) {
        // 救護分工：ALS 組由第一員（高級救護技術員）背心電監視器；鳳凰義消協勤時最後一員是義消，攜鏟式擔架
        const emsR =
          q.ty !== 'ems' ? '' : q.volEms && i === n - 1 ? 'vol' : (q.als || q.volEms) && i === 0 ? 'als' : '';
        // 停車整裝：消防／救助隊員在車側背氣瓶、戴面罩；救護人員剛下車即穿救護背心取救護包
        const gm = gear ? tacGearMember(B, q, i, n, fr, T) : null;
        if (gm && gm.hide) continue;
        if (gm) {
          if (!isEms && !isTc && gm.cyl) tacScbaProp(g, gm.cyl[0], gm.cyl[1], fr, gm.a);
          tacMan(g, gm.x, gm.y, fr, '#f3c43b', gm.a, {
            scba: !isEms && !isTc && !q.sdb && gm.scba,
            role,
            lead: i === 0 && !isEms && !isTc,
            rookie: !!q.rookie,
            hiRisk,
            armor: armKind,
            stab: !!(gsD && gsD.ems.stabVest),
            kit:
              !isEms || gm.pose === 'hands'
                ? undefined
                : gm.kit !== undefined
                  ? gm.kit
                  : emsR === 'vol'
                    ? 4
                    : emsR === 'als'
                      ? 1
                      : i % 4,
            emsR,
            act: gm.act,
            pose: gm.pose,
            t: T + i * 0.37 + qun * 0.11,
            haz: hazLv,
          });
          continue;
        }
        // 行進時成縱隊、步伐擺動；靜止時散開成小圈
        const gait = moving ? Math.sin(T * 11 + i * 1.7) : 0,
          sp2 = moving ? 1.9 : 1.5,
          lat = moving ? ((i % 2) - 0.5) * fr * 1.1 : Math.sin(i * 2.1 + qun) * fr * 1.3;
        // 精神急症約束與擔架搬運：成員各有固定站位
        const pc = B.psych ? tacPsychCrewAt(G, B, q, i, p, a, fr, gait) : null;
        const ox = pc
            ? pc.x - p[0]
            : Math.cos(a) * (-i * fr * sp2) + Math.cos(a + Math.PI / 2) * lat + Math.cos(a) * gait * fr * 0.15,
          oy = pc
            ? pc.y - p[1]
            : Math.sin(a) * (-i * fr * sp2) + Math.sin(a + Math.PI / 2) * lat + Math.sin(a) * gait * fr * 0.15;
        let act =
          q.down || q.carry || q.psychCarry
            ? ''
            : tacSqAct(pr0, i, moving) ||
              (!moving && i === 0 && (q.task === 'idle' || q.task === 'station') ? 'radio' : '');
        // 全組個人型熱顯像儀：每個人都在掃，不必一人看一人回報
        if (act === 'radio' && i % 2 && !q.mil && q.vcfg && q.vcfg.ticLv >= 3 && tacSqAct(pr0, 0, moving) === 'search')
          act = 'search';
        if (q.mil) {
          g.save();
          g.translate(p[0] + ox, p[1] + oy);
          g.rotate(q.down ? a + Math.PI / 2 : a + gait * 0.18);
          tacRtfOfficer(g, q.milTier || 'infantry', fr, {
            step: gait,
            gun: null,
            hands: !!(q.carry || q.task === 'search' || q.task === 'clear'),
            lead: i === 0,
            radio: act === 'radio' ? T : 0,
            cbrn: tacMilMask(B, q),
          });
          g.restore();
          continue;
        }
        const ma = q.down ? a + Math.PI / 2 : (pc ? pc.a : a) + gait * (pc ? 0.08 : 0.18),
          scba = !isEms && !isTc && !q.sdb && (q.f >= 0 || q.task === 'rit' || act === 'mask');
        if (lampBox) skyCrewLamp(g, lampBox, p[0] + ox, p[1] + oy, ma, fr, lampK, lampX.s || 0, !isEms);
        tacMan(g, p[0] + ox, p[1] + oy, fr, '#f3c43b', ma, {
          scba,
          step: gait,
          role,
          lead: i === 0 && !isEms && !isTc,
          rookie: !!q.rookie,
          hiRisk,
          armor: armKind,
          stab: !!(gsD && gsD.ems.stabVest),
          kit: !isEms ? undefined : emsR === 'vol' ? 4 : emsR === 'als' ? 1 : i % 4,
          emsR,
          act,
          gl: act ? tacGearLv(B, q, act, pr0) : undefined,
          t: T + i * 0.37 + qun * 0.11,
          pose:
            q.carry || q.psychCarry
              ? 'carry'
              : !moving && (q.task === 'deesc' || q.task === 'assess' || q.task === 'restrain')
                ? q.task
                : '',
          haz: hazLv,
          down: !!q.down,
        });
        if (lampBox) skyLampDot(g, p[0] + ox, p[1] + oy, ma, fr, lampK);
        if (scba && q.vcfg && q.vcfg.scbaLed) tacAirLed(g, p[0] + ox, p[1] + oy, ma, fr, q.air, T);
      }
      // 特搜搜救犬：瓦礫／倒塌／山搜現場隨領犬員，生命探測時鬆繩嗅聞、鎖定氣味趴下吠叫
      if (tacK9SarOn(B, q)) {
        const srch = q.task === 'locate' || (!!B.sar && q.task === 'search');
        const d = tacK9SarPos(p, a, srch ? tgt : null, fr, T, srch ? (pr0 ? pr0.p || 0 : 0) : null, moving, qun);
        if (!d.off)
          tacK9Leash(
            g,
            p[0] + Math.cos(a - Math.PI / 2) * fr * 0.6,
            p[1] + Math.sin(a - Math.PI / 2) * fr * 0.6,
            d.x,
            d.y,
            fr,
          );
        g.save();
        g.translate(d.x, d.y);
        g.rotate(d.a);
        tacK9Dog(g, fr, { kind: 'sar', pose: d.pose, step: d.step || 0, t: T + qun, bark: d.bark });
        g.restore();
      }
    }
    if (q.task === 'sky' && q.line && q.pf > 0 && q.lf === vf) {
      const tp2 = TAC.tp && TAC.tp[q.u],
        c2 = G.ctr(q.lc);
      if (tp2) {
        const fm = !!q.foam;
        if (fm) tacFoamPad(g, c2[0], c2[1], G.t * 0.22, T, q.u);
        for (let k = 0; k < 12; k++) {
          const ph = (T * (fm ? 1.7 : 2.8) + k / 12) % 1,
            sp = ((k % 3) - 1) * 0.1;
          const ex = tp2[0] + (c2[0] - tp2[0]) * ph,
            ey = tp2[1] + (c2[1] - tp2[1]) * ph - Math.sin(ph * Math.PI) * (fm ? 14 : 22);
          tacJetDot(g, ex + sp * 24, ey, fm ? 3.5 + ph * 5 : 2.5 + ph * 7, fm, k, ph);
        }
      }
    }
    if (q.task === 'trans' && q.line && q.pf > 0 && q.lf === vf && q.side === q.ws) {
      const c2 = G.ctr(q.lc);
      if (q.tHold) {
        const w = tacWinPt(G, q.lc, q.ws);
        g.save();
        g.strokeStyle = 'rgba(125,179,232,.55)';
        g.lineWidth = 1.4;
        g.setLineDash([4, 4]);
        g.beginPath();
        g.moveTo(p[0], p[1]);
        g.lineTo(w[0], w[1]);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = 'rgba(16,22,30,.82)';
        const lb = '警戒・' + (q.tWhy || '待射');
        g.font = '600 9px ' + FONT;
        const tw = g.measureText(lb).width + 8;
        const mx = (p[0] + w[0]) / 2,
          my = (p[1] + w[1]) / 2 - 8;
        g.fillRect(mx - tw / 2, my - 6, tw, 13);
        g.fillStyle = '#9ecbf2';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(lb, mx, my + 0.5);
        g.restore();
      } else {
        const fm = !!q.foam;
        if (fm) tacFoamPad(g, c2[0], c2[1], G.t * 0.2, T, q.u);
        for (let k = 0; k < 8; k++) {
          const ph = (T * (fm ? 1.5 : 2.4) + k / 8) % 1,
            sp = ((k % 3) - 1) * 0.12;
          const ex = p[0] + (c2[0] - p[0]) * ph,
            ey = p[1] + (c2[1] - p[1]) * ph - Math.sin(ph * Math.PI) * (fm ? 7 : 12);
          tacJetDot(g, ex + sp * 20, ey, fm ? 3 + ph * 4 : 2 + ph * 6, fm, k, ph);
        }
      }
    }
    // 統一作業進度條／阻塞警示（取代零星進度條，涵蓋所有非移動作業）
    if (q.mk && tacIn(q) && !q.down) {
      g.strokeStyle = 'rgba(125,211,232,.75)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(p[0], p[1], fr * 1.9, 0, TAU);
      g.stroke();
    }
    if (q.task === 'attack' && q.line && q.pf > 0 && !q.burst && tgt && !q.down) {
      // 水線：細長水柱、末端散開；泡沫線：較短、較慢的乳白團塊，前方堆出泡沫毯
      const fm = !!q.foam,
        rch = t * (fm ? 0.3 : 0.4) * Math.max(0.25, q.pf);
      if (fm) tacFoamPad(g, p[0] + Math.cos(a) * (fr * 2 + rch), p[1] + Math.sin(a) * (fr * 2 + rch), fr * 1.4, T, q.u);
      else {
        // 水柱主幹（實心細線，壓力越高越長）
        g.strokeStyle = 'rgba(186,220,250,.55)';
        g.lineWidth = Math.max(1, fr * 0.28);
        g.beginPath();
        g.moveTo(p[0] + Math.cos(a) * fr * 1.6, p[1] + Math.sin(a) * fr * 1.6);
        g.lineTo(p[0] + Math.cos(a) * (fr * 2 + rch * 0.7), p[1] + Math.sin(a) * (fr * 2 + rch * 0.7));
        g.stroke();
      }
      for (let k = 0; k < (fm ? 6 : 8); k++) {
        const ph = (T * (fm ? 1.3 : 2.4) + k / (fm ? 6 : 8)) % 1,
          sp = ((k % 3) - 1) * (fm ? 0.18 : 0.25) * ph;
        tacJetDot(
          g,
          p[0] + Math.cos(a + sp) * (fr * 2 + ph * rch),
          p[1] + Math.sin(a + sp) * (fr * 2 + ph * rch),
          fm ? fr * (0.55 + ph * 0.5) : fr * (0.22 + ph * 0.75),
          fm,
          k,
          ph,
        );
      }
    }
    // 精神急症的當事人由場景疊圖畫在編組旁邊（tac-psych-carry.js），這裡不再畫擔架或跟隨的民眾
    if (q.carry && q.escort && !q.psychCarry) {
      const cnt = Math.min(2, q.carry);
      for (let ci = 0; ci < cnt; ci++) {
        const gait = moving ? Math.sin(T * 11 + ci * 2.3 + 1.4) : 0;
        const back = (1.55 + ci * 1.45) * fr,
          lat = (ci === 0 ? 1.25 : -1.25) * fr;
        const cx = p[0] - Math.cos(a) * back + Math.cos(a + Math.PI / 2) * lat,
          cy = p[1] - Math.sin(a) * back + Math.sin(a + Math.PI / 2) * lat;
        if (q.buddyMask) {
          // 共生面罩高壓呼吸管：從消防員氣瓶連接至民眾面罩
          const sx = p[0] - Math.cos(a) * fr * 0.45,
            sy = p[1] - Math.sin(a) * fr * 0.45,
            tx = cx + Math.cos(a) * fr * 0.52,
            ty = cy + Math.sin(a) * fr * 0.52;
          const mx = (sx + tx) / 2 + Math.cos(a + Math.PI / 2) * fr * 0.45,
            my = (sy + ty) / 2 + Math.sin(a + Math.PI / 2) * fr * 0.45;
          g.strokeStyle = 'rgba(56,189,248,.92)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(sx, sy);
          g.quadraticCurveTo(mx, my, tx, ty);
          g.stroke();
        }
        tacVicDraw(g, cx, cy, fr, a + gait * 0.15, {
          pose: 'stand',
          walk: gait,
          buddyMask: !!q.buddyMask,
          seed: tacUidN(q.u) + ci + 5,
          uni: B.T && B.T.uni,
          T,
        });
      }
    } else if (q.carry && !q.psychCarry) {
      tacVicDraw(g, p[0] - Math.cos(a) * fr * 1.9, p[1] - Math.sin(a) * fr * 1.9, tacVicSc(t), a, {
        pose: 'carry',
        seed: tacUidN(q.u) || 1,
        uni: B.T && B.T.uni,
        T,
      });
    }
    if (q.carryGas) {
      tacGasCylDraw(
        g,
        p[0] + Math.cos(a + Math.PI / 2) * fr * 1.8,
        p[1] + Math.sin(a + Math.PI / 2) * fr * 1.8,
        0.7,
        'carry',
        T,
      );
    }
    const pr = tacTaskProg(inc, B, q),
      // 在自己的車旁整裝：車名已標在車上、步驟寫在看板，平面圖只畫進度條
      atVeh = q.f < 0 && !sel && !q.down && !q.off && !tacReady(q);
    if (pr)
      tacCard(g, p[0], p[1] + fr * 2.2, () =>
        tacDrawTaskBar(g, p[0], p[1] + fr * 2.2, pr, T, sel ? undefined : LBL, atVeh),
      );
    g.font = '10px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    const dcTag = q.task === 'decon' ? (q.dqw ? '⏳排隊除污 ' : '🚿除污中 ') : '';
    const escTag = q.escort && q.carry ? (q.escWait ? '🔥避熱待援 ' : q.buddyMask ? '🫧共生面罩 ' : '🚶引導民眾 ') : '';
    const lt =
        (q.down ? 'MAYDAY ' : '') +
        (q.rtfLock ? 'RTF🔒 ' : '') +
        escTag +
        (q.carryGas ? '🛢️搬瓦斯 ' : '') +
        dcTag +
        (q.task === 'rit' || q.task === 'ritgo' ? 'RIT ' : '') +
        q.cs +
        (q.line && q.f >= 0 ? ' ' + Math.round(q.pf * 100) + '%' : ''),
      ck = tacCardK(),
      lw = g.measureText(lt).width * ck,
      lh = 11 * ck;
    let lx = p[0] - fr * 2,
      ly = p[1] - fr * 3,
      shown = true;
    const hitL = (y) => LBL.some((r) => lx < r[0] + r[2] && lx + lw > r[0] && y - lh < r[1] + r[3] && y > r[1]);
    if (atVeh) shown = false;
    else if (hitL(ly) && !sel && !q.down && q.task !== 'decon' && !q.escort) {
      if (q.f < 0 && q.task === 'idle') shown = false;
      else if (!hitL(ly - lh)) ly -= lh;
      else if (!hitL(ly + fr * 6 + lh)) ly += fr * 6 + lh;
      else shown = false;
    } // 擠在一起時往上下讓位（屋外待命組不讓位），仍重疊就不寫名字（選取、倒地、除污或引導民眾時一定顯示）
    if (shown) {
      LBL.push([lx, ly - lh, lw, lh]);
      g.save();
      g.translate(lx * (1 - ck), ly * (1 - ck));
      g.scale(ck, ck);
      g.fillStyle = q.down
        ? '#ff5a4a'
        : q.escort && q.escWait
          ? '#fca5a5'
          : q.escort && q.buddyMask
            ? '#7dd3fc'
            : q.escort
              ? '#86efac'
              : q.rtfLock
                ? '#93c5fd'
                : q.task === 'decon'
                  ? '#7dd3fc'
                  : sel
                    ? '#e9a13b'
                    : 'rgba(236,234,227,.9)';
      g.fillText(lt, lx, ly);
      if (
        q.ty !== 'robot' &&
        q.ty !== 'boat' &&
        q.ty !== 'ems' &&
        (tacAcc(B) || (q.vcfg && q.vcfg.scbaTele) || hqGearStats().fire.telePass)
      ) {
        g.fillStyle = 'rgba(0,0,0,.6)';
        g.fillRect(lx, ly + 1, 26, 3);
        g.fillStyle =
          tacIn(q) && !q.mk && !B.wild ? '#7a7870' : q.air < 0.25 ? '#e2564f' : q.air < 0.5 ? '#e9a13b' : '#5dcaa5';
        g.fillRect(lx, ly + 1, 26 * q.air, 3);
      }
      g.restore();
    }
    TAC.hits.unshift({ t: 'sq', id: q.u, x: p[0] - fr * 3.5, y: p[1] - fr * 4, w: fr * 7, h: fr * 7 });
  }
  // 對話泡泡：入室小組喊話（約 3 秒）
  {
    // 放大或移動時只看得到一部分，泡泡收進可見範圍
    const ck = tacCardK(),
      now = performance.now(),
      BB = [];
    for (const q of B.sq) {
      if (!q.say || now < q.say.t || now - q.say.t > 3000 || tacAckOn(q.u)) continue;
      const p = TAC.sqp[q.u];
      if (!p || (tacIn(q) ? q.f !== vf : vf !== B.bf && !B.out)) continue;
      g.font = '600 11px ' + FONT;
      // 泡泡以人頭上方為定點縮放；座標都是縮放前的
      const oy = p[1] - fr * 4,
        vr = tacCardVr(p[0], oy),
        w = g.measureText(q.say.s).width + 12,
        bx = Math.max(vr.xl + 3, Math.min(vr.x + vr.w - w - 3, p[0] - w / 2)),
        X = p[0] + (bx - p[0]) * ck,
        tip = Math.max(bx + 8, Math.min(bx + w - 8, p[0]));
      let Y = oy - 24 * ck;
      while (BB.some((r) => X < r[0] + r[2] && X + w * ck > r[0] && Y < r[1] + 20 * ck && Y + 20 * ck > r[1]))
        Y -= 22 * ck;
      BB.push([X, Y, w * ck]); // 泡泡重疊就往上疊
      const by = oy + (Y - oy) / ck;
      g.save();
      g.translate(p[0] * (1 - ck), oy * (1 - ck));
      g.scale(ck, ck);
      const a = Math.min(1, (3000 - (now - q.say.t)) / 400);
      g.globalAlpha = a;
      g.fillStyle = 'rgba(250,248,240,.95)';
      scRR(g, bx, by, w, 18, 6);
      g.fill();
      g.beginPath();
      g.moveTo(tip - 4, by + 18);
      g.lineTo(tip + 4, by + 18);
      g.lineTo(tip, by + 24);
      g.fill();
      g.fillStyle = '#1a1a18';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(q.say.s, bx + w / 2, by + 9.5);
      g.restore();
    }
  }
  // 雲梯組、幫浦組、救生艇與救護組也可以點車輛選取
  for (const q of B.sq) {
    const p = TP[q.u];
    if (p && (q.ty === 'ladder' || q.ty === 'pump' || q.ty === 'boat' || q.ty === 'ems'))
      TAC.hits.push({ t: 'sq', id: q.u, x: p[0] - 14, y: p[1] - 14, w: 28, h: 28 });
    if (p && (q.ty === 'ladder' || q.ty === 'pump' || q.ty === 'boat' || q.ty === 'ems') && !TAC.sqp[q.u])
      TAC.sqp[q.u] = p;
    if (p && (TAC.sq === q.u || TAC.ms.indexOf(q.u) >= 0)) {
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 2;
      g.strokeRect(p[0] - 28, p[1] - 14, 56, 28);
    }
  }
}
