// データ係：画面からのデータの読み書きはすべてここを通す。
// 今はブラウザ（localStorage）に保存している。
// Supabaseにつなぎ替えるときは、この DataStore と同じ形のものを作って
// getDataStore() の返す先を差し替えるだけでよい。
import {
  DUMMY_CONTACT_LOGS,
  DUMMY_DAILY_REPORTS,
  DUMMY_CUSTOMERS,
  DUMMY_DEAL_DOCUMENTS,
  DUMMY_DEALS,
  DUMMY_LISTINGS,
  DUMMY_MANAGED_MONTHLY,
  DUMMY_MANAGED_PROPERTIES,
  DUMMY_REFERRAL_MONTHLY,
  DUMMY_RESALE_PROFITS,
  DUMMY_SALE_ITEMS,
  DUMMY_STAFF,
} from "./dummy-data";
import { normalizeManagedMonthly } from "./managed";
import { migrateDeal } from "./migrate";
import { normalizeResale } from "./sales";
import type {
  ContactLog,
  Customer,
  Deal,
  DealDocument,
  Listing,
  ManagedMonthly,
  ManagedProperty,
  ReferralMonthly,
  DailyReport,
  ResaleProfit,
  SaleItem,
  Staff,
  StaffUsage,
} from "./types";

export interface DataStore {
  listStaff(): Promise<Staff[]>;
  saveStaff(staff: Staff): Promise<Staff>;
  /** 担当者が使われている件数 */
  staffUsage(id: string): Promise<StaffUsage>;
  /**
   * 担当者を削除する。顧客・進行中の案件・管理中の管理物件の担当は successorId に引き継ぐ。
   * どこにも使われていなければデータから消し、記録（売上・日報など）があれば名前を残すために「削除済み」にする
   */
  deleteStaff(id: string, successorId: string | null): Promise<void>;

  listCustomers(): Promise<Customer[]>;
  getCustomer(id: string): Promise<Customer | null>;
  saveCustomer(customer: Customer): Promise<Customer>;

  /** customerId を省くと全顧客分 */
  listContactLogs(customerId?: string): Promise<ContactLog[]>;
  saveContactLog(log: ContactLog): Promise<ContactLog>;

  listDeals(): Promise<Deal[]>;
  getDeal(id: string): Promise<Deal | null>;
  saveDeal(deal: Deal): Promise<Deal>;

  /** dealId を省くと全案件分 */
  listDealDocuments(dealId?: string): Promise<DealDocument[]>;
  saveDealDocument(doc: DealDocument): Promise<DealDocument>;

  /** dealId を省くと全案件分 */
  listSaleItems(dealId?: string): Promise<SaleItem[]>;
  saveSaleItem(item: SaleItem): Promise<SaleItem>;
  deleteSaleItem(id: string): Promise<void>;

  /** dealId を省くと全案件分 */
  listResaleProfits(dealId?: string): Promise<ResaleProfit[]>;
  saveResaleProfit(profit: ResaleProfit): Promise<ResaleProfit>;

  listListings(): Promise<Listing[]>;
  getListing(id: string): Promise<Listing | null>;
  saveListing(listing: Listing): Promise<Listing>;
  deleteListing(id: string): Promise<void>;

  listManagedProperties(): Promise<ManagedProperty[]>;
  getManagedProperty(id: string): Promise<ManagedProperty | null>;
  saveManagedProperty(property: ManagedProperty): Promise<ManagedProperty>;
  deleteManagedProperty(id: string): Promise<void>;

  listManagedMonthly(): Promise<ManagedMonthly[]>;
  /** 物件と月が同じものは上書きする */
  saveManagedMonthly(rows: ManagedMonthly[]): Promise<void>;

  listReferralMonthly(): Promise<ReferralMonthly[]>;
  /** 担当者と月が同じものは上書きする */
  saveReferralMonthly(rows: ReferralMonthly[]): Promise<void>;

  /** 日報（新しい日付から順） */
  listDailyReports(staffId?: string): Promise<DailyReport[]>;
  getDailyReport(id: string): Promise<DailyReport | null>;
  saveDailyReport(report: DailyReport): Promise<DailyReport>;

  /** 研修用：ダミーデータの状態に戻す */
  resetToDummy(): Promise<void>;
}

/** 新しいデータのIDを作る */
export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// ---- ここから localStorage 版 ----

const STORAGE_KEY = "kaero-kokyaku-v1";

interface StoredData {
  staff: Staff[];
  customers: Customer[];
  contactLogs: ContactLog[];
  deals: Deal[];
  dealDocuments: DealDocument[];
  saleItems: SaleItem[];
  resaleProfits: ResaleProfit[];
  listings: Listing[];
  managedProperties: ManagedProperty[];
  managedMonthly: ManagedMonthly[];
  referralMonthly: ReferralMonthly[];
  dailyReports: DailyReport[];
}

