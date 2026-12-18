// 車輛出勤裝載裝備清單（含 20 車系改裝與 EQ_COMPAT 同步）
'use strict';
function carries(u) {
  const a = (EQ[u.code] || []).filter((x) => EQCOM.indexOf(x) < 0);
  const com = EQCOM.slice();
  // 全 20 車系客製化改裝即時同步到車上裝載裝備清單（並透過 EQ_COMPAT 向上相容案件需求）
  if (u.cfg && typeof vehSupports === 'function' && vehSupports(u.code)) {
    const drop = (k) => {
      const idx = a.indexOf(k);
      if (idx >= 0) a.splice(idx, 1);
    };
    const add = (k) => {
      if (a.indexOf(k) < 0) a.push(k);
    };
    // 改裝把通用品項換成特定型號時，自動登記向上相容（否則改裝後的車不再滿足案件的器材需求，例如雲梯車體規格取代「雲梯與工作平台」）
    const rep = (oldK, newK) => {
      if (oldK !== newK) {
        const al = EQ_COMPAT[newK] || (EQ_COMPAT[newK] = []);
        if (al.indexOf(oldK) < 0) al.push(oldK);
      }
      const idx = a.indexOf(oldK);
      if (idx >= 0) a[idx] = newK;
      else add(newK);
    };
    const cls = VEH_CLASSES[u.code],
      b = u.cfg.body,
      itOf = (s) => u.cfg.items.find((x) => x.slot === s);
    const inFac = (s) => cls.factory.items.some((x) => x.slot === s);
    if (cls.bodyKeys.includes('pump') && b.pump === 'elec_ctrl') add('電腦穩壓幫浦');
    if (cls.bodyKeys.includes('subpump') || cls.bodyKeys.includes('subpump61')) {
      const sp = b.subpump || b.subpump61;
      if (sp === 'elec') rep('移動式抽水幫浦', '電動抽水幫浦');
      else if (sp === 'mech') add('移動式抽水幫浦');
    }
    if (cls.bodyKeys.includes('foam') || cls.bodyKeys.includes('foam57')) {
      const fm = b.foam || b.foam57;
      if (fm === 'foam' || fm === 'cafs' || fm === 'cafs_hi') {
        add('泡沫瞄與泡沫桶');
        add('泡沫原液槽');
      }
      if (fm === 'cafs' || fm === 'cafs_hi') add('CAFS 壓縮空氣泡沫');
      if (fm === 'cafs_hi') add('高倍率 CAFS 系統');
    }
    if (cls.bodyKeys.includes('foamliq_chem') || cls.bodyKeys.includes('foamliq_cafs')) {
      const fl = b.foamliq_chem || b.foamliq_cafs;
      const hasFm = u.code === '57' || u.code === '機' || (b.foam && b.foam !== 'none');
      if (hasFm) {
        if (fl === 'arafff') rep('泡沫原液（AFFF）', 'AR-AFFF（C6）抗醇泡沫');
        else if (fl === 'f3') rep('泡沫原液（AFFF）', 'F3 無氟環保泡沫');
      }
    }
    if (cls.bodyKeys.includes('ladder11')) {
      rep('雙節梯', b.ladder11 === 'fg3' ? '玻璃纖維絕緣三節梯' : '工業用鋁合金雙節梯');
    }
    if (cls.bodyKeys.includes('ladder16')) {
      rep('單節梯', b.ladder16 === 'fg2' ? '玻璃纖維絕緣雙節梯' : '工業用鋁合金雙節梯');
    }
    if (cls.bodyKeys.includes('arff_turret') && b.arff_turret === 'hret') {
      rep('大流量車頂砲塔', 'HRET 伸縮臂穿刺噴嘴（Snozzle）');
      drop('穿刺噴嘴');
    }
    if (cls.bodyKeys.includes('lad21') || cls.bodyKeys.includes('lad31')) {
      const lh = b.lad21 || b.lad31;
      if (lh) rep('雲梯與工作平台', u.code === '31' ? lh + 'm 曲折雲梯車體' : lh + 'm 直線雲梯車體');
    }
    if (cls.bodyKeys.includes('ladnozzle') && b.ladnozzle === 'curtain') rep('雲梯瞄子', '雲梯瞄子＋水簾防護');
    if (cls.bodyKeys.includes('decon_sys') && b.decon_sys === 'heated_tent') {
      rep('除污走廊器材', '快充加溫除污帳');
      drop('除污帳與洗消器材');
    }
    if (cls.bodyKeys.includes('cmd41') || cls.bodyKeys.includes('cmdmcv')) {
      const cm = b.cmd41 || b.cmdmcv;
      if (cm === 'eboard') rep('戰術白板與圖資', '戰術電子白板');
      else if (cm === 'tele') {
        rep('戰術白板與圖資', '遙測管制站');
        drop('人員管制板');
      } else if (cm === 'wall') {
        rep('戰術白板與圖資', '行動指揮螢幕牆');
        drop('人員管制板');
      }
    }
    if (cls.bodyKeys.includes('cmdradio')) {
      rep('無線電中繼台', b.cmdradio === 'dual_hi' ? '高功率數位雙頻中繼台' : '數位雙頻無線電中繼台');
    }
    if (cls.bodyKeys.includes('satcom') && b.satcom === 'sat') add('衛星通訊');
    if (cls.bodyKeys.includes('medtent')) {
      const mn = { canopy: '醫療天幕', tent: '醫療帳篷', neg_tent: '速充式負壓帳' }[b.medtent] || '醫療帳篷';
      rep('醫療帳篷', mn);
    }
    if (cls.bodyKeys.includes('winch') && b.winch === 'elec') rep('絞盤', '電動絞盤');
    if (cls.bodyKeys.includes('fan75')) {
      if (b.fan75 === 'hiflow') rep('正壓排煙機', '高風量排煙機');
      else if (b.fan75 === 'mistcannon') {
        rep('正壓排煙機', '水霧排煙砲');
        drop('負壓排煙機與排煙管');
      }
    }
    if (cls.bodyKeys.includes('det75')) {
      rep('五用氣體偵測器', b.det75 === 'pid' ? '光離子化偵測器（PID）' : '五用氣體偵測器');
    }
    if (cls.bodyKeys.includes('boatprop') && b.boatprop === 'jet') rep('充氣救生艇與舷外機', '噴流推進救生艇');
    if (cls.bodyKeys.includes('boatgear') && b.boatgear === 'pro') add('強化探照＋水域數位通訊');
    if (cls.bodyKeys.includes('robomod')) {
      add(b.robomod === 'sensor' ? '機器人高解析感測器' : '機器人高續航模組');
    }
    if (cls.bodyKeys.includes('robonoz')) {
      rep('遙控射水砲', b.robonoz === 'cafs' ? '機器人壓縮空氣泡沫瞄' : '機器人 2.5 吋渦輪瞄');
    }
    if (cls.bodyKeys.includes('robofront') && b.robofront === 'plow') add('液壓清障推鏟／拖曳掛鉤');
    if (cls.bodyKeys.includes('robofront') && b.robofront === 'micro_mist') add('車載微型水霧排煙機');
    if (cls.bodyKeys.includes('robocomm') && b.robocomm === 'lidar_hop') add('光達自主避障＋跳頻中繼天線');
    if (cls.bodyKeys.includes('comp')) {
      const cn = { mech: '機械空壓機', elec: '電動空壓機', digital: '數位空壓機' }[b.comp] || '機械空壓機';
      rep('氣瓶灌充機', cn);
    }
    if (cls.bodyKeys.includes('stretcher')) {
      const sn = { std: '擔架', elec: '電動擔架', elec_lift: '電動擔架＋擔架舉升器' }[b.stretcher] || '擔架';
      rep('擔架', sn);
    }
    if (cls.bodyKeys.includes('stairchair') && b.stairchair === 'crawler') rep('搬運椅', '電動履帶爬梯機');
    if (cls.bodyKeys.includes('bus_lift') && b.bus_lift === 'hyd_lift') {
      rep('擔架', '尾門液壓擔架舉升平台／電動履帶爬梯機');
      drop('搬運椅');
    }
    if (cls.bodyKeys.includes('bus_ac') && b.bus_ac === 'neg_iso') add('負壓隔離空調');
    if (cls.bodyKeys.includes('bus_o2') && b.bus_o2 === 'manifold') rep('氧氣與甦醒球', '車載集中供氧匯流排');
    if (b.radio === 'analog') {
      const ri = com.indexOf('車裝台無線電');
      if (ri >= 0) com[ri] = '數位類比雙模車裝台無線電';
      else add('數位類比雙模車裝台無線電');
    } else if (b.radio === 'dual') {
      const ri = com.indexOf('車裝台無線電');
      if (ri >= 0) com[ri] = '高功率數位雙頻車裝台無線電';
      else add('高功率數位雙頻車裝台無線電');
    } else if (b.radio === 'repeater') {
      const ri = com.indexOf('車裝台無線電');
      if (ri >= 0) com[ri] = '數位車裝台無線電＋中繼台';
      else add('數位車裝台無線電＋中繼台');
      add('無線電中繼台');
    }
    if (b.light === 'strobe') add('高亮度矩陣爆閃燈（含方向導引）');
    if (cls.itemKeys.includes('cutter')) {
      const cut = itOf('cutter');
      if (!cut) {
        if (inFac('cutter')) drop('油壓剪');
      } else if (cut.tier === 'elec') rep('油壓剪', '電動破壞剪');
      else add('油壓剪');
    }
    if (cls.itemKeys.includes('spreader')) {
      const spr = itOf('spreader');
      if (!spr) {
        if (inFac('spreader')) drop('油壓撐開器');
      } else if (spr.tier === 'elec') rep('油壓撐開器', '電動撐開器');
      else add('油壓撐開器');
    }
    if (cls.itemKeys.includes('saw')) {
      const saw = itOf('saw');
      if (!saw) {
        if (inFac('saw')) drop('圓盤切割器');
      } else if (saw.tier === 'batt') rep('圓盤切割器', '電動圓盤切割器');
      else add('圓盤切割器');
    }
    if (cls.itemKeys.includes('saber')) {
      const sab = itOf('saber');
      if (!sab) {
        if (inFac('saber')) drop('軍刀鋸');
      } else if (sab.tier === 'brushless') rep('軍刀鋸', '電動軍刀鋸');
      else add('軍刀鋸');
    }
    if (cls.itemKeys.includes('chainsaw')) {
      const chn = itOf('chainsaw');
      if (!chn) {
        if (inFac('chainsaw')) drop('鏈鋸');
      } else rep('鏈鋸', chn.tier === 'batt' ? '電動鏈鋸' : '汽油鏈鋸');
    }
    if (cls.itemKeys.includes('portfan')) {
      const pf = itOf('portfan');
      if (!pf) {
        if (inFac('portfan')) drop('正壓排煙機');
      } else rep('正壓排煙機', pf.tier === 'batt' ? '電動正壓排煙機（靜音）' : '汽油正壓排煙機');
    }
    if (cls.itemKeys.includes('scba')) {
      const sc = itOf('scba');
      if (sc && sc.tier === 'carbon') rep('SCBA 背架與備用氣瓶', '高容輕量碳纖 SCBA（300 bar）');
      else if (sc && sc.tier === 'carbon_tele') rep('SCBA 背架與備用氣瓶', '數位氣量顯示＋遙測 SCBA');
      else if (sc) rep('SCBA 背架與備用氣瓶', '標準碳纖氣瓶 SCBA');
    }
    if (cls.itemKeys.includes('ritpack')) {
      const rt = itOf('ritpack');
      if (rt && rt.tier === 'quick') rep('RIT 快速救援包', 'RIT 包（高壓快充管＋拖行帶）');
      else rep('RIT 快速救援包', 'RIT 包（備用氣瓶與面罩）');
    }
    if (cls.itemKeys.includes('tic')) {
      const tic = itOf('tic');
      if (!tic) {
        if (inFac('tic')) drop('熱顯像儀（TIC）');
      } else if (tic.tier === 'hires') rep('熱顯像儀（TIC）', '高解析熱顯像儀');
      else if (tic.tier === 'personal') rep('熱顯像儀（TIC）', '高解析熱顯像儀＋個人型');
      else add('熱顯像儀（TIC）');
    }
    if (cls.itemKeys.includes('cushion')) {
      const cs = itOf('cushion');
      if (cs && cs.tier === 'fast') rep('救生氣墊', '快充式救生氣墊');
      else if (cs && cs.tier === 'flame') rep('救生氣墊', '阻燃快充式救生氣墊');
    }
    if (cls.itemKeys.includes('hazsuit')) {
      const hs = itOf('hazsuit');
      const hn = { comp: '複合材質防護衣', aramid: '防火纖維＋選擇性薄膜防護衣', aramid_lt: '輕量防火薄膜防護衣' }[
        hs ? hs.tier : 'comp'
      ];
      rep('化學防護衣', hn);
    }
    if (cls.itemKeys.includes('detector')) {
      const dt = itOf('detector');
      if (dt) rep('五用氣體偵測器', dt.tier === 'pid' ? '光離子化偵測器（PID）' : '五用氣體偵測器');
    }
    if (cls.itemKeys.includes('drone')) {
      const dr = itOf('drone');
      if (!dr) {
        if (inFac('drone')) {
          drop('空拍機');
          drop('無人機');
        }
      } else {
        const dn = { visual: '目視偵察機', ir: '紅外線偵察機', ai_sar: 'AI 運算搜救機', relay_sar: '救災中繼與偵查機' }[
          dr.tier
        ];
        if (a.includes('空拍機')) rep('空拍機', dn);
        else rep('無人機', dn);
      }
    }
    if (cls.itemKeys.includes('k9')) {
      const k9 = itOf('k9');
      const kn = { iro_a: '搜救犬（IRO A）', iro_b: '搜救犬（IRO B）', mrt: '搜救犬（MRT）' }[k9 ? k9.tier : 'iro_a'];
      rep('搜救犬', kn);
    }
    if (cls.itemKeys.includes('lifedet')) {
      const ld = itOf('lifedet');
      if (ld) {
        const ln = { opt: '光學生命探測器', acoust: '聲學生命探測器', radar: '紅外線／雷達生命探測器' }[ld.tier];
        if (ln) rep('生命探測器', ln);
      }
    }
    if (cls.itemKeys.includes('shoring')) {
      const sh = itOf('shoring');
      if (sh) {
        const sn = { std: '標準化支撐材', mod: '模組化支撐材', pneu: '氣壓支撐材' }[sh.tier];
        if (sn) rep('Shoring 支撐器材', sn);
      }
    }
    if (cls.itemKeys.includes('ultrasound')) {
      const us = itOf('ultrasound');
      if (us && us.tier === 'tablet') add('平板超音波');
      else if (us && us.tier === 'handheld') add('攜帶式超音波');
    }
    if (cls.itemKeys.includes('vent')) {
      const vt = itOf('vent');
      if (vt && vt.tier === 'cmv') add('機械式攜帶呼吸機（CMV）');
      else if (vt && vt.tier === 'multi') add('多模式攜帶型呼吸機');
    }
    if (cls.itemKeys.includes('triage')) {
      const tr = itOf('triage');
      if (tr && tr.tier === 'eform') add('大傷拍拍尺＋電子紀錄表');
      else if (tr && tr.tier === 'esys') add('電子傷票＋檢傷系統');
    }
    if (cls.itemKeys.includes('airway')) {
      const aw = itOf('airway');
      if (aw) rep('高級呼吸道套組', aw.tier === 'video' ? '影像喉頭鏡＋電動抽吸器' : '傳統喉頭鏡＋氣動抽吸機');
    }
    if (cls.itemKeys.includes('lucas') && itOf('lucas')) add('自動 CPR 機（LUCAS）');
    if (cls.itemKeys.includes('istat') && itOf('istat')) add('攜帶式血氣分析儀（i-STAT）');
    if (cls.itemKeys.includes('bloodwarmer') && itOf('bloodwarmer')) add('全血箱＋加壓加溫輸血器');
    if (cls.itemKeys.includes('cooler') && itOf('cooler')) add('2–8°C 醫療級車載保冷箱');
    if (cls.itemKeys.includes('bloodtype') && itOf('bloodtype')) add('快速血型試劑卡');
    if (cls.itemKeys.includes('fluidwarmer') && itOf('fluidwarmer')) add('可攜式輸液加溫器');
    if (cls.itemKeys.includes('ctrlbox') && itOf('ctrlbox')) add('電子密碼管制藥品櫃');
    if (cls.itemKeys.includes('warmth')) {
      const wm = itOf('warmth');
      if (wm) {
        const wn = { blanket: '醫院棉被', foil: '保暖鋁毯', foil_lamp: '鋁毯＋烤燈' }[wm.tier] || '醫院棉被';
        rep('保暖器材', wn);
      }
    }
    if (cls.itemKeys.includes('trauma')) {
      const tr = itOf('trauma');
      if (tr) rep('外傷急救包', tr.tier === 'tactical' ? '戰術創傷包' : '創傷包');
    }
    if (cls.itemKeys.includes('cpap') && itOf('cpap')) add('CPAP / HFNC');
    if (cls.itemKeys.includes('spine')) {
      const sp = itOf('spine');
      if (sp) {
        const sn = sp.tier === 'vacuum' ? '抽吸式固定擔架' : '長背板＋頸圈＋固定器';
        if (a.includes('長背板')) {
          rep('長背板', sn);
          drop('頸圈');
        } else add(sn);
      }
    }
    if (cls.itemKeys.includes('specid')) {
      const si = itOf('specid');
      if (si) {
        const sn =
          { tube: '比色檢知管', ftir: '攜帶式 FTIR／拉曼光譜儀', standoff: '遙測型光譜儀' }[si.tier] || '比色檢知管';
        rep('檢知管與試紙', sn);
      }
    }
    if (cls.itemKeys.includes('liftbag')) {
      const lb = itOf('liftbag');
      if (lb) {
        const ln = lb.tier === 'auto_sys' ? '液壓／氣動自動頂舉系統' : '防爆碳纖頂舉氣墊';
        if (a.includes('頂舉氣墊')) rep('頂舉氣墊', ln);
        else add(ln);
      }
    }
    if (cls.itemKeys.includes('ropekit')) {
      const rk = itOf('ropekit');
      if (!rk) {
        if (inFac('ropekit')) drop('繩索與三腳架');
      } else {
        const rn = rk.tier === 'elec_tripod' ? '電動上升器＋複合材質三腳架' : '手動架設（繩索與三腳架）';
        if (a.includes('繩索與三腳架')) rep('繩索與三腳架', rn);
        else add(rn);
      }
    }
    if (cls.itemKeys.includes('rtfkit')) {
      const rf = itOf('rtfkit');
      if (!rf) {
        if (inFac('rtfkit')) drop('彈道頭盔與防彈衣');
      } else rep('彈道頭盔與防彈衣', rf.tier === 'plate' ? '快穿複合板甲 RTF 組' : 'RTF 防彈裝備（IIIA 防彈衣＋頭盔）');
    }
    if (cls.itemKeys.includes('mistpack')) {
      const ms = itOf('mistpack');
      if (ms && ms.tier === 'pack') add('細水霧背負滅火組');
    }
    if (cls.itemKeys.includes('watertank_kit')) {
      const wk = itOf('watertank_kit');
      if (wk && wk.tier === 'fast') {
        rep('移動式水槽', '快展輕量水槽＋高流量 LDH');
        drop('大口徑供水線');
      }
    }
    if (cls.itemKeys.includes('proxsuit')) {
      const px = itOf('proxsuit');
      if (px && px.tier === 'lite') rep('高溫防護衣', '輕量化複合近火防護衣');
    }
    if (cls.itemKeys.includes('monitor')) {
      const mon = itOf('monitor');
      if (!mon) {
        if (inFac('monitor')) {
          drop('AED');
          drop('生命徵象監視器（12 導程）');
        }
      } else if (mon.tier === 'portable') {
        drop('AED');
        rep('生命徵象監視器（12 導程）', '攜行式生理監視器');
      } else if (mon.tier === 'aed12') {
        add('AED');
        add('生命徵象監視器（12 導程）');
      }
    }
    if (cls.itemKeys.includes('ivkit')) {
      const iv = itOf('ivkit');
      if (iv && iv.tier === 'ivio') rep('IV 輸液包', 'IVIO 輸液包');
      else if (iv && iv.tier === 'ivio_bag') rep('IV 輸液包', 'IVIO 輸液包（含加壓袋）');
    }
    if (cls.itemKeys.includes('aedkit') && itOf('aedkit')) add('AED＋基礎急救包');
    if (cls.itemKeys.includes('portgen')) {
      const pg = itOf('portgen');
      if (pg) add(pg.tier === 'lfp' ? '行動磷酸鐵鋰電源站' : '手提式變頻發電機');
    }
    if (itOf('auxgen')) add('外掛小型發電機');
  }
  // 特搜分隊的車（11、16、71、99）都具備 USAR 能量
  if (u.usar) for (const x of EQ['搜']) if (a.indexOf(x) < 0 && EQCOM.indexOf(x) < 0) a.push(x);
  if ((u.code === '91' || u.code === '95') && u.tp) {
    const hasAw = a.includes('影像喉頭鏡＋電動抽吸器') || a.includes('傳統喉頭鏡＋氣動抽吸機');
    for (const x of EQALS) if (!(x === '高級呼吸道套組' && hasAw) && a.indexOf(x) < 0) a.push(x);
  }
  return a.concat(com);
}
