// 輿情系統：現場事件連動生成器（案件頭條、現場直擊、特殊日、重大災情、車輛目擊、過度派遣、急救先鋒、罕見特種裝備作業）

import { opComposeIncidentText, opIsSerious, opStripKao } from './feed';
import { opHash, opIncKind, opPickUserForCat, opShortAddr, opTimeOfDay, opUnitLabel, opUnitRoad } from './helpers';
import {
  opRuntime,
  type OpActiveItem,
  type OpComment,
  type OpHeadline,
  type OpIncidentLike,
  type OpMood,
  type OpOverdispatchInfo,
  type OpSdayInfo,
  type OpStateAnalysis,
  type OpUnitLike,
} from './types';

/** 偵測玩家是否對小案件過度誇張派車（或小案派出重裝特種車），回傳最顯眼者 */
export function opOverdispatchInfo(active: readonly OpActiveItem[]): OpOverdispatchInfo | null {
  const units = opRuntime().S?.units;
  if (!Array.isArray(active) || !active.length || !Array.isArray(units)) return null;
  const heavyCodes = new Set(['21', '31', '51', '61', '75', '95', '99', '履', '機', '指']);
  let best: OpOverdispatchInfo | null = null;
  for (const item of active) {
    const inc = item.inc;
    if (!inc || inc.train) continue;
    const assigned = units.filter((u) => u && u.inc === inc.id && (u.st === 'go' || u.st === 'work'));
    const cnt = assigned.length;
    if (cnt < 2) continue;
    const heavyUnit = assigned.find((u) => heavyCodes.has(String(u.code || ''))) || null;
    const hasTrap = Boolean(inc.pm && (inc.pm.trap || 0) > 0);
    const al = (inc.al || 0) | 0;
    let isOver = false;
    if (item.lv === 0 && !item.major && item.kind !== 'fire' && item.kind !== 'chem' && item.kind !== 'ohca') {
      if (cnt >= 4 || (cnt >= 2 && heavyUnit)) isOver = true;
    } else if (item.lv === 0 && item.kind === 'fire' && al <= 0 && !hasTrap) {
      if (cnt >= 6 || (cnt >= 5 && heavyUnit)) isOver = true;
    } else if (item.lv === 1 && al <= 1 && !hasTrap && !item.major) {
      if (cnt >= 8) isOver = true;
    }
    if (!isOver) continue;
    const score = cnt * 2 + (heavyUnit ? 3 : 0);
    if (!best || score > best.score) {
      const rareName = heavyUnit ? opUnitLabel(heavyUnit).name : '';
      best = { item, cnt, rareName, score };
    }
  }
  return best;
}

/** 針對過度派遣產生路人傻眼詢問「為什麼門口停了那麼多消防車？」的幽默貼文 */
export function opOverdispatchComment(
  od: OpOverdispatchInfo | null,
  slot: number,
  usedUsers?: Set<string>,
): OpComment | null {
  if (!od || !od.item) return null;
  const inc = od.item.inc;
  const ad = opShortAddr(inc.addr, true);
  const nm = inc.nm || od.item.Kd?.n || '狀況';
  const pool = od.rareName
    ? [
        `請問${ad}前面為什麼停了 ${od.cnt} 台車，連${od.rareName}都開過來了？！是發生什麼大事嗎 Σ( ° △ °|||)`,
        `剛路過${ad}整個看傻，門口排滿 ${od.cnt} 台車還出動${od.rareName}，整條路紅通通一片 = =`,
        `住${ad}對面探頭看嚇一跳，${nm}怎麼一口氣來了 ${od.cnt} 台車加${od.rareName}，這陣仗也太豪華了吧 XD`,
      ]
    : [
        `為什麼${ad}前面停了那麼多消防車！？數了一下足足 ${od.cnt} 台，路都快被停滿了 Σ( ° △ °|||)`,
        `剛經過${ad}嚇一跳，門口一次排了 ${od.cnt} 台救災車，有人知道到底發生什麼事嗎 ><`,
        `請問${ad}現在是在拍大場面嗎，一個${nm}門口怎麼停了一整排 ${od.cnt} 台車 = =`,
      ];
  const h = opHash(`od|${inc.id}|${od.cnt}|${slot}`);
  const [src, user] = opPickUserForCat('fire', `odu|${inc.id}|${slot}`, usedUsers);
  return { src, user, mood: 'neu', text: pool[h % pool.length], incId: inc.id, overdispatch: 1 };
}

/** 偵測進行中案件是否通報急救先鋒（有人拿著 AED 狂奔或在場先期壓胸） */
export function opPioneerComment(
  active: readonly OpActiveItem[],
  slot: number,
  usedUsers?: Set<string>,
): OpComment | null {
  if (!Array.isArray(active) || !active.length) return null;
  const cand =
    active.find((x) => x.inc && x.inc.pio === 1 && x.inc.pioAed) ||
    active.find((x) => x.inc && x.inc.pio === 1) ||
    active.find((x) => x.inc && x.inc.pio === 2);
  if (!cand) return null;
  const inc = cand.inc;
  const ad = opShortAddr(inc.addr, true);
  let pool: string[];
  if (inc.pio === 1 && inc.pioAed) {
    pool = [
      `剛在${ad}路口看到有人抱著一台 AED 狂奔過去！應該是手機跳急救先鋒通知衝去救人了，超帥 (ง •̀_•́)ง`,
      `嚇一跳，剛剛一個路人拎著 AED 往${ad}方向一路狂跑，希望趕得上把人救回來 QQ`,
      `在${ad}附近看到熱心民眾拿著 AED 邊喊借過邊衝刺，急救先鋒真的好猛！`,
    ];
  } else if (inc.pio === 1) {
    pool = [
      `剛看到有人瞄一眼手機就往${ad}方向狂奔過去，好像是接到急救先鋒通報衝去幫忙壓胸！`,
      `路過${ad}看到一位民眾一路衝進去幫忙急救，救護車還在路上就有人先趕去接手太感人 QQ`,
    ];
  } else {
    pool = [
      `在${ad}看到救護車還沒到就已經有民眾${inc.pioAed ? '拿著 AED 並' : ''}跪在地上接力壓胸，好人一生平安 (´▽｀)`,
      `剛剛${ad}有人倒地，還好附近急救先鋒秒衝過來${inc.pioAed ? '貼上 AED ' : ''}先做 CPR，看了真的超感動 T_T`,
    ];
  }
  const h = opHash(`pio|${inc.id}|${inc.pio}|${inc.pioAed ? 1 : 0}|${slot}`);
  const [src, user] = opPickUserForCat('fire', `piou|${inc.id}|${slot}`, usedUsers);
  return { src, user, mood: 'pos', text: pool[h % pool.length], incId: inc.id, pioneerPost: 1 };
}

