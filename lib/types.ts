// データの形（型）をまとめたファイル。
// あとでSupabaseにつなぎ替えるときも、この形はそのまま使う。

/** 日付は西暦の文字列で持つ（例："2026-12-01"） */
export type DateString = string;

export type CustomerKind = "個人" | "法人";

export type InquiryType =
  | "売却"
  | "購入"
  | "買替"
  | "賃貸"
  | "管理"
  | "コンサル"
  | "リフォーム"
  | "その他";

/** 案件の種別（「買替」は売却・購入の2案件に分けるので入らない） */
export type DealType =
  | "売却"
  | "購入"
  | "仕入"
  | "再販"
  | "賃貸"
  | "管理"
  | "コンサル"
  | "リフォーム"
  | "その他";

export type Media =
  | "HOME4U"
  | "SUUMO"
  | "athome"
  | "紹介"
  | "交流会"
  | "既取"
  | "業者"
  | "友人"
  | "現地販売会";

export type Rank = "A" | "B" | "C";

export type PropertyType = "土地" | "戸建" | "区分マンション" | "一棟・その他";

export type Position = "元付" | "客付" | "両手" | "自社買取" | "自社再販";

export type DealStatus = "進行中" | "完了" | "中止";

export type DocumentTiming = "契約時" | "決済時";

/** 再販の販売状況 */
export type SalesStatus = "販売前" | "販売中";

/** 再販のリフォーム状況 */
export type RenovationStatus = "リフォーム前" | "リフォーム中" | "リフォーム後";

/** 担当者（社内） */
export interface Staff {
  id: string;
  name: string;
  /** false にすると選択肢に出なくなる（過去のデータには名前が残る） */
  active: boolean;
  /**
   * 削除した担当者。売上の按分・日報などの記録に名前を残すため、データとしては残す。
   * 設定画面・選択肢・絞り込みには出さない
   */
  deleted?: boolean;
}

/** 担当者が使われている件数（削除するときの確認用） */
export interface StaffUsage {
  /** 引き継ぐもの：担当している顧客 */
  customers: number;
  /** 引き継ぐもの：担当している進行中の案件 */
  activeDeals: number;
  /** 引き継ぐもの：担当している管理中の管理物件 */
  managedProperties: number;
  /** 記録として名前を残すもの */
  closedDeals: number;
  sales: number;
  referrals: number;
  reports: number;
  contactLogs: number;
}

/** 顧客 */
export interface Customer {
  id: string;
  kind: CustomerKind;
  /** 個人の氏名 */
  name: string;
  /** 法人の会社名 */
  companyName: string;
  /** 法人の先方担当者名 */
  contactPerson: string;
  address: string;
  phone: string;
  email: string;
  inquiryType: InquiryType;
  sellerMedia: Media | null;
  buyerMedia: Media | null;
  staffId: string;
  rank: Rank | null;
  memo: string;
  createdAt: DateString;
  updatedAt: DateString;
}

/** 対応履歴 */
export interface ContactLog {
  id: string;
  customerId: string;
  date: DateString;
  content: string;
  staffId: string;
}

/** 段階の変更記録 */
export interface StageChange {
  stage: string;
  date: DateString;
  staffId: string;
}

/** 案件 */
export interface Deal {
  id: string;
  customerId: string;
  type: DealType;
  title: string;
  address: string;
  /** 査定額・価格・賃料など。円の整数。未定は null */
  amount: number | null;
  stage: string;
  status: DealStatus;
  staffId: string;
  /** 売却・購入・仕入・再販のみ */
  propertyType: PropertyType | null;
  /** 売却・購入は選ぶ。仕入は「自社買取」、再販は「自社再販」に自動で決まる */
  position: Position | null;
  stageHistory: StageChange[];
  /** 売上がない案件。true なら入力漏れアラートを出さない */
  noSales?: boolean;
  /** 仕入のみ：土地・建物の評価額（再販の収支計算に引き継ぐ） */
  landValue?: number | null;
  buildingValue?: number | null;
  /** 再販のみ：販売状況・リフォーム状況・完工予定日・もとになった仕入の案件 */
  salesStatus?: SalesStatus | null;
  renovationStatus?: RenovationStatus | null;
  renovationDueDate?: DateString | null;
  sourceDealId?: string | null;
  /** 管理のみ：戸数・各部屋の賃料・共益費（売上見込み額（年額）は amount に入れる） */
  unitCount?: number | null;
  rooms?: Room[];
  /** 管理のみ：管理手数料（総賃料の○％） */
  managementFeeRate?: number | null;
  /** 管理のみ：新規募集時の手数料を見込みに入れる入居率（80・85・90・95・100％）。入れないなら null */
  leasingRate?: 80 | 85 | 90 | 95 | 100 | null;
  createdAt: DateString;
  updatedAt: DateString;
}

