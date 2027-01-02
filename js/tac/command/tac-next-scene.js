// 結案條件的「下一步」：救人、威脅、精神急症與各場景項目
'use strict';

/** 還有人待救 @param {Incident} inc @param {any} B @param {number} left @returns {TacHow} */
function tacHowSave(inc, B, left) {
  const pol = B.rtf
    ? B.rtf.pol.reduce((/** @type {number} */ n, /** @type {any} */ p) => n + (p.carry > 0 ? p.carry : 0), 0)
    : 0;
  const led = B.cells.find((/** @type {any} */ x) => x.ledge && x.vic > 0);
  if (led) return tacHowLedge(B, led);
  const pin = B.cells.filter((/** @type {any} */ x) => x.pin > 0 && x.vic > 0);
  const pwAll = B.water || B.wire !== undefined || B.T.sc === 'rail' ? tacHowPower(inc, B) : '';
  if (pwAll) return { how: pwAll };
  const jam = B.cells.find((/** @type {any} */ x) => x.vic > 0 && (x.crowd || 0) > 0.5);
  if (jam) return tacHowCrowd(B, jam, '人太擠進不去：');
  const sub = B.cells.find((/** @type {any} */ x) => x.sub);
  if (sub)
    return {
      how: tacBusyOn(B, ['bsrch'])
        ? '人沉在水裡：救生艇正在搜，救護組在岸邊準備急救'
        : B.sq.some((/** @type {any} */ q) => q.ty === 'boat')
          ? '人沉在水裡：救生艇從最後看到的位置開始「水面搜救」'
          : tacHasCar(inc, ['艇'])
            ? '人沉在水裡，要靠救生艇：救生艇在路上' + tacCodeEta(inc, ['艇']) + '，先請目擊民眾指出位置'
            : '人沉在水裡，要靠救生艇：按「現場車輛」叫救生艇',
      f: sub.f,
      c: sub.c,
    };
  const L = tacFocusList(B);
  if (L.length) {
    const un = L.filter((l) => !tacFocusBy(B, l.f, l.c)),
      o = un.find((l) => tacFocusPick(B, l.f, l.c).q) || un[0];
    if (!o) {
      const s2 = L.find((l) => tacFocusS2(B, l.f, l.c));
      if (s2)
        return {
          how: tacNm(B, s2.f, s2.c) + '的人還在等：小組正在複查，按下面「先搬運」先把人帶出來',
          f: s2.f,
          c: s2.c,
        };
      const m = left > L.reduce((n, l) => n + l.n, 0) ? tacHowMore(B) : null;
      return m
        ? { ...m, how: '看得到的人都有小組過去了，還有人沒找到；' + m.how }
        : { how: '看得到的人都有小組過去了，等他們帶出來', f: L[0].f, c: L[0].c };
    }
    return tacHowGo(inc, B, o);
  }
  if (pin.length) {
    const pw = tacHowPower(inc, B);
    if (pw) return { how: pw, f: pin[0].f, c: pin[0].c };
    const x = pin.find((/** @type {any} */ y) => !(y.exP > 0)) || pin[0],
      nm = tacNm(B, x.f, x.c),
      at = { f: x.f, c: x.c };
    if (x.exP > 0)
      return { how: '正在破壞' + nm + '把人救出來（' + Math.round(x.exP * 100) + '%），救護組先在旁邊處置', ...at };
    const w = B.sq.find(
      (/** @type {any} */ q) =>
        !q.down &&
        q.tf === x.f &&
        q.tc === x.c &&
        q.task === (x.rub ? (x.shore ? 'extr' : 'shore') : x.stab ? 'extr' : 'stab'),
    );
    if (w)
      return {
        how:
          w.cs +
          (w.task === 'extr'
            ? '準備破壞' + nm + '救人'
            : '正在做' + nm + '的「' + tacBN(B, w.task) + '」，穩住就能破壞') +
          '，救護組先在旁邊處置',
        ...at,
      };
    const go = (pin.length > 1 && tacBusyOn(B, ['stab', 'shore', 'extr']) ? '還有一處：再' : '') + '派救助組到';
    if (x.rub ? !x.shore : !x.stab)
      return { how: go + nm + '「' + (x.rub ? '支撐' : '車輛穩固') + '」，再「破壞救援」', ...at };
    return { how: go + nm + '「破壞救援」', ...at };
  }
  if (pol && pol >= left) return { how: '警方正在把傷患帶出來，救護組在外面準備接手' };
  if (B.sq.reduce((/** @type {number} */ n, /** @type {any} */ q) => n + tacSqCarry(q), 0) + pol >= left)
    return { how: '小組正在把人帶出來' };
  if (B.water && tacBusyOn(B, ['throw', 'bsrch', 'trv'])) return { how: '小組正在救水裡的人，救護組在岸邊準備接手' };
  if (B.water) return { how: '岸邊的小組可以「拋繩救援」，離岸太遠就靠救生艇「水面搜救」' };
  const rm = B.cells.filter((/** @type {any} */ x) => x.ty === 'room' && x.f >= 0),
    un = tacFirstUn(B);
  if (!un) {
    // 瓦礫底下的人搜不到，要靠生命探測定位
    const z = rm.find((/** @type {any} */ x) => x.rub && !x.loc && !(x.vic > 0));
    if (z && !tacBusyOn(B, ['search2']))
      return {
        how: '表面搜過了還少人，可能壓在瓦礫下面：派救助組到' + tacNm(B, z.f, z.c) + '「生命探測」',
        f: z.f,
        c: z.c,
      };
    // 房間都看過了還少人：可能有人逃到走道才停下來
    const ha = B.out ? null : B.cells.find((/** @type {any} */ x) => x.ty === 'hall' && x.vic > 0 && x.f >= 0);
    if (ha)
      return tacHowOr(B, 'search', ha, {
        how: '房間都看過了還少人，可能停在走道上：派小組到' + tacNm(B, ha.f, ha.c) + '「' + tacBN(B, 'search') + '」',
        f: ha.f,
        c: ha.c,
      });
    const s2 = B.sq.filter((/** @type {any} */ q) => !q.down && q.task === 'search2'),
      y =
        rm.find(
          (/** @type {any} */ x) => x.sl < 2 && !s2.some((/** @type {any} */ q) => q.tf === x.f && q.tc === x.c),
        ) || rm.find((/** @type {any} */ x) => x.sl < 2);
    if (s2.length) {
      const fr = y && B.sq.find((/** @type {any} */ q) => q.task === 'idle' && tacCanGo(B, q, 'search2', y));
      return {
        how:
          s2.length +
          ' 組正在複查' +
          (B.out ? '角落和低處' : '浴室、儲藏室這些會躲人的地方') +
          '，還沒找到人；' +
          (fr
            ? fr.cs + '閒著，可以再派去' + tacNm(B, y.f, y.c) + '「' + tacBN(B, 'search2') + '」'
            : '去問現場民眾可以縮小範圍'),
        ...(fr ? { f: y.f, c: y.c } : {}),
      };
    }
    return tacHowOr(B, 'search2', y || rm[0], {
      how:
        '初步搜過了還少人：派小組' +
        (y ? '到' + tacNm(B, y.f, y.c) : '') +
        '「' +
        tacBN(B, 'search2') +
        '」' +
        (B.out ? '，看遮住的角落和低處' : '，找浴室、儲藏室、床底這些會躲人的地方'),
      ...(y ? { f: y.f, c: y.c } : {}),
    });
  }
  const sr = B.sq.filter((/** @type {any} */ q) => !q.down && /^(search|search2|locate)$/.test(q.task)).length;
  if (sr) {
    const m = tacHowMore(B);
    return {
      how: sr + ' 組正在逐' + (B.out ? '區' : '間') + '搜索，還沒找到人；' + (m ? m.how : '去問現場民眾可以縮小範圍'),
      ...(m ? { f: m.f, c: m.c } : {}),
    };
  }
  return tacHowOr(B, 'search', un, {
    how:
      '還不知道人在哪：派小組到' +
      tacNm(B, un.f, un.c) +
      '「' +
      tacBN(B, 'search') +
      '」，再逐' +
      (B.out ? '區' : '間') +
      '搜過去，或去問現場民眾',
    f: un.f,
    c: un.c,
  });
}

