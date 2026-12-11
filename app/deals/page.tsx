"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { getDataStore } from "@/lib/data-store";
import { formatDate, formatYen, today } from "@/lib/format";
import { dealCustomerName, documentProgress, staffName } from "@/lib/helpers";
import { DEAL_TYPES, DOCUMENT_DEAL_TYPES, STAGES } from "@/lib/master";
import type { Deal, DealStatus, DealType } from "@/lib/types";
import { SHEET_DEAL_TYPES, addDealToSheet, dealOnSheet } from "@/lib/listing-sheet";
import { linkResaleFromPurchase, linkedResale } from "@/lib/resale-link";
import ManagedTab from "@/components/ManagedTab";
import ReferralTab from "@/components/ReferralTab";
import { useLoad } from "@/lib/use-load";
import { dealSalesAlerts } from "@/lib/sales-alerts";

function Board() {
  const router = useRouter();
  const params = useSearchParams();
  const typeParam = params.get("type") as DealType | null;
  const type: DealType = typeParam && DEAL_TYPES.includes(typeParam) ? typeParam : "売却";
  const view = params.get("view") ?? "";
  const [staffId, setStaffId] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const [notice, setNotice] = useState<{ purchase: string; resale: Deal } | null>(null);

  const { data, reload } = useLoad(async () => {
    const store = getDataStore();
    const [deals, customers, staff, docs, listings, managed, saleItems, resales] = await Promise.all([
      store.listDeals(),
      store.listCustomers(),
      store.listStaff(),
      store.listDealDocuments(),
      store.listListings(),
      store.listManagedProperties(),
      store.listSaleItems(),
      store.listResaleProfits(),
    ]);
    return { deals, customers, staff, docs, listings, managed, saleItems, resales };
  }, []);

  if (!data) return <p className="muted">読み込み中…</p>;
  const linkedId = params.get("linked");
  const linkedDeal = linkedId ? data.deals.find((d) => d.id === linkedId) : undefined;

  const visible = data.deals.filter(
    (d) => (!staffId || d.staffId === staffId) && (showClosed || d.status === "進行中"),
  );
  const stages = STAGES[type];

  async function update(deal: Deal, changes: { stage?: string; status?: DealStatus }) {
    const now = today();
    const next: Deal = { ...deal, ...changes, updatedAt: now };
    if (changes.stage && changes.stage !== deal.stage) {
      next.stageHistory = [...deal.stageHistory, { stage: changes.stage, date: now, staffId: deal.staffId }];
    }
    await getDataStore().saveDeal(next);
    const resale = await linkResaleFromPurchase(next);
    setNotice(resale ? { purchase: next.title, resale } : null);
    reload();
  }

  function enteredDate(d: Deal) {
    const h = [...d.stageHistory].reverse().find((x) => x.stage === d.stage);
    return h?.date ?? d.createdAt;
  }

  return (
    <>
      <div className="tabs" role="tablist">
        {DEAL_TYPES.map((t) => {
          const count = visible.filter((d) => d.type === t).length;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === type}
              className={t === type ? "tab active" : "tab"}
              onClick={() => router.replace(`/deals?type=${encodeURIComponent(t)}`)}
            >
              {t}
              <span className="tab-count">{count}</span>
            </button>
          );
        })}
      </div>

      {type === "管理" && (
        <div className="sub-tabs" role="tablist" aria-label="管理の中の切り替え">
          {(
            [
              ["", "委託の進捗"],
              ["properties", "管理物件"],
              ["referrals", "紹介料（月別）"],
            ] as [string, string][]
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              className={view === v ? "sub-tab active" : "sub-tab"}
              onClick={() =>
                router.replace(`/deals?type=${encodeURIComponent("管理")}${v ? `&view=${v}` : ""}`)
              }
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {type === "管理" && view === "properties" ? (
        <ManagedTab />
      ) : type === "管理" && view === "referrals" ? (
        <ReferralTab />
      ) : (
      <>
      <div className="board-toolbar">
        <label className="field">
          <span>担当者</span>
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">すべて</option>
            {data.staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
          完了・中止も表示
        </label>
        <Link href={`/deals/new?type=${encodeURIComponent(type)}`} className="button">
          ＋ 案件を追加
        </Link>
      </div>

      {!notice && linkedDeal && type === "再販" && (
        <div className="notice-box">
          仕入の案件が契約まで進んだので、再販タブに「{linkedDeal.title}」を連携しました（販売前・リフォーム前）。
        </div>
      )}
      {notice && (
        <div className="notice-box">
          「{notice.purchase}」が契約まで進んだので、再販タブに「{notice.resale.title}」を連携しました。
          <Link href={`/deals?type=${encodeURIComponent("再販")}`} onClick={() => setNotice(null)}>
            再販タブを開く
          </Link>
          <button type="button" className="link-button small" onClick={() => setNotice(null)}>
            閉じる
          </button>
        </div>
      )}

      <div className="board">
        {stages.map((stage, si) => {
          const cards = visible
            .filter((d) => d.type === type && d.stage === stage)
            .sort((a, b) => enteredDate(a).localeCompare(enteredDate(b)));
          return (
            <div key={stage} className="column">
              <div className="column-head">
                {stage}
                <span className="tab-count">{cards.length}</span>
              </div>
              {cards.length === 0 && <p className="small muted column-empty">なし</p>}
              {cards.map((d) => {
                const customer = data.customers.find((c) => c.id === d.customerId);
                const progress = DOCUMENT_DEAL_TYPES.includes(d.type) ? documentProgress(d, data.docs) : null;
                const isLast = si === stages.length - 1;
                return (
                  <div key={d.id} className={`deal-card status-${d.status}${d.id === linkedId ? " just-linked" : ""}`}>
                    {d.status !== "進行中" && <span className="badge muted-badge">{d.status}</span>}
                    {d.customerId ? (
                      <Link href={`/customers/${d.customerId}`} className="deal-customer">
                        {dealCustomerName(d, customer)}
                      </Link>
                    ) : (
                      <span className="deal-customer muted">{dealCustomerName(d, customer)}</span>
                    )}
                    <div className="deal-title-row">
                      <Link href={`/deals/${d.id}/edit`} className="deal-title">
                        {d.title}
                      </Link>
                      {SHEET_DEAL_TYPES.includes(d.type) &&
                        (() => {
                          const on = dealOnSheet(d, data.listings);
                          return (
                            <button
                              type="button"
                              className="sheet-add"
                              disabled={on}
                              onClick={async () => {
                                await addDealToSheet(d, customer);
                                reload();
                              }}
                            >
                              {on ? "物件表に追加済み" : "物件表に追加する"}
                            </button>
                          );
                        })()}
                    </div>
                    {d.address && <div className="small muted">{d.address}</div>}
                    {d.type === "管理" ? (
                      <div className="mgmt-plan">
                        見込み 年額{formatYen(d.amount)}
                        {d.unitCount != null && `・${d.unitCount}戸`}
                        {d.rooms && d.rooms.length > 0 &&
                          `（賃料計 ${formatYen(d.rooms.reduce((a, x) => a + (x.rent ?? 0), 0))}）`}
                      </div>
                    ) : (
                    <div className="small">
                      {formatYen(d.amount)}
                      {d.position && d.type !== "仕入" && d.type !== "再販" && ` ／ ${d.position}`}
                      {d.propertyType && ` ／ ${d.propertyType}`}
                    </div>
                    )}
                    {d.type === "再販" && (
                      <div className="resale-status">
                        <span className={d.salesStatus === "販売中" ? "badge on-sale" : "badge muted-badge"}>
                          {d.salesStatus ?? "販売前"}
                        </span>
                        {d.renovationStatus && (
                          <span className={d.renovationStatus === "リフォーム中" ? "badge renovating" : "badge muted-badge"}>
                            {d.renovationStatus}
                            {d.renovationStatus === "リフォーム中" &&
                              d.renovationDueDate &&
                              `（完工予定 ${formatDate(d.renovationDueDate)}）`}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="small muted">
                      担当：{staffName(data.staff, d.staffId)} ／ {formatDate(enteredDate(d))}〜
                    </div>
                    {d.type === "管理" &&
                      (() => {
                        const mp = data.managed.find((m) => m.sourceDealId === d.id);
                        if (mp)
                          return (
                            <Link href={`/managed/${mp.id}/edit`} className="doc-chip ok">
                              管理物件に登録済み
                            </Link>
                          );
                        return isLast || d.status === "完了" ? (
                          <Link href={`/managed/new?dealId=${d.id}`} className="button small register-managed">
                            管理物件として登録
                          </Link>
                        ) : null;
                      })()}
                    {d.type !== "管理" && (
                      <Link href={`/deals/${d.id}/sales`} className="doc-chip sale-chip">
                        {d.type === "再販" || d.type === "仕入" ? "収支" : "売上"}
                      </Link>
                    )}
                    {(() => {
                      const alerts = dealSalesAlerts(
                        d,
                        data.saleItems.filter((s) => s.dealId === d.id),
                        data.resales.find((r) => r.dealId === d.id),
                      );
                      return alerts.length > 0 ? (
                        <Link href={`/deals/${d.id}/sales`} className="doc-chip missing" title={alerts.join("／")}>
                          売上未入力
                        </Link>
                      ) : null;
                    })()}
                    {d.type === "仕入" &&
                      (() => {
                        const r = linkedResale(d, data.deals);
                        return r ? (
                          <Link href={`/deals/${r.id}/edit`} className="doc-chip ok">
                            再販に連携済み
                          </Link>
                        ) : null;
                      })()}
                    {progress && (
                      <Link
                        href={`/deals/${d.id}/documents`}
                        className={progress.remaining > 0 ? "doc-chip missing" : "doc-chip ok"}
                      >
                        {progress.remaining > 0 ? `書類 残り${progress.remaining}件` : "書類 そろい済み"}
                      </Link>
                    )}
                    {d.status === "進行中" ? (
                      <div className="card-actions">
                        <button
                          type="button"
                          className="button secondary small"
                          disabled={si === 0}
                          onClick={() => update(d, { stage: stages[si - 1] })}
                        >
                          ◀ 戻す
                        </button>
                        {isLast ? (
                          <button type="button" className="button small" onClick={() => update(d, { status: "完了" })}>
                            完了にする
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="button small"
                            onClick={() => update(d, { stage: stages[si + 1] })}
                          >
                            進める ▶
                          </button>
                        )}
                        <button
                          type="button"
                          className="link-button small"
                          onClick={() => {
                            if (window.confirm(`「${d.title}」を中止にしますか？`)) update(d, { status: "中止" });
                          }}
                        >
                          中止
                        </button>
                      </div>
                    ) : (
                      <div className="card-actions">
                        <button type="button" className="button secondary small" onClick={() => update(d, { status: "進行中" })}>
                          進行中に戻す
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      </>
      )}
    </>
  );
}

export default function DealsPage() {
  return (
    <section>
      <h1>案件ボード</h1>
      <Suspense fallback={<p className="muted">読み込み中…</p>}>
        <Board />
      </Suspense>
    </section>
  );
}
