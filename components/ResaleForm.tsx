"use client";

import { useEffect, useState } from "react";
import ShareEditor, { useShareRows } from "@/components/ShareEditor";
import { getDataStore } from "@/lib/data-store";
import { formatYen, today } from "@/lib/format";
import { normalizeForSearch, parseYen } from "@/lib/helpers";
import { calcResale, contractStageDate } from "@/lib/sales";
import type { Deal, OtherCost, ResaleProfit, Staff } from "@/lib/types";

/** 円や月数（整数）で入れる欄 */
type IntKey =
  | "salePrice"
  | "purchasePrice"
  | "landValue"
  | "buildingValue"
  | "renovationCost"
  | "brokerageFeePurchase"
  | "registrationCost"
  | "acquisitionTax"
  | "loanAmount"
  | "loanMonths"
  | "managementFeeMonthly"
  | "managementMonths"
  | "propertyTaxAnnual"
  | "propertyTaxMonths"
  | "brokerageFeeSale";

const LABELS: Record<IntKey, string> = {
  salePrice: "売却価格（総額・税込）",
  purchasePrice: "仕入価格（総額・税込）",
  landValue: "土地の評価額",
  buildingValue: "建物の評価額",
  renovationCost: "リフォーム費用（税抜）",
  brokerageFeePurchase: "仲介手数料・仕入時（税抜）",
  registrationCost: "登記費用（登録免許税を含む）",
  acquisitionTax: "不動産取得税",
  loanAmount: "借入金額",
  loanMonths: "借入期間（月）",
  managementFeeMonthly: "管理費・修繕積立金（月額）",
  managementMonths: "負担月数（管理費）",
  propertyTaxAnnual: "固定資産税・都市計画税（年税額）",
  propertyTaxMonths: "負担月数（固定資産税）",
  brokerageFeeSale: "仲介手数料・再販時（税抜）",
};
const INT_KEYS = Object.keys(LABELS) as IntKey[];
const MONTH_KEYS: IntKey[] = ["loanMonths", "managementMonths", "propertyTaxMonths"];

const EMPTY_OTHERS: OtherCost[] = [
  { amount: null, memo: "" },
  { amount: null, memo: "" },
  { amount: null, memo: "" },
];

function emptyProfit(deal: Deal, source: Deal | null): ResaleProfit {
  return {
    dealId: deal.id,
    salePrice: deal.type === "仕入" ? null : deal.amount,
    // もとになった仕入の案件があれば、仕入価格・評価額を引き継ぐ
    purchasePrice: source?.amount ?? null,
    landValue: source?.landValue ?? null,
    buildingValue: source?.buildingValue ?? null,
    renovationCost: null,
    brokerageFeePurchase: null,
    registrationCost: null,
    acquisitionTax: null,
    loanAmount: null,
    interestRate: null,
    loanMonths: null,
    managementFeeMonthly: null,
    managementMonths: null,
    propertyTaxAnnual: null,
    propertyTaxMonths: null,
    brokerageFeeSale: null,
    otherCosts: EMPTY_OTHERS,
    contractDate: contractStageDate(deal),
    paymentDate: null,
    shares: [{ staffId: deal.staffId, amount: 0 }],
    createdAt: "",
    updatedAt: "",
  };
}

const toText = (n: number | null) => (n === null ? "" : n.toLocaleString("ja-JP"));

/** 年利の入力（"2.5"、"２．５％" など）を数にする。空なら null、数でなければ NaN */
function parseRate(text: string): number | null {
  const t = normalizeForSearch(text).replace(/[%％]/g, "").replace(/．/g, ".");
  if (t === "") return null;
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  return Number(t);
}

const valid = (v: number | null) => (typeof v === "number" && !Number.isNaN(v) ? v : null);