/** 威脅還沒排除：暖區有傷患還沒人去就先派人 @param {any} B @returns {TacHow} */
function tacHowThreat(B) {
  const o = tacFocusList(B).find((l) => tacRtfZone(B, l.f, l.c) === 'warm' && !tacFocusBy(B, l.f, l.c));
  return o
    ? {
        how:
          '警方壓制中；' +
          tacNm(B, o.f, o.c) +
          '在黃色暖區，' +
          (tacBusyOn(B, ['rtf']) ? '再派' : '派') +
          '一組「編成 RTF」跟著警方進去救人',
        f: o.f,
        c: o.c,
      }
    : { how: '警方壓制中；紅色熱區不能進，等警方清出黃色暖區再進去救人' };
}

/** 情緒與精神急症 @param {Incident} inc @param {any} B @returns {TacHow} */
function tacHowPsych(inc, B) {
  const P = B.psych,
    at = P.pat ? { f: P.pat.f, c: P.pat.c } : {};
  const go = (/** @type {string} */ how) => ({ how, ...at });
  if (P.phase === 'rtf') return go(P.polArrived ? '警方正在控制現場，先不要靠近' : '先退到屋外，等警方到場');
  if (P.handedOver) return go('救護組正在送他上救護車');
  if (P.phase === 'handover') return go('警方已經控制住：派救護組「強制約束」，再送上救護車');
  if (P.phase === 'injured') return go('他受傷流血了：派救護組「身體評估」止血，再送上救護車');
  const g = tacBusyOn(B, ['guide', 'restrain']);
  if (P.assessed && g) return go(g.cs + '正在帶他上救護車');
  const d = tacBusyOn(B, ['deesc']),
    fo = tacBusyOn(B, ['force']);
  if (P.doorLocked && fo) return go(fo.cs + '正在破壞進入，門開了再接近他');
  if (P.doorLocked && d && !P.triedTalkUnresp)
    return go(d.cs + '正在隔著門跟他說話；他一直不開門，就派救助或幫浦組「破壞進入」');
  if (P.doorLocked)
    return go(
      P.triedTalkUnresp
        ? '門鎖著、裡面沒有回應：' +
            (B.sq.some((/** @type {any} */ q) => !q.down && (q.ty === 'pump' || q.ty === 'resc'))
              ? '派救助或幫浦組「破壞進入」'
              : tacHasCar(inc, ['11', '12', '15', '16', '71'])
                ? '等救助或幫浦車到場破門'
                : '救護組開不了鎖，按「現場車輛」叫幫浦車或救助車來破門')
        : '門鎖著：派一組隔著門「言語降階」請他開門；來不及就派救助或幫浦組「破壞進入」',
    );
  const as = tacBusyOn(B, ['assess']);
  if (!P.assessed)
    return go(
      P.emo > 58
        ? d
          ? d.cs + '正在安撫他，情緒 ' + Math.round(P.emo) + '，降到 58 以下就能評估'
          : '派一組「言語降階」，情緒從 ' + Math.round(P.emo) + ' 降到 58 以下才能評估'
        : as
          ? as.cs + '正在做身體評估，做完就知道要不要送醫'
          : B.sq.some((/** @type {any} */ q) => q.ty === 'ems' && !q.down)
            ? '情緒穩定了：派救護組「身體評估」'
            : tacHasCar(inc, ['91', '95'])
              ? '情緒穩定了：等救護組到場做「身體評估」' + tacCarEta(inc, isAmb)
              : '情緒穩定了，但沒有救護組能評估：按「現場車輛」叫救護車',
    );
  if (P.canDeclineNow && P.emo <= 50) return go('不用強制就醫：按下面的「' + P.prof.declineLbl + '」就能結案');
  if (P.cog >= 45 && !P.legalMet)
    return go(
      P.emo <= 45
        ? '他願意就醫：在下面按「引導」，再點屋外，陪他上救護車'
        : d
          ? d.cs + '正在安撫他，情緒降到 45 以下就能陪他上救護車'
          : '再「言語降階」一次，情緒降到 45 以下就能陪他上救護車',
    );
  return go('符合強制就醫：派救護組「強制約束」，再送上救護車');
}

