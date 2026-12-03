// 売上まわりの計算
import type { Deal, SaleShare } from "./types";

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