/** 罕見特種裝備（消防機器人／機場車／大傷巴士／特搜／化災／雲梯／救生艇）實際到場作業打卡貼文 */
export function opRareWorkComment(
  active: readonly OpActiveItem[],
  slot: number,
  usedUsers?: Set<string>,
): OpComment | null {
  const S = opRuntime().S;
  if (!Array.isArray(active) || !active.length || !Array.isArray(S?.units)) return null;
  const incMap = new Map<number, OpActiveItem>();
  for (const item of active) incMap.set(item.inc.id, item);
  const prio: Record<string, number> = { 履: 9, 機: 8, '95': 7, 搜: 6, '99': 6, '51': 5, 艇: 4, '31': 3, '21': 2 };
  const cands: Array<{ u: OpUnitLike; item: OpActiveItem; p: number }> = [];
  for (const u of S.units) {
    if (!u || u.st !== 'work' || u.inc == null) continue;
    const p = prio[String(u.code || '')] || 0;
    if (!p) continue;
    const item = incMap.get(u.inc);
    if (!item || item.inc.train) continue;
    cands.push({ u, item, p });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => b.p - a.p || String(a.u.id || '').localeCompare(String(b.u.id || '')));
  const pick = cands[opHash(`rwork|${S.day || 1}|${slot}`) % Math.min(cands.length, 3)];
  const code = String(pick.u.code || '');
  const ad = opShortAddr(pick.item.inc.addr, true);
  let pool: string[];
  if (code === '履') {
    pool = [
      `剛在${ad}警戒線外遠遠看到遙控消防機器人自己開進火場射水，現場根本科幻電影 Σ( ° △ °|||)`,
      `第一次親眼看到履帶消防機器人在${ad}進場滅火！有科技幫消防員扛第一線太帥了吧 ヽ(✿ﾟ▽ﾟ)ノ`,
    ];
  } else if (code === '機') {
    pool = [
      `第一次在${ad}這麼近看到螢光黃機場消防車噴泡沫，那台車大到像裝甲巨獸 XD`,
      `${ad}居然出動了螢光黃大型機場消防車！超遠距離噴泡沫壓制火勢氣勢好猛 Σ( ° △ °|||)`,
    ];
  } else if (code === '95') {
    pool = [
      `在${ad}看到超大台大傷救護巴士進駐檢傷，裡面看起來像移動急診室，希望傷患都平安 QQ`,
      `第一次親眼看到救護大巴士停在${ad}支援大量傷病患，現場醫護跟救護員都超忙碌 ><`,
    ];
  } else if (code === '搜' || code === '99') {
    pool = [
      `看到全副武裝的特搜大隊進駐${ad}，氣場超穩重，拜託順利把受困的人都救出來 (ง •̀_•́)ง`,
      `${ad}現場特搜隊架好重型救援器材了，每次看到特搜出動就覺得特別安心！`,
    ];
  } else if (code === '51') {
    pool = [
      `剛在${ad}外圍看到穿著全身防護衣的化災小組架起除污帳篷，專業度直接拉滿！`,
      `${ad}化學災害處理車到場了，現場偵檢人員全副武裝看起來超硬派，附近大家記得退遠一點 ><`,
    ];
  } else if (code === '艇') {
    pool = [
      `${ad}水邊看到消防橡皮艇已經下水搜救了，風浪好大，救災人員一定要注意安全 QQ`,
      `剛剛看到救生艇滑下水往${ad}方向搜尋，希望落水民眾平安獲救…`,
    ];
  } else {
    pool = [
      `${ad}那台雲梯車的梯臂伸到快十層樓高，消防員站在高空籃裡射水看了手心都在冒汗 ><`,
      `抬頭看到雲梯車在${ad}升到超高空進行高樓射水救援，這膽量跟技術真的佩服！`,
    ];
  }
  const [src, user] = opPickUserForCat('fire', `rwu|${pick.item.inc.id}|${code}|${slot}`, usedUsers);
  return {
    src,
    user,
    mood: 'pos',
    text: pool[opHash(`rwt|${pick.item.inc.id}|${code}|${slot}`) % pool.length],
    incId: pick.item.inc.id,
    rareWorkPost: 1,
  };
}

/** 將單一進行中案件轉成新聞跑馬燈項目 */
export function opIncidentHeadline(item: OpActiveItem): OpHeadline {
  const inc = item.inc;
  const Kd = item.Kd;
  const nm = inc.nm || Kd.n || '突發案件';
  const ad = opShortAddr(inc.addr, false);
  const al = (inc.al || 0) | 0;
  const hasTrap = Boolean(inc.pm && (inc.pm.trap || 0) > 0);
  if (item.kind === 'eod') {
    return {
      tag: '防爆警戒',
      lv: 'crit',
      incId: inc.id,
      text: `${ad}通報「${nm}」，警方封鎖周邊並等候防爆小組偵檢，民眾切勿靠近`,
    };
  }
  if (item.kind === 'viol') {
    return {
      tag: '突發快訊',
      lv: 'crit',
      incId: inc.id,
      text: `${ad}發生「${nm}」，警方封鎖現場，附近道路暫時管制`,
    };
  }
  if (item.kind === 'chem') {
    return {
      tag: item.major ? '化災快訊' : '警戒動態',
      lv: item.major ? 'crit' : 'warn',
      incId: inc.id,
      text: `${ad}傳出「${nm}」，消防與相關單位到場偵檢警戒，請避開下風處`,
    };
  }
  if (item.kind === 'fire') {
    return {
      tag: item.urg >= 2 || al >= 2 ? '火警快訊' : '即時火訊',
      lv: item.urg >= 2 || al >= 2 ? 'crit' : 'warn',
      incId: inc.id,
      text: `${ad}發生${nm}${al >= 2 ? `，已加派至 ${al} 級` : ''}${hasTrap ? '，據報有人受困' : '，消防車陸續到場'}`,
    };
  }
  if (item.kind === 'ohca') {
    return {
      tag: '緊急救護',
      lv: 'crit',
      incId: inc.id,
      text: `${ad}有人倒地無呼吸心跳，派遣員電話指導 CPR，救護車趕往中`,
    };
  }
  if (item.kind === 'rescue') {
    return {
      tag: '即時救援',
      lv: item.urg >= 2 ? 'crit' : 'warn',
      incId: inc.id,
      text: `${ad}「${nm}」，消防人員到場救援，部分車道封閉`,
    };
  }
  if (item.kind === 'util') {
    return {
      tag: '在地通報',
      lv: 'warn',
      incId: inc.id,
      text: `${ad}傳出「${nm}」，相關單位到場處置並維持交通警戒`,
    };
  }
  return {
    tag: '即時動態',
    lv: item.urg >= 1 ? 'warn' : 'info',
    incId: inc.id,
    text: `${ad}「${nm}」，119 已派車前往處理`,
  };
}

