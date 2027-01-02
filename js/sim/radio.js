// 無線電通聯文字，以及文字與現場狀態的對照規則
'use strict';
// 港都市政府消防局勤務指揮中心無線電呼號
const CC_CALLSIGN = '安民';
const RADIO_AGENCIES = new Set([
  '110',
  '電力公司',
  '捷運行控中心',
  '鐵路調度中心',
  '廠方',
  'CPR志願者',
  '毒化隊',
  '海巡',
  '農業局',
  '船方輪機人員',
  '船長',
  '船務代理',
  '空勤',
  '林務署',
  '氣象署',
  '分流護理師',
  'Doctor Car',
  '行動中風救護車',
]);

// 字串雜湊（選擇通聯句型用，不消耗模擬亂數，不影響決定性）
function radioHash(t) {
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return Math.abs(h);
}
// 請求類（直接以「安民 OO91 ……」開頭）與重要回報類（先呼叫、待安民回答再報告）
const RADIO_NOREQ_RE = /不需要|無需|免/;
const RADIO_REQ_RE = /請求|需要|請安民|請.{0,6}(?:協助|支援|到場|增派|預告|轉報)|要求/;
const RADIO_KEY_RE = /到達|抵達|到場|控制|撲滅|殘火|受困|傷患|失蹤|倒塌|爆炸|MAYDAY|撤退|二次|延燒|危險/;

/** 統一無線電與通聯文本標點：清除多餘空白與半形標點、修整重複標點，並補齊一致的句尾全形標點 */
function radioNormText(s) {
  let t = String(s || '').trim();
  if (!t) return '';
  // 將緊鄰中文的半形標點（含連續重複）轉為全形（保留時間如 12:30 與英數縮寫）
  const toFull = (ch) => ({ ',': '，', ';': '；', '!': '！', '?': '？' })[ch] || ch;
  t = t
    .replace(/([\u4e00-\u9fff「」『』（）])([,;!?]+)/g, (_, a, b) => a + b.replace(/./g, toFull))
    .replace(/([,;!?]+)([\u4e00-\u9fff「」『』（）])/g, (_, a, b) => a.replace(/./g, toFull) + b)
    .replace(/([\u4e00-\u9fff]):/g, '$1：');
  // 場所代號後面直接接中文時補空格：「汽車 A受困者」→「汽車 A 受困者」
  t = t.replace(/([\u4e00-\u9fff] (?:[A-Z]|\d{1,2}))(?=[\u4e00-\u9fff])/g, '$1 ');
  // 統一呼號「安民」後方空格改為全形逗號（不含「安民通報」「安民收到」「安民回答」等無空格詞組）
  t = t.replace(/(^|）)安民\s+/g, '$1安民，');
  // 清除重複或相衝標點
  t = t
    .replace(/[，、]{2,}/g, '，')
    .replace(/。{2,}/g, '。')
    .replace(/[，、；：]+([。！？])/g, '$1')
    .replace(/([！？])。+/g, '$1')
    .replace(/([。！？])[，、]+/g, '$1');
  // 補齊一致的句尾標點（句號／驚嘆號／問號／刪節號）
  if (!/(?:[。！？…]|[。！？…][」』”’])$/.test(t)) {
    t = t.replace(/[，、；：]+$/, '');
    if (/(?:嗎|呢|在哪裡|什麼情況|幾個人受困|幾號|哪裡)$/.test(t)) t += '？';
    else t += '。';
  }
  return t;
}

