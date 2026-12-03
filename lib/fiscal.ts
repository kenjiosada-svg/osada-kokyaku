// 決算期（11月はじまり）の計算。第1期＝2022/11〜2023/10

export const FISCAL_START_MONTH = 11;
const FIRST_PERIOD_END_YEAR = 2023;

/** "2026-12-01" → 5（第5期） */
export function periodOf(date: string): number {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const endYear = m >= FISCAL_START_MONTH ? y + 1 : y;
  return endYear - FIRST_PERIOD_END_YEAR + 1;
}

/** 第n期の始まりと終わり（"2026-11-01"〜"2027-10-31"） */
export function periodRange(period: number): { start: string; end: string } {
  const endYear = FIRST_PERIOD_END_YEAR + period - 1;
  return { start: `${endYear - 1}-11-01`, end: `${endYear}-10-31` };
}

/** "第5期（2026/11〜2027/10）" */
export function periodLabel(period: number): string {
  const endYear = FIRST_PERIOD_END_YEAR + period - 1;
  return `第${period}期（${endYear - 1}/11〜${endYear}/10）`;
}

/** 第n期の月の一覧（"2026-11"〜"2027-10"） */
export function periodMonths(period: number): string[] {
  const endYear = FIRST_PERIOD_END_YEAR + period - 1;
  const months: string[] = [];
  for (let i = 0; i < 12; i++) {
    const m = ((FISCAL_START_MONTH - 1 + i) % 12) + 1;
    const y = m >= FISCAL_START_MONTH ? endYear - 1 : endYear;
    months.push(`${y}-${String(m).padStart(2, "0")}`);
  }
  return months;
}

/** "2026-12" → "2026年12月" */
export function monthLabel(month: string): string {
  return `${month.slice(0, 4)}年${Number(month.slice(5, 7))}月`;
}
