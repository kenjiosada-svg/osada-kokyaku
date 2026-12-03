"use client";

import { useState } from "react";
import { formatYen } from "@/lib/format";
import { parseSignedYen, staffName } from "@/lib/helpers";
import { splitAmount } from "@/lib/sales";
import type { SaleShare, Staff } from "@/lib/types";

export interface ShareRow {
  staffId: string;
  amountText: string;
}

function toText(n: number) {
  return n.toLocaleString("ja-JP");
}

/**
 * 担当者ごとの按分の入力状態。
 * 按分欄を手で直すまでは、金額が変わるたびに start の割合で自動的に割り直す。
 */
export function useShareRows(start: SaleShare[], showAmounts: boolean) {
  const weights = start.map((s) => s.amount);
  const [rows, setRowsRaw] = useState<ShareRow[]>(
    start.map((s) => ({ staffId: s.staffId, amountText: showAmounts ? toText(s.amount) : "" })),
  );
  const [touched, setTouched] = useState(showAmounts);

  const amounts = rows.map((r) => parseSignedYen(r.amountText));
  const sum = amounts.reduce<number>((a, b) => a + (typeof b === "number" && !Number.isNaN(b) ? b : 0), 0);

  function setRows(next: ShareRow[]) {
    setTouched(true);
    setRowsRaw(next);
  }

  /** 金額が変わったときに呼ぶ（手で直していなければ割り直す） */
  function resplit(amount: number | null) {
    if (touched || amount === null) return;
    setRowsRaw((prev) => {
      const parts = splitAmount(amount, weights.length === prev.length ? weights : prev.map(() => 1));
      return prev.map((r, i) => ({ ...r, amountText: toText(parts[i]) }));
    });
  }

  /** 今の割合のまま、金額に合わせて割り直す */
  function resplitKeepRatio(amount: number) {
    const current = amounts.map((a) => (typeof a === "number" && !Number.isNaN(a) ? a : 0));
    const parts = splitAmount(amount, current);
    setRows(rows.map((r, i) => ({ ...r, amountText: toText(parts[i]) })));
  }

  function splitEqually(amount: number) {
    const parts = splitAmount(amount, rows.map(() => 1));
    setRows(rows.map((r, i) => ({ ...r, amountText: toText(parts[i]) })));
  }

  /** 入力のまちがいを返す（なければ空） */
  function validate(amount: number | null): string[] {
    const errs: string[] = [];
    if (rows.length === 0) errs.push("按分の担当者を1人以上入れてください。");
    if (rows.some((r) => !r.staffId)) errs.push("按分の担当者を選んでください。");
    if (new Set(rows.map((r) => r.staffId)).size !== rows.length) errs.push("按分に同じ担当者が2回入っています。");
    if (amounts.some((a) => a === null || Number.isNaN(a))) errs.push("按分の金額を数字で入れてください。");
    else if (amount !== null && sum !== amount) errs.push("按分の合計が金額と合っていません。");
    return errs;
  }

  function toShares(): SaleShare[] {
    return rows.map((r, i) => ({ staffId: r.staffId, amount: amounts[i] as number }));
  }

  return { rows, setRows, sum, resplit, resplitKeepRatio, splitEqually, validate, toShares };
}

export type ShareState = ReturnType<typeof useShareRows>;

/** 担当者ごとの按分の入力欄 */
export default function ShareEditor({
  state,
  amount,
  staff,
  label = "担当者ごとの按分",
}: {
  state: ShareState;
  /** 分ける元の金額（未入力なら null） */
  amount: number | null;
  staff: Staff[];
  label?: string;
}) {
  const { rows, setRows, sum } = state;
  const diff = amount === null ? null : amount - sum;

  function change(i: number, patch: Partial<ShareRow>) {
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  function add() {
    const used = new Set(rows.map((r) => r.staffId));
    const next = staff.find((s) => s.active && !used.has(s.id));
    setRows([...rows, { staffId: next?.id ?? "", amountText: "0" }]);
  }

  return (
    <fieldset className="field share-box">
      <legend>
        {label} <span className="required">必須</span>
      </legend>
      {rows.map((r, i) => (
        <div key={i} className="share-row">
          <select value={r.staffId} onChange={(e) => change(i, { staffId: e.target.value })} aria-label={`${i + 1}人目の担当者`}>
            <option value="">選んでください</option>
            {staff
              .filter((s) => s.active || s.id === r.staffId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
          <input
            inputMode="numeric"
            value={r.amountText}
            onChange={(e) => change(i, { amountText: e.target.value })}
            aria-label={`${staffName(staff, r.staffId)}の金額`}
          />
          <span className="share-yen">円</span>
          <button
            type="button"
            className="link-button small"
            onClick={() => setRows(rows.filter((_, j) => j !== i))}
            disabled={rows.length <= 1}
          >
            外す
          </button>
        </div>
      ))}
      <div className="button-row">
        <button type="button" className="button secondary small" onClick={add}>
          ＋ 担当者を追加
        </button>
        <button
          type="button"
          className="button secondary small"
          onClick={() => amount !== null && state.splitEqually(amount)}
          disabled={amount === null || rows.length < 2}
        >
          均等に分ける
        </button>
        {amount !== null && diff !== 0 && rows.length > 0 && (
          <button type="button" className="button secondary small" onClick={() => state.resplitKeepRatio(amount)}>
            今の割合で金額に合わせる
          </button>
        )}
      </div>
      <p className={diff === 0 ? "small share-ok" : "small text-danger"}>
        按分の合計：{formatYen(sum)}
        {diff === null
          ? ""
          : diff === 0
            ? "（金額と一致しています）"
            : diff > 0
              ? `（あと${formatYen(diff)}）`
              : `（${formatYen(-diff)}多い）`}
      </p>
    </fieldset>
  );
}