/** 將單一進行中案件轉成網友即時直擊留言（細分案類連動遊戲內實際事件） */
export function opIncidentComment(item: OpActiveItem, slot: number, idx: number, usedUsers?: Set<string>): OpComment {
  const rt = opRuntime();
  const inc = item.inc;
  const Kd = item.Kd;
  const k = String(inc?.k || '');
  const ad = opShortAddr(inc.addr, true);
  const nm = inc.nm || Kd?.n || '突發狀況';
  const hasUnit = typeof rt.onScene === 'function' && rt.onScene(inc).length > 0;
  const h = opHash(`inc|${inc.id}|${slot}`);
  let pool: string[];
  let mood: OpMood = item.urg >= 2 || item.major ? 'urg' : 'neu';
  let generic = false;

  if (k === 'odor') {
    pool = [
      '隔壁那個很和善的阿伯三天沒出門了，門縫還飄出怪味，好怕…已經報案了',
      `${ad}樓梯間飄出一股說不上來的怪味，鄰居剛叫 119 來破門查看，希望裡面沒事 ><`,
      `住${ad}樓下，剛剛消防隊跟里長上樓處理異味，好緊張希望阿伯只是出遠門忘了講…`,
    ];
    mood = 'urg';
  } else if (k === 'forced') {
    pool = [
      `${ad}對面鄰居一直敲門都沒人應，聽說家裡長輩好像跌倒了，消防員剛上樓破門救援 QQ`,
      `剛在${ad}看到消防隊扛器材進大樓破門，希望裡面的長輩平安無事 ><`,
    ];
    mood = 'urg';
  } else if (k === 'dv') {
    pool = [
      '旁邊情侶吵架我聽到摔東西的聲音，已經報警了，希望不要出事 ><',
      `${ad}樓上剛剛吵到整個走廊都聽得到，還碰一聲摔東西，警察跟救護車都剛到了 QQ`,
      `住${ad}隔壁，剛才叫罵聲加砸東西聲超嚇人，還好鄰居很快幫忙報警了…`,
    ];
    mood = 'urg';
  } else if (k === 'brawl' || k === 'armedfight' || k === 'drunk') {
    pool = [
      `${ad}外面有人喝太多吵起來還推擠，旁邊已經報警了，路過快繞免得掃到颱風尾 = =`,
      `剛路過${ad}看到一排警車跟救護車，好像是有人起衝突，${{ morning: '買早餐', day: '買便當', evening: '買晚餐', night: '買宵夜' }[opTimeOfDay()]}差點嚇到 ><`,
    ];
    mood = k === 'armedfight' ? 'urg' : 'neu';
  } else if (k === 'cook' || k === 'cookodor') {
    pool = [
      `${ad}隔壁煮湯忘記關火整個樓梯間都是焦味，住警器狂叫，還好鄰居馬上打 119！`,
      `剛聞到${ad}飄出超濃燒焦味還以為失火了，結果好像是煮東西忘了關火，煮飯真的要記得關火 QQ`,
    ];
  } else if (k === 'alarm') {
    pool = [
      `${ad}樓上住警器逼逼叫了好久沒人開門，剛看到消防車來確認，希望只是誤報或煮焦而已 ><`,
      `住${ad}附近聽到住警器響不停，消防員已經進去看狀況了，家裡裝住警器真的有差`,
    ];
  } else if (k === 'gas' || k === 'gasblast' || k === 'nightmkt') {
    pool = [
      `剛經過${ad}聞到超濃瓦斯味，消防車拉封鎖線了，千萬別點火或騎車硬闖！`,
      `${ad}這邊瓦斯味重到頭暈，已經有人報案了，大家先退到上風處別圍觀 Σ( ° △ °|||)`,
    ];
    mood = 'urg';
  } else if (k === 'co') {
    pool = [
      `熱水器裝在陽台千萬要開窗通風啊…剛看到${ad}救護車跟消防車一起趕來 QQ`,
      `${ad}聽說疑似一氧化碳中毒，救護員已經進去了，大家家裡門窗記得留縫通風！`,
    ];
    mood = 'urg';
  } else if (k === 'lift') {
    pool = [
      `剛看到消防員提著工具箱衝進${ad}，聽說是有人被關在電梯裡，希望快點救出來 ><`,
      `${ad}大樓電梯好像卡在樓層中間了，已經有人通報 119 協助脫困`,
    ];
  } else if (k === 'kidcar' || k === 'balcony') {
    pool = [
      `${ad}剛剛超驚險，好像有小朋友受困，消防員已經到場處理中，拜託平安無事 QQ`,
      `路過${ad}看到爸媽急得團團轉，消防人員正在小心協助小朋友脫困，加油！`,
    ];
    mood = 'urg';
  } else if (k === 'ringstuck') {
    pool = [
      '剛剛看到有人手指卡住戒指拔不下來跑去求救，消防員拿小工具小心剪開，原來這也能找消防隊',
      `${ad}聽說有人戒指卡太緊手指腫起來叫 119，睡前手會水腫真的別戴太緊啊 QQ`,
    ];
  } else if (k === 'snake') {
    pool = [
      `${ad}花盆後面居然鑽出一條蛇，鄰居嚇到原地起飛，還好專業人員來抓了 Σ( ° △ °|||)`,
      `剛剛在${ad}騎樓看到蛇嚇得我手搖飲差點掉地上，還好已經通報處理了 ><`,
    ];
  } else if (k === 'bee') {
    pool = [
      `${ad}屋簷下那個虎頭蜂窩越長越大，剛剛看到全副武裝人員來摘除，經過快閃！`,
      `路過${ad}看到工作人員在拆蜂窩，拉了小警戒線，騎車經過記得繞一下`,
    ];
  } else if (k === 'animal') {
    pool = [
      ad + '巷口有隻小貓卡在排水溝裡一直喵喵叫，好心路人叫救援人員來把牠抱出來了 (´・ω・`)',
      `剛剛在${ad}看到救援人員小心翼翼把受困毛孩救出來，旁邊路人都在鼓掌 ヽ(✿ﾟ▽ﾟ)ノ`,
    ];
    mood = 'pos';
  } else if (k === 'flood' || k === 'swift') {
    pool = [
      `${ad}這邊水已經淹到腳踝了，騎車過去排氣管都在咕嚕咕嚕冒泡，大家快改道 QQ`,
      `咕嚕咕嚕…回報${ad}已經變小河了，看到消防隊架抽水機中，千萬別硬闖！`,
    ];
    mood = 'urg';
  } else if (k === 'hoax') {
    pool = [
      `剛看到消防車衝去${ad}繞一圈什麼都沒有，聽說是惡作劇謊報…浪費救災資源真的母湯 = =`,
      `${ad}好像是虛驚一場的誤報，消防車剛折返了，大家別亂打 119 啦`,
    ];
  } else if (k === 'insp_fw') {
    pool = [
      `${opTimeOfDay() === 'night' ? '半夜' : '大白天'}誰在${ad}放沖天炮吵到整條街狗都在叫，消防隊剛剛來勸導了 = =`,
      `${ad}剛剛有人在巷口亂放鞭炮，差點嚇到路人，還好消防隊馬上來查察`,
    ];
  } else if (k === 'moto' || k === 'rtc' || k === 'pileup' || k === 'hiway' || k === 'buscrash') {
    pool = [
      `${ad}剛剛碰好大一聲好像有車禍，救護車跟消防車過來了，後面車陣排超長大家快繞`,
      `路過${ad}看到車禍現場，救護人員已經在幫忙處置，這路口大家真的慢一點 QQ`,
    ];
  } else if (k === 'evfire' || k === 'bessfire' || k === 'carfire' || k === 'truckfire' || k === 'acfire') {
    pool = [
      `${ad}路邊突然冒出大量濃煙，好像是${nm}，經過快靠邊讓消防車進去！`,
      `剛經過${ad}看到白煙直冒還聞到塑膠焦味，消防車已經趕到了，附近先繞道 ><`,
    ];
    mood = 'urg';
  } else if (k === 'foodpois') {
    pool = [`${ad}怎麼一次開來好幾台救護車，聽說好像是聚餐完好幾個人同時肚子痛送醫 Σ( ° △ °|||)`];
  } else if (k === 'birth') {
    pool = [`剛看到救護車急忙停在${ad}，聽說好像是孕婦臨時要生了，祝福母子均安 (´▽｀)`];
    mood = 'pos';
  } else if (k === 'watch') {
    pool = [`${ad}剛剛救護車趕到找人，聽說是長輩摔倒智慧手錶自動幫忙打 119，科技真的救一命！`];
  } else if (k === 'drown' || k === 'mob' || k === 'kayak' || k === 'fishing' || k === 'diveacc') {
    pool = [
      `${ad}水邊拉起封鎖線，剛看到拖著橡皮艇的救援車衝過去，風浪大真的別太靠水邊 QQ`,
      `剛在${ad}附近聽到水岸警笛聲，好像有人落水救援中，拜託人平安救起來…`,
    ];
    mood = 'urg';
  } else if (item.kind === 'eod') {
    pool = [
      `${ad}拉了好長一圈封鎖線，聽說有可疑包裹等防爆小組，經過快繞道`,
      `${ad}警察把整條巷子淨空了，好像是${nm}，千萬別過去看熱鬧`,
      `住${ad}對面，消防跟警方都在外圍警戒，這陣仗看了有點緊張 ><`,
    ];
    mood = 'urg';
  } else if (item.kind === 'viol') {
    pool = [
      `${ad}整條封起來了，警車一排，要過去的先繞`,
      `${ad}那邊是${nm}？有人知道現在安全了嗎 QQ`,
      '住附近，樓下全是警察，救護車停在巷口待命沒走',
    ];
    mood = 'urg';
  } else if (item.kind === 'chem') {
    generic = true;
    pool = [
      `${ad}風吹過來有一股刺鼻味，消防車和偵檢人員已經到場了`,
      `${ad}好像是${nm}，住下風處的先把窗戶關緊比較安全 ><`,
      `路過${ad}被警察引導改道，現場人員好像穿著防護裝備`,
    ];
    mood = item.major ? 'urg' : 'neu';
  } else if (item.kind === 'fire') {
    generic = true;
    pool =
      item.urg >= 2 || ((inc.al || 0) | 0) >= 2
        ? [
            `${ad}那個黑煙衝超高，隔兩條街都聞得到刺鼻焦味 QQ`,
            `遠遠就看到${ad}上空冒出一大柱濃煙，分隊車一台接一台往那邊衝`,
            '在對面看到整個天空都是煙，水線拉了好幾條進去，希望裡面的人都有平安出來 T_T',
          ]
        : [
            `遠遠就看到${ad}方向冒出黑煙，一堆消防車衝過去了，經過別停下來看擋路`,
            `剛在路口等紅燈抬頭看到${ad}飄起一陣濃煙，好像是${nm}，希望沒人受傷 QQ`,
            `路過${ad}聞到焦味還看到白煙一直冒出來，消防隊已經進場管制了 ><`,
          ];
  } else if (item.kind === 'ohca') {
    generic = true;
    pool = [
      `剛在${ad}看到救護車衝過去，前面車子都有讓，拜託救回來 QQ`,
      '住分隊旁邊，警鈴一響不到一分鐘救護車就衝出去了',
      `${ad}有人倒在地上，路人在壓胸，救護車剛趕到`,
    ];
    mood = 'urg';
  } else if (item.kind === 'util') {
    generic = true;
    pool = [
      `${ad}這邊${nm}，車道堵一半，${{ morning: '上班', day: '路過', evening: '下班', night: '夜歸' }[opTimeOfDay()]}經過的注意`,
      `消防車停在${ad}，還以為出大事，結果是${nm}`,
      `${ad}那邊有狀況在處理，騎車經過記得減速閃一下`,
    ];
  } else if (item.kind === 'rescue') {
    generic = true;
    pool = [
      `${ad}剛看到救助器材車開過去，好像是${nm}`,
      '拉封鎖線了，路過的拜託不要停下來拍啦',
      `剛在路口讓消防車，往${ad}那邊開過去了`,
    ];
  } else if (item.kind === 'duty') {
    pool = [`剛看到消防車停在${ad}好像在例行查察，沒鳴笛大家別緊張`, `${ad}有消防人員在處理${nm}，辛苦了`];
    mood = 'neu';
  } else if (!hasUnit && (inc.left ?? 999) < (inc.max || 120) * 0.55) {
    pool = [`${ad}這邊打 119 好一陣子了，車還沒到…`, `${ad}有人站路邊在等車，這個時段車超多 QQ`];
    mood = 'neg';
  } else if (item.kind === 'ems') {
    generic = true;
    pool = [
      `${ad}救護車停路邊閃燈，經過的慢一點別擋道`,
      `剛剛聽到喔伊喔伊過去，好像停在${ad}附近`,
      `${ad}救護車到了，救護員已經在處置`,
    ];
    mood = 'neu';
  } else {
    pool = [`${ad}那邊有消防車閃燈警戒，好像在處理${nm}`, `路過${ad}看到消防人員在場處理，經過記得讓一下`];
    mood = 'neu';
  }

  let text = pool[h % pool.length];
  if (generic && (h >>> 3) % 5 < 2) {
    const composed = opComposeIncidentText(item, ad, nm, `cmp|${inc.id}|${slot}|${idx}`);
    if (composed) text = composed;
  }
  const serious = opIsSerious(k, item.kind, nm);
  if (serious) text = opStripKao(text);
  const [src, user] = opPickUserForCat('fire', `c|${inc.id}|${idx}|${slot}`, usedUsers);
  return { src, user, mood, text, incId: inc.id, ...(serious ? { style: 'serious' as const } : {}) };
}

