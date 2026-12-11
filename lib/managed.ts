// 管理物件の月次売上
import type { ManagedMonthly, ManagedProperty, ReferralMonthly } from "./types";

export type ManagedItemKey = "managementFee" | "renewalFeeLandlord" | "renewalFeeTenant" | "keyFee" | "brokerageFee";

/** 月ごとに入力する項目（この順で表に並べる） */
export const MANAGED_ITEMS: { key: ManagedItemKey; label: string; category: string }[] = [
  { key: "managementFee", label: "管理手数料", category: "管理手数料" },
  { key: "renewalFeeLandlord", label: "更新事務手数料（貸主から）", category: "更新事務手数料（貸主から）" },
  { key: "renewalFeeTenant", label: "更新事務手数料（借主から）", category: "更新事務手数料（借主から）" },
  { key: "keyFee", label: "鍵交換費用", category: "鍵交換費用" },
  { key: "brokerageFee", label: "仲介手数料", category: "仲介手数料（オーナーから）" },
];

/** その月に管理している物件か（管理開始月〜管理終了月） */
export function managedInMonth(p: ManagedProperty, month: string): boolean {
  return p.startMonth <= month && (!p.endMonth || month <= p.endMonth);
}

/** 管理手数料の目安（月額）＝（賃料＋共益費）×○％ */
export function expectedMonthlyFee(p: ManagedProperty): number | null {
  if (p.managementFeeRate == null) return null;
  const base = p.rooms.reduce((a, r) => a + (r.rent ?? 0) + (r.commonFee ?? 0), 0);
  return Math.floor((base * p.managementFeeRate) / 100 + 1e-6);
}

/** 以前の形（更新事務手数料が1つ）で保存された月次売上を今の形に直す（以前の金額は「借主から」へ） */
export function normalizeManagedMonthly(m: ManagedMonthly & { renewalFee?: number | null }): ManagedMonthly {
  if (m.renewalFeeLandlord !== undefined || m.renewalFeeTenant !== undefined) return m;
  const { renewalFee, ...rest } = m;
  return { ...rest, renewalFeeLandlord: null, renewalFeeTenant: renewalFee ?? null };
}

export function monthlyTotal(m: ManagedMonthly | undefined): number {
  if (!m) return 0;
  return MANAGED_ITEMS.reduce((a, it) => a + (m[it.key] ?? 0), 0);
}

/** 管理手数料が未入力の月（管理開始月〜指定の月まで） */
export function missingFeeMonths(p: ManagedProperty, monthly: ManagedMonthly[], months: string[], upTo: string): string[] {
  return months.filter(
    (m) =>
      m <= upTo &&
      managedInMonth(p, m) &&
      monthly.find((x) => x.propertyId === p.id && x.month === m)?.managementFee == null,
  );
}

export type ReferralItemKey = "nsRescue" | "contentsInsurance" | "guarantee";

/** 紹介料（月別）の項目（この順で表に並べる。category は売上一覧での項目名） */
export const REFERRAL_ITEMS: { key: ReferralItemKey; label: string }[] = [
  { key: "nsRescue", label: "NSレスキュー紹介料" },
  { key: "contentsInsurance", label: "家財保険紹介料" },
  { key: "guarantee", label: "保証会社紹介料" },
];

export function referralTotal(r: ReferralMonthly | undefined): number {
  if (!r) return 0;
  return REFERRAL_ITEMS.reduce((a, it) => a + (r[it.key] ?? 0), 0);
}