/** 評估案件當下緊急度（0 平穩例行／1 緊張加壓／2 危急高壓；不消耗模擬 rng） */
function radioUrgency(inc) {
  if (!inc) return 0;
  const Kd = KIND[inc.k];
  const lim = Math.max(1, inc.max || 120);
  const leftR = typeof inc.left === 'number' ? inc.left / lim : 1;
  let urg = 0;
  // 戰術層高危狀態優先判讀（MAYDAY、倒地、低氣壓、閃燃高熱、命危傷患、RTF 交火或員警負傷）
  const boards = Array.isArray(inc.tacS) && inc.tacS.length ? inc.tacS : inc.tac ? [inc.tac] : [];
  for (const B of boards) {
    if (!B) continue;
    if (Array.isArray(B.sq)) {
      for (const q of B.sq) {
        if (q.mayday || q.down || (typeof q.air === 'number' && q.air < 0.22)) return 2;
        if (typeof q.air === 'number' && q.air < 0.45) urg = Math.max(urg, 1);
      }
    }
    if (Array.isArray(B.rm)) {
      for (const r of B.rm) {
        if (r.heat > 0.85 || r.fire > 0.88) return 2;
        if (r.heat > 0.55 || r.fire > 0.55) urg = Math.max(urg, 1);
      }
    }
    if (Array.isArray(B.vic)) {
      for (const v of B.vic) {
        if (!v.out && !v.dead && typeof v.hp === 'number' && v.hp < 0.35) return 2;
        if (!v.out && !v.dead && typeof v.hp === 'number' && v.hp < 0.65) urg = Math.max(urg, 1);
      }
    }
    if (B.rtf && !B.rtf.cleared) {
      if (B.rtf.shot || (Array.isArray(B.rtf.pol) && B.rtf.pol.some((p) => p.down || p.hp < 0.45))) return 2;
      urg = Math.max(urg, 1);
    }
  }
  // 戰略層危急指標：OHCA、剩餘時限告急、火場缺水、三級以上火警、重大案件有人受困
  if (inc.pm && inc.pm.ohca && !inc.pm.dead) return 2;
  if (leftR < 0.24) return 2;
  if (inc.dry && Kd && Kd.w) return 2;
  if ((inc.al | 0) >= 3) return 2;
  if (Kd && Kd.lv >= 2 && inc.pm && inc.pm.trap > 0) return 2;
  // 戰略層緊張指標：時限過半、二級以上、中大型案件、有人受困或危急傷病患
  if (leftR < 0.52 || (inc.al | 0) >= 2 || (Kd && Kd.lv >= 1)) urg = Math.max(urg, 1);
  if (inc.pm && inc.pm.trap > 0) urg = Math.max(urg, 1);
  if (inc.pm && inc.pm.cc !== undefined && MED[inc.pm.cc] && MED[inc.pm.cc].lv >= 1) urg = Math.max(urg, 1);
  return urg;
}

/** 階段切換時的補充通聯（確定性雜湊不消耗 rng）：只有真的有事要講才發，沒內容回傳空字串。
 * 不發「轉入『XX』，各組依分工執行」這類只報階段名的填空句；具體作業由 SC 對照表另外回報。 */
function radioPhaseLine(inc, nm) {
  const urg = radioUrgency(inc);
  const Kd = KIND[inc.k];
  const trap = (inc.pm && inc.pm.trap) | 0;
  if (urg >= 2) {
    if (inc.dry && Kd && Kd.w) return '水源中斷，請求水庫車補水，非必要通話暫停。';
    if (trap > 0) return '尚有 ' + trap + ' 人受困，救人優先，非必要通話暫停。';
    if (inc.pm && inc.pm.ohca && !inc.pm.dead) return '持續 CPR 中，非必要通話暫停。';
    return '狀況危急，非必要通話暫停。';
  }
  if (urg === 1 && trap > 0 && radioHash((inc ? inc.id : 0) + '|' + nm) % 2 === 0)
    return '尚有 ' + trap + ' 人受困，持續搜救。';
  return '';
}

/** 不耗用 rng 的 pickFit（以雜湊選句，給進度推算等非抽樣路徑用） */
function pickFitH(list, inc, seed) {
  const s = fitState(inc);
  const ok = list.filter((t) => {
    for (const r of FITS) if (r[0].test(t) && !r[1](s)) return false;
    return true;
  });
  return ok.length ? ok[radioHash(seed) % ok.length] : null;
}

