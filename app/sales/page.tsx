"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getDataStore } from "@/lib/data-store";
import { monthLabel, periodLabel, periodMonths, periodOf } from "@/lib/fiscal";
import { formatDate, formatYen, today } from "@/lib/format";
import { dealCustomerName, staffName } from "@/lib/helpers";
import { DEAL_TYPES, SALE_CATEGORIES } from "@/lib/master";
import { calcResale, splitAmount } from "@/lib/sales";
import { MANAGED_ITEMS, REFERRAL_ITEMS } from "@/lib/managed";
import { allSalesAlerts } from "@/lib/sales-alerts";
import type { Customer, Deal, ManagedProperty, SaleShare, Staff } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

type Base = "決済" | "契約";
type SortKey = "date" | "category" | "amount" | "deal";
type View = "list" | "month" | "staff" | "type" | "category";
type ResaleMode = "売上総利益" | "経常利益" | "売上";

/** 一覧に並べる1行分（売上明細と自社再販の収支を同じ形にそろえたもの） */
interface ListItem {
  id: string;
  category: string;
  targetMonth: string | null;
  contractDate: string | null;
  paymentDate: string | null;
  amount: number;
  shares: SaleShare[];
}

interface Row {
  item: ListItem;
  /** 案件（管理物件の月次売上は、管理物件を案件の形にしたもの） */
  deal: Deal;
  /** 行を押したときに開く画面 */
  href: string;
  customer: Customer | undefined;
  /** 選んだベースでの計上日 */
  date: string | null;
  /** 担当者で絞り込んだときは、その人の按分額 */
  amount: number;
}

/** 並べ替え・項目別の順番（種別ごとの項目を重複なく並べたもの） */
const RESALE = "自社再販";
const ALL_CATEGORIES: string[] = Array.from(
  new Set([
    ...DEAL_TYPES.flatMap((t) => SALE_CATEGORIES[t]),
    RESALE,
    ...MANAGED_ITEMS.map((it) => it.category),
    ...REFERRAL_ITEMS.map((it) => it.label),
  ]),
);

