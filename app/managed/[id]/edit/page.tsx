"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import ManagedPropertyForm, { MANAGED_LIST_URL } from "@/components/ManagedPropertyForm";
import { getDataStore } from "@/lib/data-store";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/use-load";

export default function EditManagedPage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [property, staff, customers] = await Promise.all([
      store.getManagedProperty(id),
      store.listStaff(),
      store.listCustomers(),
    ]);
    const deal = property?.sourceDealId ? await store.getDeal(property.sourceDealId) : null;
    return { property, staff, customers, deal };
  }, [id]);

  if (!data) return <p className="muted">読み込み中…</p>;
  const { property } = data;
  if (!property) {
    return (
      <section>
        <h1>管理物件が見つかりません</h1>
        <Link href={MANAGED_LIST_URL}>管理物件の一覧へ戻る</Link>
      </section>
    );
  }
  return (
    <section>
      <p className="breadcrumb">
        <Link href={MANAGED_LIST_URL}>管理物件</Link> ＞ {property.name}
      </p>
      <div className="page-head">
        <h1>管理物件の編集</h1>
        {data.deal && (
          <Link href={`/deals/${data.deal.id}/edit`} className="button secondary">
            もとの管理の案件
          </Link>
        )}
      </div>
      <p className="small muted">
        登録日 {formatDate(property.createdAt)} ／ 更新日 {formatDate(property.updatedAt)}
      </p>
      <ManagedPropertyForm initial={property} staff={data.staff} customers={data.customers} sourceDeal={null} />
    </section>
  );
}
