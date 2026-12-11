// 研修用のダミーデータ。実在の人・会社とは関係ありません。
// 電話番号は架空、メールは example.com、住所の町名は「○○」で伏せています。
import type { ContactLog, Customer, DailyReport, Deal, DealDocument, Listing, ManagedMonthly, ManagedProperty, ReferralMonthly, ResaleProfit, SaleItem, Staff } from "./types";

export const DUMMY_STAFF: Staff[] = [
  { id: "st1", name: "長田", active: true },
  { id: "st2", name: "手代木", active: true },
];

function customer(c: Partial<Customer> & Pick<Customer, "id" | "inquiryType" | "staffId">): Customer {
  return {
    kind: "個人",
    name: "",
    companyName: "",
    contactPerson: "",
    address: "",
    phone: "",
    email: "",
    sellerMedia: null,
    buyerMedia: null,
    rank: null,
    memo: "",
    createdAt: "2026-10-01",
    updatedAt: "2026-10-01",
    ...c,
  };
}

export const DUMMY_CUSTOMERS: Customer[] = [
  customer({
    id: "cu01", name: "山田 太郎", address: "神奈川県川崎市中原区○○町1-2-3",
    phone: "090-0000-0001", email: "yamada@example.com", inquiryType: "売却",
    sellerMedia: "HOME4U", staffId: "st1", rank: "A",
    memo: "築25年の戸建。年内に売却したい意向。", createdAt: "2026-09-10", updatedAt: "2026-11-20",
  }),
  customer({
    id: "cu02", name: "佐藤 花子", address: "神奈川県川崎市幸区○○1-4-5",
    phone: "090-0000-0002", email: "sato@example.com", inquiryType: "購入",
    buyerMedia: "SUUMO", staffId: "st2", rank: "B",
    memo: "中原区・幸区でマンション希望。予算4,000万円前後。", createdAt: "2026-10-05", updatedAt: "2026-11-18",
  }),
  customer({
    id: "cu03", name: "鈴木 一郎", address: "神奈川県横浜市鶴見区○○町2-3-1",
    phone: "080-0000-0003", email: "suzuki@example.com", inquiryType: "買替",
    sellerMedia: "紹介", buyerMedia: "紹介", staffId: "st1", rank: "A",
    memo: "今のマンションを売って戸建に買い替え希望。", createdAt: "2026-08-22", updatedAt: "2026-11-25",
  }),
  customer({
    id: "cu04", kind: "法人", companyName: "株式会社サンプル商事", contactPerson: "高橋 健",
    address: "神奈川県横浜市西区○○2-1-8", phone: "045-000-0004", email: "takahashi@example.com",
    inquiryType: "管理", sellerMedia: "交流会", staffId: "st2", rank: "B",
    memo: "所有アパート（8戸）の管理会社変更を検討中。", createdAt: "2026-10-12", updatedAt: "2026-11-10",
  }),
  customer({
    id: "cu05", name: "田中 美咲", address: "神奈川県川崎市川崎区○○町3-3-3",
    phone: "070-0000-0005", email: "tanaka@example.com", inquiryType: "賃貸",
    buyerMedia: "athome", staffId: "st2", rank: "C",
    memo: "1LDK希望。2月までに入居したい。", createdAt: "2026-11-01", updatedAt: "2026-11-22",
  }),
  customer({
    id: "cu06", name: "伊藤 誠", address: "神奈川県横浜市神奈川区○○1-9-2",
    phone: "090-0000-0006", email: "ito@example.com", inquiryType: "売却",
    sellerMedia: "既取", staffId: "st1", rank: "A",
    memo: "相続した土地。早期の現金化希望のため自社買取で進行。", createdAt: "2026-09-28", updatedAt: "2026-11-24",
  }),
  customer({
    id: "cu07", name: "渡辺 さくら", address: "神奈川県川崎市中原区○○4-1-1",
    phone: "080-0000-0007", email: "watanabe@example.com", inquiryType: "購入",
    buyerMedia: "現地販売会", staffId: "st1", rank: "A",
    memo: "当社再販物件（中区のマンション）を検討中。", createdAt: "2026-10-20", updatedAt: "2026-11-26",
  }),
  customer({
    id: "cu08", kind: "法人", companyName: "有限会社テスト建設", contactPerson: "中村 修",
    address: "神奈川県横浜市中区○○町5-6-7", phone: "045-000-0008", email: "nakamura@example.com",
    inquiryType: "コンサル", sellerMedia: "業者", staffId: "st2", rank: "C",
    memo: "所有地の活用方法について相談。", createdAt: "2026-11-05", updatedAt: "2026-11-15",
  }),
  customer({
    id: "cu09", name: "小林 大輔", address: "神奈川県川崎市幸区○○2-2-2",
    phone: "090-0000-0009", email: "kobayashi@example.com", inquiryType: "リフォーム",
    sellerMedia: "友人", staffId: "st1", rank: "B",
    memo: "水回りのリフォーム相談。", createdAt: "2026-11-08", updatedAt: "2026-11-12",
  }),
  customer({
    id: "cu10", name: "加藤 由美", address: "神奈川県横浜市鶴見区○○3-5-1",
    phone: "080-0000-0010", email: "kato@example.com", inquiryType: "その他",
    staffId: "st2", rank: null,
    memo: "近隣の相場について問い合わせ。", createdAt: "2026-11-21", updatedAt: "2026-11-21",
  }),
  customer({
    id: "cu12", name: "井上 和也", address: "神奈川県横浜市中区○○町7-1-1",
    phone: "090-0000-0012", email: "inoue@example.com", inquiryType: "売却",
    sellerMedia: "HOME4U", staffId: "st1", rank: "C",
    memo: "中区のマンションを当社で買取（2026/08決済済み）。", createdAt: "2026-06-10", updatedAt: "2026-08-31",
  }),
  customer({
    id: "cu13", name: "大川 修", address: "神奈川県横浜市鶴見区○○3-4-5",
    phone: "090-0000-0013", email: "okawa@example.com", inquiryType: "管理",
    sellerMedia: "紹介", staffId: "st2", rank: "A",
    memo: "鶴見区のアパート（6戸）を2026/04から当社で管理。", createdAt: "2026-03-01", updatedAt: "2026-04-01",
  }),
  customer({
    id: "cu11", name: "松本 健太", address: "神奈川県横浜市鶴見区○○5-2-8",
    phone: "090-0000-0011", email: "matsumoto@example.com", inquiryType: "賃貸",
    buyerMedia: "SUUMO", staffId: "st2", rank: "B",
    memo: "10月に2DKへ入居済み。", createdAt: "2026-09-20", updatedAt: "2026-11-05",
  }),
];