/** 各場景自己的完成條件（爆裂物、積水、尚未確認的房間）；已經另外列出的不重複 @param {Incident} inc @param {any} B */
function tacSceneItems(inc, B) {
  /** @type {any[]} */
  const out = tacGarbItems(B).concat(
    tacBusItems(B),
    tacDuctItems(B),
    tacRollItems(B),
    tacSandItems(B),
    tacCineItems(B),
    tacAirItems(inc, B),
    tacPactItems(B),
    tacShipNbItems(B),
  );
  if (B.eod) {
    const E = B.eod,
      jam = B.cells.find((/** @type {any} */ x) => (x.crowd || 0) > 0.3),
      at = { f: 0, c: B.oc };
    out.push({
      ok: !!E.disarmed,
      tx: E.disarmed ? '爆裂物已排除' : '爆裂物未排除',
      ...(!B.zone
        ? {
            how: tacBusyOn(B, ['zone'])
              ? '小組正在劃設管制區，其他人不要靠近包裹'
              : '任何人都不要靠近包裹：先派一組「劃設管制區」',
            ...at,
          }
        : jam
          ? tacHowCrowd(B, jam, '圍觀的人太近：')
          : !E.found
            ? {
                how: tacBusyOn(B, ['ident'])
                  ? '正在遠距檢查包裹，其他人不要靠近'
                  : B.sq.some((/** @type {any} */ q) => q.ty === 'robot' || q.ty === 'hazmat')
                    ? '派機器人或化災組對包裹「化物辨識」，其他人不要靠近'
                    : tacHasCar(inc, ['51', '機'])
                      ? '要用機器人或化災組遠距檢查包裹：化災車在路上，其他人不要靠近'
                      : '要用機器人或化災組遠距檢查包裹：按「現場車輛」叫化災車',
                ...at,
              }
            : !(E.pol >= POL_ST.here)
              ? { how: '確認是爆裂物：等刑事局防爆小組到場拆解', ...at }
              : { how: '防爆小組拆解中（' + Math.round(E.disarm * 100) + '%），維持封鎖', ...at }),
    });
  }
  if (B.water && B.water.mode === 'flood') {
    const lv = B.water.floodLv || 0;
    out.push({
      ok: lv <= 0.25,
      tx: lv <= 0.25 ? '積水已退' : '積水 ' + Math.round(lv * 100) + '%',
      how:
        tacHowPower(inc, B) ||
        (tacBusyOn(B, ['drain']) ? '抽水中，降到 25% 以下人就能走進去救人' : '水太深走不進去：派幫浦組「抽水排水」'),
    });
  }
  if (B.chk) {
    const x = tacCel(B, B.chk.f, B.chk.c),
      nm = tacNm(B, B.chk.f, B.chk.c);
    out.push({
      ok: x.sl >= 1 && !!B.chk.pol,
      tx: x.sl < 1 ? '待確認' + nm : B.chk.pol ? '已交給警方' : '待警方接手',
      f: B.chk.f,
      c: B.chk.c,
      how:
        x.sl >= 1
          ? '已確認住戶狀況：保持現場，等警方接手'
          : B.sq.some((/** @type {any} */ q) => !q.down && (q.ty === 'pump' || q.ty === 'resc'))
            ? tacBusyOn(B, ['force', 'search', 'search2'])
              ? '小組正在破門進' + nm + '確認'
              : '派救助或幫浦組到' + nm + '「' + tacBN(B, 'search') + '」確認住戶狀況，門鎖著就先「破壞進入」'
            : '救護組開不了鎖：按「現場車輛」叫幫浦車或救助車來破門',
    });
  }
  return out;
}

