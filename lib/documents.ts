// 必要書類の一覧（docs/必要書類.md をデータにしたもの）と、案件ごとの表示判定
import { AUTO_POSITION, DOCUMENT_DEAL_TYPES } from "./master";
import type { Deal, DocumentMaster } from "./types";

export const DOCUMENT_MASTER: DocumentMaster[] = [
  // 売却・購入 共通（契約時）
  { id: "c01", timing: "契約時", name: "取引台帳" },
  { id: "c02", timing: "契約時", name: "売買契約書" },
  { id: "c03", timing: "契約時", name: "覚書", note: "あれば" },
  { id: "c04", timing: "契約時", name: "重要事項説明書" },
  { id: "c05", timing: "契約時", name: "売主媒介契約書", positions: ["元付", "両手"] },
  { id: "c06", timing: "契約時", name: "買主媒介契約書", positions: ["客付", "両手"] },
  { id: "c07", timing: "契約時", name: "手付金領収書", note: "手付金授受があった場合" },
  { id: "c08", timing: "契約時", name: "支払約定書", note: "売主買主が業者の場合" },
  { id: "c09", timing: "契約時", name: "物件状況報告書", note: "作成した場合" },
  { id: "c10", timing: "契約時", name: "設備表", note: "作成した場合" },
  { id: "c11", timing: "契約時", name: "評価証明書" },
  { id: "c12", timing: "契約時", name: "建物登記簿謄本", excludePropertyTypes: ["土地"] },
  { id: "c13", timing: "契約時", name: "土地登記簿謄本" },
  { id: "c14", timing: "契約時", name: "公図" },
  { id: "c15", timing: "契約時", name: "地積測量図" },
  { id: "c16", timing: "契約時", name: "建物平面図（登記）", excludePropertyTypes: ["土地"] },
  { id: "c17", timing: "契約時", name: "用途地域図" },
  { id: "c18", timing: "契約時", name: "道路台帳" },
  { id: "c19", timing: "契約時", name: "上水道、下水道、ガス配管図" },
  { id: "c20", timing: "契約時", name: "建築概要書", excludePropertyTypes: ["土地"] },
  { id: "c21", timing: "契約時", name: "記載事項証明書", excludePropertyTypes: ["土地"] },
  { id: "c22", timing: "契約時", name: "重要事項調査報告書", onlyPropertyTypes: ["区分マンション"] },
  { id: "c23", timing: "契約時", name: "管理規約、使用細則", onlyPropertyTypes: ["区分マンション"] },
  { id: "c24", timing: "契約時", name: "議事録", onlyPropertyTypes: ["区分マンション"] },
  { id: "c25", timing: "契約時", name: "各種ハザードマップ" },
  { id: "c26", timing: "契約時", name: "権利書（写）" },
  { id: "c27", timing: "契約時", name: "売主印鑑証明書", positions: ["元付", "両手", "自社買取"] },
  { id: "c28", timing: "契約時", name: "売主身分証明書" },
  { id: "c29", timing: "契約時", name: "買主身分証明書" },
  { id: "c30", timing: "契約時", name: "住宅ローン返済予定表", positions: ["元付", "両手", "自社買取"] },
  { id: "c31", timing: "契約時", name: "その他", note: "あれば" },
  // 売却・購入 共通（決済時）
  { id: "s01", timing: "決済時", name: "残代金領収書" },
  { id: "s02", timing: "決済時", name: "清算金領収書" },
  { id: "s03", timing: "決済時", name: "取引完了報告書" },
  // KAERO購入（自社買取） 決済時
  { id: "k01", timing: "決済時", name: "リフォーム見積もり", positions: ["自社買取"] },
  { id: "k02", timing: "決済時", name: "登記費用見積もり", positions: ["自社買取"] },
  { id: "k03", timing: "決済時", name: "銀行書類関係", positions: ["自社買取"] },
  // KAERO再販（自社再販） 決済時
  { id: "r01", timing: "決済時", name: "リフォーム請求書", positions: ["自社再販"] },
  { id: "r02", timing: "決済時", name: "登記費用請求書、領収書", positions: ["自社再販"] },
  { id: "r03", timing: "決済時", name: "銀行書類関係", positions: ["自社再販"] },
];

/** この案件で表示する書類だけを返す */
export function documentsForDeal(deal: Deal): DocumentMaster[] {
  if (!DOCUMENT_DEAL_TYPES.includes(deal.type)) return [];
  const position = AUTO_POSITION[deal.type] ?? deal.position;
  return DOCUMENT_MASTER.filter((doc) => {
    if (doc.positions && (!position || !doc.positions.includes(position))) {
      return false;
    }
    if (doc.excludePropertyTypes && deal.propertyType && doc.excludePropertyTypes.includes(deal.propertyType)) {
      return false;
    }
    if (doc.onlyPropertyTypes && (!deal.propertyType || !doc.onlyPropertyTypes.includes(deal.propertyType))) {
      return false;
    }
    return true;
  });
}
