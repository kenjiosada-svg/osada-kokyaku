"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import ListingForm from "@/components/ListingForm";
import { getDataStore } from "@/lib/data-store";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/use-load";

export default function EditListingPage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [listing, deals] = await Promise.all([store.getListing(id), store.listDeals()]);
    return { listing, deals };
  }, [id]);

  if (!data) return <p className="muted">読み込み中…</p>;
  const { listing } = data;
  if (!listing) {
    return (
      <section>
        <h1>物件が見つかりません</h1>
        <Link href="/properties">物件ボードへ戻る</Link>
      </section>
    );
  }
  const deal = data.deals.find((d) => d.id === listing.dealId);
  return (
    <section>
      <p className="breadcrumb">
        <Link href="/properties">物件ボード</Link> ＞ {listing.name}
      </p>
      <div className="page-head">
        <h1>物件の編集</h1>
        {deal && (
          <Link href={`/deals/${deal.id}/edit`} className="button secondary">
            関連案件を開く
          </Link>
        )}
      </div>
      <p className="small muted">
        登録日 {formatDate(listing.createdAt)} ／ 更新日 {formatDate(listing.updatedAt)}
      </p>
      <ListingForm initial={listing} deals={data.deals} />
    </section>
  );
}