/** 管理物件の状態 */
export type ManagedStatus = "管理中" | "管理終了";

/** 管理物件（管理を受託した物件。月次売上はここに結び付ける） */
export interface ManagedProperty {
  id: string;
  name: string;
  address: string;
  /** オーナー（貸主）。顧客から選ぶ。未設定は null */
  ownerId: string | null;
  /** もとの管理の案件（あれば） */
  sourceDealId: string | null;
  /** 担当者（月次売上はこの担当者の売上として数える） */
  staffId: string;
  /** 管理手数料（賃料＋共益費の○％） */
  managementFeeRate: number | null;
  unitCount: number | null;
  rooms: Room[];
  /** 管理開始月（例："2026-12"） */
  startMonth: string;
  status: ManagedStatus;
  /** 管理終了月（管理終了のとき） */
  endMonth: string | null;
  memo: string;
  createdAt: DateString;
  updatedAt: DateString;
}

/** 管理物件の月次売上（1物件・1か月で1件。空欄＝null は「入力していない」、0円と区別する） */
export interface ManagedMonthly {
  propertyId: string;
  /** 対象月（例："2026-12"） */
  month: string;
  /** 管理手数料（管理委託料） */
  managementFee: number | null;
  /** 更新事務手数料（貸主から） */
  renewalFeeLandlord: number | null;
  /** 更新事務手数料（借主から） */
  renewalFeeTenant: number | null;
  /** 鍵交換費用 */
  keyFee: number | null;
  /** 仲介手数料（オーナーから受け取る分） */
  brokerageFee: number | null;
  updatedAt: DateString;
}

/** 紹介料（月別）：担当者ごと・月ごとに1件。空欄＝null は「入力していない」 */
export interface ReferralMonthly {
  staffId: string;
  /** 対象月（例："2026-12"） */
  month: string;
  /** NSレスキュー紹介料 */
  nsRescue: number | null;
  /** 家財保険紹介料 */
  contentsInsurance: number | null;
  /** 保証会社紹介料 */
  guarantee: number | null;
  updatedAt: DateString;
}

/** 管理の部屋（部屋番号と賃料） */
export interface Room {
  roomNo: string;
  /** 賃料（円の整数）。未定は null */
  rent: number | null;
  /** 共益費（円の整数）。なしは null */
  commonFee?: number | null;
}

/** 売上明細の項目 */
export type SaleCategory =
  | "仲介手数料（売主から）"
  | "仲介手数料（買主から）"
  | "仲介手数料（借主から）"
  | "仲介手数料（貸主から）"
  | "広告料"
  | "管理料（月額）"
  | "更新事務手数料（借主から）"
  | "更新事務手数料（貸主から）"
  | "保証会社紹介料"
  | "家財保険紹介料"
  | "鍵交換費用"
  | "NSレスキュー紹介料"
  | "報酬・売上"
  | "その他";

/** 担当者ごとの按分 */
export interface SaleShare {
  staffId: string;
  /** 円の整数 */
  amount: number;
}

/** 売上明細 */
export interface SaleItem {
  id: string;
  dealId: string;
  category: SaleCategory;
  /** 管理料のみ（例："2026-12"） */
  targetMonth: string | null;
  /** 円の整数・税抜 */
  amount: number;
  /** 契約ベースの計上日 */
  contractDate: DateString | null;
  /** 決済ベースの計上日 */
  paymentDate: DateString | null;
  shares: SaleShare[];
  memo: string;
  createdAt: DateString;
  updatedAt: DateString;
}

