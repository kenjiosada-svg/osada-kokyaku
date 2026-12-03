"use client";

import { useEffect, useState } from "react";
import ShareEditor, { useShareRows } from "@/components/ShareEditor";
import { getDataStore } from "@/lib/data-store";
import { formatYen, today } from "@/lib/format";
import { parseYen } from "@/lib/helpers";
import { calcResale, contractStageDate } from "@/lib/sales";
import type { Deal, ResaleProfit, Staff } from "@/lib/types";

type NumKey =
  | "salePrice"
  | "purchasePrice"
  | "landValue"
  | "buildingValue"
  | "renovationCost"
  | "brokerageFeePurchase"
  | "brokerageFeeSale"
  | "registrationCost"
  | "registrationTax"
  | "otherCost";

const PRICE_FIELDS: [NumKey, string, string][] = [
  ["salePrice", "売却価格（総額・税込）", "買主様に売った価格"],
  ["purchasePrice", "仕入価格（総額・税込）", "仕入れた価格"],
];
const VALUE_FIELDS: [NumKey, string][] = [
  ["landValue", "土地の評価額"],
  ["buildingValue", "建物の評価額"],
];
const COST_FIELDS: [NumKey, string][] = [
  ["renovationCost", "リフォーム費用（税抜）"],
  ["brokerageFeePurchase", "仲介手数料・仕入時（税抜）"],
  ["brokerageFeeSale", "仲介手数料・売却時（税抜）"],
  ["registrationCost", "登記費用（税抜）"],
  ["registrationTax", "登録免許税（非課税）"],
  ["otherCost", "その他費用（税抜）"],
];

function emptyProfit(deal: Deal): ResaleProfit {
  return {
    dealId: deal.id,
    salePrice: deal.amount,
    purchasePrice: null,
    landValue: null,
    buildingValue: null,
    renovationCost: null,
    brokerageFeePurchase: null,
    brokerageFeeSale: null,
    registrationCost: null,
    registrationTax: null,
    otherCost: null,
    otherCostMemo: "",
    contractDate: contractStageDate(deal),
    paymentDate: null,
    shares: [{ staffId: deal.staffId, amount: 0 }],
    createdAt: "",
    updatedAt: "",
  };
}

const toText = (n: number | null) => (n === null ? "" : n.toLocaleString("ja-JP"));