function dummyData(): StoredData {
  // そのまま渡すと元データが書き換わるのでコピーする
  return structuredClone({
    staff: DUMMY_STAFF,
    customers: DUMMY_CUSTOMERS,
    contactLogs: DUMMY_CONTACT_LOGS,
    deals: DUMMY_DEALS,
    dealDocuments: DUMMY_DEAL_DOCUMENTS,
    saleItems: DUMMY_SALE_ITEMS,
    resaleProfits: DUMMY_RESALE_PROFITS,
    listings: DUMMY_LISTINGS,
    managedProperties: DUMMY_MANAGED_PROPERTIES,
    managedMonthly: DUMMY_MANAGED_MONTHLY,
    referralMonthly: DUMMY_REFERRAL_MONTHLY,
    dailyReports: DUMMY_DAILY_REPORTS,
  });
}

class LocalStorageDataStore implements DataStore {
  private memory: StoredData | null = null;

  private load(): StoredData {
    if (this.memory) return this.memory;
    let data: StoredData | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) data = JSON.parse(raw) as StoredData;
    } catch {
      data = null;
    }
    // 新しく増えたデータの種類が保存データにない場合は、ダミーデータで補う
    this.memory = data ? { ...dummyData(), ...data } : dummyData();
    // 以前の形で保存された案件・収支を今の形に直す
    this.memory.deals = this.memory.deals.map(migrateDeal);
    this.memory.managedMonthly = this.memory.managedMonthly.map(normalizeManagedMonthly);
    // 「火災保険紹介料」は「家財保険紹介料」に名前をそろえた
    this.memory.saleItems = this.memory.saleItems.map((s) =>
      (s.category as string) === "火災保険紹介料" ? { ...s, category: "家財保険紹介料" } : s,
    );
    this.memory.resaleProfits = this.memory.resaleProfits.map((r) =>
      normalizeResale(r as ResaleProfit & Record<string, unknown>),
    );
    return this.memory;
  }

  private save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.memory));
    } catch {
      // 保存できない環境（プライベートモードなど）では、画面を開いている間だけ保持する
    }
  }

  private upsert<T>(list: T[], item: T, same: (a: T) => boolean): T {
    const i = list.findIndex(same);
    if (i >= 0) list[i] = item;
    else list.push(item);
    this.save();
    return structuredClone(item);
  }

  async listStaff() {
    return structuredClone(this.load().staff);
  }
  async saveStaff(staff: Staff) {
    return this.upsert(this.load().staff, staff, (s) => s.id === staff.id);
  }
  async staffUsage(id: string): Promise<StaffUsage> {
    const d = this.load();
    const hasShare = (shares: { staffId: string }[]) => shares.some((s) => s.staffId === id);
    return {
      customers: d.customers.filter((c) => c.staffId === id).length,
      activeDeals: d.deals.filter((x) => x.staffId === id && x.status === "進行中").length,
      managedProperties: d.managedProperties.filter((p) => p.staffId === id && p.status === "管理中").length,
      closedDeals: d.deals.filter(
        (x) => (x.staffId === id && x.status !== "進行中") || x.stageHistory.some((h) => h.staffId === id),
      ).length,
      sales: d.saleItems.filter((s) => hasShare(s.shares)).length + d.resaleProfits.filter((r) => hasShare(r.shares)).length,
      referrals: d.referralMonthly.filter((r) => r.staffId === id).length,
      reports: d.dailyReports.filter((r) => r.staffId === id).length,
      contactLogs:
        d.contactLogs.filter((l) => l.staffId === id).length +
        d.dealDocuments.filter((x) => x.checkedBy === id).length +
        d.managedProperties.filter((p) => p.staffId === id && p.status !== "管理中").length,
    };
  }
  async deleteStaff(id: string, successorId: string | null) {
    const usage = await this.staffUsage(id);
    const d = this.load();
    const handover = usage.customers + usage.activeDeals + usage.managedProperties;
    if (handover > 0 && !successorId) throw new Error("引き継ぐ担当者を選んでください。");
    if (successorId) {
      for (const c of d.customers) if (c.staffId === id) c.staffId = successorId;
      for (const x of d.deals) if (x.staffId === id && x.status === "進行中") x.staffId = successorId;
      for (const p of d.managedProperties) if (p.staffId === id && p.status === "管理中") p.staffId = successorId;
    }
    const records =
      usage.closedDeals + usage.sales + usage.referrals + usage.reports + usage.contactLogs;
    if (records === 0) {
      d.staff = d.staff.filter((s) => s.id !== id);
    } else {
      d.staff = d.staff.map((s) => (s.id === id ? { ...s, active: false, deleted: true } : s));
    }
    this.save();
  }

  async listCustomers() {
    return structuredClone(this.load().customers);
  }
  async getCustomer(id: string) {
    const c = this.load().customers.find((x) => x.id === id);
    return c ? structuredClone(c) : null;
  }
  async saveCustomer(customer: Customer) {
    return this.upsert(this.load().customers, customer, (c) => c.id === customer.id);
  }

  async listContactLogs(customerId?: string) {
    return structuredClone(
      this.load().contactLogs.filter((l) => customerId === undefined || l.customerId === customerId),
    );
  }
  async saveContactLog(log: ContactLog) {
    return this.upsert(this.load().contactLogs, log, (l) => l.id === log.id);
  }

  async listDeals() {
    return structuredClone(this.load().deals);
  }
  async getDeal(id: string) {
    const d = this.load().deals.find((x) => x.id === id);
    return d ? structuredClone(d) : null;
  }
  async saveDeal(deal: Deal) {
    return this.upsert(this.load().deals, deal, (d) => d.id === deal.id);
  }

  async listDealDocuments(dealId?: string) {
    return structuredClone(
      this.load().dealDocuments.filter((d) => dealId === undefined || d.dealId === dealId),
    );
  }
  async saveDealDocument(doc: DealDocument) {
    return this.upsert(
      this.load().dealDocuments,
      doc,
      (d) => d.dealId === doc.dealId && d.documentId === doc.documentId,
    );
  }

  async listSaleItems(dealId?: string) {
    return structuredClone(
      this.load().saleItems.filter((s) => dealId === undefined || s.dealId === dealId),
    );
  }
  async saveSaleItem(item: SaleItem) {
    return this.upsert(this.load().saleItems, item, (s) => s.id === item.id);
  }
  async deleteSaleItem(id: string) {
    const data = this.load();
    data.saleItems = data.saleItems.filter((s) => s.id !== id);
    this.save();
  }

  async listResaleProfits(dealId?: string) {
    return structuredClone(
      this.load().resaleProfits.filter((r) => dealId === undefined || r.dealId === dealId),
    );
  }
  async saveResaleProfit(profit: ResaleProfit) {
    return this.upsert(this.load().resaleProfits, profit, (r) => r.dealId === profit.dealId);
  }

  async listListings() {
    return structuredClone(this.load().listings);
  }
  async getListing(id: string) {
    const l = this.load().listings.find((x) => x.id === id);
    return l ? structuredClone(l) : null;
  }
  async saveListing(listing: Listing) {
    return this.upsert(this.load().listings, listing, (l) => l.id === listing.id);
  }
  async deleteListing(id: string) {
    const data = this.load();
    data.listings = data.listings.filter((l) => l.id !== id);
    this.save();
  }

  async listManagedProperties() {
    return structuredClone(this.load().managedProperties);
  }
  async getManagedProperty(id: string) {
    const p = this.load().managedProperties.find((x) => x.id === id);
    return p ? structuredClone(p) : null;
  }
  async saveManagedProperty(property: ManagedProperty) {
    return this.upsert(this.load().managedProperties, property, (p) => p.id === property.id);
  }
  async deleteManagedProperty(id: string) {
    const data = this.load();
    data.managedProperties = data.managedProperties.filter((p) => p.id !== id);
    this.save();
  }

  async listManagedMonthly() {
    return structuredClone(this.load().managedMonthly);
  }
  async saveManagedMonthly(rows: ManagedMonthly[]) {
    const data = this.load();
    for (const row of rows) {
      const i = data.managedMonthly.findIndex((x) => x.propertyId === row.propertyId && x.month === row.month);
      if (i >= 0) data.managedMonthly[i] = structuredClone(row);
      else data.managedMonthly.push(structuredClone(row));
    }
    this.save();
  }

  async listDailyReports(staffId?: string) {
    return structuredClone(
      this.load()
        .dailyReports.filter((r) => !staffId || r.staffId === staffId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    );
  }
  async getDailyReport(id: string) {
    const r = this.load().dailyReports.find((x) => x.id === id);
    return r ? structuredClone(r) : null;
  }
  async saveDailyReport(report: DailyReport) {
    return this.upsert(this.load().dailyReports, report, (r) => r.id === report.id);
  }

  async listReferralMonthly() {
    return structuredClone(this.load().referralMonthly);
  }
  async saveReferralMonthly(rows: ReferralMonthly[]) {
    const data = this.load();
    for (const row of rows) {
      const i = data.referralMonthly.findIndex((x) => x.staffId === row.staffId && x.month === row.month);
      if (i >= 0) data.referralMonthly[i] = structuredClone(row);
      else data.referralMonthly.push(structuredClone(row));
    }
    this.save();
  }

  async resetToDummy() {
    this.memory = dummyData();
    this.save();
  }
}

let store: DataStore | null = null;

/** 画面からはこの関数でデータ係を受け取る（ブラウザ側でのみ呼ぶ） */
export function getDataStore(): DataStore {
  if (!store) store = new LocalStorageDataStore();
  return store;
}
