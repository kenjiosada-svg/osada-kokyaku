"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getDataStore, newId } from "@/lib/data-store";
import { today } from "@/lib/format";
import { INQUIRY_TYPES, MEDIA, RANKS } from "@/lib/master";
import type { Customer, CustomerKind, InquiryType, Media, Rank, Staff } from "@/lib/types";

export function emptyCustomer(staffId: string): Customer {
  return {
    id: "",
    kind: "個人",
    name: "",
    companyName: "",
    contactPerson: "",
    address: "",
    phone: "",
    email: "",
    inquiryType: "売却",
    sellerMedia: null,
    buyerMedia: null,
    staffId,
    rank: null,
    memo: "",
    createdAt: "",
    updatedAt: "",
  };
}

export default function CustomerForm({ initial, staff }: { initial: Customer; staff: Staff[] }) {
  const router = useRouter();
  const [c, setC] = useState<Customer>(initial);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const isNew = !initial.id;

  function set<K extends keyof Customer>(key: K, value: Customer[K]) {
    setC((prev) => ({ ...prev, [key]: value }));
  }

  // 使用停止の担当者でも、今選ばれていれば選択肢に残す
  const staffOptions = staff.filter((s) => s.active || s.id === c.staffId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    if (c.kind === "個人" && !c.name.trim()) errs.push("氏名を入れてください。");
    if (c.kind === "法人" && !c.companyName.trim()) errs.push("会社名を入れてください。");
    if (!c.phone.trim() && !c.email.trim()) errs.push("電話番号かメールアドレスのどちらかを入れてください。");
    if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim()))
      errs.push("メールアドレスの形が正しくありません。");
    if (!c.staffId) errs.push("担当者を選んでください。");
    setErrors(errs);
    if (errs.length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSaving(true);
    const now = today();
    const trimmed: Customer = {
      ...c,
      name: c.kind === "個人" ? c.name.trim() : "",
      companyName: c.kind === "法人" ? c.companyName.trim() : "",
      contactPerson: c.kind === "法人" ? c.contactPerson.trim() : "",
      address: c.address.trim(),
      phone: c.phone.trim(),
      email: c.email.trim(),
      id: c.id || newId("cu"),
      createdAt: c.createdAt || now,
      updatedAt: now,
    };
    const saved = await getDataStore().saveCustomer(trimmed);
    router.push(`/customers/${saved.id}`);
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

      <fieldset className="field">
        <legend>
          区分 <span className="required">必須</span>
        </legend>
        <div className="radio-row">
          {(["個人", "法人"] as CustomerKind[]).map((k) => (
            <label key={k} className="radio">
              <input type="radio" name="kind" checked={c.kind === k} onChange={() => set("kind", k)} />
              {k}
            </label>
          ))}
        </div>
      </fieldset>

      {c.kind === "個人" ? (
        <label className="field">
          <span>
            氏名 <span className="required">必須</span>
          </span>
          <input value={c.name} onChange={(e) => set("name", e.target.value)} placeholder="例：山田 太郎" />
        </label>
      ) : (
        <div className="form-row">
          <label className="field">
            <span>
              会社名 <span className="required">必須</span>
            </span>
            <input
              value={c.companyName}
              onChange={(e) => set("companyName", e.target.value)}
              placeholder="例：株式会社サンプル商事"
            />
          </label>
          <label className="field">
            <span>先方の担当者名</span>
            <input value={c.contactPerson} onChange={(e) => set("contactPerson", e.target.value)} />
          </label>
        </div>
      )}

      <label className="field">
        <span>住所</span>
        <input value={c.address} onChange={(e) => set("address", e.target.value)} />
      </label>

      <div className="form-row">
        <label className="field">
          <span>電話番号</span>
          <input type="tel" value={c.phone} onChange={(e) => set("phone", e.target.value)} placeholder="例：090-0000-0000" />
        </label>
        <label className="field">
          <span>メールアドレス</span>
          <input type="email" value={c.email} onChange={(e) => set("email", e.target.value)} />
        </label>
      </div>
      <p className="small muted">※電話番号かメールアドレスのどちらかは必須です。</p>

      <div className="form-row">
        <label className="field">
          <span>
            問合せ種別 <span className="required">必須</span>
          </span>
          <select value={c.inquiryType} onChange={(e) => set("inquiryType", e.target.value as InquiryType)}>
            {INQUIRY_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>
            担当者 <span className="required">必須</span>
          </span>
          <select value={c.staffId} onChange={(e) => set("staffId", e.target.value)}>
            <option value="">選んでください</option>
            {staffOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {c.inquiryType === "買替" && (
        <p className="small muted">※買替の方は、顧客の登録後に「売却」と「購入」の案件を1つずつ作ってください。</p>
      )}

      <div className="form-row">
        <label className="field">
          <span>問合せ媒体（売主側）</span>
          <select
            value={c.sellerMedia ?? ""}
            onChange={(e) => set("sellerMedia", (e.target.value || null) as Media | null)}
          >
            <option value="">なし</option>
            {MEDIA.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>問合せ媒体（買主側）</span>
          <select
            value={c.buyerMedia ?? ""}
            onChange={(e) => set("buyerMedia", (e.target.value || null) as Media | null)}
          >
            <option value="">なし</option>
            {MEDIA.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className="field">
        <legend>顧客ランク</legend>
        <div className="radio-row">
          {([...RANKS, null] as (Rank | null)[]).map((r) => (
            <label key={r ?? "none"} className="radio">
              <input type="radio" name="rank" checked={c.rank === r} onChange={() => set("rank", r)} />
              {r ?? "未設定"}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="field">
        <span>メモ</span>
        <textarea rows={4} value={c.memo} onChange={(e) => set("memo", e.target.value)} />
      </label>

      <div className="form-actions">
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
