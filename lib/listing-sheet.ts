import { getDataStore, newId } from "./data-store";
import { today } from "./format";
import { customerName } from "./helpers";
import type { Customer, Deal, DealType, Listing } from "./types";

/** 「物件表に追加する」ボタンを出す案件の種別（売却を依頼される案件） */
export const SHEET_DEAL_TYPES: DealType[] = ["売却", "再販"];

/** その案件の物件が物件表に載っているか */
export function dealOnSheet(deal: Deal, listings: Listing[]): boolean {
  return listings.some((l) => l.dealId === deal.id && l.onSheet);
}

/**
 * 案件の物件を物件表に載せる。
 * すでにその案件の物件が登録されていれば物件表に載せるだけ、なければ案件の内容から物件を登録する。
 */
export async function addDealToSheet(deal: Deal, customer: Customer | null | undefined): Promise<Listing> {
  const store = getDataStore();
  const now = today();
  const existing = (await store.listListings()).find((l) => l.dealId === deal.id);
  if (existing) return store.saveListing({ ...existing, onSheet: true, updatedAt: now });

  const isResale = deal.type === "再販";
  // 媒介締結日：段階が「媒介」になった日（売却のみ）
  const mediationDate = isResale
    ? null
    : ([...deal.stageHistory].reverse().find((h) => h.stage === "媒介")?.date ?? null);
  return store.saveListing({
    id: newId("ls"),
    name: deal.title,
    price: deal.amount,
    address: deal.address,
    sellerName: isResale ? "株式会社KAERO" : customerName(customer ?? null),
    keyLocation: "",
    mediationType: isResale ? "売主" : "未",
    status: isResale && deal.salesStatus !== "販売中" ? "紹介不可" : "紹介可",
    mediationDate,
    memo: "",
    dealId: deal.id,
    onSheet: true,
    createdAt: now,
    updatedAt: now,
  });
}
