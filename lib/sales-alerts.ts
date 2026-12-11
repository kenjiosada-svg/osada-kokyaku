import { periodMonths, periodOf } from "@/lib/fiscal";
import { STAGES } from "@/lib/master";
import { missingFeeMonths } from "@/lib/managed";
import type { Deal, ManagedMonthly, ManagedProperty, ResaleProfit, SaleItem } from "@/lib/types";

/** 案件の売上の入力漏れ（7-6）。見つかった漏れの説明を返す（なければ空） */
export function dealSalesAlerts(deal: Deal, items: SaleItem[], resale: ResaleProfit | undefined): string[] {
  // 中止・売上なし・管理（管理物件で確認）・仕入（売上は再販で数える）は対象外
  if (deal.status === "中止" || deal.noSales || deal.type === "管理" || deal.type === "仕入") return [];
  const stages = STAGES[deal.type];
  const si = stages.indexOf(deal.stage);
  const done = deal.status === "完了";
  const ci = stages.indexOf("契約");
  const afterContract = done || (ci >= 0 && si >= ci);
  const atLast = done || si === stages.length - 1;
  const out: string[] = [];

  if (deal.type === "再販") {
    if (!afterContract) return [];
    if (!resale) return ["収支が未入力"];
    if (!resale.contractDate) out.push("収支の契約日が未入力");
    if (atLast && !resale.paymentDate) out.push("収支の入金日が未入力");
    return out;
  }

  if (ci < 0) {
    // コンサル・リフォーム・その他は、完了なのに明細がないときだけ
    return done && items.length === 0 ? ["売上が未入力"] : [];
  }
  if (!afterContract) return [];
  if (items.length === 0) return ["売上が未入力"];
  const noContract = items.filter((s) => !s.contractDate).length;
  if (noContract > 0) out.push(`契約日が未入力の明細 ${noContract}件`);
  if (atLast) {
    const unpaid = items.filter((s) => !s.paymentDate).length;
    if (unpaid > 0) out.push(`入金日が未入力の明細 ${unpaid}件`);
  }
  return out;
}

export interface SalesAlert {
  /** 案件または管理物件の名前 */
  title: string;
  /** 開く画面 */
  href: string;
  /** 種別（管理物件は「管理物件」） */
  kind: string;
  messages: string[];
}

/** 全体の入力漏れ（売上一覧の上に出す） */
export function allSalesAlerts(
  data: {
    deals: Deal[];
    saleItems: SaleItem[];
    resales: ResaleProfit[];
    properties: ManagedProperty[];
    managedMonthly: ManagedMonthly[];
  },
  todayDate: string,
): SalesAlert[] {
  const out: SalesAlert[] = [];
  for (const d of data.deals) {
    const messages = dealSalesAlerts(
      d,
      data.saleItems.filter((s) => s.dealId === d.id),
      data.resales.find((r) => r.dealId === d.id),
    );
    if (messages.length > 0) out.push({ title: d.title, href: `/deals/${d.id}/sales`, kind: d.type, messages });
  }
  // 管理物件：今の期の、今月までに管理手数料が空欄の月
  const thisMonth = todayDate.slice(0, 7);
  const months = periodMonths(periodOf(todayDate));
  for (const p of data.properties) {
    const missing = missingFeeMonths(p, data.managedMonthly, months, thisMonth);
    if (missing.length > 0) {
      out.push({
        title: p.name,
        href: `/deals?type=${encodeURIComponent("管理")}&view=properties`,
        kind: "管理物件",
        messages: [`管理手数料が未入力：${missing.map((m) => `${Number(m.slice(5))}月`).join("・")}`],
      });
    }
  }
  return out;
}