export const DUMMY_CONTACT_LOGS: ContactLog[] = [
  { id: "lg01", customerId: "cu01", date: "2026-09-10", content: "HOME4Uから査定依頼。電話で日程調整。", staffId: "st1" },
  { id: "lg02", customerId: "cu01", date: "2026-09-15", content: "訪問査定。査定書を後日郵送と伝える。", staffId: "st1" },
  { id: "lg03", customerId: "cu01", date: "2026-10-01", content: "専任媒介契約を締結。", staffId: "st1" },
  { id: "lg04", customerId: "cu01", date: "2026-11-20", content: "購入申込あり。契約日を12/5で調整中。", staffId: "st1" },
  { id: "lg05", customerId: "cu02", date: "2026-10-05", content: "SUUMOから資料請求。物件資料をメール送付。", staffId: "st2" },
  { id: "lg06", customerId: "cu02", date: "2026-11-18", content: "2件案内。1件を前向きに検討中。", staffId: "st2" },
  { id: "lg07", customerId: "cu03", date: "2026-08-22", content: "紹介で来店。買替の流れを説明。", staffId: "st1" },
  { id: "lg08", customerId: "cu03", date: "2026-11-25", content: "売却側の査定結果を報告。購入物件の資料を送付。", staffId: "st1" },
  { id: "lg09", customerId: "cu04", date: "2026-11-10", content: "管理条件の打合せ。見積書を提出。", staffId: "st2" },
  { id: "lg10", customerId: "cu05", date: "2026-11-22", content: "2件内見。申込を検討中。", staffId: "st2" },
  { id: "lg11", customerId: "cu06", date: "2026-11-24", content: "自社買取の条件で合意。契約日を調整。", staffId: "st1" },
  { id: "lg12", customerId: "cu07", date: "2026-11-26", content: "銀行の事前審査を申込。", staffId: "st1" },
];

