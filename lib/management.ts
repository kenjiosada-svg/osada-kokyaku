// 管理の案件の見込み（年額）の計算
import type { Room } from "./types";

/** 新規募集のときに決まる割合の選択肢（％） */
export const LEASING_RATES = [80, 85, 90] as const;
export type LeasingRate = (typeof LEASING_RATES)[number];

/** 更新料：2年に1度、賃料1か月分 → 1年あたり総賃料の50％ */
export const RENEWAL_RATE = 50;

export interface ManagementPlan {
  rentTotal: number;
  commonTotal: number;
  /** 管理手数料の計算のもとにする月額（賃料、または賃料＋共益費） */
  feeBase: number;
  /** 年間の管理手数料 */
  annualFee: number;
  /** 新規募集時の手数料（賃料1か月分 × 割合）。割合ごと */
  leasing: Record<LeasingRate, number>;
  /** 選んだ新規募集時の手数料（選んでいなければ0） */
  leasingSelected: number;
  /** 更新料（1年あたり） */
  renewal: number;
  /** 売上見込み額（年額）＝ 管理手数料 ＋ 新規募集時の手数料 ＋ 更新料 */
  total: number;
}

export function calcManagementPlan(
  rooms: Room[],
  feeRate: number | null,
  includeCommon: boolean,
  leasingRate: LeasingRate | null,
): ManagementPlan {
  const rentTotal = rooms.reduce((a, r) => a + (r.rent ?? 0), 0);
  const commonTotal = rooms.reduce((a, r) => a + (r.commonFee ?? 0), 0);
  const feeBase = rentTotal + (includeCommon ? commonTotal : 0);
  // 小数の％（例：5.5％）でも誤差で1円ずれないよう、わずかに足してから切り捨てる
  const annualFee = feeRate ? Math.floor((feeBase * feeRate * 12) / 100 + 1e-6) : 0;
  const leasing = Object.fromEntries(
    LEASING_RATES.map((r) => [r, Math.floor((rentTotal * r) / 100)]),
  ) as Record<LeasingRate, number>;
  const leasingSelected = leasingRate ? leasing[leasingRate] : 0;
  const renewal = Math.floor((rentTotal * RENEWAL_RATE) / 100);
  return {
    rentTotal,
    commonTotal,
    feeBase,
    annualFee,
    leasing,
    leasingSelected,
    renewal,
    total: annualFee + leasingSelected + renewal,
  };
}
