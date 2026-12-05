"use client";

import Link from "next/link";
import { useState } from "react";
import { getDataStore } from "@/lib/data-store";
import { formatDate, formatYen, today } from "@/lib/format";
import { normalizeForSearch } from "@/lib/helpers";
import { LISTING_STATUSES, MEDIATION_TYPES } from "@/lib/master";
import type { Listing, ListingStatus, MediationType } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

type SortKey = "mediation" | "name" | "price" | "status" | "date";

/** 状況ごとの色分け用 */
const STATUS_CLASS: Record<ListingStatus, string> = {
  紹介可: "st-ok",
  紹介不可: "st-ng",
  申込あり: "st-apply",
  契約予定: "st-plan",
  契約済: "st-done",
  終了: "st-end",
};

/**
 * 物件の一覧表（1物件1行）。
 * - mode="all"：案件（物件別）。登録した物件をすべて出し、「物件表に追加する」ボタンを付ける
 * - mode="sheet"：物件表。売却を正式に依頼された物件（物件表に追加した物件）だけを出す
 */
export default function ListingTable({ mode }: { mode: "all" | "sheet" }) {
  const isSheet = mode === "sheet";
  const { data: all, reload } = useLoad(() => getDataStore().listListings(), []);
  const [keyword, setKeyword] = useState("");
  const [mediation, setMediation] = useState<MediationType | "">("");
  const [status, setStatus] = useState<ListingStatus | "">("");
  const [showEnded, setShowEnded] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("mediation");
  const [sortAsc, setSortAsc] = useState(true);

  if (!all) return <p className="muted">読み込み中…</p>;
  const data = isSheet ? all.filter((l) => l.onSheet) : all;

  const kw = normalizeForSearch(keyword.trim());
  const filtered = data.filter(
    (l) =>
      (showEnded || status === "終了" || l.status !== "終了") &&
      (!mediation || l.mediationType === mediation) &&
      (!status || l.status === status) &&
      (!kw ||
        normalizeForSearch([l.name, l.address, l.sellerName, l.keyLocation, l.memo].join(" ")).includes(kw)),
  );

  const cmpBase = (a: Listing, b: Listing): number => {
    switch (sortKey) {
      case "mediation":
        return MEDIATION_TYPES.indexOf(a.mediationType) - MEDIATION_TYPES.indexOf(b.mediationType);
      case "status":
        return LISTING_STATUSES.indexOf(a.status) - LISTING_STATUSES.indexOf(b.status);
      case "name":
        return a.name.localeCompare(b.name, "ja");
      case "price":
        return (a.price ?? -1) - (b.price ?? -1);
      case "date":
        return (a.mediationDate ?? "").localeCompare(b.mediationDate ?? "");
    }
  };
  const rows = [...filtered].sort((a, b) => {
    const c = cmpBase(a, b);
    if (c !== 0) return sortAsc ? c : -c;
    // 同じ値の中は、状況順 → 物件名順
    return (
      LISTING_STATUSES.indexOf(a.status) - LISTING_STATUSES.indexOf(b.status) || a.name.localeCompare(b.name, "ja")
    );
  });

  function sortBy(k: SortKey) {
    if (sortKey === k) setSortAsc(!sortAsc);
    else {
      setSortKey(k);
      setSortAsc(true);
    }
  }

  async function setOnSheet(l: Listing, onSheet: boolean) {
    if (!onSheet && !window.confirm(`「${l.name}」を物件表から外しますか？（案件（物件別）には残ります）`)) return;
    await getDataStore().saveListing({ ...l, onSheet, updatedAt: today() });
    reload();
  }

  async function changeStatus(l: Listing, next: ListingStatus) {
    await getDataStore().saveListing({ ...l, status: next, updatedAt: today() });
    reload();
  }

  function SortHead({ k, label, className }: { k: SortKey; label: string; className?: string }) {
    const active = sortKey === k;
    return (
      <th className={className} aria-sort={active ? (sortAsc ? "ascending" : "descending") : "none"}>
        <button type="button" className={active ? "sort-button active" : "sort-button"} onClick={() => sortBy(k)}>
          {label}
          <span className="sort-mark">{active ? (sortAsc ? "▲" : "▼") : "⇅"}</span>
        </button>
      </th>
    );
  }

  return (
    <>
      <div className="page-head">
        <h1>{isSheet ? "物件表" : "案件（物件別）"}</h1>
        {!isSheet && (
          <Link href="/properties/new" className="button">
            ＋ 物件を登録
          </Link>
        )}
      </div>
      <p className="small muted">
        {isSheet
          ? "売却を正式に依頼された物件の一覧です。案件ボード・案件（物件別）の「物件表に追加する」で載せます。"
          : "登録した物件をすべて表示します。「物件表に追加する」を押すと物件表に載ります。"}
      </p>

      <div className="listing-counts" aria-label="状況ごとの件数">
        {LISTING_STATUSES.map((s) => {
          const n = data.filter((l) => l.status === s).length;
          return (
            <button
              key={s}
              type="button"
              className={`listing-count ${STATUS_CLASS[s]}${status === s ? " active" : ""}`}
              aria-pressed={status === s}
              onClick={() => setStatus(status === s ? "" : s)}
            >
              {s}
              <strong>{n}</strong>
            </button>
          );
        })}
      </div>

      <div className="filters">
        <label className="field field-wide">
          <span>キーワード</span>
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="物件名・住所・売主・鍵・備考"
          />
        </label>
        <label className="field">
          <span>媒介種別</span>
          <select value={mediation} onChange={(e) => setMediation(e.target.value as MediationType | "")}>
            <option value="">すべて</option>
            {MEDIATION_TYPES.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>状況</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as ListingStatus | "")}>
            <option value="">すべて</option>
            {LISTING_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={showEnded} onChange={(e) => setShowEnded(e.target.checked)} />
          終了も表示
        </label>
      </div>

      <div className="listing-sortbar">
        <span className="small muted">並び替え</span>
        <div className="segmented" role="group" aria-label="並び替え">
        {(
          [
            ["mediation", "媒介種別"],
            ["status", "状況"],
            ["date", "媒介締結日"],
            ["price", "金額"],
          ] as [SortKey, string][]
        ).map(([k, label]) => (
          <button key={k} type="button" className={sortKey === k ? "active" : ""} aria-pressed={sortKey === k} onClick={() => sortBy(k)}>
            {label}
            {sortKey === k && (sortAsc ? " ▲" : " ▼")}
          </button>
        ))}
        </div>
      </div>

      <p className="small muted">
        {rows.length}件{!showEnded && status !== "終了" && "（終了は非表示）"}
      </p>

      {rows.length === 0 ? (
        <p className="muted">
          {isSheet && data.length === 0
            ? "物件表に載っている物件はまだありません。案件ボードか案件（物件別）の「物件表に追加する」を押してください。"
            : "条件に合う物件はありません。"}
        </p>
      ) : (
        <div className="table-scroll">
          <table className="list-table listing-table">
            <thead>
              <tr>
                <SortHead k="name" label="物件名" />
                <SortHead k="price" label="金額" className="num" />
                <th>住所</th>
                <th>売主氏名</th>
                <th>鍵の所在</th>
                <SortHead k="mediation" label="媒介種別" />
                <SortHead k="status" label="状況" />
                <SortHead k="date" label="媒介締結日" />
                <th>備考</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className={l.status === "終了" || l.status === "契約済" ? "listing-closed" : ""}>
                  <td data-label="物件名" className="cell-title">
                    <Link href={`/properties/${l.id}/edit${isSheet ? "?from=sheet" : ""}`}>{l.name}</Link>
                    {isSheet ? (
                      <button type="button" className="link-button small sheet-remove" onClick={() => setOnSheet(l, false)}>
                        外す
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="sheet-add"
                        disabled={Boolean(l.onSheet)}
                        onClick={() => setOnSheet(l, true)}
                      >
                        {l.onSheet ? "物件表に追加済み" : "物件表に追加する"}
                      </button>
                    )}
                  </td>
                  <td data-label="金額" className="num nowrap">
                    {l.price != null ? formatYen(l.price) : "―"}
                  </td>
                  <td data-label="住所">{l.address || "―"}</td>
                  <td data-label="売主氏名" className="nowrap">
                    {l.sellerName || "―"}
                  </td>
                  <td data-label="鍵の所在">{l.keyLocation || "―"}</td>
                  <td data-label="媒介種別">
                    <span className={`badge med-${l.mediationType}`}>{l.mediationType}</span>
                  </td>
                  <td data-label="状況">
                    <select
                      className={`status-select ${STATUS_CLASS[l.status]}`}
                      value={l.status}
                      aria-label={`${l.name}の状況`}
                      onChange={(e) => changeStatus(l, e.target.value as ListingStatus)}
                    >
                      {LISTING_STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td data-label="媒介締結日" className="nowrap">
                    {l.mediationDate ? formatDate(l.mediationDate) : "―"}
                  </td>
                  <td data-label="備考" className="small listing-memo">
                    {l.memo || "―"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
