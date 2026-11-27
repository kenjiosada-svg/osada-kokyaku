"use client";

import ComingSoon from "@/components/ComingSoon";
import { getDataStore } from "@/lib/data-store";

async function loadSummary() {
  const customers = await getDataStore().listCustomers();
  return `現在の顧客データ：${customers.length}件`;
}

export default function CustomersPage() {
  return <ComingSoon title="顧客一覧" step="順番2" loadSummary={loadSummary} />;
}
