// 選択肢や段階など、画面で使う決まった一覧
import type {
  DealStatus,
  DealType,
  InquiryType,
  ListingStatus,
  Media,
  MediationType,
  Position,
  PropertyType,
  Rank,
  SaleCategory,
} from "./types";

export const INQUIRY_TYPES: InquiryType[] = [
  "売却",
  "購入",
  "買替",
  "賃貸",
  "管理",
  "コンサル",
  "リフォーム",
  "その他",
];

export const DEAL_TYPES: DealType[] = [
  "売却",
  "購入",
  "仕入",
  "再販",
  "賃貸",
  "管理",
  "コンサル",
  "リフォーム",
  "その他",
];

export const MEDIA: Media[] = [
  "HOME4U",
  "SUUMO",
  "athome",
  "紹介",
  "交流会",
  "既取",
  "業者",
  "友人",
  "現地販売会",
];

export const RANKS: Rank[] = ["A", "B", "C"];

export const PROPERTY_TYPES: PropertyType[] = [
  "土地",
  "戸建",
  "区分マンション",
  "一棟・その他",
];

export const POSITIONS: Position[] = ["元付", "客付", "両手", "自社買取", "自社再販"];

/** 売却・購入で選べる当社の立場 */
export const POSITIONS_BY_DEAL_TYPE: Partial<Record<DealType, Position[]>> = {
  売却: ["元付", "両手"],
  購入: ["客付", "両手"],
};

/** 仕入・再販は当社の立場が自動で決まる */
export const AUTO_POSITION: Partial<Record<DealType, Position>> = {
  仕入: "自社買取",
  再販: "自社再販",
};

/** 物件種別を入れる種別 */
export const PROPERTY_DEAL_TYPES: DealType[] = ["売却", "購入", "仕入", "再販"];

export const SALES_STATUSES = ["販売前", "販売中"] as const;
export const RENOVATION_STATUSES = ["リフォーム前", "リフォーム中", "リフォーム後"] as const;

export const DEAL_STATUSES: DealStatus[] = ["進行中", "完了", "中止"];

/** 種別ごとの段階 */
export const STAGES: Record<DealType, string[]> = {
  売却: ["問合せ", "査定", "媒介", "契約", "決済"],
  購入: ["問合せ", "資料送付", "案内", "銀行審査", "申込", "契約", "決済"],
  仕入: ["情報取得", "検討・査定", "買付", "契約", "決済"],
  再販: ["販売", "申込", "契約", "決済"],
  賃貸: ["問合せ", "資料送付", "案内", "申込", "契約", "鍵引渡"],
  管理: ["問合せ", "打合せ", "契約"],
  コンサル: ["問合せ", "対応中", "完了"],
  リフォーム: ["問合せ", "対応中", "完了"],
  その他: ["問合せ", "対応中", "完了"],
};

/** 必要書類チェックを使う種別 */
export const DOCUMENT_DEAL_TYPES: DealType[] = ["売却", "購入", "仕入", "再販"];

/**
 * 必要書類の残りを案件ボードなどに出すか。
 * 査定などの段階では不要なので、「契約」の段階以降（または完了）になってから出す。
 */
export function documentsDue(deal: { type: DealType; stage: string; status: string }): boolean {
  if (!DOCUMENT_DEAL_TYPES.includes(deal.type)) return false;
  if (deal.status === "完了") return true;
  const stages = STAGES[deal.type];
  return stages.indexOf(deal.stage) >= stages.indexOf("契約");
}

/** 契約日と入金日が同じ日なので、売上明細の日付を「契約日（計上日）」1つで入れる種別 */
export const SINGLE_DATE_DEAL_TYPES: DealType[] = ["賃貸"];

/** 種別ごとに選べる売上の項目 */
// 保証会社・家財保険・NSレスキューの紹介料は「管理 → 紹介料（月別）」で担当者ごとに入力する（二重計上を防ぐ）
const RENTAL_EXTRAS: SaleCategory[] = ["鍵交換費用"];
export const SALE_CATEGORIES: Record<DealType, SaleCategory[]> = {
  売却: ["仲介手数料（売主から）", "仲介手数料（買主から）", "その他"],
  購入: ["仲介手数料（売主から）", "仲介手数料（買主から）", "その他"],
  // 仕入は売上なし、再販は収支計算で入力するので明細の項目はない
  仕入: [],
  再販: [],
  賃貸: ["仲介手数料（借主から）", "仲介手数料（貸主から）", "広告料", ...RENTAL_EXTRAS, "その他"],
  // 管理の案件は見込みだけ（売上は管理物件の月次売上・紹介料で入力する）
  管理: [],
  コンサル: ["報酬・売上", "その他"],
  リフォーム: ["報酬・売上", "その他"],
  その他: ["報酬・売上", "その他"],
};

/** 物件ボード：媒介種別（この順で並べ替える） */
export const MEDIATION_TYPES: MediationType[] = ["未", "一般", "専任", "専属", "売主"];

/** 物件ボード：状況（この順で並べ替える） */
export const LISTING_STATUSES: ListingStatus[] = ["紹介可", "紹介不可", "申込あり", "契約予定", "契約済", "終了"];
