// 特殊狀況日、強降雨與地震、大型災害的新聞與留言（單一案件的在 incidents.ts）

import { opStripKao } from './feed';
import { SAY_TALK, sayPool } from '../core/say-when';
import { opHash, opPickUserForCat, opSayNow, opShortAddr } from './helpers';
import {
  opRuntime,
  type OpComment,
  type OpHeadline,
  type OpMood,
  type OpSdayInfo,
  type OpStateAnalysis,
} from './types';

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
          text: `「${nm}」期間，國軍雲豹甲車、軍用越野車隊與憲兵快反連進駐港都交通樞紐，演練關鍵設施防護`,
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
        `剛看到新聞說等一下有國軍雲豹甲車跟軍用越野車隊配合「${nm}」進駐幹道，午餐先提早買好免得管制卡在路上！`,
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
        `「${nm}」越來越近外面風已經開始呼呼吹了，剛衝超市架上高麗菜跟泡麵被掃到剩神奇口味 = =`,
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
        '剛剛衝超市架上高麗菜跟泡麵已被掃空，只剩沒人要買的神秘口味泡麵 = =',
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
        '第一次在市區主幹道這麼近看到國軍越野車隊、憲兵快反連跟消防特搜一起作業，裝備整整齊齊帥到不行 (ง •̀_•́)ง',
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

  pool = sayPool(SAY_TALK, pool, opSayNow(), (x) => x);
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
      ? /裝備|戰術|頭盔|帥|雲豹|越野車|氣勢/.test(text)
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
