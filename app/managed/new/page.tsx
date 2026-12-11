"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import ManagedPropertyForm, {
  MANAGED_LIST_URL,
  emptyManagedProperty,
  managedPropertyFromDeal,
} from "@/components/ManagedPropertyForm";
import { getDataStore } from "@/lib/data-store";
import { useLoad } from "@/lib/use-load";

function NewManaged() {
  const dealId = useSearchParams().get("dealId");
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [staff, customers, deal, properties] = await Promise.all([
      store.listStaff(),
      store.listCustomers(),
      dealId ? store.getDeal(dealId) : Promise.resolve(null),
      store.listManagedProperties(),
    ]);
    return { staff, customers, deal, existing: properties.find((p) => dealId && p.sourceDealId === dealId) ?? null };
  }, [dealId]);

  if (!data) return <p className="muted">読み込み中…</p>;
  if (data.existing) {
    return (
      <div className="card">
        <p>この管理の案件は、すでに管理物件「{data.existing.name}」として登録されています。</p>
        <Link href={`/managed/${data.existing.id}/edit`} className="button">
          管理物件を開く
        </Link>
      </div>
    );
  }
  const deal = data.deal && data.deal.type === "管理" ? data.deal : null;
  const initial = deal
    ? managedPropertyFromDeal(deal)
    : emptyManagedProperty(data.staff.find((s) => s.active)?.id ?? "");
  return <ManagedPropertyForm initial={initial} staff={data.staff} customers={data.customers} sourceDeal={deal} />;
}

export default function NewManagedPage() {
  return (
    <section>
      <p className="breadcrumb">
        <Link href={MANAGED_LIST_URL}>管理物件</Link> ＞ 新規登録
      </p>
      <h1>管理物件の登録</h1>
      <Suspense fallback={<p className="muted">読み込み中…</p>}>
        <NewManaged />
      </Suspense>
    </section>
  );
}
