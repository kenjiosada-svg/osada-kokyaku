"use client";

import Link from "next/link";
import ListingForm, { emptyListing } from "@/components/ListingForm";
import { getDataStore } from "@/lib/data-store";
import { useLoad } from "@/lib/use-load";

export default function NewListingPage() {
  const { data: deals } = useLoad(() => getDataStore().listDeals(), []);
  return (
    <section>
      <p className="breadcrumb">
        <Link href="/properties">案件（物件別）</Link> ＞ 新規登録
      </p>
      <h1>物件の登録</h1>
      {!deals ? <p className="muted">読み込み中…</p> : <ListingForm initial={emptyListing()} deals={deals} />}
    </section>
  );
}