/** 依特殊日整備狀態（開設應變中心／預置機具／細胞廣播預警）產生對應新聞跑馬燈 */
export function opSdayPrepNews(sday: OpSdayInfo | null, newsSlot: number): OpHeadline[] {
  if (!sday || !sday.prep) return [];
  const p = sday.prep;
  const out: OpHeadline[] = [];
  const nm = sday.name;
  const isQuake = sday.k === 'quake';
  const isRes = sday.k === 'resilience';

  // 地震屬突發災害，不可出現「來襲前」「提早進駐」「預置」等事前預測字眼；演習則不用「來襲」
  if (p.eoc) {
    const eocPool = isQuake
      ? [
          `「${nm}」發生後，市府緊急開設災害應變中心，各局處人員立即進駐搶災`,
          `強震過後災害應變中心緊急開設，消防、工務與特搜人員全力投入勘災搶救`,
        ]
      : isRes
        ? [
            `「${nm}」啟動，市府開設聯合應變中心，軍警消與各局處人員進駐演練`,
            `配合「${nm}」，聯合應變中心同步開設，協調市區防空疏散與救護演訓`,
          ]
        : [
            `「${nm}」來襲，市府開設災害應變中心，各局處人員進駐`,
            `「${nm}」警戒升級，災害應變中心提高開設層級，消防與工務人員 24 小時輪值`,
          ];
    out.push({
      tag: '應變開設',
      lv: 'warn',
      sdayPrepPost: 1,
      text: eocPool[opHash(`prep_eoc|${sday.k}|${newsSlot}`) % eocPool.length],
    });
  }

  const preItems: string[] = [];
  if (p.boat) preItems.push('低窪區救生艇與大型移動抽水機');
  if (p.usar) preItems.push('特搜大隊重型破拆與生命探測機具');
  if (p.wf_water) preItems.push('山區移動水囊與中繼加壓站');
  if (p.wf_heli) preItems.push('空勤直升機前進駐點');
  if (p.wf_crew) preItems.push('林務與國軍聯防林火機具');
  if (p.res_med) preItems.push('戰備急救站與備援醫療裝備');
  if (p.res_opfor) preItems.push('跨單位聯防演訓機具');
  if (p.res_civ) preItems.push('民防團與防災士動員物資');
  if (p.power) preItems.push('電力搶修工程車與優先復電編組');
  if (p.care) preItems.push('維生器材個案關懷與備用電力');

  if (preItems.length) {
    const summary = preItems.slice(0, 2).join('、');
    const prePool = isQuake
      ? [`「${nm}」發生後，消防局緊急動員${summary}馳援各受災點`, `強震後${summary}已緊急出動，加速搶救受困民眾`]
      : isRes
        ? [`配合「${nm}」，現場已部署${summary}投入聯防演練`, `${summary}已就定位，配合「${nm}」展開市區實兵演訓`]
        : [`「${nm}」來襲前，消防局已預先部署${summary}`, `${summary}已預置到熱點，「${nm}」一有災情可就近出動`];
    out.push({
      tag: isQuake ? '緊急動員' : isRes ? '演訓部署' : '機具預置',
      lv: 'info',
      sdayPrepPost: 1,
      text: prePool[opHash(`prep_eq|${sday.k}|${preItems.length}|${newsSlot}`) % prePool.length],
    });
  }

  if (p.warn && !isQuake && out.length < 2) {
    out.push({
      tag: '細胞廣播',
      lv: 'warn',
      sdayPrepPost: 1,
      text: `市府針對「${nm}」發出細胞廣播，手機響了別慌，照訊息內容準備即可`,
    });
  }

  return out.slice(0, 2);
}

