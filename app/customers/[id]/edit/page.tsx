"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import CustomerForm from "@/components/CustomerForm";
import { getDataStore } from "@/lib/data-store";
import { customerName } from "@/lib/helpers";
import { useLoad } from "@/lib/use-load";

export default function EditCustomerPage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [customer, staff] = await Promise.all([store.getCustomer(id), store.listStaff()]);
    return { customer, staff };
  }, [id]);

  if (!data) return <p className="muted">読み込み中…</p>;
  if (!data.customer) {
    return (
      <section>
        <h1>顧客が見つかりません</h1>
        <Link href="/customers">顧客一覧へ戻る</Link>
      </section>
    );
  }
  return (
    <section>
      <p className="breadcrumb">
        <Link href="/customers">顧客一覧</Link> ＞{" "}
        <Link href={`/customers/${id}`}>{customerName(data.customer)}</Link> ＞ 編集
      </p>
      <h1>顧客情報の編集</h1>
      <CustomerForm initial={data.customer} staff={data.staff} />
    </section>
  );
}