function deal(d: Partial<Deal> & Pick<Deal, "id" | "customerId" | "type" | "title" | "stage" | "staffId">): Deal {
  return {
    address: "",
    amount: null,
    status: "進行中",
    propertyType: null,
    position: null,
    stageHistory: [{ stage: d.stage, date: d.createdAt ?? "2026-10-01", staffId: d.staffId }],
    createdAt: "2026-10-01",
    updatedAt: "2026-10-01",
    ...d,
  };
}

export const DUMMY_DEALS: Deal[] = [
  deal({
    id: "dl01", customerId: "cu01", type: "売却", title: "中原区○○町 戸建売却",
    address: "川崎市中原区○○町1-2-3", amount: 52800000, stage: "契約", staffId: "st1",
    propertyType: "戸建", position: "両手", createdAt: "2026-09-10", updatedAt: "2026-11-20",
    stageHistory: [
      { stage: "問合せ", date: "2026-09-10", staffId: "st1" },
      { stage: "査定", date: "2026-09-15", staffId: "st1" },
      { stage: "媒介", date: "2026-10-01", staffId: "st1" },
      { stage: "契約", date: "2026-11-20", staffId: "st1" },
    ],
  }),
  deal({
    id: "dl02", customerId: "cu02", type: "購入", title: "幸区・中原区 マンション購入",
    amount: 40000000, stage: "案内", staffId: "st2",
    propertyType: "区分マンション", position: "客付", createdAt: "2026-10-05", updatedAt: "2026-11-18",
  }),
  deal({
    id: "dl03", customerId: "cu03", type: "売却", title: "鶴見区 マンション売却（買替）",
    address: "横浜市鶴見区○○町2-3-1", amount: 36500000, stage: "査定", staffId: "st1",
    propertyType: "区分マンション", position: "元付", createdAt: "2026-08-22", updatedAt: "2026-11-25",
  }),
  deal({
    id: "dl04", customerId: "cu03", type: "購入", title: "鶴見区・神奈川区 戸建購入（買替）",
    amount: 55000000, stage: "資料送付", staffId: "st1",
    propertyType: "戸建", position: "客付", createdAt: "2026-11-25", updatedAt: "2026-11-25",
  }),
  deal({
    id: "dl05", customerId: "cu04", type: "管理", title: "西区 アパート管理受託",
    address: "横浜市西区○○2-1-8", amount: 1059600, stage: "打合せ", staffId: "st2",
    // 見込み（年額）＝ 管理手数料（賃料536,000＋共益費24,000）×5％×12＝336,000 ＋ 新規募集（85％）455,600 ＋ 更新料 268,000 ＝ 1,059,600
    unitCount: 8, managementFeeRate: 5, leasingRate: 85,
    rooms: [
      { roomNo: "101", rent: 65000, commonFee: 3000 }, { roomNo: "102", rent: 65000, commonFee: 3000 },
      { roomNo: "103", rent: 66000, commonFee: 3000 }, { roomNo: "104", rent: 68000, commonFee: 3000 },
      { roomNo: "201", rent: 67000, commonFee: 3000 }, { roomNo: "202", rent: 67000, commonFee: 3000 },
      { roomNo: "203", rent: 68000, commonFee: 3000 }, { roomNo: "204", rent: 70000, commonFee: 3000 },
    ],
    createdAt: "2026-10-12", updatedAt: "2026-11-10",
  }),
  deal({
    id: "dl06", customerId: "cu05", type: "賃貸", title: "川崎区 1LDK 賃貸",
    amount: 98000, stage: "案内", staffId: "st2", createdAt: "2026-11-01", updatedAt: "2026-11-22",
  }),
  deal({
    id: "dl07", customerId: "cu06", type: "仕入", title: "神奈川区○○ 土地 自社買取",
    address: "横浜市神奈川区○○1-9-2", amount: 31000000, stage: "買付", staffId: "st1",
    propertyType: "土地", position: "自社買取", landValue: 18000000, buildingValue: null,
    createdAt: "2026-09-28", updatedAt: "2026-11-24",
  }),
  deal({
    id: "dl08", customerId: "cu07", type: "再販", title: "中区 再販マンション（KAERO売却）",
    address: "横浜市中区○○町7-1-1", amount: 42800000, stage: "申込", staffId: "st1",
    propertyType: "区分マンション", position: "自社再販", salesStatus: "販売中", renovationStatus: "リフォーム後",
    sourceDealId: "dl12", createdAt: "2026-10-20", updatedAt: "2026-11-26",
    stageHistory: [
      { stage: "販売", date: "2026-10-20", staffId: "st1" },
      { stage: "申込", date: "2026-11-26", staffId: "st1" },
    ],
  }),
  deal({
    id: "dl09", customerId: "cu08", type: "コンサル", title: "中区 所有地の活用相談",
    stage: "対応中", staffId: "st2", createdAt: "2026-11-05", updatedAt: "2026-11-15",
  }),
  deal({
    id: "dl10", customerId: "cu09", type: "リフォーム", title: "幸区 水回りリフォーム",
    amount: 1500000, stage: "問合せ", staffId: "st1", createdAt: "2026-11-08", updatedAt: "2026-11-12",
  }),
  deal({
    id: "dl11", customerId: "cu11", type: "賃貸", title: "鶴見区 2DK 賃貸",
    address: "横浜市鶴見区○○5-2-8", amount: 85000, stage: "鍵引渡", status: "完了", staffId: "st2",
    createdAt: "2026-09-20", updatedAt: "2026-11-05",
    stageHistory: [
      { stage: "問合せ", date: "2026-09-20", staffId: "st2" },
      { stage: "案内", date: "2026-09-27", staffId: "st2" },
      { stage: "申込", date: "2026-10-01", staffId: "st2" },
      { stage: "契約", date: "2026-10-15", staffId: "st2" },
      { stage: "鍵引渡", date: "2026-10-31", staffId: "st2" },
    ],
  }),
  // 中区の再販マンションの仕入（決済済み）
  deal({
    id: "dl12", customerId: "cu12", type: "仕入", title: "中区○○町 マンション 自社買取",
    address: "横浜市中区○○町7-1-1", amount: 30000000, stage: "決済", status: "完了", staffId: "st1",
    propertyType: "区分マンション", position: "自社買取", landValue: 8000000, buildingValue: 12000000,
    createdAt: "2026-06-10", updatedAt: "2026-08-31",
    stageHistory: [
      { stage: "情報取得", date: "2026-06-10", staffId: "st1" },
      { stage: "買付", date: "2026-07-01", staffId: "st1" },
      { stage: "契約", date: "2026-07-20", staffId: "st1" },
      { stage: "決済", date: "2026-08-31", staffId: "st1" },
    ],
  }),
  // 買主が決まる前の再販（リフォーム中）
  deal({
    id: "dl13", customerId: "", type: "再販", title: "鶴見区○○ 戸建 再販",
    address: "横浜市鶴見区○○4-8-2", amount: 39800000, stage: "販売", staffId: "st2",
    propertyType: "戸建", position: "自社再販", salesStatus: "販売前", renovationStatus: "リフォーム中",
    renovationDueDate: "2027-01-20", createdAt: "2026-11-10", updatedAt: "2026-11-28",
  }),
];