/** 依特殊日整備項目產生社群貼文（細胞廣播被手機嚇到／義消分享待命編組／民眾目擊預置機具與應變中心） */
export function opSdayPrepComments(sday: OpSdayInfo | null, slot: number, usedUsers?: Set<string>): OpComment[] {
  if (!sday || !sday.prep) return [];
  const p = sday.prep;
  const out: OpComment[] = [];
  const nm = sday.name;
  const isQuake = sday.k === 'quake';

  if (p.warn && !isQuake) {
    const warnPool = [
      `剛剛手機突然「逼逼逼」炸出「${nm}」細胞廣播預警，整間辦公室十幾個人同時原地彈起來 Σ( ° △ °|||)`,
      `差點把手上珍奶噴到螢幕上！國家級細胞廣播一響心臟直接漏跳三拍，原來是提醒「${nm}」要小心 = =`,
      '捷運車廂剛剛所有人手機同一秒大響防災警報，大家互看三秒同時鬆一口氣，那音效太醒腦了 ><',
      `正在開會全場手機集體響起「${nm}」細胞廣播，嚇到簡報筆差點飛出去，還好提醒我們提早防備 XD`,
    ];
    const [src, user] = opPickUserForCat('fire', `pwarn_u|${sday.k}|${slot}`, usedUsers);
    out.push({
      src,
      user,
      mood: 'neu',
      text: warnPool[opHash(`pwarn_t|${sday.k}|${slot}`) % warnPool.length],
      incId: 0,
      sdayPrepPost: 1,
      sdayPost: 1,
    });
  }

  if (p.vol) {
    const volPool = isQuake
      ? [
          `剛搖完手機立刻跳出義消緊急召集通知，抓起頭燈跟裝備袋馬上回分隊報到，希望大家平安`,
          `強震一過我們分隊義消弟兄都緊急趕回分隊集結，準備隨時支援搜救與查災`,
        ]
      : [
          `接到「${nm}」義消待命編組通知！雨衣、頭燈跟無線電全塞進裝備袋了，希望今晚平安沒事不用出動 (ง •̀_•́)ง`,
          `今晚跟分隊義消弟兄一起進駐待命，泡麵跟熱薑茶都備好了，最好坐冷板凳到天亮都不用出動 (´▽｀)`,
          `剛完成「${nm}」義消編組報到，車輛跟器材都點檢過了，大家沒事就待在家吧`,
          `手機一跳義消待命通知，跟家人報備完就回分隊集合，「${nm}」希望平安過去 (ง •̀_•́)ง`,
        ];
    const [src, user] = opPickUserForCat('vol', `pvol_u|${sday.k}|${slot}`, usedUsers);
    out.push({
      src,
      user,
      mood: 'pos',
      text: volPool[opHash(`pvol_t|${sday.k}|${slot}`) % volPool.length],
      incId: 0,
      sdayPrepPost: 1,
      volPost: 1,
      sdayPost: 1,
      ...(isQuake ? { style: 'serious' as const } : {}),
    });
  }

  const hasPreEquip = Boolean(
    p.boat ||
    p.usar ||
    p.wf_water ||
    p.wf_heli ||
    p.wf_crew ||
    p.res_med ||
    p.res_opfor ||
    p.res_civ ||
    p.power ||
    p.care,
  );
  if (out.length < 2 && (hasPreEquip || p.eoc)) {
    const eqPool: string[] = [];
    if (isQuake) {
      if (p.usar) {
        eqPool.push('強震剛過就看到特搜大隊的重型搜救器材車整裝衝出門，動作超快，辛苦了');
      }
      if (p.eoc) {
        eqPool.push('剛經過市府看到災害應變中心已經緊急燈火通明，各單位人員馬上趕回來開設搶災');
      }
    } else {
      if (p.boat) {
        eqPool.push('剛騎車經過低窪路口看到抽水機跟橡皮艇已經先拖來停好了，提早預置真的安心很多 (´▽｀)');
      }
      if (p.usar) {
        eqPool.push('路過特搜分隊看到重型搜救器材車都整裝好了，看來這次有提早準備');
      }
      if (p.wf_water || p.wf_heli || p.wf_crew) {
        eqPool.push('剛看到山邊已經架起移動水囊跟聯防裝備，聽說直升機也提前駐點了，防災動作超快！');
      }
      if (p.power || p.care) {
        eqPool.push('新聞說電力搶修班先待命了，家裡有用呼吸器的也有人先打電話關心，這點滿細心的');
      }
      if (p.res_med || p.res_opfor || p.res_civ) {
        eqPool.push('剛看到民防團跟戰備急救站帳篷都搭起來了，這次演習整備看起來超認真！');
      }
      if (p.eoc) {
        eqPool.push(`剛剛經過市府看到災害應變中心燈火通明，為了「${nm}」全部人員都進駐加班了，辛苦大家 QQ`);
      }
    }
    if (eqPool.length) {
      const [src, user] = opPickUserForCat('fire', `peq_u|${sday.k}|${slot}`, usedUsers);
      out.push({
        src,
        user,
        mood: 'pos',
        text: eqPool[opHash(`peq_t|${sday.k}|${slot}`) % eqPool.length],
        incId: 0,
        sdayPrepPost: 1,
        sdayPost: 1,
        ...(isQuake ? { style: 'serious' as const } : {}),
      });
    }
  }

  return out;
}

/** 城鎮韌性演習專屬國軍動態、後備教召與防空管制新聞跑馬燈（不含任何捐款文案） */
export function opResilienceNews(sday: OpSdayInfo | null, newsSlot: number): OpHeadline[] {
  if (!sday || sday.k !== 'resilience') return [];
  const nm = sday.name;
  const pool: Array<{ tag: string; lv: 'info' | 'warn'; text: string }> = sday.active
    ? [
        {
          tag: '國軍動態',
          lv: 'info',
          text: `「${nm}」期間，國軍雲豹甲車、悍馬車隊與憲兵快反連進駐港都交通樞紐，演練關鍵設施防護`,
        },
        {
          tag: '軍警消聯防',
          lv: 'info',
          text: `「${nm}」結合後備旅教召實兵，國軍、警察與消防在市區演練城鎮防衛與大量傷患救護`,
        },
        {
          tag: '演習管制',
          lv: 'warn',
          text: `防空警報響起時人車要靠邊停、就近避難，警方在各幹道攔查沒停車的用路人`,
        },
        {
          tag: '國軍動態',
          lv: 'info',
          text: `國軍機動車隊與化兵偵消車開上港都主幹道參加「${nm}」聯防演練，不少市民在騎樓搶拍`,
        },
        {
          tag: '後備教召',
          lv: 'info',
          text: `本梯次港都後備教召員全副武裝投入「${nm}」要點防護與路口管制，實戰化操演獲現場民眾肯定`,
        },
        {
          tag: '國軍動態',
          lv: 'info',
          text: `軍警消於市區開設聯合前進指揮所，特勤警力、消防特搜與國軍官兵同框演練吸引路人目光`,
        },
      ]
    : [
        {
          tag: '國軍動態',
          lv: 'info',
          text: `「${nm}」即將登場，國軍裝甲與後備教召部隊已完成編組，屆時會在市區幹道實兵演練`,
        },
        {
          tag: '後備教召',
          lv: 'info',
          text: `配合「${nm}」，港都後備教召部隊完成裝備領用與行軍整備，將進駐各關鍵路口`,
        },
        {
          tag: '演習提醒',
          lv: 'warn',
          text: `「${nm}」防空警報期間道路淨空，聽到警報請立刻停車、依引導避難`,
        },
      ];
  const base = opHash(`res_news|${sday.active ? 1 : 0}|${newsSlot}`) % pool.length;
  const out: OpHeadline[] = [];
  const take = sday.active ? 2 : 1;
  for (let i = 0; i < take && i < pool.length; i++) {
    const it = pool[(base + i) % pool.length];
    out.push({ tag: it.tag, lv: it.lv, text: it.text, resiliencePost: 1 });
  }
  return out;
}

