"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import DealForm from "@/components/DealForm";
import { getDataStore } from "@/lib/data-store";
import { formatDate } from "@/lib/format";
import { staffName } from "@/lib/helpers";
import { DOCUMENT_DEAL_TYPES } from "@/lib/master";
import { useLoad } from "@/lib/use-load";

export default function EditDealPage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [deal, staff, customers, deals] = await Promise.all([
      store.getDeal(id),
      store.listStaff(),
      store.listCustomers(),
      store.listDeals(),
    ]);
    return { deal, staff, customers, deals };
  }, [id]);

  if (!data) return <p className="muted">読み込み中…</p>;
  const { deal } = data;
  if (!deal) {
    return (
      <section>
        <h1>案件が見つかりません</h1>
        <Link href="/deals">案件ボードへ戻る</Link>
      </section>
    );
  }
  return (
    <section>
      <p className="breadcrumb">
        <Link href={`/deals?type=${encodeURIComponent(deal.type)}`}>案件ボード</Link> ＞ {deal.title}
      </p>
      <div className="page-head">
        <h1>案件の編集</h1>
        <div className="button-row">
          {deal.type !== "管理" && (
            <Link href={`/deals/${deal.id}/sales`} className="button secondary">
              {deal.type === "再販" || deal.type === "仕入" ? "収支計算" : "売上"}
            </Link>
          )}
          {DOCUMENT_DEAL_TYPES.includes(deal.type) && (
            <Link href={`/deals/${deal.id}/documents`} className="button secondary">
              必要書類チェック
            </Link>
          )}
        </div>
      </div>
      <DealForm initial={deal} staff={data.staff} customers={data.customers} deals={data.deals} />
      <div className="card" style={{ marginTop: 16 }}>
        <h2>段階の変更記録</h2>
        <ul className="timeline">
          {[...deal.stageHistory].reverse().map((h, i) => (
            <li key={i}>
              <span className="small muted">{formatDate(h.date)}　{staffName(data.staff, h.staffId)}</span>　{h.stage}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
