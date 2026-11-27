"use client";

import ComingSoon from "@/components/ComingSoon";
import { getDataStore } from "@/lib/data-store";

async function loadSummary() {
  const deals = await getDataStore().listDeals();
  const active = deals.filter((d) => d.status === "進行中").length;
  return `現在の案件データ：${deals.length}件（うち進行中 ${active}件）`;
}

export default function DealsPage() {
  return <ComingSoon title="案件ボード" step="順番6" loadSummary={loadSummary} />;
}
