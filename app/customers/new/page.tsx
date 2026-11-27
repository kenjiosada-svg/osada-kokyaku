"use client";

import Link from "next/link";
import CustomerForm, { emptyCustomer } from "@/components/CustomerForm";
import { getDataStore } from "@/lib/data-store";
import { useLoad } from "@/lib/use-load";

export default function NewCustomerPage() {
  const { data: staff } = useLoad(() => getDataStore().listStaff(), []);
  return (
    <section>
      <p className="breadcrumb">
        <Link href="/customers">顧客一覧</Link> ＞ 新規登録
      </p>
      <h1>顧客の新規登録</h1>
      {!staff ? (
        <p className="muted">読み込み中…</p>
      ) : (
        <CustomerForm initial={emptyCustomer(staff.find((s) => s.active)?.id ?? "")} staff={staff} />
      )}
    </section>
  );
}
