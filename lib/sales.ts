// 売上まわりの計算
import type { Deal, ResaleProfit, SaleShare } from "./types";

/**
 * 金額を割合（weights）で分ける。1円未満の端数は1人目に寄せる。
 * weights が全部0なら均等に分ける。
 */
export function splitAmount(amount: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const total = weights.reduce((a, b) => a + b, 0);
  const w = total > 0 ? weights : weights.map(() => 1);
  const wTotal = total > 0 ? total : weights.length;
  const parts = w.map((x) => Math.floor((amount * x) / wTotal));
  const rest = amount - parts.reduce((a, b) => a + b, 0);
  parts[0] += rest;
  return parts;
}

/** 按分の合計 */
export function sharesTotal(shares: SaleShare[]): number {
  return shares.reduce((a, s) => a + s.amount, 0);
}

/** 案件が「契約」の段階に進んだ日（なければ null）。新しい明細の契約日の初期値に使う */
export function contractStageDate(deal: Deal): string | null {
  const h = [...deal.stageHistory].reverse().find((x) => x.stage === "契約");
  return h?.date ?? null;
}

/**
 * 総額（税込）のうち建物部分にかかる消費税。
 * 建物部分（税込）＝ 総額 × 建物の評価額 ÷（土地の評価額 ＋ 建物の評価額）
 * 消費税 ＝ 建物部分（税込）× 10 ÷ 110（1円未満切り捨て）
 * 大きな金額のかけ算で誤差が出ないよう、整数（BigInt）で計算する。
 */
export function consumptionTax(total: number, landValue: number, buildingValue: number): number {
  const sum = landValue + buildingValue;
  if (total <= 0 || buildingValue <= 0 || sum <= 0) return 0;
  const tax = (BigInt(total) * BigInt(buildingValue) * BigInt(10)) / (BigInt(sum) * BigInt(110));
  return Number(tax);
}

export interface ResaleResult {
  saleTax: number;
  purchaseTax: number;
  /** 売上（売却価格・税抜） */
  saleExTax: number;
  purchaseExTax: number;
  /** 売上総利益の計算で引く費用の合計 */
  costs: number;
  /** 売上総利益 */
  grossProfit: number;
  /** 借入金の利息 */
  interest: number;
  /** 管理費・修繕積立金の負担額 */
  managementCost: number;
  /** 固定資産税の負担額 */
  propertyTax: number;
  /** 売上総利益から引く費用の合計 */
  holdingCosts: number;
  /** 経常利益 */
  ordinaryProfit: number;
  /** 納める消費税の目安（売却時 − 仕入時） */
  taxDiff: number;
  /** 建物の割合（0〜1。評価額がなければ null） */
  buildingRatio: number | null;
}

/** 借入金の利息 ＝ 借入金額 × 年利 × 借入期間 ÷ 12（1円未満切り捨て） */
export function loanInterest(amount: number, ratePercent: number, months: number): number {
  if (amount <= 0 || ratePercent <= 0 || months <= 0) return 0;
  // 小数の誤差で1円ずれないよう、わずかに足してから切り捨てる
  return Math.floor((amount * ratePercent * months) / 1200 + 1e-6);
}

/** 自社再販の収支を計算する（未入力の欄は0として計算） */
export function calcResale(p: ResaleProfit): ResaleResult {
  const n = (v: number | null | undefined) => v ?? 0;
  const land = n(p.landValue);
  const building = n(p.buildingValue);
  const saleTax = consumptionTax(n(p.salePrice), land, building);
  const purchaseTax = consumptionTax(n(p.purchasePrice), land, building);
  const saleExTax = n(p.salePrice) - saleTax;
  const purchaseExTax = n(p.purchasePrice) - purchaseTax;
  const costs =
    n(p.renovationCost) + n(p.brokerageFeePurchase) + n(p.registrationCost) + n(p.acquisitionTax);
  const grossProfit = saleExTax - purchaseExTax - costs;

  const interest = loanInterest(n(p.loanAmount), n(p.interestRate), n(p.loanMonths));
  const managementCost = n(p.managementFeeMonthly) * n(p.managementMonths);
  const propertyTax = Math.floor((n(p.propertyTaxAnnual) * n(p.propertyTaxMonths)) / 12);
  const others = (p.otherCosts ?? []).reduce((a, o) => a + n(o.amount), 0);
  const holdingCosts = interest + managementCost + propertyTax + n(p.brokerageFeeSale) + others;

  return {
    saleTax,
    purchaseTax,
    saleExTax,
    purchaseExTax,
    costs,
    grossProfit,
    interest,
    managementCost,
    propertyTax,
    holdingCosts,
    ordinaryProfit: grossProfit - holdingCosts,
    taxDiff: saleTax - purchaseTax,
    buildingRatio: land + building > 0 ? building / (land + building) : null,
  };
}

/** 以前の形（登録免許税・その他費用が1つ）で保存されたデータを今の形に直す */
export function normalizeResale(raw: ResaleProfit & Record<string, unknown>): ResaleProfit {
  const r = { ...raw } as ResaleProfit & {
    registrationTax?: number | null;
    otherCost?: number | null;
    otherCostMemo?: string;
  };
  if (!Array.isArray(r.otherCosts)) {
    r.otherCosts = [
      { amount: r.otherCost ?? null, memo: r.otherCostMemo ?? "" },
      { amount: null, memo: "" },
      { amount: null, memo: "" },
    ];
  }
  if (r.registrationTax) {
    r.registrationCost = (r.registrationCost ?? 0) + r.registrationTax;
  }
  delete r.registrationTax;
  delete r.otherCost;
  delete r.otherCostMemo;
  for (const k of [
    "acquisitionTax",
    "loanAmount",
    "interestRate",
    "loanMonths",
    "managementFeeMonthly",
    "managementMonths",
    "propertyTaxAnnual",
    "propertyTaxMonths",
  ] as const) {
    if (r[k] === undefined) r[k] = null;
  }
  return r;
}
