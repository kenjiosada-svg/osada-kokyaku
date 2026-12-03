"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import DealForm, { emptyDeal } from "@/components/DealForm";
import { getDataStore } from "@/lib/data-store";
import { DEAL_TYPES } from "@/lib/master";
import type { DealType } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

function NewDeal() {
  const params = useSearchParams();
  const customerId = params.get("customerId") ?? "";
  const typeParam = params.get("type") as DealType | null;
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [staff, customers, deals] = await Promise.all([
      store.listStaff(),
      store.listCustomers(),
      store.listDeals(),
    ]);
    return { staff, customers, deals };
  }, []);

  if (!data) return <p className="muted">読み込み中…</p>;
  const customer = data.customers.find((c) => c.id === customerId);
  let type: DealType = typeParam && DEAL_TYPES.includes(typeParam) ? typeParam : "売却";
  if (!typeParam && customer && DEAL_TYPES.includes(customer.inquiryType as DealType)) {
    type = customer.inquiryType as DealType;
  }
  const staffId = customer?.staffId ?? data.staff.find((s) => s.active)?.id ?? "";

  return <DealForm initial={emptyDeal(customer?.id ?? "", staffId, type)} staff={data.staff} customers={data.customers} deals={data.deals} />;
}

export default function NewDealPage() {
  return (
    <section>
      <p className="breadcrumb">
        <Link href="/deals">案件ボード</Link> ＞ 案件の追加
      </p>
      <h1>案件の追加</h1>
      <Suspense fallback={<p className="muted">読み込み中…</p>}>
        <NewDeal />
      </Suspense>
    </section>
  );
}