/** 管理物件を一覧の行に出すための案件の形にする */
function propertyAsDeal(p: ManagedProperty): Deal {
  return {
    id: p.id,
    customerId: p.ownerId ?? "",
    type: "管理",
    title: p.name,
    address: p.address,
    amount: null,
    stage: "契約",
    status: "進行中",
    staffId: p.staffId,
    propertyType: null,
    position: null,
    stageHistory: [],
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export default function SalesListPage() {
  const { data } = useLoad(async () => {
    const store = getDataStore();
    const [saleItems, resales, deals, customers, staff, properties, managedMonthly, referrals] = await Promise.all([
      store.listSaleItems(),
      store.listResaleProfits(),
      store.listDeals(),
      store.listCustomers(),
      store.listStaff(),
      store.listManagedProperties(),
      store.listManagedMonthly(),
      store.listReferralMonthly(),
    ]);
    return { saleItems, resales, deals, customers, staff, properties, managedMonthly, referrals };
  }, []);

  const currentPeriod = periodOf(today());
  const [base, setBase] = useState<Base>("決済");
  const [period, setPeriod] = useState(currentPeriod);
  const [month, setMonth] = useState("");
  const [category, setCategory] = useState("");
  const [dealType, setDealType] = useState("");
  const [staffId, setStaffId] = useState("");
  const [view, setView] = useState<View>("list");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortAsc, setSortAsc] = useState(true);
  const [resaleMode, setResaleMode] = useState<ResaleMode>("売上総利益");

  const computed = useMemo(() => {
    if (!data) return null;
    const dealMap = new Map(data.deals.map((d) => [d.id, d]));
    // 自社再販は「売上総利益」か「売上（売却価格・税抜）」を1行にする
    // 収支は再販の案件のものだけを数える（仕入の案件の収支は見込み）
    const resaleItems: ListItem[] = data.resales.filter((p) => dealMap.get(p.dealId)?.type === "再販").map((p) => {
      const r = calcResale(p);
      const amount =
        resaleMode === "売上総利益" ? r.grossProfit : resaleMode === "経常利益" ? r.ordinaryProfit : r.saleExTax;
      // 経常利益・売上で見るときの按分は、売上総利益の按分の割合で分ける
      const shares =
        resaleMode === "売上総利益" || r.grossProfit === 0
          ? p.shares
          : (() => {
              const parts = splitAmount(amount, p.shares.map((s) => s.amount));
              return p.shares.map((s, i) => ({ staffId: s.staffId, amount: parts[i] }));
            })();
      return {
        id: `resale-${p.dealId}`,
        dealId: p.dealId,
        category: RESALE,
        targetMonth: null,
        contractDate: p.contractDate,
        paymentDate: p.paymentDate,
        amount,
        shares,
      };
    });
    // 管理物件の月次売上：項目ごとに1行（対象月で計上、物件の担当者の売上）
    const managedDeals = new Map(data.properties.map((p) => [p.id, propertyAsDeal(p)]));
    const managedItems: (ListItem & { dealId: string })[] = data.managedMonthly.flatMap((m) =>
      MANAGED_ITEMS.filter((it) => m[it.key] != null && m[it.key] !== 0).map((it) => ({
        id: `managed-${m.propertyId}-${m.month}-${it.key}`,
        dealId: m.propertyId,
        category: it.category,
        targetMonth: m.month,
        contractDate: null,
        paymentDate: null,
        amount: m[it.key] as number,
        shares: [{ staffId: managedDeals.get(m.propertyId)?.staffId ?? "", amount: m[it.key] as number }],
      })),
    );
    // 紹介料（月別）：担当者ごとの「紹介料（担当者名）」という行として数える
    for (const s of data.staff) {
      managedDeals.set(`referral-${s.id}`, {
        ...propertyAsDeal({
          id: `referral-${s.id}`,
          name: `紹介料（${s.name}）`,
          address: "",
          ownerId: null,
          sourceDealId: null,
          staffId: s.id,
          managementFeeRate: null,
          unitCount: null,
          rooms: [],
          startMonth: "",
          status: "管理中",
          endMonth: null,
          memo: "",
          createdAt: "",
          updatedAt: "",
        }),
      });
    }
    managedItems.push(
      ...data.referrals.flatMap((r) =>
        REFERRAL_ITEMS.filter((it) => r[it.key] != null && r[it.key] !== 0).map((it) => ({
          id: `managed-referral-${r.staffId}-${r.month}-${it.key}`,
          dealId: `referral-${r.staffId}`,
          category: it.label,
          targetMonth: r.month,
          contractDate: null,
          paymentDate: null,
          amount: r[it.key] as number,
          shares: [{ staffId: r.staffId, amount: r[it.key] as number }],
        })),
      ),
    );
    const items: (ListItem & { dealId: string })[] = [...data.saleItems, ...resaleItems] as (ListItem & {
      dealId: string;
    })[];
    const all: Row[] = [];
    for (const item of [...items, ...managedItems]) {
      const managed = item.id.startsWith("managed-");
      const deal = managed ? managedDeals.get(item.dealId) : dealMap.get(item.dealId);
      // 中止の案件と、管理の案件（見込みだけで売上は計上しない）は数えない
      if (!deal || deal.status === "中止" || (!managed && deal.type === "管理")) continue;
      if (category && item.category !== category) continue;
      if (dealType && deal.type !== dealType) continue;
      let amount = item.amount;
      if (staffId) {
        const share = item.shares.find((s) => s.staffId === staffId);
        if (!share) continue;
        amount = share.amount;
      }
      const date = item.targetMonth
        ? `${item.targetMonth}-01`
        : base === "決済"
          ? item.paymentDate
          : item.contractDate;
      all.push({
        item,
        deal,
        href: !managed
          ? `/deals/${deal.id}/sales`
          : deal.id.startsWith("referral-")
            ? `/deals?type=${encodeURIComponent("管理")}&view=referrals`
            : `/managed/${deal.id}/edit`,
        customer: data.customers.find((c) => c.id === deal.customerId),
        date,
        amount,
      });
    }

    // 期・月で絞り込む（日付がないものは別に数える）
    const undated = all.filter((r) => !r.date);
    const rows = all.filter(
      (r) => r.date && periodOf(r.date) === period && (!month || r.date.slice(0, 7) === month),
    );

    const dir = sortAsc ? 1 : -1;
    rows.sort((a, b) => {
      let c = 0;
      if (sortKey === "date") c = (a.date ?? "").localeCompare(b.date ?? "");
      if (sortKey === "category")
        c = ALL_CATEGORIES.indexOf(a.item.category) - ALL_CATEGORIES.indexOf(b.item.category);
      if (sortKey === "amount") c = a.amount - b.amount;
      if (sortKey === "deal") c = a.deal.title.localeCompare(b.deal.title, "ja");
      return c * dir || (a.date ?? "").localeCompare(b.date ?? "");
    });

    const total = rows.reduce((a, r) => a + r.amount, 0);
    const future = rows.filter((r) => r.date && r.date > today()).reduce((a, r) => a + r.amount, 0);

    const byMonth = periodMonths(period).map((m) => {
      const list = rows.filter((r) => r.date?.startsWith(m));
      return { key: m, count: list.length, amount: list.reduce((a, r) => a + r.amount, 0) };
    });
    const byCategory = ALL_CATEGORIES.map((c) => {
      const list = rows.filter((r) => r.item.category === c);
      return { key: c, count: list.length, amount: list.reduce((a, r) => a + r.amount, 0) };
    }).filter((x) => x.count > 0);

    // 担当者別（按分額）・種別別の、月 × 列の集計
    const months = periodMonths(period);
    const monthOf = (r: Row) => (r.date ?? "").slice(0, 7);
    const staffCols = data.staff.filter(
      (st) => st.active || rows.some((r) => r.item.shares.some((x) => x.staffId === st.id)),
    );
    const staffShare = (r: Row, id: string) => r.item.shares.find((x) => x.staffId === id)?.amount ?? 0;
    const staffMatrix = months.map((m) => {
      const list = rows.filter((r) => monthOf(r) === m);
      return { key: m, cells: staffCols.map((st) => list.reduce((a, r) => a + staffShare(r, st.id), 0)), total: list.reduce((a, r) => a + r.amount, 0) };
    });
    const staffTotals = staffCols.map((st) => rows.reduce((a, r) => a + staffShare(r, st.id), 0));
    const typeCols = DEAL_TYPES.filter((t) => rows.some((r) => r.deal.type === t));
    const typeMatrix = months.map((m) => {
      const list = rows.filter((r) => monthOf(r) === m);
      return { key: m, cells: typeCols.map((t) => list.filter((r) => r.deal.type === t).reduce((a, r) => a + r.amount, 0)), total: list.reduce((a, r) => a + r.amount, 0) };
    });
    const typeTotals = typeCols.map((t) => rows.filter((r) => r.deal.type === t).reduce((a, r) => a + r.amount, 0));

    return {
      rows, undated, total, future, byMonth, byCategory,
      staffCols, staffMatrix, staffTotals, typeCols, typeMatrix, typeTotals,
    };
  }, [data, base, period, month, category, dealType, staffId, sortKey, sortAsc, resaleMode]);

  if (!data || !computed) return <p className="muted">読み込み中…</p>;

  const alerts = allSalesAlerts(data, today());

  // 期の選択肢：データのある期と今の期
  const periods = Array.from(
    new Set([
      currentPeriod,
      ...data.managedMonthly.map((m) => periodOf(`${m.month}-01`)),
      ...data.referrals.map((r) => periodOf(`${r.month}-01`)),
      ...[...data.saleItems, ...data.resales.map((p) => ({ ...p, targetMonth: null }))].flatMap((i) =>
        [i.contractDate, i.paymentDate, i.targetMonth && `${i.targetMonth}-01`]
          .filter((d): d is string => Boolean(d))
          .map(periodOf),
      ),
    ]),
  ).sort((a, b) => b - a);

  function sortBy(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key !== "amount");
    }
  }

  function SortHead({ k, label, className }: { k: SortKey; label: string; className?: string }) {
    const active = sortKey === k;
    return (
      <th className={className} aria-sort={active ? (sortAsc ? "ascending" : "descending") : "none"}>
        <button type="button" className={active ? "sort-button active" : "sort-button"} onClick={() => sortBy(k)}>
          {label}
          <span className="sort-mark">{active ? (sortAsc ? "▲" : "▼") : "⇅"}</span>
        </button>
      </th>
    );
  }

  return (
    <section>
      <h1>売上一覧</h1>

      {alerts.length > 0 && (
        <details className="card sales-alerts" open={alerts.length <= 5}>
          <summary>
            <strong>売上の入力漏れ</strong>
            <span className="doc-chip missing">{alerts.length}件</span>
            <span className="small muted">（中止の案件・「売上なし」の案件は出しません）</span>
          </summary>
          <ul className="plain-list">
            {alerts.map((a) => (
              <li key={a.href + a.title} className="deal-row">
                <span className="badge">{a.kind}</span> <Link href={a.href}>{a.title}</Link>
                <span className="small text-danger">　{a.messages.join("／")}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="segmented" role="group" aria-label="計上の基準">
        {(["契約", "決済"] as Base[]).map((b) => (
          <button
            key={b}
            type="button"
            className={base === b ? "active" : ""}
            aria-pressed={base === b}
            onClick={() => setBase(b)}
          >
            {b}ベース（{b === "決済" ? "入金日" : "契約日"}）
          </button>
        ))}
      </div>
      <div className="segmented resale-mode" role="group" aria-label="自社再販の数え方">
        <span className="segmented-label">自社再販：</span>
        {(["売上総利益", "経常利益", "売上"] as ResaleMode[]).map((m) => (
          <button
            key={m}
            type="button"
            className={resaleMode === m ? "active" : ""}
            aria-pressed={resaleMode === m}
            onClick={() => setResaleMode(m)}
          >
            {m === "売上" ? "売上（税抜）" : m}
          </button>
        ))}
      </div>
      <p className="small muted">
        決算上の計上は決済ベース（入金日）です。管理物件の月次売上は対象月で計上します。金額はすべて税抜です。
      </p>

      <div className="card filters">
        <label className="field field-period">
          <span>期（年次）</span>
          <select
            value={period}
            onChange={(e) => {
              setPeriod(Number(e.target.value));
              setMonth("");
            }}
          >
            {periods.map((p) => (
              <option key={p} value={p}>
                {periodLabel(p)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>月（月次）</span>
          <select value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">期の全体</option>
            {periodMonths(period).map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>項目</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">すべて</option>
            {ALL_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>種別</span>
          <select value={dealType} onChange={(e) => setDealType(e.target.value)}>
            <option value="">すべて</option>
            {DEAL_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>担当者（按分額で表示）</span>
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">全員</option>
            {data.staff.map((s: Staff) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.deleted ? "（削除済み）" : s.active ? "" : "（使用停止）"}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="card sales-total">
        <div>
          {periodLabel(period)}
          {month && ` ${monthLabel(month)}`} の売上（{base}ベース）
        </div>
        <strong>{formatYen(computed.total)}</strong>
        <div className="small muted">
          {computed.rows.length}件
          {computed.future > 0 && `／うち予定（今日より後）${formatYen(computed.future)}`}
        </div>
      </div>

      <div className="tabs" role="tablist">
        {(
          [
            ["list", "明細"],
            ["month", "月別"],
            ["staff", "担当者別"],
            ["type", "種別別"],
            ["category", "項目別"],
          ] as [View, string][]
        ).map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            className={view === v ? "tab active" : "tab"}
            onClick={() => setView(v)}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "list" &&
        (computed.rows.length === 0 ? (
          <div className="card">条件に合う売上はありません。</div>
        ) : (
          <table className="list-table sales-table">
            <thead>
              <tr>
                <SortHead k="date" label={base === "決済" ? "入金日" : "契約日"} />
                <SortHead k="category" label="項目" />
                <SortHead k="deal" label="案件・顧客" />
                <th>種別</th>
                <SortHead k="amount" label="金額" className="num" />
                <th>按分</th>
              </tr>
            </thead>
            <tbody>
              {computed.rows.map((r) => (
                <tr key={r.item.id} className={r.date && r.date > today() ? "future" : ""}>
                  <td data-label={base === "決済" ? "入金日" : "契約日"}>
                    {r.item.targetMonth ? `${monthLabel(r.item.targetMonth)}分` : formatDate(r.date)}
                    {r.date && r.date > today() && <span className="badge muted-badge">予定</span>}
                  </td>
                  <td data-label="項目">{r.item.category}</td>
                  <td data-label="案件・顧客" className="cell-title">
                    <Link href={r.href}>{r.deal.title}</Link>
                    {(r.customer || !r.item.id.startsWith("managed-")) && (
                      <span className="muted small"> {dealCustomerName(r.deal, r.customer)}</span>
                    )}
                  </td>
                  <td data-label="種別">{r.deal.type}</td>
                  <td data-label="金額" className="num">
                    {formatYen(r.amount)}
                  </td>
                  <td data-label="按分" className="small">
                    {r.item.shares.map((s) => `${staffName(data.staff, s.staffId)} ${formatYen(s.amount)}`).join("／")}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4}>合計</td>
                <td className="num">{formatYen(computed.total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        ))}

      {view === "month" && (
        <table className="list-table summary-table">
          <thead>
            <tr>
              <th>月</th>
              <th className="num">件数</th>
              <th className="num">金額</th>
            </tr>
          </thead>
          <tbody>
            {computed.byMonth.map((m) => (
              <tr key={m.key}>
                <td data-label="月">
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => {
                      setMonth(m.key);
                      setView("list");
                    }}
                  >
                    {monthLabel(m.key)}
                  </button>
                </td>
                <td data-label="件数" className="num">
                  {m.count}件
                </td>
                <td data-label="金額" className="num">
                  {formatYen(m.amount)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>期の合計</td>
              <td className="num">{computed.rows.length}件</td>
              <td className="num">{formatYen(computed.total)}</td>
            </tr>
          </tfoot>
        </table>
      )}

      {view === "staff" && (
        <MatrixTable
          caption={`担当者別（按分額）・${base}ベース`}
          cols={computed.staffCols.map((st) => st.name)}
          rows={computed.staffMatrix}
          totals={computed.staffTotals}
          grand={computed.total}
          onMonth={(m) => {
            setMonth(m);
            setView("list");
          }}
        />
      )}

      {view === "type" && (
        <MatrixTable
          caption={`種別別・${base}ベース`}
          cols={computed.typeCols}
          rows={computed.typeMatrix}
          totals={computed.typeTotals}
          grand={computed.total}
          onMonth={(m) => {
            setMonth(m);
            setView("list");
          }}
        />
      )}

      {view === "category" &&
        (computed.byCategory.length === 0 ? (
          <div className="card">条件に合う売上はありません。</div>
        ) : (
          <table className="list-table summary-table">
            <thead>
              <tr>
                <th>項目</th>
                <th className="num">件数</th>
                <th className="num">金額</th>
              </tr>
            </thead>
            <tbody>
              {computed.byCategory.map((c) => (
                <tr key={c.key}>
                  <td data-label="項目">
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        setCategory(c.key);
                        setView("list");
                      }}
                    >
                      {c.key}
                    </button>
                  </td>
                  <td data-label="件数" className="num">
                    {c.count}件
                  </td>
                  <td data-label="金額" className="num">
                    {formatYen(c.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>合計</td>
                <td className="num">{computed.rows.length}件</td>
                <td className="num">{formatYen(computed.total)}</td>
              </tr>
            </tfoot>
          </table>
        ))}

      {computed.undated.length > 0 && (
        <div className="card undated">
          <h2>
            {base === "決済" ? "未入金" : "契約日が未入力"}の売上
            <span className="doc-chip missing">{computed.undated.length}件</span>
          </h2>
          <p className="small muted">
            {base === "決済"
              ? "入金日が入っていないため、上の集計に入っていません。入金があったら入金日を入れてください。"
              : "契約日が入っていないため、上の集計に入っていません。"}
          </p>
          <ul className="plain-list">
            {computed.undated.map((r) => (
              <li key={r.item.id} className="deal-row">
                <Link href={r.href}>{r.deal.title}</Link>{" "}
                {(r.customer || !r.item.id.startsWith("managed-")) && (
                  <span className="small muted">{dealCustomerName(r.deal, r.customer)}</span>
                )}
                <div className="small">
                  {r.item.category} {formatYen(r.amount)}
                  {base === "決済" && r.item.contractDate && `（契約日 ${formatDate(r.item.contractDate)}）`}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** 月 × 列（担当者・種別）の集計表。横にはみ出すときは横に動かして見る */
function MatrixTable({
  caption,
  cols,
  rows,
  totals,
  grand,
  onMonth,
}: {
  caption: string;
  cols: string[];
  rows: { key: string; cells: number[]; total: number }[];
  totals: number[];
  grand: number;
  onMonth: (month: string) => void;
}) {
  if (cols.length === 0) return <div className="card">条件に合う売上はありません。</div>;
  return (
    <div className="matrix-scroll">
      <table className="matrix-table">
        <caption className="small muted">{caption}</caption>
        <thead>
          <tr>
            <th>月</th>
            {cols.map((c) => (
              <th key={c} className="num">
                {c}
              </th>
            ))}
            <th className="num">合計</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row">
                <button type="button" className="link-button" onClick={() => onMonth(r.key)}>
                  {monthLabel(r.key)}
                </button>
              </th>
              {r.cells.map((v, i) => (
                <td key={cols[i]} className={v === 0 ? "num zero" : "num"}>
                  {v === 0 ? "—" : formatYen(v)}
                </td>
              ))}
              <td className="num strong">{r.total === 0 ? "—" : formatYen(r.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">期の合計</th>
            {totals.map((v, i) => (
              <td key={cols[i]} className="num">
                {formatYen(v)}
              </td>
            ))}
            <td className="num">{formatYen(grand)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