/** 収支計算のその他費用（①②③） */
export interface OtherCost {
  amount: number | null;
  memo: string;
}

/** 自社再販の収支（1つの再販の案件に1件）。金額はすべて円の整数。未入力は null */
export interface ResaleProfit {
  dealId: string;
  /** 売却価格（消費税込みの総額） */
  salePrice: number | null;
  /** 仕入価格（消費税込みの総額） */
  purchasePrice: number | null;
  /** 土地の評価額（固定資産税評価額） */
  landValue: number | null;
  /** 建物の評価額（固定資産税評価額） */
  buildingValue: number | null;

  // ---- 売上総利益の計算に使う費用（税抜） ----
  renovationCost: number | null;
  brokerageFeePurchase: number | null;
  /** 登記費用（登録免許税を含む） */
  registrationCost: number | null;
  /** 不動産取得税 */
  acquisitionTax: number | null;

  // ---- 売上総利益から引く費用（経常利益の計算） ----
  /** 借入金額 */
  loanAmount: number | null;
  /** 年利（%）。例：2.5 */
  interestRate: number | null;
  /** 借入期間（月） */
  loanMonths: number | null;
  /** 管理費・修繕積立金（月額） */
  managementFeeMonthly: number | null;
  /** 管理費・修繕積立金の負担月数 */
  managementMonths: number | null;
  /** 固定資産税・都市計画税（年税額） */
  propertyTaxAnnual: number | null;
  /** 固定資産税の負担月数 */
  propertyTaxMonths: number | null;
  /** 仲介手数料（再販時・税抜） */
  brokerageFeeSale: number | null;
  /** その他費用①②③ */
  otherCosts: OtherCost[];

  /** 売却の契約日（契約ベースの計上日） */
  contractDate: DateString | null;
  /** 残代金の入金日（決済ベースの計上日） */
  paymentDate: DateString | null;
  /** 売上総利益の按分 */
  shares: SaleShare[];
  createdAt: DateString;
  updatedAt: DateString;
}

/** 物件ボードの媒介種別 */
export type MediationType = "未" | "一般" | "専任" | "専属" | "売主";

/** 物件ボードの状況 */
export type ListingStatus = "紹介可" | "紹介不可" | "申込あり" | "契約予定" | "契約済" | "終了";

/** 物件ボードの物件（1物件1行） */
export interface Listing {
  id: string;
  name: string;
  /** 金額（円の整数） */
  price: number | null;
  address: string;
  sellerName: string;
  /** 鍵の所在（例：当社保管、売主様、現地キーボックス） */
  keyLocation: string;
  mediationType: MediationType;
  status: ListingStatus;
  /** 媒介締結日 */
  mediationDate: DateString | null;
  memo: string;
  /** 関連する案件（任意） */
  dealId: string | null;
  /** 物件表に載せる（売却を正式に依頼された物件） */
  onSheet?: boolean;
  createdAt: DateString;
  updatedAt: DateString;
}

/** 必要書類のマスタ（docs/必要書類.md の内容） */
export interface DocumentMaster {
  id: string;
  name: string;
  timing: DocumentTiming;
  /** 指定があれば、この立場のときだけ表示 */
  positions?: Position[];
  /** 指定があれば、この物件種別のときは表示しない */
  excludePropertyTypes?: PropertyType[];
  /** 指定があれば、この物件種別のときだけ表示 */
  onlyPropertyTypes?: PropertyType[];
  /** 「あれば」「作成した場合」など、担当者が対象外にできる書類の補足 */
  note?: string;
}

/** 案件ごとの書類チェック */
export interface DealDocument {
  dealId: string;
  documentId: string;
  done: boolean;
  checkedAt: DateString | null;
  checkedBy: string | null;
  notApplicable: boolean;
  memo: string;
}

/** 日報（1人1日1件） */
export interface DailyReport {
  id: string;
  /** 書いた人 */
  staffId: string;
  /** 日付（西暦 YYYY-MM-DD） */
  date: DateString;
  /** 業務内容 */
  work: string;
  /** 所感 */
  impression: string;
  /** 次回出社時にやること */
  nextTodo: string;
  createdAt: DateString;
  updatedAt: DateString;
}