export default function ResaleForm({
  deal,
  staff,
  initial,
  onSaved,
}: {
  deal: Deal;
  staff: Staff[];
  initial: ResaleProfit | null;
  onSaved: () => void;
}) {
  const start = initial ?? emptyProfit(deal);
  const [texts, setTexts] = useState<Record<NumKey, string>>(() => {
    const t = {} as Record<NumKey, string>;
    for (const [k] of [...PRICE_FIELDS, ...VALUE_FIELDS, ...COST_FIELDS]) t[k] = toText(start[k]);
    return t;
  });
  const [otherCostMemo, setOtherCostMemo] = useState(start.otherCostMemo);
  const [contractDate, setContractDate] = useState(start.contractDate ?? "");
  const [paymentDate, setPaymentDate] = useState(start.paymentDate ?? "");
  const shares = useShareRows(start.shares, Boolean(initial));
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("");

  // 入力中の値で収支を計算する
  const values = {} as Record<NumKey, number | null>;
  const invalid: string[] = [];
  for (const [k, label] of [...PRICE_FIELDS, ...VALUE_FIELDS, ...COST_FIELDS]) {
    const v = parseYen(texts[k]);
    if (typeof v === "number" && Number.isNaN(v)) invalid.push(label);
    values[k] = typeof v === "number" && !Number.isNaN(v) ? v : null;
  }
  const draft: ResaleProfit = {
    ...start,
    ...values,
    otherCostMemo: otherCostMemo.trim(),
    contractDate: contractDate || null,
    paymentDate: paymentDate || null,
  };
  const r = calcResale(draft);

  // 担当者が1人だけなら、按分は売上総利益と同じ額に自動でそろえる
  const singleShare = shares.rows.length === 1;
  useEffect(() => {
    if (singleShare && shares.sum !== r.grossProfit) shares.resplitKeepRatio(r.grossProfit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.grossProfit, singleShare]);

  function set(k: NumKey, v: string) {
    setTexts((prev) => ({ ...prev, [k]: v }));
    setMessage("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: string[] = invalid.map((l) => `${l}は数字で入れてください。`);
    if (values.salePrice === null) errs.push("売却価格を入れてください。");
    if (values.purchasePrice === null) errs.push("仕入価格を入れてください。");
    if (values.buildingValue !== null && values.landValue === null)
      errs.push("土地の評価額も入れてください（建物との割合で消費税を計算します）。");
    errs.push(...shares.validate(r.grossProfit));
    setErrors(errs);
    if (errs.length > 0) return;
    const now = today();
    await getDataStore().saveResaleProfit({
      ...draft,
      shares: shares.toShares(),
      createdAt: start.createdAt || now,
      updatedAt: now,
    });
    setMessage("保存しました。");
    onSaved();
  }

  function numField([k, label, hint]: [NumKey, string, string?]) {
    const v = parseYen(texts[k]);
    return (
      <label key={k} className="field">
        <span>{label}</span>
        <input inputMode="numeric" value={texts[k]} onChange={(e) => set(k, e.target.value)} placeholder="0" />
        {typeof v === "number" && Number.isNaN(v) ? (
          <span className="small text-danger">数字で入れてください</span>
        ) : (
          hint && <span className="small muted">{hint}</span>
        )}
      </label>
    );
  }

  const noTaxBasis = values.landValue === null || values.buildingValue === null;

  return (
    <form className="resale" onSubmit={handleSubmit} noValidate>
      {errors.length > 0 && (
        <div className="error-box">
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}

      <div className="resale-grid">
        <div className="stack">
          <div className="card form">
            <h2>価格</h2>
            <div className="form-row">{PRICE_FIELDS.map(numField)}</div>
            <h2>評価額（消費税の計算に使います）</h2>
            <div className="form-row">{VALUE_FIELDS.map((f) => numField(f))}</div>
            <p className="small muted">
              固定資産税評価額を入れてください。建物の割合
              {r.buildingRatio !== null ? `：${(r.buildingRatio * 100).toFixed(1)}%` : "：―"}
              （消費税は建物部分にだけかかります）
            </p>
          </div>

          <div className="card form">
            <h2>費用</h2>
            <div className="form-row cost-grid">{COST_FIELDS.map((f) => numField(f))}</div>
            <label className="field">
              <span>その他費用の内訳メモ</span>
              <input
                value={otherCostMemo}
                onChange={(e) => setOtherCostMemo(e.target.value)}
                placeholder="例：不動産取得税、固定資産税の精算金"
              />
            </label>
          </div>

          <div className="card form">
            <h2>計上日</h2>
            <div className="form-row">
              <label className="field">
                <span>契約日（契約ベースの計上日）</span>
                <input type="date" value={contractDate} onChange={(e) => setContractDate(e.target.value)} />
              </label>
              <label className="field">
                <span>入金日（決済ベースの計上日）</span>
                <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
                <span className="small muted">残代金の入金日。まだなら空欄のまま</span>
              </label>
            </div>
          </div>
        </div>

        <div className="card resale-result">
          <h2>収支</h2>
          {noTaxBasis && (
            <p className="small text-danger">評価額が未入力のため、消費税は0円で計算しています。</p>
          )}
          <table className="calc-table">
            <tbody>
              <tr>
                <th>売却価格（税込）</th>
                <td>{formatYen(values.salePrice ?? 0)}</td>
              </tr>
              <tr className="sub">
                <th>うち売却時の消費税</th>
                <td>{formatYen(r.saleTax)}</td>
              </tr>
              <tr className="strong">
                <th>売上（税抜）</th>
                <td>{formatYen(r.saleExTax)}</td>
              </tr>
              <tr>
                <th>仕入価格（税込）</th>
                <td>{formatYen(values.purchasePrice ?? 0)}</td>
              </tr>
              <tr className="sub">
                <th>うち仕入時の消費税</th>
                <td>{formatYen(r.purchaseTax)}</td>
              </tr>
              <tr>
                <th>仕入価格（税抜）</th>
                <td>− {formatYen(r.purchaseExTax)}</td>
              </tr>
              <tr>
                <th>費用の合計</th>
                <td>− {formatYen(r.costs)}</td>
              </tr>
              <tr className={r.grossProfit < 0 ? "total negative" : "total"}>
                <th>売上総利益</th>
                <td>{formatYen(r.grossProfit)}</td>
              </tr>
              <tr className="sub">
                <th>利益率（売上に対して）</th>
                <td>{r.saleExTax > 0 ? `${((r.grossProfit / r.saleExTax) * 100).toFixed(1)}%` : "―"}</td>
              </tr>
              <tr className="sub">
                <th>納める消費税の目安（売却時 − 仕入時）</th>
                <td>{formatYen(r.taxDiff)}</td>
              </tr>
            </tbody>
          </table>

          <ShareEditor state={shares} amount={r.grossProfit} staff={staff} label="売上総利益の按分" />

          {message && <p className="share-ok">{message}</p>}
          <div className="form-actions">
            <button type="submit" className="button">
              保存する
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