/** 階段切換：以 SC 對照表的具體作業回報（雜湊選句、不耗 rng）；該階段沒有可講的具體內容就不發 */
function radioPhaseSay(inc, first, nm) {
  if (!first || !SC[nm]) return;
  const tx = pickFitH(SC[nm], inc, inc.id + '|' + nm);
  if (!tx) return;
  const raw = say(tx, first, inc);
  radio(inc, first.cs, raw.startsWith(first.cs + ' ') ? raw.slice(first.cs.length + 1) : raw);
}

/** 戰略模式無線電通聯格式：以「安民」作為指揮中心呼號，句型依內容與緊急度區分（出勤／請求／緊急急報／例行回報） */
function radioFormatStrat(cs, s, urg) {
  let body = String(s || '')
    .trim()
    .replace(/指揮中心/g, CC_CALLSIGN)
    .replace(/受理台/g, CC_CALLSIGN);
  const uLv = urg | 0;
  if (cs === '受理' || cs === CC_CALLSIGN) {
    if (body.includes(CC_CALLSIGN)) return radioNormText(body);
    const tagM = body.match(/^(（(?:AI 代理|增聘派遣員)）)(.*)$/);
    if (tagM) return radioNormText(tagM[1] + CC_CALLSIGN + '通報，' + tagM[2]);
    return radioNormText(CC_CALLSIGN + (uLv >= 2 ? '緊急通報，' : '通報，') + body);
  }
  if (body.startsWith(CC_CALLSIGN + '，') || body.startsWith(CC_CALLSIGN + ',') || body.startsWith(CC_CALLSIGN + ' '))
    return radioNormText(CC_CALLSIGN + '，' + body.slice(CC_CALLSIGN.length).replace(/^[，,\s]+/, ''));
  if (RADIO_AGENCIES.has(cs) || cs.includes('T-CERT')) {
    if (body.startsWith(cs)) body = body.slice(cs.length).replace(/^[，,、\s]+/, '');
    return radioNormText(CC_CALLSIGN + '，' + cs + (uLv >= 2 ? '緊急通報，' : '通報，') + body);
  }
  if (body.startsWith(cs + ' ')) body = body.slice(cs.length + 1);
  body = body.replace(/^[，,\s]+/, '');
  // 請求：「安民，OO91，現場需要警方到場協助。」（危急時加註緊急提示）
  if (RADIO_REQ_RE.test(body) && !RADIO_NOREQ_RE.test(body)) {
    const out = radioNormText(CC_CALLSIGN + '，' + (uLv >= 2 ? '緊急！' : '') + cs + '，' + body);
    return uLv >= 2 ? out.replace(/。$/, '！') : out;
  }
  // 危急回報：以「緊急」呼號前綴標示，內容維持原句
  const v = radioHash(cs + body) % 3;
  if (uLv >= 2) {
    const out =
      v === 0
        ? radioNormText(CC_CALLSIGN + '，' + cs + '緊急回報，' + body)
        : v === 1
          ? radioNormText(cs + '緊急呼叫' + CC_CALLSIGN + '，' + body)
          : radioNormText(CC_CALLSIGN + '，' + cs + '緊急，' + body);
    return out.replace(/。$/, '！');
  }
  if (uLv === 1) {
    if (v === 0) return radioNormText(CC_CALLSIGN + '，' + cs + '急報，' + body);
    if (v === 1) return radioNormText(cs + '呼叫' + CC_CALLSIGN + '，' + body);
    return radioNormText(CC_CALLSIGN + '，' + cs + '，' + body);
  }
  // 例行回報：三種常見句型輪替（統一全形逗號分隔）
  if (v === 0) return radioNormText(CC_CALLSIGN + '，' + cs + '呼叫，' + body);
  if (v === 1) return radioNormText(cs + '回報' + CC_CALLSIGN + '，' + body);
  return radioNormText(CC_CALLSIGN + '，' + cs + '，' + body);
}

