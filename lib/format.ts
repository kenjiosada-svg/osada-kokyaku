// 画面に表示するときの書式

/** 35800000 → "35,800,000円"（null は "―"） */
export function formatYen(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "―";
  return `${amount.toLocaleString("ja-JP")}円`;
}

/** "2026-12-01" → "2026/12/01"（空は "―"） */
export function formatDate(date: string | null | undefined): string {
  if (!date) return "―";
  const [y, m, d] = date.slice(0, 10).split("-");
  if (!y || !m || !d) return date;
  return `${y}/${m}/${d}`;
}

/** 今日の日付を "2026-12-01" の形で返す（日本時間） */
export function today(): string {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

/** 月を「2026/12」の形で表示する（"2026-12" → "2026/12"） */
export function formatMonth(month: string | null | undefined): string {
  if (!month) return "―";
  return month.replace("-", "/");
}
