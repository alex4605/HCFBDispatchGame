// 無線電通聯文字，以及文字與現場狀態的對照規則
'use strict';
// 港都市政府消防局勤務指揮中心無線電呼號
const CC_CALLSIGN = '安民';
const RADIO_AGENCIES = new Set([
  '110',
  '電力公司',
  '急救先鋒',
  '毒化隊',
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
  const Kd = typeof KIND !== 'undefined' ? KIND[inc.k] : null;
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
  if (inc.pm && inc.pm.cc !== undefined && typeof MED !== 'undefined' && MED[inc.pm.cc] && MED[inc.pm.cc].lv >= 1)
    urg = Math.max(urg, 1);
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
  const isCC = cs === '受理' || cs === CC_CALLSIGN;
  const inTac = typeof TAC !== 'undefined' && TAC.open && TAC.id === inc.id;
  const raw = !!(opt && opt.raw);
  const urg = Math.max(radioUrgency(inc), opt && opt.urg ? opt.urg : 0);
  // 重要回報：「安民，OO91呼叫。」→「安民回答。」→「OO91，……。」（同案 40 秒內不重複，避免洗版）
  const body0 = String(s || '').trim();
  const emsRoutine = typeof isEmsCase === 'function' && isEmsCase(inc) && urg < 2;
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
  if (typeof chatSay === 'function' && !inc.train) {
    const said = callAns ? CC_CALLSIGN + '，' + cs + '呼叫。' + CC_CALLSIGN + '回答。' + text : text;
    const stress = typeof chatStress === 'function' ? Math.max(urg, chatStress(said, opt)) : urg;
    const anyTac = typeof TAC !== 'undefined' && TAC.open;
    if (anyTac) {
      if (TAC.id === inc.id) chatSay(isCC ? CC_CALLSIGN : cs, said, { stress });
    } else {
      const isSel = typeof sel !== 'undefined' && sel === inc.id;
      chatSay(isCC ? CC_CALLSIGN : cs, said, { strat: 1, bg: !isSel, stress });
    }
  }
  if (typeof sfxRadio === 'function' && (cs === '指揮官' || cs === '安全官' || isCC)) {
    const cur = inTac || (typeof sel !== 'undefined' && sel === inc.id);
    if (cur) sfxRadio(0);
  }
}

// ===== 出勤指令：同一分隊同批派遣合併成一句 =====
// 分隊端：「安民，左屯91，救護出勤 2 人。」／「安民，左屯，出動 11、31、61、91 共 4 車 13 人，由陳小隊長帶隊出勤。」；安民：「左屯，安民收到。」
const RADIO_SURN = ['陳', '林', '黃', '張', '李', '王', '吳', '劉', '蔡', '楊', '許', '鄭', '謝', '郭', '洪', '曾'];
const RADIO_DQ = new Map(); // 案件 id → 本批派遣 [[unit, eta], ...]
let radioDqPending = false;
/** 開新局或讀檔時清空尚未播報的出勤指令 */
function radioResetDispatch() {
  RADIO_DQ.clear();
  radioDqPending = false;
}
function radioQueueDispatch(inc, u, eta) {
  if (!RADIO_DQ.has(inc.id)) RADIO_DQ.set(inc.id, []);
  RADIO_DQ.get(inc.id).push([u, eta]);
  if (!radioDqPending) {
    radioDqPending = true;
    // 同一次派遣（一級編組、手動多選）結束後才合併播報
    // 測試用的 Node vm 環境沒有 queueMicrotask，則留給下一次 step() 開頭播報
    if (typeof queueMicrotask === 'function') queueMicrotask(radioFlushDispatch);
  }
}
// 分隊帶隊幹部姓氏（依分隊固定，不消耗亂數）
function radioLeader(si, chief) {
  const i = chief ? si * 7 + 3 : si * 11 + 5;
  return RADIO_SURN[i % RADIO_SURN.length] + (chief ? '分隊長' : '小隊長');
}
function radioDutyWord(inc, u) {
  const cls = (KIND[inc.k] && KIND[inc.k].cls) || '';
  if (u.code === '91' || u.code === '95' || /救護/.test(cls)) return '救護出勤';
  if (/火/.test(cls)) return '火警出勤';
  if (/救助|搜救|水域|山域/.test(cls)) return '救助出勤';
  return '出勤';
}
function radioFlushDispatch() {
  radioDqPending = false;
  for (const [id, list] of RADIO_DQ) {
    const inc = S.inc.find((i) => i.id === id);
    if (!inc) continue;
    // 依分隊分組
    const bySi = new Map();
    for (const it of list) {
      const k = it[0].si;
      if (!bySi.has(k)) bySi.set(k, []);
      bySi.get(k).push(it);
    }
    let groups = 0;
    for (const [si, g] of bySi) {
      if (++groups > 4) {
        // 大量增派：第五個分隊起合併成一句，避免洗版又不漏報
        const rest = [...bySi.values()].slice(4);
        const nV = rest.reduce((a, x) => a + x.length, 0);
        radio(inc, CC_CALLSIGN, CC_CALLSIGN + '通報，另有 ' + rest.length + ' 個分隊共 ' + nV + ' 車陸續出動。', {
          raw: 1,
        });
        break;
      }
      const u0 = g[0][0];
      const stn = u0.cs.endsWith(u0.code) ? u0.cs.slice(0, -u0.code.length) : SPOT[si] ? SPOT[si].n : '';
      const crew = g.reduce((a, x) => a + radioCrew(x[0]), 0);
      const urg = radioUrgency(inc);
      // 分隊端出動報告（讓安民壓出勤時間），安民複誦收到；高危案件加註緊急出勤與行車安全提示
      if (g.length === 1) {
        radio(
          inc,
          u0.cs,
          CC_CALLSIGN +
            '，' +
            u0.cs +
            '，' +
            (urg >= 2 ? '緊急' : '') +
            radioDutyWord(inc, u0) +
            ' ' +
            crew +
            ' 人' +
            (u0.volEms ? '（含鳳凰協勤）' : u0.sub ? '（含役男隨車）' : '') +
            (urg >= 2 ? '！' : '。'),
          { raw: 1 },
        );
        radio(inc, CC_CALLSIGN, u0.cs + '，' + CC_CALLSIGN + (urg >= 2 ? '收到，注意行車安全。' : '收到。'), {
          raw: 1,
        });
      } else {
        const chief = g.length >= 4 || (inc.al | 0) >= 2 || g.some((x) => x[0].code === '41');
        const codes = g.map((x) => x[0].code).join('、');
        radio(
          inc,
          stn,
          CC_CALLSIGN +
            '，' +
            stn +
            '，' +
            (urg >= 2 ? '緊急出動 ' : '出動 ') +
            codes +
            ' 共 ' +
            g.length +
            ' 車 ' +
            crew +
            ' 人，由' +
            radioLeader(si, chief) +
            '帶隊出勤，' +
            KIND[inc.k].n +
            (urg >= 2 ? '！' : '。'),
          { raw: 1 },
        );
        radio(inc, CC_CALLSIGN, stn + '，' + CC_CALLSIGN + (urg >= 2 ? '收到，各車注意行車安全。' : '收到。'), {
          raw: 1,
        });
      }
    }
  }
  RADIO_DQ.clear();
}
// 出勤人數：救護車依實際編組（2～4 人），其餘依車種常態編制
function radioCrew(u) {
  if (u.code === '91' || u.code === '95') return u.crew || 2;
  return typeof crewOf === 'function' ? crewOf(u) : 3;
}

const SC = {
  情資蒐集: [
    '{u} 到達，現場為三層樓透天，一二樓有明顯火煙。',
    '{u} 已繞行建物一圈，後方為防火巷，可由側門進入。',
    '{u} 現場外觀已拍攝上傳救災群組。',
  ],
  侷限搜索: [
    '{s}分隊著裝完成，由一樓大門入室，開始初期搜索。',
    '{u} 布線至二樓梯間，能見度接近零，沿牆搜索中。',
    '{u} 一樓搜索完畢，未發現受困者，繼續往上。',
  ],
  入室攻擊: [
    '{s}分隊入室攻擊，水霧掩護推進。',
    '{u} 直接攻擊火點，火勢由猛烈轉為緩和。',
    '{u} 回報室內溫度偏高，改採間接攻擊。',
  ],
  火勢控制: ['{u} 回報火勢已受控制，未再向外延燒。', '{s}分隊完成內部殘火壓制，準備開始排煙。'],
  殘火處理: ['{u} 殘火處理中，翻搜夾層與天花板。', '{u} 現場交由警方保全火場，起火原因待調查。'],
  水線佈設: ['{u} 佔水成功，已接消防栓出水。', '{u} 完成 {L} 線佈設，水壓正常。'],
  射水控制: ['{u} {L} 線出水，火勢往下壓制中。'],
  初步評估: [
    '{u} 完成第一組生命徵象，已記錄回傳。',
    '{u} 初評完成，呼吸道通暢，給氧中。',
    '{u} ABC 評估完成，無立即致命傷害。',
    '{u} 已完成快速理學檢查與血糖測量。',
  ],
  次評處置: [
    '{u} 次級評估完成，開始針對性處置。',
    '{u} 已完成必要處置，準備搬運上車。',
    '{u} 傷口加壓止血完成，敷料已固定。',
    '{u} 已建立靜脈管路，依線上醫囑給藥。',
    '{u} 依規定完成約束保護，警方全程在場。',
    '{u} 急產包已展開，依線上指導協助分娩。',
  ],
  到院交接: [
    '{u} 抵達急診，向醫師完成交班。',
    '{u} 已交接完畢，開始整檢器材與補充耗材。',
    '{u} 病歷與生命徵象紀錄已交付急診護理站。',
    '{u} 擔架消毒與耗材補充中，稍後歸建。',
  ],
  搬運上車: ['{u} 使用搬運椅下樓，準備上車。', '{u} 病患已固定於長背板，正在上車。'],
  車內照護: [
    '{u} 已離開現場，途中持續監測。',
    '{u} 途中生命徵象穩定，已聯絡醫院急診。',
    '{u} 車內續行給氧與保暖，患者意識無惡化。',
    '{u} 警力二名隨車戒護，途中平穩。',
  ],
  尋找定位: ['{u} 抵達路口，正沿路尋找事故車輛。', '{u} 已與報案人取得聯繫，確認在下一個路口。'],
  接觸傷患: [
    '{u} 已接觸傷患，初步評估為多處擦挫傷。',
    '{u} 回報傷患受困駕駛座，意識清楚。',
    '{u} 已接觸傷患，意識清楚，評估中。',
  ],
  研擬計畫: ['{u} 完成救援計畫說明，全員確認任務分工。', '{u} 已設置警戒區，交通由警方管制。'],
  破壞脫困: [
    '{s}分隊開始破壞 B 柱，擴張器就位。',
    '{u} 車門已移除，準備長背板取出傷患。',
    '{s}分隊破壞器材就位，開始脫困作業。',
  ],
  轉交救護: ['{u} 傷患已轉交救護車，現場開始收整裝備。'],
  垂直疏散: ['{s}分隊協助住民由西側樓梯垂直疏散。', '{u} 已疏散十二人至一樓集結點。'],
  逐房搜索: ['{s}分隊逐房搜索，三樓完成，續往四樓。', '{u} 搜索發現一名長輩，已背負至安全區。'],
  設立檢傷: ['{u} 檢傷站設置完成，紅二黃五綠八。', '{u} 已回報檢傷結果至安民。'],
  後送分流: ['{u} 首批傷患已分送三家醫院。'],
  旅客疏散: ['{s}分隊由左側滑梯協助旅客疏散。', '{u} 回報旅客已全數離開機身。'],
  泡沫鋪設: ['{u} 跑道泡沫鋪設完成，維持覆蓋。'],
  人工開挖: ['{s}分隊人工開挖中，已挖出一處空隙。'],
  蜂巢摘除: ['{u} 蜂巢已完整摘除，裝袋帶回。'],
  分區搜索: ['{u} 責任區已搜索完畢，續往下一分區。'],
  發現目標: ['{u} 發現失蹤者，意識清楚，正在攙扶下山。', '{u} 在溪溝旁找到人，四肢冰冷但可對答。'],
  垂直佈線: ['{s}分隊由室內梯間垂直佈線至起火層下一層。', '{u} 連結室內消防栓，水壓確認正常。'],
  樓層搜索: ['{s}分隊自起火層逐戶搜索，已完成三戶。', '{u} 搜索中發現一名受困者，準備背負下樓。'],
  外部警戒: ['{u} 已在廠區外圍設置警戒，員工全數撤出。', '{u} 確認廠內化學品存放位置，避開東側倉庫。'],
  大口徑射水: ['{u} 大口徑瞄子架設完成，開始壓制主火場。', '{u} 改採防禦性射水，防止延燒隔棟廠房。'],
  林班地偵察: ['{u} 已抵達火場下方，回報火線長度約兩百公尺。', '{u} 風向由東北轉東，火勢往稜線延燒。'],
  阻隔帶開設: ['{s}分隊以鏈鋸開設阻隔帶，寬度約三公尺。', '{u} 阻隔帶已完成一半，持續向北延伸。'],
  側翼壓制: ['{u} 由側翼以水線壓制，避免正面接觸火線。'],
  火線控制: ['{u} 火線已控制約七成，持續巡守。'],
  殘火監控: ['{u} 以熱顯像儀複查地表殘火，仍有數處悶燒。'],
  通風排煙: ['{u} 正壓風車就位，由入口加壓排煙。', '{u} 排煙後能見度改善，可見到起火點。'],
  通風控制: ['{u} 控制隧道縱流風向，煙層往下游排出。'],
  確認火點: ['{u} 確認起火點位於配電盤，已拍照存證。'],
  偵檢辨識: ['{s}分隊著 A 級防護衣進入，偵檢讀值記錄中。', '{u} 初步辨識為有機溶劑，採泡沫覆蓋。'],
  阻漏圍堵: ['{u} 已完成阻漏，洩漏停止。', '{u} 以吸附索圍堵，避免流入側溝。'],
  除污洗消: ['{u} 除污帳設置完成，人員依序洗消。'],
  岸際搜索: ['{u} 沿岸搜索中，目擊者指向下游方向。'],
  下水接觸: ['{s}分隊下水接觸，已抓住落水者。'],
  救援上岸: ['{u} 已將人拉上救生艇，正返航靠岸。'],
  急救處置: ['{u} 上岸後立即評估，開始給氧與保暖。'],
  生命探測: ['{s}分隊以生命探測器偵測，第二區有微弱反應。'],
  支撐破壞: ['{s}分隊完成頂撐，開始破壞混凝土板。'],
  救出傷患: ['{u} 受困者已救出，意識清楚，交由救護組。'],
  接觸患者: [
    '{u} 已接觸患者，開始評估生命徵象。',
    '{u} 已接觸患者，開始初步印象評估。',
    '{u} 現場安全確認完畢，接觸患者中。',
    '{u} 與家屬確認病史與用藥，患者配合度良好。',
    '{u} 已建立初步對話，情緒逐漸穩定。',
    '{s}分隊抵達，警方已完成現場管制，可安全接觸。',
  ],
  現場管制: ['{u} 已完成現場管制，交通由警方協助。'],
  人員清點: ['{u} 隧道內車輛與人員清點完畢，無人失聯。'],
  電力確認: ['{u} 已確認國鐵斷電，可進入軌道作業。'],
  脫困作業: ['{s}分隊展開破壞，車體已擴開空間。'],
  疏通排水: ['{u} 側溝已疏通，積水開始退去。'],
  氣體偵測: ['{s}分隊完成池外偵測，硫化氫濃度偏高。'],
  通風換氣: ['{u} 送風機運轉中，池內濃度持續下降。'],
  劃定範圍: ['{u} 已依最後目擊點劃定搜索範圍。'],
  擴大搜索: ['{u} 搜索範圍向外擴大一公里，請求增援人力。'],
  匝道警戒: ['{u} 已於匝道口設置警戒，引導車流。'],
  引擎室確認: ['{u} 引擎室已開啟確認，無復燃跡象。'],
  射水泡沫: ['{u} 泡沫覆蓋機艙，火勢明顯壓制。'],
  貨物查證: ['{u} 已向貨主查證櫃內品項，為塑膠原料。'],
  泡沫覆蓋: ['{u} 泡沫覆蓋完成，維持覆蓋層厚度。'],
  傷患檢傷: ['{u} 檢傷站設置完成，紅二黃五綠十二。'],
  殘火與封鎖: ['{u} 殘火處理完畢，現場封鎖交由航警。'],
  確認無異狀: ['{u} 確認現場無火煙、無傷病患，準備返隊。'],
  通報電力公司: ['{u} 已通報電力公司，尚未確認斷電前不射水。'],
  斷電確認: ['{u} 電力公司回報斷電完成，開始射水。'],
  現場確認: ['{u} 已確認電梯停止樓層與受困人數。'],
  聯繫廠商: ['{u} 廠商到場需二十分鐘，改以手動盤車。'],
  狀況回報: ['{u} 受困者無不適，婉拒送醫，已請其簽署。'],
  移置安全處: ['{u} 動物已裝籠，移置安全處所。'],
  交付主管機關: ['{u} 已聯繫動保處到場接手。'],
  定位搜索: ['{s}分隊分三組沿步道搜索，保持無線電聯繫。'],
  固定包紮: ['{u} 傷處已固定包紮，準備以擔架後送。'],
  擔架後送: ['{s}分隊以 SKED 擔架接力後送，路程約一公里。'],
  關閉油氣: ['{u} 緊急遮斷已關閉，油氣停止供應。'],
  確認警報源: [
    '{u} 確認為廚房燒焦鍋具觸發，無延燒。',
    '{u} 偵煙器電池耗盡誤報，已協助住戶處理。',
    '{u} 住戶不在家，經管理員開門確認無火煙。',
  ],
  復歸設備: ['{u} 已復歸住警器並測試正常。'],
  人車救出: ['{s}分隊架設三腳架，以繩索將受困者吊出坑洞。', '{u} 受困車輛已穩固，駕駛安全救出。'],
  破窗救出: ['{u} 以破窗器擊破後側車窗，已將孩童抱出。'],
  斷電停機: ['{u} 已按下緊急停止並上鎖掛牌，確認機械完全停止。'],
  拆解機械: ['{s}分隊拆解滾輪護罩，以油壓剪擴開間隙。', '{u} 機械部件拆除中，傷者持續止血。'],
  安撫固定: ['{u} 先安撫孩童情緒，固定頭部避免掙扎。', '{u} 抬高患肢並以肥皂水潤滑，嘗試脫出。'],
  器材切割: ['{u} 以小型油壓剪切斷欄杆一側。', '{u} 以戒指剪切斷戒環，手指血色恢復。'],
  脫困確認: ['{u} 已順利脫困，檢查無明顯外傷。'],
  阻隔延燒: ['{u} 沿上風處開設阻隔線，保護鄰近鐵皮屋。'],
  翻堆降溫: ['{s}分隊配合業者怪手翻堆，逐層射水降溫。', '{u} 悶燒深層持續翻堆，熱顯像溫度下降中。'],
  斷電隔離: ['{u} 已切斷充電樁電源並隔離鄰近車輛。', '{u} 儲能系統已由廠方緊急停機。'],
  持續射水冷卻: ['{u} 大量射水冷卻電池組，溫度仍偏高，持續中。', '{s}分隊輪替出水，預計需長時間冷卻。'],
  熱顯像監控: ['{u} 熱顯像監測電池溫度下降中，嚴防復燃。'],
  屋頂射水: ['{u} 雲梯就位，以水霧由上風處壓制屋頂火勢。'],
  保暖處置: ['{u} 已更換乾衣並以保暖毯包覆，體溫緩慢回升。', '{u} 給予溫熱飲品，患者意識改善。'],
  人員撤出: ['{u} A 級防護人員進入熱區，協助泳客撤離。', '{u} 室內人員已全數撤出，送往除污區。'],
  廣播疏散: ['{u} 已協請百貨啟動全區廣播，引導顧客由安全梯疏散。', '{s}分隊於各樓層安全梯口引導疏散。'],
  傷患處置: ['{u} 警方已控制現場，開始處置傷患。', '{u} 傷者頭部撕裂傷，加壓止血中。'],
  避難層疏散: ['{s}分隊引導住戶至避難層集結，已清點二十人。', '{u} 避難層人數持續增加，請求增派救護車。'],
  通譯協助: ['{u} 由仲介協助翻譯，確認尚有三名移工在上層。', '{u} 已透過通譯請移工集中清點。'],
  分流後送: ['{u} 紅色傷患優先後送，已分流至三家醫院。', '{u} 傷患全數檢傷完成，陸續後送。'],
  水平避難: ['{s}分隊協助院方水平避難，病床推往另一防火區劃。', '{u} 使用呼吸器病患已由醫療團隊陪同移動。'],
  病患轉移: ['{u} 加護病房病患轉移完成，無中斷供氧。', '{u} 行動不便病患已全數移出受影響區域。'],
  水源中繼: ['{u} 水庫車接力供水，灌溉溝渠架設抽水機補水。', '{u} 中繼水線佈設完成，供水穩定。'],
  受理檢舉: ['{u} 已接獲檢舉單，前往查核。'],
  到場稽查: ['{u} 抵達檢舉地點，出示證件說明來意。', '{u} 已開啟執法記錄器，開始稽查。'],
  現場查證: [
    '{u} 查獲未標示爆竹煙火，已拍照蒐證。',
    '{u} 逃生通道確有堵塞，已請業者立即改善。',
    '{u} 滅火器過期，已要求限期更換。',
  ],
  開立文書: ['{u} 已開立限期改善通知單。', '{u} 已製作稽查紀錄，業者簽收。'],
  結案回報: ['{u} 稽查完畢，回報安民結案。'],
  規劃路線: ['{u} 依轄區圖資規劃今日查察路線。'],
  到場查察: ['{u} 抵達第一處消防栓，外觀與標示正常。', '{u} 發現消防栓遭違停車輛阻擋，已請警方協助。'],
  測試出水: ['{u} 開栓測試出水正常，水壓良好。', '{u} 該栓出水混濁，已通報自來水公司。'],
  標示維護: ['{u} 已重新張貼消防栓標示並清理周邊。'],
  確認火源: ['{u} 確認為爐具油鍋起火，火勢侷限在廚房。', '{u} 鍋具燒乾冒煙，無明火，已關閉瓦斯。'],
  滅火處置: ['{u} 以滅火器與濕毛巾覆蓋油鍋，火勢已撲滅。', '{u} 一線水霧冷卻抽油煙機，殘火處理中。'],
  關閉火源: ['{u} 已關閉爐火與瓦斯總開關，鍋具移至水槽。'],
  排煙通風: ['{u} 開窗並以排煙機排出室內煙霧，濃度下降。', '{u} 廚房排煙完成，已請住戶確認瓦斯關閉。'],
  到場確認: ['{u} 已抵達門口，敲門呼叫無回應。', '{u} 與報案人及警方會合，確認住戶身分。'],
  破門進入: ['{s}分隊以破壞器材開啟大門，警方陪同進入。', '{u} 門鎖已破壞，人員進入確認。'],
  確認死亡徵象: ['{u} 經評估符合明顯死亡徵象，依規定不予急救。', '{u} 已確認明顯死亡徵象並完整紀錄。'],
  現場保全: ['{u} 現場維持原狀，等待警方鑑識。', '{u} 已協助家屬到場並給予支持。'],
  交付警方: ['{u} 現場已交由警方處理，救護車返隊。'],
  疏散管制: ['{u} 已完成半徑一百公尺疏散，人員退至掩蔽處。'],
  移除確認: ['{u} 專業小組確認物品已移除，現場解除警戒。'],
  衛教說明: ['{u} 已向民眾說明後續注意事項與預防方式。'],
  傷患集結: ['{u} 疏散住民已於一樓集結，逐一檢傷中。'],
  現場清理: ['{u} 現場清理完畢，器材歸位。'],
  警戒管制: [
    '{u} 已設置警戒區，上風處管制五十公尺。',
    '{s}分隊完成人車管制，圍觀民眾已勸離。',
    '{u} 已設置警戒與交通錐，人車管制中。',
  ],
  偵測濃度: ['{u} 四用氣體偵測儀讀值偏高，人員全數佩戴呼吸器。', '{u} 濃度接近爆炸下限，禁止任何火源與電器操作。'],
  關閉氣源: ['{u} 已找到總開關並完成關閉。', '{u} 與瓦斯公司人員會合，確認管線已隔離。'],
  通風稀釋: ['{u} 以水霧與正壓風車稀釋中，讀值下降。'],
  現場交接: ['{u} 現場交由業者與相關單位接手，我隊準備返隊。'],
  警戒疏散: ['{s}分隊完成加油島警戒，周邊車輛已淨空。', '{s}分隊完成周邊疏散，加油島已淨空。'],
  冷卻防護: ['{u} 持續冷卻儲槽外壁，溫度穩定。'],
  洞口警戒: [
    '{u} 已在洞口設置警戒，禁止車輛進入。',
    '{s}分隊於南下線洞口待命，準備入洞。',
    '{u} 洞口警戒完成，禁止車輛進入。',
  ],
  入洞搜索: [
    '{s}分隊入洞，沿導引繩推進，能見度不到三公尺。',
    '{u} 洞內三百公尺處發現起火車輛，車內無人。',
    '{s}分隊入洞，沿導引繩搜索前進。',
    '{u} 洞內三百公尺發現起火車輛。',
  ],
  軌道淨空: ['{u} 已與站長確認軌道淨空，列車停駛。', '{u} 軌道已淨空並管制，列車停駛中。'],
  抽水部署: ['{u} 抽水機就位，出水管延伸至下水道口。'],
  抽水作業: ['{u} 抽水中，水位每五分鐘下降約十公分。', '{u} 抽水機運轉中，水位每分鐘下降。'],
  安全評估: [
    '{u} 評估邊坡仍有落石風險，設置觀察哨。',
    '{u} 建物傾斜持續監測，人員禁止進入。',
    '{u} 完成結構安全評估，劃定作業範圍。',
  ],
  確保繩索: ['{s}分隊完成三腳架與繩索確保，準備下降。'],
  人員救出: [
    '{u} 已將受困人員吊掛出池，意識微弱。',
    '{u} 已將受困人員拉出人孔，交由救護處置。',
    '{u} 受困人員已救出，交由救護處置。',
  ],
  結構評估: ['{u} 吊臂仍懸在半空，禁止任何人通過下方。', '{u} 吊臂與支架評估完成，劃定禁行區。'],
  支撐固定: ['{s}分隊以油壓頂撐完成支撐，可以進行破壞。'],
  攤位侷限: ['{s}分隊在第三攤設置阻隔線，防止連棟延燒。'],
  現場警戒: ['{u} 已設置一百公尺警戒，人員退至掩蔽處。'],
  等待專業小組: ['{u} 現場靜止待命，等待防爆小組到場。'],
  脊椎固定: ['{s}分隊完成頸圈與長背板固定。'],
  吊掛下降: ['{u} 雲梯就位，開始垂直吊掛下降。'],
  現場評估: ['{u} 初步回報約二十名傷患，請安民預告醫院。'],
  分區救護: ['{u} 紅區三名處置中，黃區五名已包紮完成。', '{u} 紅色區處置中，兩名待後送。'],
  現場復原: ['{u} 傷患全數後送，現場清點裝備準備返隊。', '{u} 現場復原完成，裝備清點準備返隊。'],
  跑道警戒: ['{s}分隊於跑道旁警戒，等待塔台放行進入。'],
  岸際警戒: ['{u} 已在碼頭邊佈線，準備登船。'],
  登船評估: ['{s}分隊完成登船，確認船員全數上岸。'],
  艙間侷限: ['{u} 機艙口以泡沫封閉，防止復燃。'],
  船艙殘火: ['{u} 艙內持續注水冷卻，船身穩定。'],
  'RTF 編成': [
    '{s}分隊完成 RTF 編成，著防彈裝備隨警方戰術隊形推進。',
    '{u} RTF 已編成，救護組與警方二人一組進入暖區。',
  ],
  路口集結: ['{s}分隊於封鎖線外路口集結待命，未進入警戒區。', '{u} 已與現場指揮官會合，確認集結點與撤離路線。'],
  現場淨空: ['{u} 等待警方回報淨空，人員維持掩蔽。'],
  傷患救出: [
    '{s}分隊在警方掩護下進入，將傷患移至安全區。',
    '{u} 操作手已自駕駛室救出，生命徵象穩定。',
    '{u} 已將操作手救出駕駛室，交由救護處置。',
  ],
  到達分局: ['{u} 已抵達分局，由值班台引導進入。'],
  生命徵象: ['{u} 血壓一百三十、脈搏八十八、血氧九十七。'],
  現場勘查: ['{u} 已勘查位置，需架設器材作業。', '{u} 已勘查位置與周邊，研擬作業方式。'],
  防護著裝: ['{s}分隊完成防蜂衣著裝，周邊民眾已退開。'],
  器材架設: ['{u} 三節梯架設完成，人員上攀作業。', '{u} 捕捉器材就位，周邊已淨空。'],
  捕捉固定: ['{u} 已完成捕捉固定，動物狀況穩定。'],
  手動開門: ['{s}分隊以手動盤車將電梯移至最近樓層。'],
  人員脫困: ['{u} 電梯門已開啟，受困人員全數脫困。'],
  警戒協調: ['{u} 與警方確認攻堅時序，救護組於下風處待命。', '{u} 車輛頭向外停放，保持隨時撤離。'],
  車道管制: ['{u} 已封閉外側兩車道，後方警示三角錐布設完成。'],
  油料圍堵: ['{u} 以吸油索圍堵，避免流入側溝。'],
  到場查看: ['{u} 現場查看無異狀，周邊無火煙。'],
  周邊查訪: ['{u} 已向周邊店家查訪，均未發現異常。'],
  交通管制: ['{u} 已完成單線雙向管制，等待切除作業。'],
  切除移除: ['{s}分隊以鏈鋸分段切除，逐段移往路邊。'],
  恢復通行: ['{u} 路面清理完畢，開放通行。'],
};
const CMD = [
  '{u} 指揮權由{s}分隊小隊長接掌，編成搶救、水源、救護三組。',
  '{u} 已建立現場指揮站，各隊回報請統一使用本頻道。',
  '{u} 人員責任區劃分完成，入室人員每二十分鐘輪替。',
  '{u} 已請安民預告醫院接收傷患。',
  '{u} 現場風險評估完成，維持現行搶救策略。',
  '{u} 各單位注意，人員清點時間到，請各組回報人數。',
];
const AMB = {
  火警: [
    '現場外觀與門牌已回傳安民。',
    '水源接妥，中繼線完成，供水正常。',
    '二樓窗戶已破壞排煙，熱氣明顯下降。',
    '鄰棟住戶已勸離，暫時安置在騎樓。',
    '電力公司已到場確認斷電。',
    '屋主到場，正在詢問室內配置與瓦斯位置。',
    '水帶延長至第三線，壓力維持正常。',
    '現場已完成人員責任區劃分。',
    '空氣呼吸器換瓶，第二組接替入室。',
    '現場風向轉為北風，注意煙流方向。',
    '已請里長協助通知鄰近住戶。',
    '現場已拉起封鎖線，圍觀民眾請退到對向。',
    '屋內人員清點完成，無人失聯。',
    '請後續車輛由西側巷口進入，勿擋動線。',
  ],
  // 救護案件僅於必要狀況發話，不發送例行閒聊無線電
  救護: [],
  救助: [
    '現場已管制，交通由警方協助疏導。',
    '器材已展開，人員完成安全確保。',
    '已完成車輛穩固，防止二次滑動。',
    '照明設備架設完成，現場照度足夠。',
    '已與拖吊業者聯繫，作業完成後進場。',
    '人員輪替一次，體力狀況良好。',
    '救護車備便，待傷患送出立即後送。',
    '現場照片已上傳救災群組。',
    '人員清點完成，無人失聯。',
    '請後續車輛停放於上風處待命。',
  ],
  其他: [
    '現場已警戒，民眾請退到安全距離。',
    '已向報案人說明目前處理情形。',
    '現場照片已上傳救災群組。',
    '已通知相關單位到場處理。',
    '人員清點完成，無人失聯。',
  ],
};
// 依緊急度分化的指揮官通聯（1 緊張／2 危急）：內容是具體指示，緊張感由呼號前綴與音效表現
// 每組皆含多條不受 FITS 條件排除的通用句，確保不影響 rng 次數
const CMD_URG = {
  1: [
    '{u} 各組注意，輪替縮短為十五分鐘。',
    '{u} 指揮站重新分工，各分隊確認警戒範圍與撤退路線。',
    '{u} 第二梯次車輛到場後由指揮站統一分派。',
    '{u} 人員清點改為十分鐘一次，安全官注意各組體力與氣瓶。',
  ],
  2: [
    '{u} 全體注意，聽到撤退訊號立即撤出，各組長確認組員在一起。',
    '{u} 安全官全程監控，有異狀立刻回報撤出。',
    '{u} 非必要通話暫停，保持本頻道暢通。',
    '{u} 各組長回報目前位置與人數。',
  ],
};
// 依緊急度分化的各類現場無線電通聯（1 緊張／2 危急；每組皆含多條通用句，確保 pickFit 永不回傳空值）
const AMB_URG = {
  火警: {
    1: [
      '煙變濃、熱度升高，水線持續射水。',
      '溫度上升，請後方準備備用水源與輪替人員。',
      '煙流方向改變，警戒區往外擴大，人員注意。',
      '火勢還有延燒可能，各組注意周邊。',
    ],
    2: [
      '火場高溫、濃煙，水線持續壓制，注意閃燃徵兆。',
      '火勢擴大、能見度很差，各組不要離開水帶。',
      '熱度很高，水線守住防線，安全官注意人員狀況。',
      '火點還沒壓住，持續出水降溫。',
    ],
  },
  救護: {
    1: [],
    2: [],
  },
  救助: {
    1: [
      '現場環境不穩，已加派觀察哨。',
      '脫困阻力大，改用重型器材。',
      '風險升高，各組重新確認確保點後繼續作業。',
      '各組協同作業，縮短脫困時間。',
    ],
    2: [
      '結構不穩，作業中注意二次危害。',
      '作業空間受限，持續脫困中。',
      '觀察哨注意異音與位移，搶救組持續作業。',
      '各組配合，盡快完成脫困。',
    ],
  },
  其他: {
    1: ['狀況升高，已擴大警戒範圍。', '數值持續變動，人員保持戒備。', '風險升高，持續回報安民。'],
    2: ['狀況惡化，人員保持防護距離。', '情況變化快，警戒線往後退，持續處置。', '持續處置中，有新狀況隨時回報安民。'],
  },
};
const say = (t, u, inc) =>
  t
    .replace(/\{u\}/g, u.cs)
    .replace(/\{s\}/g, stName(u).replace(/分隊.*$/, ''))
    .replace(/\{L\}/g, inc ? effLines(inc) : 1);
// 通聯文字與現場狀態對照：句子提到的事實在遊戲狀態中不成立時，就不播這一句
const OUTK = {
  carfire: 1,
  truckfire: 1,
  grassfire: 1,
  tentfire: 1,
  ship: 1,
  aircraft: 1,
  airlanding: 1,
  elec: 1,
  forest: 1,
  cargo: 1,
  evfire: 1,
  wastefire: 1,
  tunnel: 1,
};
const BEHAVK = { psych: 1, crisis: 1, selfharm: 1, suicall: 1, hypervent: 1, dv: 1, campus: 1 };
/** 無線電用語合理性：[符合的用語, 當下狀態是否成立] @type {Array<[RegExp,(s:any)=>any]>} */
const FITS = [
  [/警方已|由警方|警力|警方全程|警方陪同|警方會合|警方掩護/, (s) => s.pol],
  [/已通報電力公司|已聯繫電力公司|已請電力公司/, (s) => s.inc.pow >= 1],
  [/斷電完成|到場確認斷電/, (s) => s.inc.pow === 2],
  [/佔水成功|已接消防栓|水源接妥|消防栓水壓下降/, (s) => !!s.d.w && !!s.inc.hooked && wspHooks(s.inc) && !s.inc.dry],
  [/水庫車接力/, (s) => !!s.d.w && tenderOn(s.inc)],
  [/\{L\}/, (s) => s.eff >= 1],
  [/第三線/, (s) => s.eff >= 3],
  [/第二線/, (s) => !s.d.w || (s.inc.lines || 0) < 2],
  [/靜脈|給藥|線上醫囑|十二導程|線上醫療指導|高級處置/, (s) => s.als],
  [/現場無 EMT-P|請求 ALS|ALS 救護車/, (s) => !s.als],
  [/指揮車/, (s) => !s.cmd],
  [/急產|分娩|產婦/, (s) => s.inc.k === 'birth'],
  [/約束|情緒/, (s) => s.restr],
  [/未發現受困者|無人失聯/, (s) => !s.trap],
  [/發現一名受困者|發現一名長輩/, (s) => s.trap],
  [/透天/, (s) => s.inc.k === 'mfire'],
  [/窗戶|鄰棟|隔棟|這一棟|屋主|屋內|入室|住戶|巷口|二樓|三樓|四樓|室內|鐵門/, (s) => !s.out],
  [/拒絕送醫|婉拒送醫/, (s) => !s.tx],
  [
    /數值穩定|生命徵象穩定|意識清楚|意識無惡化|配合度良好|呼吸道通暢|無立即致命/,
    (s) => !s.inc.pm.ohca && !s.inc.pm.dead,
  ],
  [/醫院|到院|後送|急診/, (s) => !s.inc.pm.dead],
  [/車輛穩固|拖吊/, (s) => !!(s.d.trap || s.d.road || s.inc.z === 'hiway')],
  [/救護車備便/, (s) => s.amb],
  [/編成搶救、水源/, (s) => !!s.d.w],
  // 車禍專用描述不出現在山難、機械夾傷等案件
  [/駕駛座|事故車輛|B 柱|車門已移除/, (s) => /車|撞|事故|國道|翻覆/.test(s.inc.nm || s.d.n)],
  [/出池/, (s) => /池|槽|水/.test(s.inc.nm || s.d.n)],
  [/人孔/, (s) => /人孔|下水道|涵洞|井|侷限/.test(s.inc.nm || s.d.n)],
  [/三節梯|上攀/, (s) => !/蛇|犬|狗/.test(s.inc.nm || s.d.n)],
];
function fitState(inc) {
  const d = KIND[inc.k];
  let als = false,
    amb = false,
    cmd = false;
  for (const u of onScene(inc)) {
    if (u.code === '41') cmd = true;
    if (isAmb(u)) {
      if (u.st === 'work') amb = true;
      if (u.tp && (u.st === 'work' || u.st === 'tx')) als = true;
    }
  }
  return {
    inc,
    d,
    als,
    amb,
    cmd,
    pol: inc.pol === 2 || !!d.police || !!d.tac,
    trap: inc.pm.trap > 0,
    eff: effLines(inc),
    out: !!(OUTK[inc.k] || d.wild || inc.z === 'hiway' || inc.z === 'forest'),
    tx: inc.phs.some((p) => /車內照護|到院交接|後送|送醫/.test(p)),
    restr: !!BEHAVK[inc.k] || inc.need.some((g) => g.item === '約束器材'),
  };
}
function pickFit(list, inc, txt) {
  const s = fitState(inc);
  const ok = list.filter((e) => {
    const t = txt ? txt(e) : e;
    for (const r of FITS) if (r[0].test(t) && !r[1](s)) return false;
    return true;
  });
  return ok.length ? pick(ok) : null;
}
