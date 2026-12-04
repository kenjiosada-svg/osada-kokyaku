import { getDataStore, newId } from "./data-store";
import { today } from "./format";
import { STAGES } from "./master";
import { calcResale } from "./sales";
import type { Deal } from "./types";

/** 仕入の案件が「契約」以降まで進んでいるか */
export function purchaseReachedContract(deal: Deal): boolean {
  if (deal.type !== "仕入") return false;
  const stages = STAGES["仕入"];
  return deal.status === "完了" || stages.indexOf(deal.stage) >= stages.indexOf("契約");
}

/**
 * 仕入の案件が契約まで進んだら、再販の案件を作って連携する。
 * - すでにこの仕入をもとにした再販の案件があれば、新しくは作らない
 * - 仕入で入力していた収支（見込み）は、再販の案件にまだ収支がなければ引き継ぐ
 * 新しく作った（または収支を引き継いだ）再販の案件を返す。何もしなければ null。
 */
export async function linkResaleFromPurchase(purchase: Deal): Promise<Deal | null> {
  if (!purchaseReachedContract(purchase) || purchase.status === "中止") return null;
  const store = getDataStore();
  const [deals, profits] = await Promise.all([store.listDeals(), store.listResaleProfits()]);
  const plan = profits.find((p) => p.dealId === purchase.id) ?? null;
  const now = today();

  let resale = deals.find((d) => d.type === "再販" && d.sourceDealId === purchase.id) ?? null;
  let changed = false;
  if (!resale) {
    resale = await store.saveDeal({
      id: newId("dl"),
      customerId: "",
      type: "再販",
      title: purchase.title.replace(/\s*自社買取\s*$/, "") + " 再販",
      address: purchase.address,
      amount: plan?.salePrice ?? null,
      stage: STAGES["再販"][0],
      status: "進行中",
      staffId: purchase.staffId,
      propertyType: purchase.propertyType,
      position: "自社再販",
      salesStatus: "販売前",
      renovationStatus: "リフォーム前",
      renovationDueDate: null,
      sourceDealId: purchase.id,
      stageHistory: [{ stage: STAGES["再販"][0], date: now, staffId: purchase.staffId }],
      createdAt: now,
      updatedAt: now,
    });
    changed = true;
  }
  if (plan && !profits.some((p) => p.dealId === resale!.id)) {
    await store.saveResaleProfit({
      ...structuredClone(plan),
      dealId: resale.id,
      // 担当者が1人なら、按分は売上総利益と同じ額にそろえる
      shares:
        plan.shares.length === 1
          ? [{ staffId: plan.shares[0].staffId, amount: calcResale(plan).grossProfit }]
          : plan.shares,
      // 契約日・入金日は再販（売却）のときの日付なので引き継がない
      contractDate: null,
      paymentDate: null,
      createdAt: now,
      updatedAt: now,
    });
    changed = true;
  }
  return changed ? resale : null;
}

/** この仕入をもとにした再販の案件（なければ null） */
export function linkedResale(purchase: Deal, deals: Deal[]): Deal | null {
  return deals.find((d) => d.type === "再販" && d.sourceDealId === purchase.id) ?? null;
}
