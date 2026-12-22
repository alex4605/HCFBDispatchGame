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