/** 地震剛發生瞬間（約 45 秒內）社群全版洗版「地震！」即時貼文 */
export function opQuakeFloodComments(sday: OpSdayInfo, slot: number, usedUsers?: Set<string>): OpComment[] {
  const pool = [
    '地震！！！！！',
    '地震！搖超大！！Σ( ° △ °|||)',
    '地震！快逃（先發文再說）大家還好嗎 ><',
    '地震！！誰先發的！！我這次有搶到地震文頭香嗎 = =',
    '地震！！！整棟大樓在左右狂甩啦！！',
    '地震！國家級警報跟搖晃同一秒炸開嚇到腿軟 QQ',
    '地震！！我家吊燈甩得跟大怒神一樣 Σ( ° △ °|||)',
    '地震！剛在辦公室所有人同時站起來抱著螢幕 = =',
    '地震！！晃超久還沒停！！快把大門打開！！',
    '地震！椅子自己在地上滑動嚇到靈魂出竅 ><',
    '地震！！！我這邊超有感，桌上的水整杯灑出來了！！',
    '地震！不要再搖了拜託！！大家快趴下掩護穩住 QQ',
  ];
  const base = opHash(`qflood|${sday.lv}|${slot}`) % pool.length;
  const out: OpComment[] = [];
  for (let i = 0; i < 4; i++) {
    const idx = (base + i * 3) % pool.length;
    const [src, user] = opPickUserForCat('fire', `qfu|${slot}|${i}`, usedUsers);
    out.push({
      src,
      user,
      mood: 'urg',
      text: pool[idx],
      incId: 0,
      sdayPost: 1,
      quakeFlood: 1,
    });
  }
  return out;
}

