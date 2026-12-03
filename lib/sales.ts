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
  costs: number;
  /** 売上総利益 */
  grossProfit: number;
  /** 納める消費税の目安（売却時 − 仕入時） */
  taxDiff: number;
  /** 建物の割合（0〜1。評価額がなければ null） */
  buildingRatio: number | null;
}

/** 自社再販の収支を計算する（未入力の欄は0円として計算） */
export function calcResale(p: ResaleProfit): ResaleResult {
  const n = (v: number | null) => v ?? 0;
  const land = n(p.landValue);
  const building = n(p.buildingValue);
  const saleTax = consumptionTax(n(p.salePrice), land, building);
  const purchaseTax = consumptionTax(n(p.purchasePrice), land, building);
  const saleExTax = n(p.salePrice) - saleTax;
  const purchaseExTax = n(p.purchasePrice) - purchaseTax;
  const costs =
    n(p.renovationCost) +
    n(p.brokerageFeePurchase) +
    n(p.brokerageFeeSale) +
    n(p.registrationCost) +
    n(p.registrationTax) +
    n(p.otherCost);
  return {
    saleTax,
    purchaseTax,
    saleExTax,
    purchaseExTax,
    costs,
    grossProfit: saleExTax - purchaseExTax - costs,
    taxDiff: saleTax - purchaseTax,
    buildingRatio: land + building > 0 ? building / (land + building) : null,
  };
}
