"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getDataStore, newId } from "@/lib/data-store";
import { today } from "@/lib/format";
import { parseYen } from "@/lib/helpers";
import { LISTING_STATUSES, MEDIATION_TYPES } from "@/lib/master";
import type { Deal, Listing, ListingStatus, MediationType } from "@/lib/types";

export function emptyListing(): Listing {
  return {
    id: "",
    name: "",
    price: null,
    address: "",
    sellerName: "",
    keyLocation: "",
    mediationType: "未",
    status: "紹介不可",
    mediationDate: null,
    memo: "",
    dealId: null,
    onSheet: false,
    createdAt: "",
    updatedAt: "",
  };
}

export default function ListingForm({ initial, deals }: { initial: Listing; deals: Deal[] }) {
  const router = useRouter();
  const [l, setL] = useState<Listing>(initial);
  const [priceText, setPriceText] = useState(initial.price != null ? initial.price.toLocaleString("ja-JP") : "");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const isNew = !initial.id;

  function set<K extends keyof Listing>(key: K, value: Listing[K]) {
    setL((prev) => ({ ...prev, [key]: value }));
  }

  // 紐づけ候補：売却・仕入・再販の案件（進行中＋今つながっている案件）
  const dealOptions = deals.filter(
    (d) => (["売却", "仕入", "再販"].includes(d.type) && d.status === "進行中") || d.id === l.dealId,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    const price = parseYen(priceText);
    if (!l.name.trim()) errs.push("物件名を入れてください。");
    if (price !== null && Number.isNaN(price)) errs.push("金額は数字で入れてください（例：45,000,000）。");
    setErrors(errs);
    if (errs.length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSaving(true);
    const now = today();
    await getDataStore().saveListing({
      ...l,
      id: l.id || newId("ls"),
      name: l.name.trim(),
      price,
      address: l.address.trim(),
      sellerName: l.sellerName.trim(),
      keyLocation: l.keyLocation.trim(),
      memo: l.memo.trim(),
      createdAt: l.createdAt || now,
      updatedAt: now,
    });
    router.push(backTo());
  }

  /** 物件表から開いたときは物件表へ戻る */
  function backTo() {
    return new URLSearchParams(window.location.search).get("from") === "sheet" ? "/property-sheet" : "/properties";
  }

  async function handleDelete() {
    if (!window.confirm(`「${l.name}」を案件（物件別）から削除しますか？`)) return;
    await getDataStore().deleteListing(l.id);
    router.push(backTo());
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      {errors.length > 0 && (
        <div className="error-box">
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}

      <label className="field">
        <span>
          物件名 <span className="required">必須</span>
        </span>
        <input value={l.name} onChange={(e) => set("name", e.target.value)} placeholder="例：中原区○○町 戸建" />
      </label>

      <div className="form-row">
        <label className="field">
          <span>金額（円）</span>
          <input
            inputMode="numeric"
            value={priceText}
            onChange={(e) => setPriceText(e.target.value)}
            onBlur={() => {
              const n = parseYen(priceText);
              if (n !== null && !Number.isNaN(n)) setPriceText(n.toLocaleString("ja-JP"));
            }}
            placeholder="例：45,000,000"
          />
        </label>
        <label className="field">
          <span>媒介締結日</span>
          <input
            type="date"
            value={l.mediationDate ?? ""}
            onChange={(e) => set("mediationDate", e.target.value || null)}
          />
        </label>
      </div>

      <label className="field">
        <span>住所</span>
        <input value={l.address} onChange={(e) => set("address", e.target.value)} placeholder="例：川崎市中原区○○町1-2-3" />
      </label>

      <div className="form-row">
        <label className="field">
          <span>売主氏名</span>
          <input value={l.sellerName} onChange={(e) => set("sellerName", e.target.value)} placeholder="例：山田 太郎" />
        </label>
        <label className="field">
          <span>鍵の所在</span>
          <input
            value={l.keyLocation}
            onChange={(e) => set("keyLocation", e.target.value)}
            placeholder="例：当社保管（金庫1番）"
          />
        </label>
      </div>

      <fieldset className="field">
        <legend>媒介種別</legend>
        <div className="radio-row">
          {MEDIATION_TYPES.map((m) => (
            <label key={m} className="radio">
              <input
                type="radio"
                name="mediationType"
                checked={l.mediationType === m}
                onChange={() => set("mediationType", m as MediationType)}
              />
              {m}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>状況</legend>
        <div className="radio-row">
          {LISTING_STATUSES.map((s) => (
            <label key={s} className="radio">
              <input
                type="radio"
                name="status"
                checked={l.status === s}
                onChange={() => set("status", s as ListingStatus)}
              />
              {s}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="field">
        <span>備考</span>
        <textarea rows={3} value={l.memo} onChange={(e) => set("memo", e.target.value)} />
      </label>

      <label className="checkbox">
        <input type="checkbox" checked={Boolean(l.onSheet)} onChange={(e) => set("onSheet", e.target.checked)} />
        物件表に載せる（売却を正式に依頼された物件）
      </label>

      <label className="field">
        <span>
          関連する案件 <span className="small muted">（任意）</span>
        </span>
        <select value={l.dealId ?? ""} onChange={(e) => set("dealId", e.target.value || null)}>
          <option value="">なし</option>
          {dealOptions.map((d) => (
            <option key={d.id} value={d.id}>
              【{d.type}】{d.title}
            </option>
          ))}
        </select>
      </label>

      <div className="form-actions">
        {!isNew && (
          <button type="button" className="link-button text-danger" onClick={handleDelete}>
            削除する
          </button>
        )}
        <button type="button" className="button secondary" onClick={() => router.back()}>
          キャンセル
        </button>
        <button type="submit" className="button" disabled={saving}>
          {isNew ? "登録する" : "保存する"}
        </button>
      </div>
    </form>
  );
}