/** 依特殊日種類與倒數逼近程度產生接地氣的社群熱議留言（預警初期→逼近升溫→發作洗版） */
export function opSdayComment(sday: OpSdayInfo, slot: number, usedUsers?: Set<string>, variant = 0): OpComment {
  const nm = sday.name;
  const isWarn = sday.warn && !sday.active;
  const near = sday.approach >= 0.5;
  let pool: string[];

  if (isWarn) {
    const warnEarly: Record<string, string[]> = {
      typhoon: [
        `剛看氣象雷達「${nm}」好像正在慢慢靠近，這週末的出遊行程是不是先觀望一下 = =`,
        `新聞報「${nm}」路徑越來越近了，先問一下大家心目中的防颱必囤泡麵是哪一款 XD`,
        `才剛看到「${nm}」預報，我媽已經在群組連傳五張防颱長輩圖叫我把陽台花盆收進去 QQ`,
        `這波「${nm}」看起來來勢洶洶，希望最後偏一點只下點涼雨就好，不要有災情 ><`,
      ],
      rain: [
        `氣象說「${nm}」鋒面快壓過來了，明天出門看來雨衣跟拖鞋要先塞進車廂 = =`,
        `天空雲層開始變厚了，「${nm}」不知道會不會下到淹水，低窪地區的大家先留意排水孔！`,
        `才剛洗完車就看到「${nm}」預警，我是不是其實是隱藏版祈雨師 orz`,
      ],
      resilience: [
        `提醒大家等一下有「${nm}」，別在路上聽到防空警報嚇到以為外星人來了 XD`,
        `我朋友這週剛好去教召，結果直接撞上「${nm}」，聽說等一下要配合實兵演練整個超硬派 = =`,
        `教召報到剛領完新式抗彈頭盔跟戰術背心，班長說待會要直接上街參加「${nm}」，這梯也太精實了吧 (ง •̀_•́)ง`,
        `剛看到新聞說等一下有國軍雲豹甲車跟悍馬車隊配合「${nm}」進駐幹道，午餐先提早買好免得管制卡在路上！`,
        `等一下「${nm}」會發手機簡訊跟拉防空警報，先跟家裡長輩說一聲免得嚇到，路上也要記得停車 (´▽｀)`,
      ],
      outage: [
        `聽說等一下市區可能受「${nm}」影響，我先把行動電源跟筆電全部插滿電再說 ><`,
        `看到「${nm}」預警立刻存檔！上班族最怕寫到一半斷電直接心態炸裂 orz`,
        `剛去超商發現大家都在買電池跟礦泉水，「${nm}」希望別停太久 QQ`,
      ],
      wildfire: [
        `最近天乾物燥又有「${nm}」警戒，這幾天上山踏青的大家千萬別留下火源 ><`,
        `剛看預報山區風勢轉強發布「${nm}」預警，希望山林平安不要燒起來 QQ`,
      ],
    };
    const warnNear: Record<string, string[]> = {
      typhoon: [
        `「${nm}」越來越近外面風已經開始呼呼吹了，剛衝全聯架上高麗菜跟泡麵被掃到剩神奇口味 = =`,
        `眼看「${nm}」暴風圈快碰到陸地了！今晚八點到底放不放颱風假我心跳超快，誰也在刷手機 ><`,
        `抬頭看雲跑超快，「${nm}」真的要來了！剛去買完吐司跟礦泉水結帳排到門口 Σ( ° △ °|||)`,
        `外頭開始下陣雨了，「${nm}」越逼越近大家拜託把陽台會飛的衣架跟招牌固定好，沒事別出門 QQ`,
        `群組從早上討論到現在全是「${nm}」路徑圖，每個人都瞬間變成資深氣象專家 XD`,
      ],
      rain: [
        `天整個黑得像晚上七點，「${nm}」雨帶已經壓到海邊了，還在外面的人快回家！`,
        `遠處已經開始打雷閃電了，「${nm}」馬上就要炸下來，家裡陽台衣服快收進來 ><`,
        `看雷達回波整片紫紅直衝我們這邊，「${nm}」看起來不是鬧著玩的，低窪區快移車 QQ`,
      ],
      resilience: [
        `倒數幾分鐘「${nm}」就要開始了，大家記得先把手邊飲料放穩，等下防空警報大響不要嚇到打翻 XD`,
        `巷口已經看到警車、消防車跟國軍弟兄就位準備「${nm}」了，全套新式裝備站一排超帥，待會聽到警報記得靠邊停！`,
        `剛滑到教召朋友報平安說已經全副武裝就定位，「${nm}」這次陣仗超正式，教召弟兄跟國軍辛苦了 (ง •̀_•́)ง`,
        `剛在路口看到特勤員警、消防特搜跟憲兵重機正在校對「${nm}」交管動線，那個裝備氣場真的帥到不行 (´▽｀)`,
        `「${nm}」即將登場，手機靜音也沒用喔，先做好心理準備迎接國家級警報聲 = =`,
      ],
      outage: [
        `剛剛家裡電燈閃了兩下，看來「${nm}」真的快來了，手電筒先擺床頭再說 ><`,
        `趁「${nm}」還沒到趕快先把冷氣開強冰一下房間，順便提醒大家電梯先別搭 QQ`,
      ],
      wildfire: [
        `山邊方向風勢越來越大，已經聞到一點焦味了，「${nm}」警戒拉高，附近住戶先關緊門窗 ><`,
        `「${nm}」風險飆高，剛看到好幾台水庫車往山區移動整備，大家千萬別靠近山林！`,
      ],
    };
    const map = near ? warnNear : warnEarly;
    pool = map[sday.k] || [
      `「${nm}」越來越接近了，大家記得提早做好防災準備不要掉以輕心 ><`,
      `新聞一直播「${nm}」最新動態，看來今天大家都在嚴陣以待 QQ`,
    ];
  } else {
    const byKind: Record<string, string[]> = {
      quake: [
        '地震！！搖好大！！大家還好嗎 Σ( ° △ °|||)',
        `國家級警報還沒叫我家吊燈先開始盪鞦韆，這波${nm}搖超久嚇死人 ><`,
        '地震文搶頭香失敗，剛剛全辦公室一秒安靜然後所有人抱著螢幕互看 = =',
        '剛晃完立刻衝去檢查瓦斯跟開大門，拜託一切平安不要有災情 QQ',
      ],
      typhoon: [
        `晚上八點要開獎了，這波「${nm}」到底放不放颱風假 ><`,
        '剛剛衝全聯架上高麗菜跟泡麵已被掃空，只剩沒人要買的神秘口味泡麵 = =',
        `「${nm}」風大到陽台衣架集體起飛，外面馬路幾乎沒車了，大家乖乖在家別出門 QQ`,
        '外頭招牌吹得匡噹響，路上空蕩蕩的只剩警消跟搶修車在跑，辛苦所有堅守崗位的人 T_T',
      ],
      rain: [
        '咕嚕咕嚕…外面馬路已經變泳池了，我現在是住在水都威尼斯嗎 = =',
        '騎車出門十分鐘鞋子裡的水量已經可以養兩隻孔雀魚，咕嚕咕嚕 QQ',
        `這場${nm}雨勢跟用臉盆倒的一樣，地下道都拉封鎖線了千萬別硬闖當潛水艇啊`,
        '咕嚕咕嚕回報低窪路段積水到小腿肚，大家回家繞高架或大路比較安全 ><',
      ],
      resilience: [
        '剛教召報到換上迷彩服，沒想到直接搭上城鎮韌性演習實兵演練，教召弟兄全上緊發條，這趟超充實 (ง •̀_•́)ง',
        '買個便當走出巷口一轉頭，整排國軍官兵跟雲豹裝甲車開在市區大馬路上，一時還以為穿越到電影現場 Σ( ° △ °|||)',
        '防空警報都響徹雲霄了，剛剛居然還看到一台機車沒停車照衝路口，下秒直接被員警攔下來開單勸導 = =',
        '近距離看到國軍、警察跟消防員聯合演練，全套戰術背心跟新式頭盔看起來超帥超專業！國軍跟警消辛苦了 (´▽｀)',
        '教召休息五分鐘偷滑手機報平安！這梯新發的模組化戰術背心跟抗彈板穿起來超紮實，操完城鎮演練整個汗流浹背 XD',
        '在騎樓躲防空警報，剛好看到特勤員警全黑防彈裝具配警用重機俐落開道，旁邊消防特搜整排橘黑救援服超有氣勢！',
        '剛剛防空警報突然大響，我手一抖差點把熱湯打翻在褲子上，趕快進騎樓配合演習 XD',
        '朋友這梯去教召剛傳訊息說正頂著大太陽在外面配合演習守關鍵路口，全副武裝真的太硬派，教召弟兄辛苦了 QQ',
        '在騎樓躲防空警報看到有人還想偷溜過馬路沒在停車，旁邊警察直接吹哨衝上去攔停，這張罰單夠吃幾百份雞排了 = =',
        '第一次在市區主幹道這麼近看到國軍悍馬車隊、憲兵快反連跟消防特搜一起作業，裝備整整齊齊帥到不行 (ง •̀_•́)ง',
        '剛在路口看到消防局重型救援車跟國軍化兵偵消車並排待命，還有特搜員身上的熱顯像儀跟新裝備，專業度直接拉滿！',
        `剛剛「${nm}」簡訊整間辦公室十幾支手機同時狂叫，心臟差點漏跳三拍，外頭大馬路瞬間清空超震撼！`,
        '天這麼熱看到警察、消防跟國軍弟兄全部穿著厚重裝備在街頭認真演練，由衷敬佩，大家真的辛苦了 T_T',
      ],
      outage: [
        `「${nm}」整排紅綠燈暗掉，騎車過路口比考駕照還刺激 ><`,
        '停電瞬間整棟大樓哀嚎聲此起彼落，冷氣一關不到三分鐘直接變三溫暖 QQ',
        '停電了手機只剩 25%，現在最後悔的事就是剛剛沒充行動電源 orz',
      ],
      wildfire: [
        `「${nm}」山頭那片煙在市區抬頭就看得到，風又這麼大真擔心 QQ`,
        '空氣裡都有燒焦味，山區住戶跟消防弟兄真的要注意安全 ><',
        `看到好幾台水庫車往山邊開，這種${nm}撲滅超耗體力，大家辛苦了`,
      ],
    };
    pool = byKind[sday.k] || [
      `「${nm}」今天真的超有感，出門十分鐘聽到三台消防車 ><`,
      `${nm}期間沒事就待家裡啦，不要跑去看熱鬧給救災添亂`,
      `分隊門口車都排好了，看來這次${nm}有提早整備`,
    ];
  }

  const step = sday.k === 'resilience' && !isWarn ? 3 : 1;
  const idx = (opHash(`sd|${sday.k}|${isWarn ? (near ? 'wn' : 'we') : 'act'}|${slot}`) + variant * step) % pool.length;
  const [src, user] = opPickUserForCat('fire', `sday|${sday.k}|${slot}|${variant}`, usedUsers);
  const text = pool[idx];
  const resMood: OpMood =
    sday.k === 'resilience' && /辛苦|帥|專業|敬佩|充實|精實|氣勢/.test(text)
      ? 'pos'
      : sday.active
        ? 'urg'
        : near
          ? 'urg'
          : 'neu';
  const resStyle =
    sday.k === 'resilience'
      ? /裝備|戰術|頭盔|帥|雲豹|悍馬|氣勢/.test(text)
        ? ('sighting' as const)
        : ('drill' as const)
      : undefined;
  return {
    src,
    user,
    mood: resMood,
    text,
    incId: 0,
    sdayPost: 1,
    ...(sday.k === 'resilience' ? { resiliencePost: 1 as const, style: resStyle } : {}),
  };
}

