"use client";

import { useState } from "react";
import ShareEditor, { useShareRows } from "@/components/ShareEditor";
import { getDataStore, newId } from "@/lib/data-store";
import { formatYen, today } from "@/lib/format";
import { parseYen } from "@/lib/helpers";
import { SALE_CATEGORIES } from "@/lib/master";
import { contractStageDate } from "@/lib/sales";
import type { Deal, SaleCategory, SaleItem, SaleShare, Staff } from "@/lib/types";

export default function SaleItemForm({
  deal,
  staff,
  initial,
  templateShares,
  onSaved,
  onCancel,
}: {
  deal: Deal;
  staff: Staff[];
  /** 編集のときは明細、新規のときは null */
  initial: SaleItem | null;
  /** 新規のとき、按分の割合の元にする直前の明細の按分 */
  templateShares: SaleShare[] | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  // 今は選べない項目（以前に入れた紹介料など）の明細を直すときは、その項目も残す
  const base = SALE_CATEGORIES[deal.type];
  const categories =
    initial && !base.includes(initial.category) ? [...base, initial.category] : base;
  const shares = useShareRows(
    initial?.shares ?? templateShares ?? [{ staffId: deal.staffId, amount: 0 }],
    Boolean(initial),
  );

  const [category, setCategory] = useState<SaleCategory>(initial?.category ?? categories[0]);
  const [amountText, setAmountText] = useState(initial ? initial.amount.toLocaleString("ja-JP") : "");
  const [contractDate, setContractDate] = useState(
    initial ? initial.contractDate ?? "" : contractStageDate(deal) ?? "",
  );
  const [paymentDate, setPaymentDate] = useState(initial?.paymentDate ?? "");
  const [memo, setMemo] = useState(initial?.memo ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const parsed = parseYen(amountText);
  const amount = typeof parsed === "number" && !Number.isNaN(parsed) ? parsed : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    if (amount === null || amount <= 0) errs.push("金額（税抜）を数字で入れてください。");
    errs.push(...shares.validate(amount));
    setErrors(errs);
    if (errs.length > 0) return;

    setSaving(true);
    const now = today();
    await getDataStore().saveSaleItem({
      id: initial?.id ?? newId("sa"),
      dealId: deal.id,
      category,
      targetMonth: initial?.targetMonth ?? null,
      amount: amount as number,
      contractDate: contractDate || null,
      paymentDate: paymentDate || null,
      shares: shares.toShares(),
      memo: memo.trim(),
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
    });
    onSaved();
  }

  return (
    <form className="card form sale-form" onSubmit={handleSubmit} noValidate>
      <h2>{initial ? "売上明細の編集" : "売上明細の追加"}</h2>
      {errors.length > 0 && (
        <div className="error-box">
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}

      <div className="form-row">
        <label className="field">
          <span>
            項目 <span className="required">必須</span>
          </span>
          <select value={category} onChange={(e) => setCategory(e.target.value as SaleCategory)}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>
            金額（税抜） <span className="required">必須</span>
          </span>
          <input
            inputMode="numeric"
            value={amountText}
            onChange={(e) => {
              setAmountText(e.target.value);
              const a = parseYen(e.target.value);
              shares.resplit(typeof a === "number" && !Number.isNaN(a) ? a : null);
            }}
            placeholder="例：1,644,000"
          />
          {amount !== null && <span className="small muted">→ {formatYen(amount)}</span>}
        </label>
      </div>
      {deal.type === "管理" && !initial && (
        <p className="small muted">※毎月の管理料は、順番10で作る「毎月の管理料」から入力します。</p>
      )}

      <div className="form-row">
        <label className="field">
          <span>契約日（契約ベースの計上日）</span>
          <input type="date" value={contractDate} onChange={(e) => setContractDate(e.target.value)} />
          {!initial && contractStageDate(deal) && (
            <span className="small muted">案件が「契約」に進んだ日を入れています</span>
          )}
        </label>
        <label className="field">
          <span>入金日（決済ベースの計上日）</span>
          <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          <span className="small muted">まだ入金がなければ空欄のまま</span>
        </label>
      </div>

      <ShareEditor state={shares} amount={amount} staff={staff} />

      <label className="field">
        <span>メモ</span>
        <input value={memo} onChange={(e) => setMemo(e.target.value)} />
      </label>

      <div className="form-actions">
        <button type="button" className="button secondary" onClick={onCancel}>
          キャンセル
        </button>
        <button type="submit" className="button" disabled={saving}>
          {initial ? "保存する" : "追加する"}
        </button>
      </div>
    </form>
  );
}