export default function ResaleForm({
  deal,
  staff,
  initial,
  source = null,
  planning = false,
  onSaved,
}: {
  deal: Deal;
  staff: Staff[];
  initial: ResaleProfit | null;
  /** もとになった仕入の案件 */
  source?: Deal | null;
  /** 仕入の案件での見込み計算（計上日を出さない） */
  planning?: boolean;
  onSaved: () => void;
}) {
  const start = initial ?? emptyProfit(deal, source);
  const [texts, setTexts] = useState<Record<IntKey, string>>(() => {
    const t = {} as Record<IntKey, string>;
    for (const k of INT_KEYS) t[k] = MONTH_KEYS.includes(k) ? (start[k] === null ? "" : String(start[k])) : toText(start[k]);
    return t;
  });
  const [rateText, setRateText] = useState(start.interestRate === null ? "" : String(start.interestRate));
  const [others, setOthers] = useState(
    (start.otherCosts.length ? start.otherCosts : EMPTY_OTHERS).map((o) => ({
      amountText: toText(o.amount),
      memo: o.memo,
    })),
  );
  const [contractDate, setContractDate] = useState(start.contractDate ?? "");
  const [paymentDate, setPaymentDate] = useState(start.paymentDate ?? "");
  const shares = useShareRows(start.shares, Boolean(initial));
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("");

  // 入力中の値で収支を計算する
  const values = {} as Record<IntKey, number | null>;
  const invalid: string[] = [];
  for (const k of INT_KEYS) {
    const v = parseYen(texts[k]);
    if (typeof v === "number" && Number.isNaN(v)) invalid.push(LABELS[k]);
    values[k] = valid(v);
  }
  const rate = parseRate(rateText);
  if (typeof rate === "number" && Number.isNaN(rate)) invalid.push("年利（%）");
  const otherValues = others.map((o, i) => {
    const v = parseYen(o.amountText);
    if (typeof v === "number" && Number.isNaN(v)) invalid.push(`その他費用${"①②③"[i]}`);
    return { amount: valid(v), memo: o.memo.trim() };
  });
  const draft: ResaleProfit = {
    ...start,
    ...values,
    interestRate: valid(rate),
    otherCosts: otherValues,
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

  function set(k: IntKey, v: string) {
    setMessage("");
    setTexts((prev) => {
      const next = { ...prev, [k]: v };
      // 借入期間を変えたら、負担月数も（まだ手で変えていなければ）同じ月数にする
      if (k === "loanMonths") {
        for (const m of ["managementMonths", "propertyTaxMonths"] as IntKey[]) {
          if (prev[m] === "" || prev[m] === prev.loanMonths) next[m] = v;
        }
      }
      return next;
    });
  }

  /** 仕入の案件から仕入価格・評価額を取り込む */
  function importFromSource() {
    if (!source) return;
    setMessage("");
    setTexts((prev) => ({
      ...prev,
      purchasePrice: toText(source.amount),
      landValue: toText(source.landValue ?? null),
      buildingValue: toText(source.buildingValue ?? null),
    }));
  }

  function setOther(i: number, patch: Partial<{ amountText: string; memo: string }>) {
    setMessage("");
    setOthers((prev) => prev.map((o, j) => (j === i ? { ...o, ...patch } : o)));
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
    if (errs.length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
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

  function field(k: IntKey, hint?: string) {
    const v = parseYen(texts[k]);
    const isMonth = MONTH_KEYS.includes(k);
    return (
      <label key={k} className="field">
        <span>{LABELS[k]}</span>
        <div className="unit-input">
          <input inputMode="numeric" value={texts[k]} onChange={(e) => set(k, e.target.value)} placeholder="0" />
          <span>{isMonth ? "か月" : "円"}</span>
        </div>
        {typeof v === "number" && Number.isNaN(v) ? (
          <span className="small text-danger">数字で入れてください</span>
        ) : (
          hint && <span className="small muted">{hint}</span>
        )}
      </label>
    );
  }

  const noTaxBasis = values.landValue === null || values.buildingValue === null;
  const pct = (v: number) => (r.saleExTax > 0 ? `${((v / r.saleExTax) * 100).toFixed(1)}%` : "―");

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
            {source ? (
              <div className="source-box small">
                {planning ? "この仕入の案件" : "もとになった仕入の案件"}：<strong>{source.title}</strong>（仕入価格 {formatYen(source.amount)}）
                <button type="button" className="button secondary small" onClick={importFromSource}>
                  仕入価格・評価額を取り込む
                </button>
              </div>
            ) : (
              <p className="small muted">
                案件の編集画面で「もとになった仕入の案件」を選ぶと、仕入価格・評価額を取り込めます。
              </p>
            )}
            <div className="form-row">
              {field("salePrice", planning ? "再販で売れる見込みの価格" : "買主様に売った価格")}
              {field("purchasePrice", "仕入れた価格")}
            </div>
            <h2>評価額（消費税の計算に使います）</h2>
            <div className="form-row">
              {field("landValue")}
              {field("buildingValue")}
            </div>
            <p className="small muted">
              固定資産税評価額を入れてください。建物の割合
              {r.buildingRatio !== null ? `：${(r.buildingRatio * 100).toFixed(1)}%` : "：―"}
              （消費税は建物部分にだけかかります）
            </p>
          </div>

          <div className="card form">
            <h2>売上総利益の計算に使う費用</h2>
            <div className="form-row cost-grid">
              {field("renovationCost")}
              {field("brokerageFeePurchase")}
              {field("registrationCost", "司法書士報酬と登録免許税の合計")}
              {field("acquisitionTax")}
            </div>
          </div>

          <div className="card form">
            <h2>売上総利益から引く費用</h2>

            <div className="sub-block">
              <h3>借入金の利息（短期借入）</h3>
              <div className="form-row cost-grid">
                {field("loanAmount")}
                <label className="field">
                  <span>年利（%）</span>
                  <div className="unit-input">
                    <input
                      inputMode="decimal"
                      value={rateText}
                      onChange={(e) => {
                        setRateText(e.target.value);
                        setMessage("");
                      }}
                      placeholder="例：2.5"
                    />
                    <span>%</span>
                  </div>
                  {typeof rate === "number" && Number.isNaN(rate) && (
                    <span className="small text-danger">数字で入れてください</span>
                  )}
                </label>
                {field("loanMonths")}
              </div>
              <p className="calc-line">
                利息 ＝ 借入金額 × 年利 × 借入期間 ÷ 12 ＝ <strong>{formatYen(r.interest)}</strong>
              </p>
            </div>

            <div className="sub-block">
              <h3>管理費・修繕積立金</h3>
              <div className="form-row cost-grid">
                {field("managementFeeMonthly")}
                {field("managementMonths", "最初は借入期間と同じ月数が入ります")}
              </div>
              <p className="calc-line">
                負担額 ＝ 月額 × 負担月数 ＝ <strong>{formatYen(r.managementCost)}</strong>
              </p>
            </div>

            <div className="sub-block">
              <h3>固定資産税・都市計画税</h3>
              <div className="form-row cost-grid">
                {field("propertyTaxAnnual")}
                {field("propertyTaxMonths", "最初は借入期間と同じ月数が入ります")}
              </div>
              <p className="calc-line">
                負担額 ＝ 年税額 × 負担月数 ÷ 12 ＝ <strong>{formatYen(r.propertyTax)}</strong>
              </p>
            </div>

            <div className="sub-block">
              <h3>仲介手数料（再販時）</h3>
              <div className="form-row cost-grid">{field("brokerageFeeSale", "他社に支払った分。なければ0")}</div>
            </div>

            <div className="sub-block">
              <h3>その他費用</h3>
              {others.map((o, i) => {
                const v = parseYen(o.amountText);
                return (
                  <div key={i} className="form-row other-row">
                    <label className="field">
                      <span>その他費用{"①②③"[i]}</span>
                      <div className="unit-input">
                        <input
                          inputMode="numeric"
                          value={o.amountText}
                          onChange={(e) => setOther(i, { amountText: e.target.value })}
                          placeholder="0"
                        />
                        <span>円</span>
                      </div>
                      {typeof v === "number" && Number.isNaN(v) && (
                        <span className="small text-danger">数字で入れてください</span>
                      )}
                    </label>
                    <label className="field">
                      <span>備考{"①②③"[i]}</span>
                      <input
                        value={o.memo}
                        onChange={(e) => setOther(i, { memo: e.target.value })}
                        placeholder="例：販売図面・広告費"
                      />
                    </label>
                  </div>
                );
              })}
            </div>
          </div>

          {!planning && (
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
          )}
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
                <th>仕入価格（税抜）</th>
                <td>− {formatYen(r.purchaseExTax)}</td>
              </tr>
              <tr className="sub">
                <th>仕入価格（税込）／うち消費税</th>
                <td>
                  {formatYen(values.purchasePrice ?? 0)}／{formatYen(r.purchaseTax)}
                </td>
              </tr>
              <tr>
                <th>リフォーム費用</th>
                <td>− {formatYen(values.renovationCost ?? 0)}</td>
              </tr>
              <tr>
                <th>仲介手数料（仕入時）</th>
                <td>− {formatYen(values.brokerageFeePurchase ?? 0)}</td>
              </tr>
              <tr>
                <th>登記費用</th>
                <td>− {formatYen(values.registrationCost ?? 0)}</td>
              </tr>
              <tr>
                <th>不動産取得税</th>
                <td>− {formatYen(values.acquisitionTax ?? 0)}</td>
              </tr>
              <tr className={r.grossProfit < 0 ? "total negative" : "total"}>
                <th>売上総利益</th>
                <td>{formatYen(r.grossProfit)}</td>
              </tr>
              <tr className="sub">
                <th>売上総利益率</th>
                <td>{pct(r.grossProfit)}</td>
              </tr>
              <tr>
                <th>借入金の利息</th>
                <td>− {formatYen(r.interest)}</td>
              </tr>
              <tr>
                <th>管理費・修繕積立金</th>
                <td>− {formatYen(r.managementCost)}</td>
              </tr>
              <tr>
                <th>固定資産税・都市計画税</th>
                <td>− {formatYen(r.propertyTax)}</td>
              </tr>
              <tr>
                <th>仲介手数料（再販時）</th>
                <td>− {formatYen(values.brokerageFeeSale ?? 0)}</td>
              </tr>
              {otherValues.map((o, i) => (
                <tr key={i}>
                  <th>
                    その他費用{"①②③"[i]}
                    {o.memo && <span className="small muted">（{o.memo}）</span>}
                  </th>
                  <td>− {formatYen(o.amount ?? 0)}</td>
                </tr>
              ))}
              <tr className={r.ordinaryProfit < 0 ? "total negative" : "total"}>
                <th>経常利益</th>
                <td>{formatYen(r.ordinaryProfit)}</td>
              </tr>
              <tr className="sub">
                <th>経常利益率</th>
                <td>{pct(r.ordinaryProfit)}</td>
              </tr>
              <tr className="sub">
                <th>納める消費税の目安（売却時 − 仕入時）</th>
                <td>{formatYen(r.taxDiff)}</td>
              </tr>
            </tbody>
          </table>

          <ShareEditor state={shares} amount={r.grossProfit} staff={staff} label="売上総利益の按分" />
          <p className="small muted">※経常利益で集計するときも、この按分の割合で分けます。</p>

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