function sale(s: Partial<SaleItem> & Pick<SaleItem, "id" | "dealId" | "category" | "amount" | "shares">): SaleItem {
  return {
    targetMonth: null,
    contractDate: null,
    paymentDate: null,
    memo: "",
    createdAt: "2026-11-20",
    updatedAt: "2026-11-20",
    ...s,
  };
}

export const DUMMY_SALE_ITEMS: SaleItem[] = [
  // 両手の売却：売主・買主から別々に受け取る。買主側は長田・手代木で按分
  sale({
    id: "sa01", dealId: "dl01", category: "仲介手数料（売主から）", amount: 1644000,
    contractDate: "2026-11-20", shares: [{ staffId: "st1", amount: 1644000 }],
    memo: "決済時に受領予定",
  }),
  sale({
    id: "sa02", dealId: "dl01", category: "仲介手数料（買主から）", amount: 1644000,
    contractDate: "2026-11-20", paymentDate: "2026-11-20",
    shares: [
      { staffId: "st1", amount: 1000000 },
      { staffId: "st2", amount: 644000 },
    ],
    memo: "契約時に半金、決済時に残金の予定だったが契約時に全額受領",
  }),
  // 賃貸：仲介手数料と広告料を分ける
  sale({
    id: "sa03", dealId: "dl11", category: "仲介手数料（借主から）", amount: 85000,
    contractDate: "2026-10-15", paymentDate: "2026-10-15", shares: [{ staffId: "st2", amount: 85000 }],
    createdAt: "2026-10-15", updatedAt: "2026-10-20",
  }),
  sale({
    id: "sa04", dealId: "dl11", category: "広告料", amount: 85000,
    contractDate: "2026-10-15", paymentDate: "2026-10-15", shares: [{ staffId: "st2", amount: 85000 }],
    createdAt: "2026-10-15", updatedAt: "2026-11-05",
  }),
];