/** 現在該做的事：有人在窗邊等救又沒人過去就先救人，其餘照結案條件的順序 @param {Incident} inc @param {any} B @param {any[]} items @returns {any} */
function tacNextOf(inc, B, items) {
  if (B.done) return null;
  // 港區、機坪：要先請人做的事沒做，派人也救不了
  const ph = tacPactHow(B);
  if (ph) return ph;
  const o = B.psych ? null : tacFocusList(B).find((l) => l.p === 0 && !tacFocusBy(B, l.f, l.c));
  if (o) return tacHowGo(inc, B, o);
  // 能出勤的都沾到化學品：先除污，不然誰都不能再派
  const act = B.sq.filter((/** @type {any} */ q) => !q.down && /^(pump|resc|hazmat)$/.test(q.ty) && q.task !== 'rit'),
    dc = !B.st.decon && act.length && act.every((/** @type {any} */ q) => q.cont) && items.find((x) => x.dcn && !x.ok);
  if (dc) return dc;
  return items.find((x) => !x.ok && x.how);
}

/** 手機的地圖上方：一行「下一步」，點了打開態勢面板看細節 @param {Incident} inc @param {any} B */
function tacNextMob(inc, B) {
  if (!isMob() || TAC.mPane) return '';
  const nx = tacNextOf(inc, B, tacCloseItems(inc, B));
  // 名單在點開後的面板裡，不在這一行下面
  return nx
    ? '<button class="twn" data-tmpane="side"><b>下一步</b><span>' +
        esc(
          tacShipWords(
            B,
            nx.how
              .replace('按鈕在下面', '點這裡看')
              .replace('可以直接按下面「待救的人」的按鈕', '點這裡看「待救的人」'),
          ),
        ) +
        '</span><i>詳情 ›</i></button>'
    : '';
}

