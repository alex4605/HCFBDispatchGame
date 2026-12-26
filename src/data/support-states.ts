// 外部支援的狀態：案件上存的是數字（存檔相容），程式一律用這裡的名稱比較
// 注意各單位的階段不同：警方「到場」是 2，毒化隊的 2 還在路上、3 才是到場

/** 警方（inc.pol）：未轉報 → 前往中 → 到場 */
export const POL_ST = { none: 0, going: 1, here: 2 } as const;

/** 毒化災應變隊（inc.epa）：未通報 → 集結中 → 前往中 → 到場 */
export const EPA_ST = { none: 0, muster: 1, going: 2, here: 3 } as const;

/** 海巡署（inc.cga）：未通報 → 前往中 → 到場 */
export const CGA_ST = { none: 0, going: 1, here: 2 } as const;

/** Doctor Car（inc.dc）、行動中風救護車（inc.msu）：各院都沒空 → 未請求 → 前往中 → 到場 */
export const DOC_ST = { busy: -1, none: 0, going: 1, here: 2 } as const;
