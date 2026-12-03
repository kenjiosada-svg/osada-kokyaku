"use client";

import { useState } from "react";
import { getDataStore, newId } from "@/lib/data-store";
import { formatYen, today } from "@/lib/format";
import { parseYen, staffName } from "@/lib/helpers";
import { SALE_CATEGORIES } from "@/lib/master";
import { contractStageDate, splitAmount } from "@/lib/sales";
import type { Deal, SaleCategory, SaleItem, SaleShare, Staff } from "@/lib/types";

interface Row {
  staffId: string;
  amountText: string;
}

function toText(n: number) {
  return n.toLocaleString("ja-JP");
}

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
  // 管理料は「毎月の管理料」（順番10）で入力するので、ここでは選ばせない（編集時を除く）
  const categories = SALE_CATEGORIES[deal.type].filter(
    (c) => c !== "管理料（月額）" || initial?.category === "管理料（月額）",
  );
  const startShares: SaleShare[] =
    initial?.shares ?? templateShares ?? [{ staffId: deal.staffId, amount: 0 }];
  const weights = startShares.map((s) => s.amount);

  const [category, setCategory] = useState<SaleCategory>(initial?.category ?? categories[0]);
  const [amountText, setAmountText] = useState(initial ? toText(initial.amount) : "");
  const [contractDate, setContractDate] = useState(
    initial ? initial.contractDate ?? "" : contractStageDate(deal) ?? "",
  );
  const [paymentDate, setPaymentDate] = useState(initial?.paymentDate ?? "");
  const [memo, setMemo] = useState(initial?.memo ?? "");
  const [rows, setRows] = useState<Row[]>(
    startShares.map((s) => ({ staffId: s.staffId, amountText: initial ? toText(s.amount) : "" })),
  );
  // 按分欄を手で直したら、金額を変えても自動で割り直さない
  const [touched, setTouched] = useState(Boolean(initial));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const amount = parseYen(amountText);
  const validAmount = typeof amount === "number" && !Number.isNaN(amount) ? amount : null;
  const rowAmounts = rows.map((r) => parseYen(r.amountText));
  const rowsSum = rowAmounts.reduce<number>(
    (a, b) => a + (typeof b === "number" && !Number.isNaN(b) ? b : 0),
    0,
  );
  const diff = validAmount === null ? null : validAmount - rowsSum;
  const staffOptions = (current: string) => staff.filter((s) => s.active || s.id === current);

  function changeAmount(text: string) {
    setAmountText(text);
    const a = parseYen(text);
    if (!touched && typeof a === "number" && !Number.isNaN(a)) {
      const parts = splitAmount(a, weights.length === rows.length ? weights : rows.map(() => 1));
      setRows((prev) => prev.map((r, i) => ({ ...r, amountText: toText(parts[i]) })));
    }
  }

  function changeRow(i: number, patch: Partial<Row>) {
    setTouched(true);
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setTouched(true);
    const used = new Set(rows.map((r) => r.staffId));
    const next = staff.find((s) => s.active && !used.has(s.id));
    setRows((prev) => [...prev, { staffId: next?.id ?? "", amountText: "0" }]);
  }

  function removeRow(i: number) {
    setTouched(true);
    setRows((prev) => prev.filter((_, j) => j !== i));
  }

  function splitEqually() {
    if (validAmount === null) return;
    setTouched(true);
    const parts = splitAmount(validAmount, rows.map(() => 1));
    setRows((prev) => prev.map((r, i) => ({ ...r, amountText: toText(parts[i]) })));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    if (validAmount === null || validAmount <= 0) errs.push("金額（税抜）を数字で入れてください。");
    if (rows.length === 0) errs.push("按分の担当者を1人以上入れてください。");
    if (rows.some((r) => !r.staffId)) errs.push("按分の担当者を選んでください。");
    if (new Set(rows.map((r) => r.staffId)).size !== rows.length) errs.push("按分に同じ担当者が2回入っています。");
    if (rowAmounts.some((a) => a === null || Number.isNaN(a))) errs.push("按分の金額を数字で入れてください。");
    if (validAmount !== null && diff !== 0) errs.push("按分の合計が金額と合っていません。");
    setErrors(errs);
    if (errs.length > 0) return;

    setSaving(true);
    const now = today();
    await getDataStore().saveSaleItem({
      id: initial?.id ?? newId("sa"),
      dealId: deal.id,
      category,
      targetMonth: initial?.targetMonth ?? null,
      amount: validAmount as number,
      contractDate: contractDate || null,
      paymentDate: paymentDate || null,
      shares: rows.map((r, i) => ({ staffId: r.staffId, amount: rowAmounts[i] as number })),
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
            onChange={(e) => changeAmount(e.target.value)}
            placeholder="例：1,644,000"
          />
          {validAmount !== null && <span className="small muted">→ {formatYen(validAmount)}</span>}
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

      <fieldset className="field share-box">
        <legend>
          担当者ごとの按分 <span className="required">必須</span>
        </legend>
        {rows.map((r, i) => (
          <div key={i} className="share-row">
            <select
              value={r.staffId}
              onChange={(e) => changeRow(i, { staffId: e.target.value })}
              aria-label={`${i + 1}人目の担当者`}
            >
              <option value="">選んでください</option>
              {staffOptions(r.staffId).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              inputMode="numeric"
              value={r.amountText}
              onChange={(e) => changeRow(i, { amountText: e.target.value })}
              aria-label={`${staffName(staff, r.staffId)}の金額`}
            />
            <span className="share-yen">円</span>
            <button
              type="button"
              className="link-button small"
              onClick={() => removeRow(i)}
              disabled={rows.length <= 1}
            >
              外す
            </button>
          </div>
        ))}
        <div className="button-row">
          <button type="button" className="button secondary small" onClick={addRow}>
            ＋ 担当者を追加
          </button>
          <button
            type="button"
            className="button secondary small"
            onClick={splitEqually}
            disabled={validAmount === null || rows.length < 2}
          >
            均等に分ける
          </button>
        </div>
        <p className={diff === 0 ? "small share-ok" : "small text-danger"}>
          按分の合計：{formatYen(rowsSum)}
          {diff === null
            ? ""
            : diff === 0
              ? "（金額と一致しています）"
              : diff > 0
                ? `（あと${formatYen(diff)}）`
                : `（${formatYen(-diff)}多い）`}
        </p>
      </fieldset>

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