/** 「下一步」提到的一次性動作：直接在旁邊放按鈕，不用往下找「結構與設施」；這些按鈕的處理在 tac-click.js @type {Record<string, string>} */
const TAC_HOW_BTN = {
  關掉音響: 'data-tktv="1"',
  拿萬用房卡: 'data-tcard="1"',
  放出氣體滅火: 'data-tgasx="1"',
  掀瓦斷火路: 'data-tridge="1"',
  關排油煙機: 'data-tduct="1"',
  請老師點名: 'data-troll="1"',
  把車降下來: 'data-thoist="1"',
  打開畜欄: 'data-tbarn="1"',
  先守在門外射水: 'data-tpop="1"',
  開太平門: 'data-tcine="door"',
  走大廳出去: 'data-tcine="lobby"',
  風扇吹風降溫: 'data-tair="fan"',
  水霧間歇降溫: 'data-tair="mist"',
  旅客先留在機上: 'data-tair="stay"',
  放滑梯: 'data-tair="slide"',
  接駁梯下機: 'data-tair="stairs"',
  關燈退到車後: 'data-tair="back"',
  設傷患集結點: 'data-tair="ccp"',
  泡沫水線待命: 'data-tair="line"',
  備妥接駁梯: 'data-tair="steps"',
  按緊急停止: 'data-tair="stop"',
  管制火源: 'data-tair="ign"',
  旅客退回航廈: 'data-tair="pax"',
  鋪泡沫: 'data-tair="foam"',
  拖開鄰機: 'data-tair="tow"',
  走陸側大廳: 'data-tair="land"',
  開登機門到停機坪: 'data-tair="apron"',
  關空調: 'data-tair="ac"',
  拖車熄火放輪擋: 'data-tpact="chock"',
  停止附近推機: 'data-tpact="jet"',
  喊話開窗爬出來: 'data-tpact="shout"',
  開另一個艙蓋: 'data-tpact="cover"',
  請櫃場查艙單: 'data-tpact="list"',
  拖船頂住貨輪: 'data-tpact="tug"',
  橋式機斷電鎖軌: 'data-tpact="lockc"',
  廣播留在座位: 'data-tpact="stay"',
  繫船放跳板: 'data-tpact="gang"',
  熄火並拉住車子: 'data-tpact="hold"',
  鋪木板搭便道: 'data-tpact="plank"',
  關水車電源: 'data-tpact="aer"',
  喊話爬到車頂: 'data-tpact="roof"',
  請養殖戶放水: 'data-tpact="drain"',
  熱顯像掃牆板: 'data-tsand="1"',
  拉開旁邊的機車: 'data-tmrow="1"',
  扳緊急開門閥: 'data-tbus="valve"',
  擊破車窗: 'data-tbus="glass"',
  卸在路上: 'data-tgarb="dump"',
  從投入口灌水: 'data-tgarb="flood"',
};
const TAC_HOW_AT = '到「結構與設施」按';
/** @param {string} how */
function tacHowBtns(how) {
  if (!how.includes(TAC_HOW_AT)) return '';
  let h = '';
  for (const [n, d] of Object.entries(TAC_HOW_BTN))
    if (how.includes('「' + n + '」')) h += '<button class="go" ' + d + '>' + n + '</button>';
  return h;
}

/** 結案條件的「下一步」一行，還沒斷電就直接給通知的按鈕，知道位置的可以點去看 @param {Incident} inc @param {any} B @param {any} nx */
function tacNextHTML(inc, B, nx) {
  const act = tacHowBtns(nx.how);
  return (
    '<div class="tcnx"><span><b>下一步</b> ' +
    esc(nx.how.replace(TAC_HOW_AT, '按')) +
    '</span>' +
    act +
    (!inc.pow && nx.how === tacHowPower(inc, B) ? '<button class="go" data-tpow="1">⚡ 通知斷電</button>' : '') +
    (!act && nx.f >= 0 && nx.c >= 0
      ? '<button data-tsee="' +
        nx.f +
        ':' +
        nx.c +
        '" title="在平面圖上看' +
        esc(tacNm(B, nx.f, nx.c)) +
        '">📍 看位置</button>'
      : '') +
    '</div>'
  );
}