export const DUMMY_DEAL_DOCUMENTS: DealDocument[] = [
  ...["c01", "c02", "c04", "c05", "c06", "c11", "c12", "c13", "c14"].map((documentId) => ({
    dealId: "dl01",
    documentId,
    done: true,
    checkedAt: "2026-11-20",
    checkedBy: "st1",
    notApplicable: false,
    memo: "",
  })),
  { dealId: "dl01", documentId: "c03", done: false, checkedAt: "2026-11-20", checkedBy: "st1", notApplicable: true, memo: "覚書なし" },
  ...["c01", "c13", "c14", "c15"].map((documentId) => ({
    dealId: "dl07",
    documentId,
    done: true,
    checkedAt: "2026-11-24",
    checkedBy: "st1",
    notApplicable: false,
    memo: "",
  })),
];

export const DUMMY_RESALE_PROFITS: ResaleProfit[] = [
  // 中区の再販マンション（銀行審査中のため、契約日・入金日はまだ）
  {
    dealId: "dl08",
    salePrice: 42800000,
    purchasePrice: 30000000,
    landValue: 8000000,
    buildingValue: 12000000,
    renovationCost: 4500000,
    brokerageFeePurchase: 1056000,
    registrationCost: 450000,
    acquisitionTax: 250000,
    loanAmount: 30000000,
    interestRate: 2.5,
    loanMonths: 6,
    managementFeeMonthly: 25000,
    managementMonths: 6,
    propertyTaxAnnual: 120000,
    propertyTaxMonths: 6,
    brokerageFeeSale: 0,
    otherCosts: [
      { amount: 50000, memo: "販売図面・広告費" },
      { amount: null, memo: "" },
      { amount: null, memo: "" },
    ],
    contractDate: null,
    paymentDate: null,
    shares: [{ staffId: "st1", amount: 5845818 }],
    createdAt: "2026-10-20",
    updatedAt: "2026-11-26",
  },
  // 神奈川区の土地（仕入の段階の見込み。契約まで進むと再販の案件に引き継がれる）
  {
    dealId: "dl07",
    salePrice: 36800000,
    purchasePrice: 31000000,
    landValue: 18000000,
    buildingValue: null,
    renovationCost: null,
    brokerageFeePurchase: 1089000,
    registrationCost: 400000,
    acquisitionTax: 540000,
    loanAmount: 31000000,
    interestRate: 2.5,
    loanMonths: 4,
    managementFeeMonthly: null,
    managementMonths: 4,
    propertyTaxAnnual: 90000,
    propertyTaxMonths: 4,
    brokerageFeeSale: 0,
    otherCosts: [
      { amount: 300000, memo: "測量・解体見積り" },
      { amount: null, memo: "" },
      { amount: null, memo: "" },
    ],
    contractDate: null,
    paymentDate: null,
    shares: [{ staffId: "st1", amount: 0 }],
    createdAt: "2026-11-24",
    updatedAt: "2026-11-24",
  },
];

