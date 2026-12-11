"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import RoomsEditor, { useRooms } from "@/components/RoomsEditor";
import { getDataStore, newId } from "@/lib/data-store";
import { formatYen, today } from "@/lib/format";
import { customerName, parseRate } from "@/lib/helpers";
import type { Customer, Deal, ManagedProperty, ManagedStatus, Staff } from "@/lib/types";

export const MANAGED_LIST_URL = `/deals?type=${encodeURIComponent("管理")}&view=properties`;

export function emptyManagedProperty(staffId: string): ManagedProperty {
  return {
    id: "",
    name: "",
    address: "",
    ownerId: null,
    sourceDealId: null,
    staffId,
    managementFeeRate: null,
    unitCount: null,
    rooms: [],
    startMonth: today().slice(0, 7),
    status: "管理中",
    endMonth: null,
    memo: "",
    createdAt: "",
    updatedAt: "",
  };
}

/** 管理の案件から管理物件を作る（戸数・部屋・賃料・管理手数料を引き継ぐ） */
export function managedPropertyFromDeal(deal: Deal): ManagedProperty {
  return {
    ...emptyManagedProperty(deal.staffId),
    name: deal.title.replace(/\s*管理受託\s*$/, ""),
    address: deal.address,
    ownerId: deal.customerId || null,
    sourceDealId: deal.id,
    managementFeeRate: deal.managementFeeRate ?? null,
    unitCount: deal.unitCount ?? null,
    rooms: structuredClone(deal.rooms ?? []),
  };
}

export default function ManagedPropertyForm({
  initial,
  staff,
  customers,
  sourceDeal,
}: {
  initial: ManagedProperty;
  staff: Staff[];
  customers: Customer[];
  /** もとの管理の案件（あれば） */
  sourceDeal: Deal | null;
}) {
  const router = useRouter();
  const [p, setP] = useState<ManagedProperty>(initial);
  const rooms = useRooms(initial.rooms, initial.unitCount);
  const [feeRateText, setFeeRateText] = useState(initial.managementFeeRate == null ? "" : String(initial.managementFeeRate));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const isNew = !initial.id;
  const feeRate = parseRate(feeRateText);
  const feeBase = rooms.rentTotal + rooms.commonTotal;
  const monthlyFee =
    typeof feeRate === "number" && !Number.isNaN(feeRate) ? Math.floor((feeBase * feeRate) / 100 + 1e-6) : null;
  const staffOptions = staff.filter((s) => s.active || s.id === p.staffId);
  // オーナー候補：管理の顧客を先に並べる
  const owners = [...customers].sort(
    (a, b) => Number(b.inquiryType === "管理") - Number(a.inquiryType === "管理"),
  );

  function set<K extends keyof ManagedProperty>(key: K, value: ManagedProperty[K]) {
    setP((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    if (!p.name.trim()) errs.push("物件名を入れてください。");
    if (!p.staffId) errs.push("担当者を選んでください。");
    if (!p.startMonth) errs.push("管理開始月を入れてください。");
    if (typeof feeRate === "number" && (Number.isNaN(feeRate) || feeRate > 100))
      errs.push("管理手数料は0〜100の数字（％）で入れてください。");
    errs.push(...rooms.errors());
    if (p.status === "管理終了" && !p.endMonth) errs.push("管理終了のときは管理終了月を入れてください。");
    if (p.endMonth && p.startMonth && p.endMonth < p.startMonth) errs.push("管理終了月は管理開始月より後にしてください。");
    setErrors(errs);
    if (errs.length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSaving(true);
    const now = today();
    await getDataStore().saveManagedProperty({
      ...p,
      id: p.id || newId("mp"),
      name: p.name.trim(),
      address: p.address.trim(),
      memo: p.memo.trim(),
      managementFeeRate: feeRate as number | null,
      unitCount: rooms.unitCount as number | null,
      rooms: rooms.toRooms(),
      endMonth: p.status === "管理終了" ? p.endMonth : null,
      createdAt: p.createdAt || now,
      updatedAt: now,
    });
    router.push(MANAGED_LIST_URL);
  }

  async function handleDelete() {
    if (!window.confirm(`管理物件「${p.name}」を削除しますか？`)) return;
    await getDataStore().deleteManagedProperty(p.id);
    router.push(MANAGED_LIST_URL);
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
      {sourceDeal && (
        <p className="source-box small">
          もとの管理の案件：<strong>{sourceDeal.title}</strong>（戸数・部屋・賃料・共益費・管理手数料を引き継いでいます）
        </p>
      )}

      <label className="field">
        <span>
          物件名 <span className="required">必須</span>
        </span>
        <input value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="例：西区○○ハイツ" />
      </label>

      <label className="field">
        <span>所在地</span>
        <input value={p.address} onChange={(e) => set("address", e.target.value)} />
      </label>

      <div className="form-row">
        <label className="field">
          <span>オーナー（貸主）</span>
          <select value={p.ownerId ?? ""} onChange={(e) => set("ownerId", e.target.value || null)}>
            <option value="">選んでいない</option>
            {owners.map((c) => (
              <option key={c.id} value={c.id}>
                {customerName(c)}（{c.inquiryType}）
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>
            担当者 <span className="required">必須</span>
          </span>
          <select value={p.staffId} onChange={(e) => set("staffId", e.target.value)}>
            <option value="">選んでください</option>
            {staffOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <span className="small muted">この物件の月次売上は、この担当者の売上として数えます</span>
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span>管理手数料（賃料＋共益費の○％）</span>
          <div className="unit-input fee-rate">
            <input inputMode="decimal" value={feeRateText} onChange={(e) => setFeeRateText(e.target.value)} placeholder="例：5" />
            <span>％</span>
          </div>
          {typeof feeRate === "number" && Number.isNaN(feeRate) ? (
            <span className="small text-danger">数字で入れてください</span>
          ) : (
            monthlyFee !== null && (
              <span className="small muted">
                管理委託料の目安：月額 {formatYen(monthlyFee)}（年額 {formatYen(monthlyFee * 12)}）
              </span>
            )
          )}
        </label>
        <label className="field">
          <span>
            管理開始月 <span className="required">必須</span>
          </span>
          <input type="month" value={p.startMonth} onChange={(e) => set("startMonth", e.target.value)} />
        </label>
      </div>

      <RoomsEditor state={rooms} />

      <div className="form-row">
        <fieldset className="field">
          <legend>状態</legend>
          <div className="radio-row">
            {(["管理中", "管理終了"] as ManagedStatus[]).map((s) => (
              <label key={s} className="radio">
                <input type="radio" name="status" checked={p.status === s} onChange={() => set("status", s)} />
                {s}
              </label>
            ))}
          </div>
        </fieldset>
        {p.status === "管理終了" && (
          <label className="field">
            <span>
              管理終了月 <span className="required">必須</span>
            </span>
            <input type="month" value={p.endMonth ?? ""} onChange={(e) => set("endMonth", e.target.value || null)} />
          </label>
        )}
      </div>

      <label className="field">
        <span>メモ</span>
        <textarea rows={3} value={p.memo} onChange={(e) => set("memo", e.target.value)} />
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
