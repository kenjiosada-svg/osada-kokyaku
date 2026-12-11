// 画面で共通して使う小さな関数
import { documentsForDeal } from "./documents";
import type { Customer, Deal, DealDocument, Staff } from "./types";

/** 一覧などに出す顧客名（法人は会社名） */
export function customerName(c: Customer | null | undefined): string {
  if (!c) return "（不明な顧客）";
  if (c.kind === "法人") return c.companyName || "（会社名未入力）";
  return c.name || "（氏名未入力）";
}

/** 案件の顧客名（再販で買主が決まる前は「買主未定」） */
export function dealCustomerName(deal: Deal, c: Customer | null | undefined): string {
  if (!deal.customerId) return deal.type === "再販" ? "買主未定" : "（顧客未設定）";
  return customerName(c);
}

/** 担当者IDから名前を引く */
export function staffName(staff: Staff[], id: string | null | undefined): string {
  if (!id) return "―";
  return staff.find((s) => s.id === id)?.name ?? "（不明）";
}

/** 検索用に文字をそろえる（空白・ハイフンを除き、全角英数を半角に） */
export function normalizeForSearch(text: string): string {
  return text
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[\s　\-ー－‐]/g, "")
    .toLowerCase();
}

/** 入力された金額の文字（カンマ・全角を含む）を円の整数にする。空なら null、数字でなければ NaN */
export function parseYen(text: string): number | null {
  const t = normalizeForSearch(text).replace(/[,，円]/g, "");
  if (t === "") return null;
  if (!/^\d+$/.test(t)) return NaN;
  return Number(t);
}

/** マイナスも受け付ける版（先頭の「-」「－」「▲」「△」をマイナスとみなす） */
export function parseSignedYen(text: string): number | null {
  const t = text.trim();
  const negative = /^[-－−▲△]/.test(t);
  const v = parseYen(negative ? t.slice(1) : t);
  if (v === null || Number.isNaN(v)) return v;
  return negative ? -v : v;
}

export interface DocumentProgress {
  /** 表示対象（対象外を除く）の書類数 */
  total: number;
  done: number;
  remaining: number;
}

/** 案件の書類のそろい具合 */
export function documentProgress(deal: Deal, checks: DealDocument[]): DocumentProgress {
  const docs = documentsForDeal(deal);
  let total = 0;
  let done = 0;
  for (const doc of docs) {
    const c = checks.find((x) => x.dealId === deal.id && x.documentId === doc.id);
    if (c?.notApplicable) continue;
    total++;
    if (c?.done) done++;
  }
  return { total, done, remaining: total - done };
}

/** ％の入力（小数可）。空は null、数字でなければ NaN */
export function parseRate(text: string): number | null {
  const t = normalizeForSearch(text).replace(/[%％]/g, "").trim();
  if (t === "") return null;
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  return Number(t);
}