function listing(l: Partial<Listing> & Pick<Listing, "id" | "name" | "mediationType" | "status">): Listing {
  return {
    price: null,
    address: "",
    sellerName: "",
    keyLocation: "",
    mediationDate: null,
    memo: "",
    dealId: null,
    createdAt: "2026-10-01",
    updatedAt: "2026-10-01",
    ...l,
  };
}

export const DUMMY_LISTINGS: Listing[] = [
  listing({
    id: "ls01", onSheet: true, name: "中原区○○町 戸建", price: 52800000, address: "川崎市中原区○○町1-2-3",
    sellerName: "山田 太郎", keyLocation: "当社保管（金庫1番）", mediationType: "専任", status: "契約予定",
    mediationDate: "2026-10-01", memo: "12/5契約予定。買主は両手。", dealId: "dl01",
  }),
  listing({
    id: "ls02", name: "鶴見区○○町 マンション 502号室", price: 36500000, address: "横浜市鶴見区○○町2-3-1",
    sellerName: "鈴木 一郎", keyLocation: "売主様（要連絡）", mediationType: "未", status: "紹介不可",
    memo: "査定中。媒介は買替先が決まってから。", dealId: "dl03",
  }),
  listing({
    id: "ls03", onSheet: true, name: "中区 再販マンション 301号室", price: 42800000, address: "横浜市中区○○町7-1-1",
    sellerName: "株式会社KAERO", keyLocation: "現地キーボックス（番号は社内共有）", mediationType: "売主", status: "申込あり",
    memo: "銀行の本審査中。", dealId: "dl08",
  }),
  listing({
    id: "ls04", name: "鶴見区○○ 戸建（リフォーム中）", price: 39800000, address: "横浜市鶴見区○○4-8-2",
    sellerName: "株式会社KAERO", keyLocation: "工務店保管（1/20まで）", mediationType: "売主", status: "紹介不可",
    memo: "リフォーム完工予定 2027/01/20。完工後に販売開始。", dealId: "dl13",
  }),
  listing({
    id: "ls05", onSheet: true, name: "幸区○○ 土地 120㎡", price: 45000000, address: "川崎市幸区○○3-10",
    sellerName: "佐々木 恵子", keyLocation: "なし（更地）", mediationType: "一般", status: "紹介可",
    mediationDate: "2026-11-15", memo: "他社と一般媒介。建築条件なし。",
  }),
  listing({
    id: "ls06", onSheet: true, name: "川崎区○○ マンション 803号室", price: 28900000, address: "川崎市川崎区○○町5-5",
    sellerName: "高田 正", keyLocation: "当社保管（金庫2番）", mediationType: "専属", status: "紹介可",
    mediationDate: "2026-11-20", memo: "空室。内見いつでも可。",
  }),
  listing({
    id: "ls07", onSheet: true, name: "神奈川区○○ 戸建", price: 48000000, address: "横浜市神奈川区○○2-7-4",
    sellerName: "大野 明", keyLocation: "売主様（居住中）", mediationType: "専任", status: "紹介可",
    mediationDate: "2026-09-05", memo: "居住中。内見は土日のみ。",
  }),
  listing({
    id: "ls08", onSheet: true, name: "西区○○ マンション 210号室", price: 31500000, address: "横浜市西区○○1-1-1",
    sellerName: "森 由紀", keyLocation: "返却済み", mediationType: "専任", status: "契約済",
    mediationDate: "2026-08-10", memo: "11/28決済済み。",
  }),
  listing({
    id: "ls09", name: "中原区○○ 土地", price: 25000000, address: "川崎市中原区○○5-2",
    sellerName: "石井 浩", keyLocation: "なし", mediationType: "一般", status: "終了",
    mediationDate: "2026-05-01", memo: "媒介期間満了で終了。",
  }),
];

