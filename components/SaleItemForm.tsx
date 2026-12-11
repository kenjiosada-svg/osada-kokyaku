"use client";

import { useState } from "react";
import ShareEditor, { useShareRows } from "@/components/ShareEditor";
import { getDataStore, newId } from "@/lib/data-store";
import { formatYen, today } from "@/lib/format";
import { parseYen } from "@/lib/helpers";
import { SALE_CATEGORIES, SINGLE_DATE_DEAL_TYPES } from "@/lib/master";
import { contractStageDate, splitAmount } from "@/lib/sales";
import type { Deal, SaleCategory, SaleItem, SaleShare, Staff } from "@/lib/types";

function parseAmount(text: string): number | null {
  const a = parseYen(text);
  return typeof a === "number" && !Number.isNaN(a) ? a : null;
}

/**
 * 売上明細の追加・編集。
 * 追加のときは項目を複数選べ、選んだ項目ごとに金額を入れる（項目ごとに1件の明細として保存）。
 * 按分は合計額で入れ、各項目に同じ割合で分ける。
 */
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
  const singleDate = SINGLE_DATE_DEAL_TYPES.includes(deal.type);
  const shares = useShareRows(
    initial?.shares ?? templateShares ?? [{ staffId: deal.staffId, amount: 0 }],
    Boolean(initial),
  );

  // 選んだ項目と、項目ごとの金額（入力中の文字）
  const [selected, setSelected] = useState<SaleCategory[]>(initial ? [initial.category] : []);
  const [amountTexts, setAmountTexts] = useState<Partial<Record<SaleCategory, string>>>(
    initial ? { [initial.category]: initial.amount.toLocaleString("ja-JP") } : {},
  );
  const [contractDate, setContractDate] = useState(
    initial ? initial.contractDate ?? (singleDate ? initial.paymentDate ?? "" : "") : contractStageDate(deal) ?? "",
  );
  const [paymentDate, setPaymentDate] = useState(initial?.paymentDate ?? "");
  const [memo, setMemo] = useState(initial?.memo ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // 選んだ順ではなく、項目の並び順で扱う
  const chosen = categories.filter((c) => selected.includes(c));
  const amounts = chosen.map((c) => parseAmount(amountTexts[c] ?? ""));
  const allValid = chosen.length > 0 && amounts.every((a) => a !== null && a > 0);
  const total = allValid ? amounts.reduce<number>((s, a) => s + (a as number), 0) : null;

  function toggle(c: SaleCategory, on: boolean) {
    const next = on ? [...selected, c] : selected.filter((x) => x !== c);
    setSelected(next);
    resplitFor(next, amountTexts);
  }

  function changeAmount(c: SaleCategory, text: string) {
    const next = { ...amountTexts, [c]: text };
    setAmountTexts(next);
    resplitFor(selected, next);
  }

  function resplitFor(sel: SaleCategory[], texts: Partial<Record<SaleCategory, string>>) {
    const list = sel.map((c) => parseAmount(texts[c] ?? ""));
    if (list.length > 0 && list.every((a) => a !== null)) {
      shares.resplit(list.reduce<number>((s, a) => s + (a as number), 0));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = [];
    if (chosen.length === 0) errs.push("項目を1つ以上選んでください。");
    chosen.forEach((c, i) => {
      const a = amounts[i];
      if (a === null || a <= 0) errs.push(`「${c}」の金額（税抜）を数字で入れてください。`);
    });
    if (total !== null) errs.push(...shares.validate(total));
    setErrors(errs);
    if (errs.length > 0) return;

    setSaving(true);
    const now = today();
    const totalShares = shares.toShares();
    const dates = singleDate
      ? { contractDate: contractDate || null, paymentDate: contractDate || null }
      : { contractDate: contractDate || null, paymentDate: paymentDate || null };
    const store = getDataStore();
    for (let i = 0; i < chosen.length; i++) {
      const amount = amounts[i] as number;
      // 項目が1つなら按分はそのまま、複数なら合計の按分と同じ割合で分ける
      const itemShares =
        chosen.length === 1
          ? totalShares
          : (() => {
              const parts = splitAmount(amount, totalShares.map((s) => s.amount));
              return totalShares.map((s, j) => ({ staffId: s.staffId, amount: parts[j] }));
            })();
      await store.saveSaleItem({
        id: initial?.id ?? newId("sa"),
        dealId: deal.id,
        category: chosen[i],
        targetMonth: initial?.targetMonth ?? null,
        amount,
        ...dates,
        shares: itemShares,
        memo: memo.trim(),
        createdAt: initial?.createdAt ?? now,
        updatedAt: now,
      });
    }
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

      {initial ? (
        <div className="form-row">
          <label className="field">
            <span>
              項目 <span className="required">必須</span>
            </span>
            <select
              value={chosen[0] ?? initial.category}
              onChange={(e) => {
                const c = e.target.value as SaleCategory;
                const text = amountTexts[chosen[0] ?? initial.category] ?? "";
                setSelected([c]);
                setAmountTexts({ [c]: text });
              }}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <AmountField
            label="金額（税抜）"
            value={amountTexts[chosen[0] ?? initial.category] ?? ""}
            onChange={(t) => changeAmount(chosen[0] ?? initial.category, t)}
          />
        </div>
      ) : (
        <fieldset className="field sale-category-box">
          <legend>
            項目と金額（税抜） <span className="required">必須</span>
            <span className="small muted">　複数選べます</span>
          </legend>
          {categories.map((c) => {
            const on = selected.includes(c);
            return (
              <div key={c} className={`sale-category-row${on ? " on" : ""}`}>
                <label className="checkbox">
                  <input type="checkbox" checked={on} onChange={(e) => toggle(c, e.target.checked)} />
                  {c}
                </label>
                {on && (
                  <span className="sale-category-amount">
                    <input
                      inputMode="numeric"
                      value={amountTexts[c] ?? ""}
                      onChange={(e) => changeAmount(c, e.target.value)}
                      placeholder="例：85,000"
                      aria-label={`${c}の金額`}
                    />
                    <span>円</span>
                  </span>
                )}
              </div>
            );
          })}
          {chosen.length > 1 && (
            <p className="sale-category-total">
              合計 <strong>{total !== null ? formatYen(total) : "—"}</strong>
              <span className="small muted">（項目ごとに1件ずつ明細ができます）</span>
            </p>
          )}
        </fieldset>
      )}

      {singleDate ? (
        <div className="form-row">
          <label className="field">
            <span>契約日（計上日）</span>
            <input type="date" value={contractDate} onChange={(e) => setContractDate(e.target.value)} />
            <span className="small muted">
              {!initial && contractStageDate(deal) ? "案件が「契約」に進んだ日を入れています。" : ""}
              契約ベース・決済ベースのどちらもこの日で数えます
            </span>
          </label>
        </div>
      ) : (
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
      )}

      <ShareEditor
        state={shares}
        amount={total}
        staff={staff}
        label={chosen.length > 1 ? "担当者ごとの按分（合計額で入れる）" : undefined}
      />
      {chosen.length > 1 && (
        <p className="small muted">※按分は合計額で入れてください。各項目には同じ割合で分けて保存します。</p>
      )}

      <label className="field">
        <span>メモ</span>
        <input value={memo} onChange={(e) => setMemo(e.target.value)} />
      </label>

      <div className="form-actions">
        <button type="button" className="button secondary" onClick={onCancel}>
          キャンセル
        </button>
        <button type="submit" className="button" disabled={saving}>
          {initial ? "保存する" : chosen.length > 1 ? `${chosen.length}件を追加する` : "追加する"}
        </button>
      </div>
    </form>
  );
}

function AmountField({ label, value, onChange }: { label: string; value: string; onChange: (t: string) => void }) {
  const a = parseAmount(value);
  return (
    <label className="field">
      <span>
        {label} <span className="required">必須</span>
      </span>
      <input inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} placeholder="例：1,644,000" />
      {a !== null && <span className="small muted">→ {formatYen(a)}</span>}
    </label>
  );
}