// opt.raw：不套格式直接記錄（安民出勤指令、單位複誦）；opt.urg：額外指定緊急度
function radio(inc, cs, s, opt) {
  if (inc.train) s = String(s || '').replace(/（評鑑 [+-][\d.]+）/g, ''); // 訓練不計評鑑
  s = tacShipWords(inc.tac, s);
  // 安全官還沒指派：這些觀察由先到場的指揮官回報
  if (cs === '安全官' && inc.tac && inc.tac.role && !inc.tac.role.safety) cs = '現場指揮';
  const isCC = cs === '受理' || cs === CC_CALLSIGN;
  const inTac = TAC.open && TAC.id === inc.id;
  const raw = !!(opt && opt.raw);
  const urg = Math.max(radioUrgency(inc), opt && opt.urg ? opt.urg : 0);
  // 重要回報：「安民，OO91呼叫。」→「安民回答。」→「OO91，……。」（同案 40 秒內不重複，避免洗版）
  const body0 = String(s || '').trim();
  const emsRoutine = isEmsCase(inc) && urg < 2;
  const callAns =
    !inTac &&
    !raw &&
    !isCC &&
    !emsRoutine &&
    !RADIO_AGENCIES.has(cs) &&
    !cs.includes('T-CERT') &&
    !body0.startsWith(CC_CALLSIGN) &&
    RADIO_KEY_RE.test(body0) &&
    !(RADIO_REQ_RE.test(body0) && !RADIO_NOREQ_RE.test(body0)) &&
    !(inc._callAnsT !== undefined && S.t - inc._callAnsT < 40);
  let text;
  if (callAns) {
    inc._callAnsT = S.t;
    const b = (body0.startsWith(cs + ' ') ? body0.slice(cs.length + 1) : body0).replace(/^[，,\s]+/, '');
    inc.log.push({
      w: '場',
      s: '（' + cs + '）' + CC_CALLSIGN + '，' + cs + (urg >= 2 ? '緊急呼叫！' : '呼叫。'),
      t: S.t - inc.t0,
      ...(urg ? { u: urg } : {}),
    });
    inc.log.push({ w: '台', r: 1, s: CC_CALLSIGN + (urg >= 2 ? '收到，請講！' : '回答。'), t: S.t - inc.t0 });
    text = radioNormText(cs + '，' + b);
    if (urg >= 2) text = text.replace(/。$/, '！');
  } else if (inTac || raw) {
    const b = inTac && !raw && !isCC && body0.startsWith(cs + ' ') ? body0.slice(cs.length + 1) : body0;
    text = radioNormText(b);
  } else {
    text = radioFormatStrat(cs, body0, urg);
  }
  const entry = isCC
    ? { w: '台', r: 1, s: text, t: S.t - inc.t0 }
    : { w: '場', s: '（' + cs + '）' + text, t: S.t - inc.t0 };
  if (urg > 0) entry.u = urg;
  inc.log.push(entry);
  if (inc.log.length > 70) inc.log.splice(0, inc.log.length - 50);
  // 背景無線電通聯聲：戰術畫面播本案通聯；戰略模式播安民勤務頻道通聯（依緊張度調整語速／音高／靜噪）
  if (!inc.train) {
    const said = callAns ? CC_CALLSIGN + '，' + cs + '呼叫。' + CC_CALLSIGN + '回答。' + text : text;
    const stress = Math.max(urg, chatStress(said, opt));
    const anyTac = TAC.open;
    if (anyTac) {
      if (TAC.id === inc.id) chatSay(isCC ? CC_CALLSIGN : cs, said, { stress });
    } else {
      const isSel = sel === inc.id;
      chatSay(isCC ? CC_CALLSIGN : cs, said, { strat: 1, bg: !isSel, stress });
    }
  }
  if (cs === '指揮官' || cs === '安全官' || isCC) {
    const cur = inTac || sel === inc.id;
    if (cur) sfxRadio(0);
  }
}