export const DUMMY_MANAGED_PROPERTIES: ManagedProperty[] = [
  {
    id: "mp01",
    name: "鶴見区○○ コーポ大川",
    address: "横浜市鶴見区○○3-4-5",
    ownerId: "cu13",
    sourceDealId: null,
    staffId: "st2",
    managementFeeRate: 5,
    unitCount: 6,
    rooms: [
      { roomNo: "101", rent: 58000, commonFee: 2000 },
      { roomNo: "102", rent: 58000, commonFee: 2000 },
      { roomNo: "103", rent: 60000, commonFee: 2000 },
      { roomNo: "201", rent: 60000, commonFee: 2000 },
      { roomNo: "202", rent: 60000, commonFee: 2000 },
      { roomNo: "203", rent: 62000, commonFee: 2000 },
    ],
    startMonth: "2026-04",
    status: "管理中",
    endMonth: null,
    memo: "家賃の集金代行あり。",
    createdAt: "2026-04-01",
    updatedAt: "2026-04-01",
  },
];

/** コーポ大川の月次売上（2026/11は入力済み、2026/12はまだ） */
export const DUMMY_MANAGED_MONTHLY: ManagedMonthly[] = [
  { propertyId: "mp01", month: "2026-11", managementFee: 18500, renewalFeeLandlord: 11000, renewalFeeTenant: 22000, keyFee: 16500, brokerageFee: null, updatedAt: "2026-11-30" },
];

/** 紹介料（月別）：手代木の2026/11分 */
export const DUMMY_REFERRAL_MONTHLY: ReferralMonthly[] = [
  { staffId: "st2", month: "2026-11", nsRescue: 5000, contentsInsurance: 8000, guarantee: 15000, updatedAt: "2026-11-30" },
];

function report(staffId: string, date: string, work: string, impression: string, nextTodo: string): DailyReport {
  return { id: `rp-${staffId}-${date}`, staffId, date, work, impression, nextTodo, createdAt: date, updatedAt: date };
}

/** 日報：長田・手代木の 2026/12/07〜12/10 分（研修用の架空の内容） */
export const DUMMY_DAILY_REPORTS: DailyReport[] = [
  report("st1", "2026-12-07", "中原区○○町 戸建売却：決済に向けて必要書類の確認。\n鶴見区 マンション売却：査定書を作成。", "決済の日程調整を早めに進めたい。", "司法書士に決済日の候補を連絡する。"),
  report("st1", "2026-12-08", "司法書士と決済日の調整。\n中区 再販マンション：申込者のローン事前審査の状況を確認。", "事前審査は今週中に結果が出る見込み。", "鶴見区 マンション売却の査定書を仕上げて送る。"),
  report("st1", "2026-12-09", "鶴見区 マンション売却：査定書を送付し、電話で説明。\n神奈川区○○ 土地：買付の条件を社内で検討。", "売主様は媒介契約に前向き。", "媒介契約書を準備する。中区 再販マンションの審査結果を確認する。"),
  report("st1", "2026-12-10", "媒介契約書の準備。\n中区 再販マンション：事前審査の承認を確認し、契約日を調整。", "年内の契約に間に合いそう。", "重要事項説明書の作成を始める。"),
  report("st2", "2026-12-07", "川崎区 1LDK 賃貸：内見の案内2件。\nコーポ大川：12月の更新の書類を送付。", "内見のお客様は駅からの近さを重視。", "西区 アパート管理受託の打合せ資料を作る。"),
  report("st2", "2026-12-08", "西区 アパート管理受託：オーナー様と打合せ。管理手数料と募集条件を説明。", "入居率の見込みを丁寧に説明できた。", "打合せの内容をまとめて送る。"),
  report("st2", "2026-12-10", "打合せのまとめを送付。\n川崎区 1LDK 賃貸：申込の意向を確認。", "申込は週末に決めるとのこと。", "保証会社の審査の流れを案内する。コーポ大川の11月分の入金を確認する。"),
];