/** 重大災害發生時，社群湧現互相報平安、即時回報災情與詢問官方捐款／物資管道的貼文 */
export function opSevereDisasterComment(
  st: OpStateAnalysis,
  slot: number,
  variant: number,
  usedUsers?: Set<string>,
): OpComment {
  const top = st.active && st.active[0] ? st.active[0] : null;
  const ad = top ? opShortAddr(top.inc.addr, true) : '市區受災路段';
  const pools = [
    [
      '剛剛跟家人全部電話報平安了，住附近的朋友大家還好嗎？沒事千萬別出門 QQ',
      `看到新聞畫面整個心揪在一起，住${ad}附近的大家還安全嗎？快上來報個平安 T_T`,
      '剛打給爸媽確認平安才鬆一口氣，這波災情真的太嚴重，拜託所有市民跟救災人員都平安 ><',
    ],
    [
      '請問哪裡有官方的賑災捐款帳號或物資募集點？剛跟同事湊了一點心意想幫忙，提醒大家別轉不明連結！',
      '看到災情好心疼，請問市府有公布正式捐款帳號嗎？想先捐一點心意，大家一起撐過去 (ง •̀_•́)ง',
      `災情回報：${ad}周邊封鎖且車流全卡死，要經過的人快改道把路讓給救災車進去！`,
      '家裡有多的行動電源跟礦泉水，如果附近收容中心缺物資請說一聲，我們馬上送過去 QQ',
    ],
  ];
  const list = pools[variant % pools.length];
  const day = opRuntime().S?.day || 1;
  const h = opHash(`sev|${day}|${slot}|${variant}`);
  const [src, user] = opPickUserForCat('fire', `sevu|${day}|${slot}|${variant}`, usedUsers);
  return {
    src,
    user,
    mood: variant === 1 ? 'pos' : 'urg',
    text: opStripKao(list[h % list.length]),
    incId: top ? top.inc.id : 0,
    severePost: 1,
  };
}

/** 依地圖上正在移動的真實車輛產生路人目擊貼文（「剛在 XX 路看到消防車衝過去，發生什麼事？」） */
export function opVehicleSightingComment(
  slot: number,
  usedUsers?: Set<string>,
  allowCalmReturn?: boolean,
): OpComment | null {
  const rt = opRuntime();
  const S = rt.S;
  if (!S || !Array.isArray(S.units) || !S.units.length) return null;
  const incMap = new Map<number, OpIncidentLike>();
  for (const inc of S.inc || []) incMap.set(inc.id, inc);

  interface SightEntry {
    u: OpUnitLike;
    inc: OpIncidentLike | null;
    lbl: ReturnType<typeof opUnitLabel>;
    rd: string;
    isEmg: boolean;
  }
  const emg: SightEntry[] = [];
  const calm: SightEntry[] = [];
  for (const u of S.units) {
    if (!u || typeof u.x !== 'number' || typeof u.y !== 'number') continue;
    const st = u.st;
    if (st !== 'go' && st !== 'tx' && st !== 'hosp' && st !== 'back' && st !== 'fill' && st !== 'dgo') continue;
    const inc = u.inc != null ? incMap.get(u.inc) || null : null;
    if (inc && inc.train) continue;
    let isDuty = false;
    if (inc && rt.KIND && inc.k && rt.KIND[inc.k]) {
      isDuty = opIncKind(inc, rt.KIND[inc.k]) === 'duty';
    }
    const isEmg = (st === 'go' && !isDuty) || st === 'tx' || st === 'hosp';
    const lbl = opUnitLabel(u);
    const rd = opUnitRoad(u);
    const entry: SightEntry = { u, inc, lbl, rd, isEmg };
    if (isEmg) emg.push(entry);
    else if (allowCalmReturn) calm.push(entry);
  }

  const list = emg.length ? emg : calm;
  if (!list.length) return null;

  list.sort(
    (a, b) =>
      Number(b.rd !== '附近路口') - Number(a.rd !== '附近路口') ||
      Number(b.lbl.rare) - Number(a.lbl.rare) ||
      String(a.u.id || a.u.code || '').localeCompare(String(b.u.id || b.u.code || '')),
  );
  const topN = Math.min(list.length, 4);
  const pick = list[opHash(`vsight|${S.day || 1}|${slot}`) % topN];
  const rd = pick.rd;
  const lbl = pick.lbl;
  const sameIncCount = pick.inc ? emg.filter((e) => e.inc && e.inc.id === pick.inc?.id).length : 0;
  const h = opHash(`vsight_txt|${pick.u.id || pick.u.code || ''}|${rd}|${slot}`);

  let pool: string[];
  let mood: OpMood = 'neu';
  if (pick.isEmg) {
    if (sameIncCount >= 2 || emg.length >= 3) {
      const cnt = Math.max(sameIncCount, 2);
      pool = [
        `剛在${rd}看到一連好幾台消防車鳴笛衝過去，有人知道前面發生什麼事嗎 ><`,
        `${rd}剛剛一口氣飆過去 ${cnt} 台車，連${lbl.name}都出動了，是出大事了嗎 Σ( ° △ °|||)`,
        `停紅燈停到一半，${rd}整排車急忙靠邊讓${lbl.name}跟車隊過去，發生什麼事情了`,
        `剛在${rd}看到好多台閃紅燈的車往同方向衝，求卦，那邊還好嗎 QQ`,
      ];
      mood = 'urg';
    } else if (lbl.rare) {
      pool = [
        `剛在${rd}居然看到${lbl.name}鳴笛開過去，平常很少見欸，前面是發生什麼事`,
        `嚇一跳，${rd}剛剛有${lbl.name}閃燈經過，這陣仗該不會有大狀況吧 Σ( ° △ °|||)`,
        `在${rd}等紅燈看到${lbl.name}急駛而過，有人知道那邊怎麼了嗎 ><`,
        `第一次在${rd}這麼近看到${lbl.name}出勤，到底發生什麼事情了`,
      ];
      mood = 'urg';
    } else if (lbl.kind === 'ems') {
      pool = [
        `剛在${rd}看到救護車鳴笛飆過去，前面車都有讓道，不知道發生什麼事`,
        `${rd}剛剛一輛救護車衝過去，聲音超急，希望裡面的人平安無事 QQ`,
        `在${rd}買飲料聽到喔伊喔伊，一台救護車急忙轉進去，有人知道哪裡出事嗎`,
        `剛在${rd}讓了一台救護車，看方向好像超趕，剛剛是不是有車禍或有人不舒服 ><`,
      ];
    } else {
      pool = [
        `剛在${rd}看到${lbl.name}鳴笛衝過去，發生什麼事了`,
        `${rd}剛剛有${lbl.name}一路閃燈飆過去，有人知道前面出什麼事嗎`,
        `騎車經過${rd}馬上靠邊讓${lbl.name}，那邊是失火還是救助啊，求在地人回報`,
        `剛在${rd}路口聽到超大聲警笛，${lbl.name}轉眼就不見了，希望只是虛驚一場 ><`,
        `在${rd}看到${lbl.name}急轉彎衝過去，附近住戶有聽到消息嗎`,
      ];
    }
  } else {
    pool = [
      `剛在${rd}看到一台${lbl.name}乖乖跟我們一起等紅燈，沒鳴笛應該是返隊或巡邏吧`,
      `在${rd}遇到沒開警笛的${lbl.name}慢慢開過去，差點以為附近又出事了，鬆一口氣 (´▽｀)`,
      `剛在${rd}看到${lbl.name}停紅燈，小朋友在後座興奮一直指，消防員還揮手打招呼 ヽ(✿ﾟ▽ﾟ)ノ`,
      `${rd}剛剛有${lbl.name}經過，沒閃燈沒鳴笛，大概剛結束勤務要回分隊吃飯了吧`,
    ];
  }

  const [src, user] = opPickUserForCat('fire', `sv|${pick.u.id || pick.u.code || ''}|${slot}`, usedUsers);
  return {
    src,
    user,
    mood,
    text: pool[h % pool.length],
    incId: pick.isEmg && pick.inc ? pick.inc.id : 0,
    sighting: 1,
  };
}
