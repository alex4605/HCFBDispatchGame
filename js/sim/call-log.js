// 報案對話與接線紀錄：安撫、問地址、逐句時間
'use strict';
const CALM = {
  open: ['先不要緊張，慢慢講，我在聽。', '深呼吸一下，我一步一步問你。', '好，我知道你很急，先穩住，我馬上幫你處理。'],
  urgent: ['拜託你們快一點！', '怎麼辦，他看起來很不舒服！', '車子大概要多久才會到？', '我好怕，我不知道要怎麼做'],
  reply: [
    '請保持冷靜，我會一直陪你講電話。',
    '你做得很好，我們正在安排{V}前往。',
    '別擔心，我們馬上派遣{V}，先照我的指示做。',
    '我知道你很擔心，我們正調派{V}趕過去，先撐一下。',
  ],
  ack: ['好，我知道了，拜託快一點。', '好，我照你說的做。', '了解，我先退到旁邊等。'],
  fireHome: [
    '請先離開屋內，不要回去拿東西。',
    '低姿勢往外走，出去後把門帶上可以擋煙。',
    '到了外面先確認家人有沒有都出來。',
  ],
  fireHi: ['不要搭電梯，走安全梯往下撤離。', '若樓梯間濃煙太重，請回屋內關門塞門縫待救。'],
  fireOut: ['請所有人退到上風處安全距離，不要靠近火場。', '請協助提醒周邊人車遠離現場。'],
  fireWild: ['請不要靠近火場，往上風處移動。', '請留在安全的地方，幫我們注意火勢往哪個方向燒。'],
  emsHome: ['繼續陪著他，注意他的呼吸。', '如果他狀況變差，馬上再打回來。', '把門打開、燈打亮，方便救護人員找到。'],
  emsOut: ['繼續陪著他，注意他的呼吸與意識。', '請在路旁安全處協助引導救護車。'],
  rescue: ['請不要自己冒險施救，等消防隊專業處理。', '請先離開危險區域，保持安全距離。'],
  police: ['收到，我們會跟貴分局保持聯繫。', '麻煩請同仁協助引導人員進場。'],
  other: ['收到，我們會盡快派人過去處理。', '請先在安全的地方等候。'],
  staffAsk: ['救護車大概多久會到？', '我們醫師會陪在旁邊，麻煩盡快。', '接收的醫院需要我們先聯絡嗎？'],
  staffAck: ['好，病歷跟用藥紀錄會準備好。', '了解，我們會繼續監測，有變化再回報。', '收到，我們請人在門口等。'],
  staffTip: ['請先量好最近一次的生命徵象，車到時交班給救護人員。', '麻煩派一位同仁在門口引導救護車。'],
  duty: ['謝謝您的檢舉，我們會依規定處理。', '如需補充資料，可以再來電告知。'],
};
const K_OUTFIRE = {
  carfire: 1,
  hwfire: 1,
  tanker: 1,
  tentfire: 1,
  grassfire: 1,
  wastefire: 1,
  garbtruck: 1,
  busfire: 1,
  landfill: 1,
  gasstn: 1,
  aircraft: 1,
  airlanding: 1,
  hotbrake: 1,
  fuelspill: 1,
  cabinsmoke: 1,
  ship: 1,
  container: 1,
  tunnel: 1,
  acfire: 1,
  solarfire: 1,
};
const K_HIFIRE = {
  hifire: 1,
  rooffire: 1,
  ktvfire: 1,
  hotelfire: 1,
  ductfire: 1,
  cramfire: 1,
  arcadefire: 1,
  jossshop: 1,
  cinemafire: 1,
  termfire: 1,
  barnfire: 1,
  coldstore: 1,
  garagefire: 1,
  officefire: 1,
  skyscraper: 1,
  deptfire: 1,
  hospfire: 1,
  nursing: 1,
  dorm: 1,
};
const K_OUTEMS = {
  rtc: 1,
  hiway: 1,
  pileup: 1,
  buscrash: 1,
  train: 1,
  derail: 1,
  transit: 1,
  drown: 1,
  swift: 1,
  mob: 1,
  kayak: 1,
  fishing: 1,
  diveacc: 1,
  fall: 1,
  crowd: 1,
  mci: 1,
  sport: 1,
  heat: 1,
  burn: 1,
  jelly: 1,
  farmspray: 1,
  firewalk: 1,
  busfall: 1,
  roadrace: 1,
  farmroll: 1,
  wellfall: 1,
  templefire: 1,
  oldhouse: 1,
};
const K_BEHAV = { psych: 1, crisis: 1, selfharm: 1, suicall: 1, dv: 1, campus: 1 };
const addrKnown = (inc) => !inc || inc.rev || inc.train || inc.addrAt === undefined || S.t - inc.t0 >= inc.addrAt;
const addrText = (inc) => (addrKnown(inc) ? inc.addr : '📍 位置確認中（' + (inc.addrHint || '定位中') + '）');
function calmPass(L, d, inc) {
  if (!L.length || ldgWait(inc)) return L;
  const last = L[L.length - 1];
  if (last.w !== '台' || (d.refer && !inc.pm.special)) return L; // 轉報農業局的不說會派人過去
  const k = inc.k,
    body = L.slice(0, -1),
    out = [];
  const key =
    d.cls === '公務'
      ? 'duty'
      : d.police
        ? 'police'
        : d.cls === '火警'
          ? 'fire'
          : d.cls === '救護' || d.carry
            ? 'ems'
            : d.cls === '救助'
              ? 'rescue'
              : 'other';
  const isDead = k === 'doa' || k === 'odor' || !!inc.pm.dead;
  const isForced = k === 'forced';
  const isBehav = !!K_BEHAV[k];
  const staff = KIND_SET.staffCall.has(k); // 診所醫護人員報案：不安撫，問答與叮囑都是交班的口氣
  const canCalm = d.cls !== '公務' && !d.police && !d.gps;
  // 開場安撫僅插入在第一句報案內容之後（問地址之前），絕不在報完地址後才問地址
  let calmed = 0;
  for (let i = 0; i < body.length; i++) {
    out.push(body[i]);
    if (!calmed && i === 1 && body[i].w === '民' && canCalm && !staff && rng() < 0.4) {
      out.push({ w: '台', s: pick(CALM.open), calm: 1 });
      calmed = 1;
    }
  }
  const V = key === 'fire' ? '消防車' : key === 'ems' ? '救護車' : key === 'rescue' ? '救援車隊' : '車輛';
  const canSeePerson =
    !isDead && !isForced && (key === 'ems' || (inc.pm.trap > 0 && !d.fire) || inc.pm.cc !== undefined);
  const tense =
    canCalm &&
    !d.hoax &&
    !isDead &&
    !isForced &&
    (inc.pm.als || inc.pm.ohca || inc.pm.trap > 0 || d.fire || rng() < 0.35);
  const genericLast = /^(收到，車輛|消防車跟救護車|車已經出勤|我們馬上安排派遣|收到，我們馬上安排派遣)/.test(last.s);
  if (tense) {
    out.push({
      w: '民',
      s: pick(staff ? CALM.staffAsk : CALM.urgent.filter((x) => canSeePerson || x.indexOf('他') < 0)),
    });
    if (genericLast) out.push({ w: '台', s: pick(CALM.reply).replace('{V}', V) });
    else out.push(last);
  } else {
    out.push(last);
  }
  // 僅在結尾尚未含具體安全指示時，補上最多 1 句符合情境的叮囑（中間插一句民眾回應，避免受理員連講 3 句）
  let pool;
  if (key === 'duty') pool = CALM.duty;
  else if (key === 'police') pool = CALM.police;
  else if (isDead || isForced || isBehav) pool = [];
  else if (key === 'fire') {
    if (d.wild) pool = CALM.fireWild;
    else if (d.road || d.fac || K_OUTFIRE[k]) pool = CALM.fireOut;
    else if (k === 'hoaxfire' || k === 'alarm') pool = ['請先留意現場有無異常煙味或聲響。'];
    else if (d.hi || K_HIFIRE[k]) pool = CALM.fireHi.concat(CALM.fireHome.slice(0, 2));
    else pool = CALM.fireHome;
  } else if (key === 'ems') {
    if (inc.pm.ohca) pool = [];
    else if (staff) pool = CALM.staffTip;
    else pool = d.road || K_OUTEMS[k] ? CALM.emsOut : CALM.emsHome;
  } else if (key === 'rescue') pool = CALM.rescue;
  else pool = CALM.other;
  const lastS = out[out.length - 1].s;
  const dedup = pool.filter(
    (s) =>
      !(lastS.includes('不要自行') && s.includes('不要自己')) &&
      !(lastS.includes('安全距離') && s.includes('安全距離')) &&
      !(lastS.includes('不要靠近') && s.includes('不要靠近')) &&
      !(lastS.includes('引導') && s.includes('引導')),
  );
  if (dedup.length && !d.police && d.cls !== '公務' && !inc.pm.ohca && rng() < 0.65) {
    if (canCalm && !d.hoax) out.push({ w: '民', s: pick(staff ? CALM.staffAck : CALM.ack) });
    out.push({ w: '台', s: pick(dedup) });
  }
  for (let i = 0; i < out.length; i++) {
    out[i].t = i * 2.4;
    out[i].s = radioNormText(out[i].s);
  }
  const ai = out.findIndex((x) => x.addrLine);
  inc.addrAt = d.police || d.gps || inc.train || ai < 0 ? 0 : out[ai].t;
  return out;
}
// 依報地址方式（電箱／路燈／里程碑／地標前・附近／門牌）產生報案人回報位置的對話
function addAddrExchange(L, inc, ask, fallback) {
  const add = (w, s, f) => L.push(Object.assign({ w, s, t: L.length * 2.4 }, f || {}));
  const ak = inc.addrKind,
    cue = inc.addrCue || inc.addr;
  if (ak === 'pole') {
    add('台', ask || '附近有門牌，或電線桿、電箱編號嗎？');
    add('民', '這邊沒有門牌，我看到旁邊寫著「' + cue + '」。', { addrLine: 1 });
    add('台', '收到，已用電桿座標反查定位。');
    return;
  }
  if (ak === 'lamp') {
    add('台', ask || '確切地址在哪裡？路邊有路燈編號嗎？');
    add('民', '我在路邊不清楚幾號，旁邊路燈寫「' + cue + '」。', { addrLine: 1 });
    add('台', '收到，已依路燈編號定位確認位置。');
    return;
  }
  if (ak === 'mile') {
    add('台', ask || '請告訴我大概在哪個里程碑附近？');
    add('民', '大概在 ' + cue + ' 附近。', { addrLine: 1 });
    return;
  }
  if (ak === 'lmk_front' || ak === 'lmk_near') {
    add('台', ask || '地址或附近有什麼明顯地標嗎？');
    add('民', '就在 ' + cue + ' 這邊！', { addrLine: 1 });
    return;
  }
  add('台', ask || '地址在哪裡？');
  add('民', fallback || inc.addr + '。', { addrLine: 1 });
}
function mkLog(k, d, inc) {
  const L = [],
    add = (w, s, f) => L.push(Object.assign({ w, s, t: L.length * 2.4 }, f || {})),
    p = inc.pm;
  if (!d.police) add('台', '119 消防隊，請說您的位置和狀況。');
  // 報案講不清楚（小朋友報案、惡作劇、SWATTING、謊報病情）
  if (d.call) {
    unclearLog(inc, d, add);
    return calmPass(L, d, inc);
  }
  if (d.fire) {
    // 報案人不一定講得準：約一成五誇大（慌張、說整棟在燒、說還有人），少數輕描淡寫（人在遠處看不清楚）
    // 以案件編號雜湊決定，不耗 rng；到場回報會說出實際狀況，讓派遣量是否恰當成為判斷題
    const ch = emsIdHash(inc.id, 77);
    const claim = d.wild ? '' : ch < 0.15 ? 'up' : ch > 0.93 ? 'down' : '';
    if (claim) p.claim = claim;
    const realT = p.area < 80 ? 0 : p.area < 180 ? 1 : 2;
    const tier = Math.max(0, Math.min(2, realT + (claim === 'up' ? 1 : claim === 'down' ? -1 : 0)));
    const sayTrap = claim === 'up' ? Math.max(2, p.trap + 2) : claim === 'down' ? 0 : p.trap;
    add(
      '民',
      (claim === 'up' ? '快點快點！' : '') +
        pick(
          d.hi
            ? tier >= 2
              ? ['大樓好幾層都在冒煙，警報器響個不停', '樓上整層都是火，樓梯間都是煙下不去']
              : ['大樓高層有一戶在冒煙，警報器一直響', '樓上好像在燒，樓梯間有煙味']
            : d.wild
              ? ['山上有一片濃煙，看起來越燒越大', '產業道路旁邊的雜木林在燒，風很大']
              : d.fac && inc.z === 'airport'
                ? tier >= 1
                  ? ['修護棚廠在燒，旁邊還停著飛機', '棚廠裡傳出爆炸聲，黑煙很大']
                  : ['棚廠裡面冒煙，有燒焦味', '維修架旁邊有火光，我們先撤出來了']
                : d.fac
                  ? tier >= 1
                    ? ['鐵皮工廠在燒，旁邊堆了很多桶子', '工業區傳出爆炸聲，黑煙很大']
                    : ['工廠裡面冒煙，有燒焦味', '鐵皮廠房角落有火光']
                  : claim === 'down'
                    ? ['我在對面，好像有一點煙，不知道是不是在燒', '那邊有燒東西的味道，我看不太清楚']
                    : tier === 0
                      ? [
                          '我家廚房油鍋起火，我拿鍋蓋蓋不住',
                          '神明廳的香爐倒了，桌布整個燒起來',
                          '客廳沙發起火，整個房間都是黑煙',
                          '臥室電線走火，門外都聞得到焦味',
                        ]
                      : tier === 1
                        ? ['隔壁在燒，火從窗戶竄出來', '二樓一直冒白煙，聞到很重的燒焦味', '樓上那戶整層都是煙']
                        : ['整棟都在燒，火從好幾個窗戶衝出來', '頂樓加蓋那邊有火光，整片都紅的'],
        ),
    );
    addAddrExchange(
      L,
      inc,
      '地址在哪裡？',
      d.wild
        ? inc.addr + '附近，從路邊就看得到。'
        : inc.addr + '，大門在' + pick(['大馬路邊', '巷子裡面', '後面的小路']) + '。',
    );
    add('台', d.wild ? '附近還有沒有人？' : '裡面還有沒有人？');
    add(
      '民',
      d.wild
        ? p.trap >= 1
          ? '有一個人還在上面沒下來，電話打不通'
          : '沒看到人，附近的人都離開了'
        : claim === 'down'
          ? '應該都出來了吧，我不是住這裡的'
          : sayTrap >= 3
            ? '裡面應該還有好幾個人沒出來，我聽到有人在喊'
            : sayTrap === 2
              ? claim === 'up'
                ? '裡面一定還有人啦，我剛剛好像有聽到'
                : '好像還有兩個人在裡面'
              : sayTrap === 1
                ? '有一個人還沒看到出來，不確定'
                : '人都跑出來了，都在外面等',
    );
    add('台', claim === 'down' ? '你看得到火嗎？煙是什麼顏色？' : '火燒多大、燒到哪裡了？');
    add(
      '民',
      d.wild
        ? p.area < 80
          ? '一小片在燒，煙很濃'
          : p.area < 180
            ? '燒了一大片，一直往上坡燒'
            : '整面山坡都在燒，風一吹又更大'
        : claim === 'down'
          ? realT >= 1
            ? '煙是黑的，而且越來越多'
            : '灰灰的，看不太到火'
          : tier === 0
            ? '看起來一個房間在燒'
            : tier === 1
              ? claim === 'up'
                ? '火超大的啦，整層都是火'
                : '整層都是火，窗戶都破了'
              : claim === 'up'
                ? '全部都燒起來了啦，快點來！'
                : '一整棟都在燒，隔壁也快燒到了',
    );
    if (p.stab !== '高' && !d.wild)
      add('民', '剛剛有東西掉下來，' + (p.stab === '低' ? '牆壁看起來快垮了' : '感覺結構有點怪'));
    add('台', '我們馬上安排派遣，請退到安全距離等候。');
  } else if (d.med) {
    const M = MED[p.cc] || MED[0];
    const [ma, mb] = callSay(M.a, M.b, inc.id);
    add('民', ma);
    addAddrExchange(L, inc, '地址給我一下。', inc.addr + '。');
    add('台', M.q);
    add('民', mb);
    add(
      '台',
      p.ohca
        ? '我們馬上派救護車，如果他沒有呼吸，我可以在線上教您壓胸。'
        : p.als
          ? '我們馬上派救護車，請讓他保持不動，注意他的呼吸。'
          : '我們馬上派救護車，先讓他坐著休息，不要隨意移動。',
    );
  } else if (d.trap) {
    add(
      '民',
      pick(
        d.hw
          ? ['國道上連環撞，有車翻過去了', '高速公路有車自撞，已經塞住了']
          : [
              '機車跟小客車對撞，人壓在車底下',
              '汽車自撞護欄，駕駛卡在裡面',
              '有一台車翻在路邊，裡面的人出不來',
              '砂石車跟轎車撞在一起，轎車整個變形',
              '公車跟機車擦撞，騎士倒在車底下',
              '路口三台車追撞，有人說脖子很痛不敢動',
            ],
      ),
    );
    addAddrExchange(L, inc, '確切位置？', inc.addr + (d.hw ? '，往南方向。' : '，路口附近。'));
    add('台', '有幾個人受困？');
    add('民', p.trap + ' 個出不來，' + (p.trap >= 2 ? '有人流很多血' : '意識還清楚'));
    add('台', '我們馬上安排派遣消防車與救護車。');
  } else if (d.police) {
    const sc = inc.pm.sc || pick(callPool((inc.z === 'airport' && d.dlgAp) || d.dlg)),
      W = '警';
    add('台', '港都市政府消防局，請說。');
    add(W, sc[0]);
    add('台', '確切位置？');
    add(W, inc.addr + '，我們的人在現場。', { addrLine: 1 });
    add('台', d.q || '傷者狀況？');
    add(W, sc[1]);
    add('台', d.close || '收到，我們馬上安排派遣，請協助引導。');
  } else {
    const sc =
      inc.pm.sc ||
      pick(
        callPool(
          inc.pm.special && d.sp
            ? d.sp
            : (inc.z === 'airport' && d.dlgAp) || d.dlg || [['現場狀況不明', '我也說不上來']],
        ),
      );
    const ln = Array.isArray(sc) ? callSay(sc[0], sc[1] || '', inc.id) : [sc];
    add('民', ln[0]);
    if (d.gps) {
      add('台', '系統定位中。');
      add('民', '（系統）座標定位：' + inc.addr + '附近。', { addrLine: 1 });
    } else addAddrExchange(L, inc, '地址在哪裡？', inc.addr + '。');
    if (ln[1]) {
      add('台', inc.pm.special && d.spq ? d.spq : d.q || '現場現在什麼情況？');
      add('民', ln[1]);
    }
    if (d.close) add('台', d.close);
    else if (d.refer)
      add(
        '台',
        inc.pm.special
          ? '請先離遠一點，不要自己處理，我們馬上派救護車和救助人員過去。'
          : '沒有人受傷的話，這類案件由農業局處理，我們幫您轉過去。請先離遠一點，不要自己處理。',
      );
    else if (d.pol)
      add(
        '台',
        K_BEHAV[k]
          ? '請保持冷靜、不要刺激對方，我們馬上安排派遣並協請警方到場。'
          : '收到，請保持安全距離不要靠近，我們馬上安排派遣並協請警方到場。',
      );
    else if (d.pow)
      add(
        '台',
        k === 'elec'
          ? '請不要靠近變電箱，也不要用水潑，我們馬上安排派遣並通報電力公司斷電。'
          : '請遠離帶電區域與設備，切勿觸碰或潑水，我們馬上安排派遣並通知相關單位斷電。',
      );
    else if (k === 'birth') add('台', '讓產婦側躺、不要用力，我們馬上派救護車，我會在線上指導您。');
    else add('台', '收到，我們馬上安排派遣。');
  }
  return calmPass(L, d, inc);
}
