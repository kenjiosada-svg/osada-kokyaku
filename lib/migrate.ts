// 以前の形で保存されたデータを、今の形に直す
import type { Deal } from "./types";

const SELL_TO_PURCHASE: Record<string, string> = {
  問合せ: "情報取得",
  査定: "検討・査定",
  媒介: "買付",
  契約: "契約",
  決済: "決済",
};

const BUY_TO_RESALE: Record<string, string> = {
  問合せ: "販売",
  資料送付: "販売",
  案内: "販売",
  銀行審査: "申込",
  申込: "申込",
  契約: "契約",
  決済: "決済",
};

/**
 * 以前は「売却＋自社買取」「購入＋自社再販」だった案件を、
 * 「仕入」「再販」の種別に移す（段階も対応する段階に置き換える）。
 */
export function migrateDeal(deal: Deal): Deal {
  if (deal.type === "売却" && deal.position === "自社買取") {
    return {
      ...deal,
      type: "仕入",
      stage: SELL_TO_PURCHASE[deal.stage] ?? "情報取得",
      stageHistory: deal.stageHistory.map((h) => ({ ...h, stage: SELL_TO_PURCHASE[h.stage] ?? h.stage })),
    };
  }
  if (deal.type === "購入" && deal.position === "自社再販") {
    return {
      ...deal,
      type: "再販",
      stage: BUY_TO_RESALE[deal.stage] ?? "販売",
      salesStatus: deal.salesStatus ?? "販売中",
      stageHistory: deal.stageHistory.map((h) => ({ ...h, stage: BUY_TO_RESALE[h.stage] ?? h.stage })),
    };
  }
  // 管理の案件の売上見込み額は、以前は月額だった → 年額に直す
  if (deal.type === "管理" && deal.managementFeeRate === undefined) {
    return { ...deal, amount: deal.amount === null ? null : deal.amount * 12, managementFeeRate: null };
  }
  return deal;
}
