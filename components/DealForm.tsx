"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getDataStore, newId } from "@/lib/data-store";
import { formatYen, today } from "@/lib/format";
import { customerName, parseYen } from "@/lib/helpers";
import {
  DEAL_STATUSES,
  DEAL_TYPES,
  DOCUMENT_DEAL_TYPES,
  POSITIONS_BY_DEAL_TYPE,
  PROPERTY_TYPES,
  STAGES,
} from "@/lib/master";
import type { Customer, Deal, DealStatus, DealType, Position, PropertyType, Staff } from "@/lib/types";

export function emptyDeal(customerId: string, staffId: string, type: DealType = "売却"): Deal {
  return {
    id: "",
    customerId,
    type,
    title: "",
    address: "",
    amount: null,
    stage: STAGES[type][0],
    status: "進行中",
    staffId,
    propertyType: null,
    position: null,
    stageHistory: [],
    createdAt: "",
    updatedAt: "",
  };
}

export default function DealForm({
  initial,
  staff,
  customers,
}: {
  initial: Deal;
  staff: Staff[];
  customers: Customer[];
}) {
  const router = useRouter();
  const [d, setD] = useState<Deal>(initial);
  const [amountText, setAmountText] = useState(initial.amount === null ? "" : String(initial.amount));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const isNew = !initial.id;
  const needsDocs = DOCUMENT_DEAL_TYPES.includes(d.type);
  const positionOptions = POSITIONS_BY_DEAL_TYPE[d.type] ?? [];
  const staffOptions = staff.filter((s) => s.active || s.id === d.staffId);
  const amount = parseYen(amountText);

  function set<K extends keyof Deal>(key: K, value: Deal[K]) {
    setD((prev) => ({ ...prev, [key]: value }));
  }

  function changeType(type: DealType) {
    setD((prev) => ({
      ...prev,
      type,
      stage: STAGES[type].includes(prev.stage) ? prev.stage : STAGES[type][0],
      position: prev.position && POSITIONS_BY_DEAL_TYPE[type]?.includes(prev.position) ? prev.position : null,
      propertyType: DOCUMENT_DEAL_TYPES.includes(type) ? prev.propertyType : null,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    if (!d.customerId) errs.push("顧客を選んでください。");
    if (!d.title.trim()) errs.push("案件名を入れてください。");
    if (Number.isNaN(amount)) errs.push("金額は数字で入れてください（例：35800000 または 35,800,000）。");
    if (!d.staffId) errs.push("担当者を選んでください。");
    if (needsDocs && !d.propertyType) errs.push("物件種別を選んでください（必要書類の判定に使います）。");
    if (needsDocs && !d.position) errs.push("当社の立場を選んでください（必要書類の判定に使います）。");
    setErrors(errs);
    if (errs.length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSaving(true);
    const now = today();
    const stageChanged = isNew || d.stage !== initial.stage;
    const saved = await getDataStore().saveDeal({
      ...d,
      id: d.id || newId("dl"),
      title: d.title.trim(),
      address: d.address.trim(),
      amount: amount as number | null,
      propertyType: needsDocs ? d.propertyType : null,
      position: needsDocs ? d.position : null,
      stageHistory: stageChanged
        ? [...d.stageHistory, { stage: d.stage, date: now, staffId: d.staffId }]
        : d.stageHistory,
      createdAt: d.createdAt || now,
      updatedAt: now,
    });
    router.push(isNew ? `/deals?type=${encodeURIComponent(saved.type)}` : `/customers/${saved.customerId}`);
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
          顧客 <span className="required">必須</span>
        </span>
        <select value={d.customerId} onChange={(e) => set("customerId", e.target.value)}>
          <option value="">選んでください</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {customerName(c)}（{c.inquiryType}）
            </option>
          ))}
        </select>
      </label>

      <div className="form-row">
        <label className="field">
          <span>
            種別 <span className="required">必須</span>
          </span>
          <select value={d.type} onChange={(e) => changeType(e.target.value as DealType)}>
            {DEAL_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>
            担当者 <span className="required">必須</span>
          </span>
          <select value={d.staffId} onChange={(e) => set("staffId", e.target.value)}>
            <option value="">選んでください</option>
            {staffOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span>
          案件名 <span className="required">必須</span>
        </span>
        <input value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="例：中原区○○ マンション売却" />
      </label>

      <div className="form-row">
        <label className="field">
          <span>物件所在地</span>
          <input value={d.address} onChange={(e) => set("address", e.target.value)} />
        </label>
        <label className="field">
          <span>金額（円）</span>
          <input
            inputMode="numeric"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            placeholder="査定額・価格・賃料など"
          />
          {amountText && !Number.isNaN(amount) && <span className="small muted">→ {formatYen(amount)}</span>}
        </label>
      </div>

      {needsDocs && (
        <div className="form-row">
          <label className="field">
            <span>
              物件種別 <span className="required">必須</span>
            </span>
            <select
              value={d.propertyType ?? ""}
              onChange={(e) => set("propertyType", (e.target.value || null) as PropertyType | null)}
            >
              <option value="">選んでください</option>
              {PROPERTY_TYPES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>
              当社の立場 <span className="required">必須</span>
            </span>
            <select
              value={d.position ?? ""}
              onChange={(e) => set("position", (e.target.value || null) as Position | null)}
            >
              <option value="">選んでください</option>
              {positionOptions.map((p) => (
                <option key={p} value={p}>
                  {p === "自社買取" ? "自社買取（KAERO購入）" : p === "自社再販" ? "自社再販（KAERO売却）" : p}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <div className="form-row">
        <label className="field">
          <span>段階</span>
          <select value={d.stage} onChange={(e) => set("stage", e.target.value)}>
            {STAGES[d.type].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>状態</span>
          <select value={d.status} onChange={(e) => set("status", e.target.value as DealStatus)}>
            {DEAL_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>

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
