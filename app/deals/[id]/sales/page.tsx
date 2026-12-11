"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import ResaleForm from "@/components/ResaleForm";
import SaleItemForm from "@/components/SaleItemForm";
import { getDataStore } from "@/lib/data-store";
import { formatDate, formatYen, today } from "@/lib/format";
import { dealCustomerName, staffName } from "@/lib/helpers";
import type { SaleItem } from "@/lib/types";
import { linkedResale, purchaseReachedContract } from "@/lib/resale-link";
import { calcManagementPlan } from "@/lib/management";
import { SINGLE_DATE_DEAL_TYPES } from "@/lib/master";
import { useLoad } from "@/lib/use-load";
import { dealSalesAlerts } from "@/lib/sales-alerts";

export default function DealSalesPage() {
  const { id } = useParams<{ id: string }>();
  const { data, reload } = useLoad(async () => {
    const store = getDataStore();
    const deal = await store.getDeal(id);
    const source = deal?.sourceDealId ? await store.getDeal(deal.sourceDealId) : null;
    const [customer, staff, items, resale, deals] = await Promise.all([
      deal ? store.getCustomer(deal.customerId) : Promise.resolve(null),
      store.listStaff(),
      store.listSaleItems(id),
      store.listResaleProfits(id),
      store.listDeals(),
    ]);
    items.sort(
      (a, b) =>
        (a.contractDate ?? "9999").localeCompare(b.contractDate ?? "9999") || a.createdAt.localeCompare(b.createdAt),
    );
    const linked = deal ? linkedResale(deal, deals) : null;
    return { deal, customer, staff, items, resale: resale[0] ?? null, source, linked };
  }, [id]);
  // null：フォームを閉じている、"new"：追加、それ以外：編集中の明細
  const [editing, setEditing] = useState<"new" | SaleItem | null>(null);

  if (!data) return <p className="muted">読み込み中…</p>;
  const { deal, staff, items } = data;
  if (!deal) {
    return (
      <section>
        <h1>案件が見つかりません</h1>
        <Link href="/deals">案件ボードへ戻る</Link>
      </section>
    );
  }

  const total = items.reduce((a, s) => a + s.amount, 0);
  const paid = items.filter((s) => s.paymentDate).reduce((a, s) => a + s.amount, 0);
  const unpaidCount = items.filter((s) => !s.paymentDate).length;
  const isResale = deal.type === "再販";
  const singleDate = SINGLE_DATE_DEAL_TYPES.includes(deal.type);
  const isPurchase = deal.type === "仕入";
  const salesAlerts = dealSalesAlerts(deal, items, data.resale ?? undefined);
  if (deal.type === "管理") {
    const plan = calcManagementPlan(
      deal.rooms ?? [],
      deal.managementFeeRate ?? null,
      deal.leasingRate ?? null,
    );
    return (
      <section>
        <p className="breadcrumb">
          <Link href={`/deals?type=${encodeURIComponent(deal.type)}`}>案件ボード</Link> ＞{" "}
          <Link href={`/deals/${deal.id}/edit`}>{deal.title}</Link> ＞ 見込み
        </p>
        <h1>管理の見込み</h1>
        <div className="card">
          <p>管理の案件は売上を計上しません（見込みだけ）。管理を受託した後の売上は、管理物件の月次売上で入力します。</p>
          <p>
            売上見込み額（年額）：<strong>{formatYen(deal.amount)}</strong> ／ 戸数：{deal.unitCount ?? "―"}戸 ／
            賃料の合計：{formatYen(plan.rentTotal)} ／ 共益費の合計：{formatYen(plan.commonTotal)}
          </p>
          {(deal.rooms ?? []).length > 0 && (
            <p className="small muted">
              内訳：管理手数料 {formatYen(plan.annualFee)}（{deal.managementFeeRate ?? 0}％）＋ 新規募集時の手数料{" "}
              {formatYen(plan.leasingSelected)}
              {deal.leasingRate ? `（入居率${deal.leasingRate}％）` : "（入れない）"} ＋ 更新料 {formatYen(plan.renewal)}
            </p>
          )}
          <Link href={`/deals/${deal.id}/edit`} className="button secondary">
            見込みを編集する
          </Link>
        </div>
      </section>
    );
  }

  async function toggleNoSales(checked: boolean) {
    await getDataStore().saveDeal({ ...deal!, noSales: checked, updatedAt: today() });
    reload();
  }

  async function remove(item: SaleItem) {
    if (!window.confirm(`「${item.category} ${formatYen(item.amount)}」を削除しますか？`)) return;
    await getDataStore().deleteSaleItem(item.id);
    reload();
  }

  function closeForm() {
    setEditing(null);
    reload();
  }

  return (
    <section>
      <p className="breadcrumb">
        <Link href={`/deals?type=${encodeURIComponent(deal.type)}`}>案件ボード</Link> ＞{" "}
        <Link href={`/deals/${deal.id}/edit`}>{deal.title}</Link> ＞ 売上
      </p>
      <h1>{isResale ? "収支計算（自社再販）" : isPurchase ? "収支計算（買取再販の見込み）" : "売上の入力"}</h1>

      {salesAlerts.length > 0 && (
        <div className="error-box" role="alert">
          <p>
            <strong>入力漏れ：</strong>
            {salesAlerts.join("／")}
          </p>
          {!isResale && <p className="small">売上がない案件は、下の「この案件は売上なし」にチェックすると、この表示が消えます。</p>}
        </div>
      )}

      <div className="card doc-summary">
        <div>
          <div className="deal-title">{deal.title}</div>
          <div className="small muted">
            顧客：{deal.customerId ? <Link href={`/customers/${deal.customerId}`}>{dealCustomerName(deal, data.customer)}</Link> : dealCustomerName(deal, data.customer)} ／ {deal.type}
            {deal.position && ` ／ ${deal.position}`} ／ 段階：{deal.stage}（{deal.status}）
          </div>
        </div>
        {!isResale && !isPurchase && (
          <div className="sale-totals">
            <div>
              売上合計（税抜）<strong>{formatYen(total)}</strong>
            </div>
            <div className="small">
              入金済み {formatYen(paid)} ／{" "}
              {unpaidCount > 0 ? <span className="text-danger">未入金 {unpaidCount}件</span> : "未入金なし"}
            </div>
          </div>
        )}
      </div>

      {isPurchase ? (
        data.linked ? (
          <div className="card">
            <p>
              この仕入は再販の案件「<strong>{data.linked.title}</strong>」に連携済みです。収支は再販の案件で入力・確認してください。
            </p>
            <Link href={`/deals/${data.linked.id}/sales`} className="button">
              再販の収支計算を開く
            </Link>
          </div>
        ) : (
          <>
            <p className="small muted">
              仕入の段階で、買取再販の収支（見込み）を計算できます。売上一覧には入りません。
              {purchaseReachedContract(deal)
                ? "この仕入は契約以降まで進んでいます。"
                : "仕入が「契約」まで進むと、再販タブに案件ができ、この収支がそのまま引き継がれます。"}
            </p>
            <ResaleForm deal={deal} staff={staff} initial={data.resale} source={deal} planning onSaved={reload} />
          </>
        )
      ) : isResale ? (
        <>
          <p className="small muted">
            自社再販（KAERO売却）の案件は、売上明細の代わりに収支を入力します。売上一覧では売上総利益で数えます（経常利益・売上でも見られます）。
          </p>
          <ResaleForm deal={deal} staff={staff} initial={data.resale} source={data.source} onSaved={reload} />
        </>
      ) : (
        <>
          <label className="checkbox no-sales">
            <input type="checkbox" checked={Boolean(deal.noSales)} onChange={(e) => toggleNoSales(e.target.checked)} />
            この案件は売上なし（無報酬の相談など。入力漏れのアラートを出しません）
          </label>

          {editing === null && (
            <div className="page-head">
              <h2>売上明細（{items.length}件）</h2>
              <button type="button" className="button" onClick={() => setEditing("new")}>
                ＋ 明細を追加
              </button>
            </div>
          )}

          {editing !== null && (
            <SaleItemForm
              key={editing === "new" ? "new" : editing.id}
              deal={deal}
              staff={staff}
              initial={editing === "new" ? null : editing}
              templateShares={items.length > 0 ? items[items.length - 1].shares : null}
              onSaved={closeForm}
              onCancel={() => setEditing(null)}
            />
          )}

          {items.length === 0 ? (
            <div className="card muted">売上明細はまだありません。</div>
          ) : (
            <ul className="sale-list">
              {items.map((s) => (
                <li key={s.id} className={`card sale-item${s.paymentDate ? "" : " unpaid"}`}>
                  <div className="sale-item-head">
                    <span className="badge">{s.category}</span>
                    <strong className="sale-amount">{formatYen(s.amount)}</strong>
                  </div>
                  <div className="sale-dates small">
                    {singleDate ? (
                      <span>
                        契約日（計上日）：
                        {s.contractDate ?? s.paymentDate ? (
                          formatDate((s.contractDate ?? s.paymentDate) as string)
                        ) : (
                          <span className="text-danger">未入力</span>
                        )}
                      </span>
                    ) : (
                      <>
                        <span>契約日：{s.contractDate ? formatDate(s.contractDate) : <span className="text-danger">未入力</span>}</span>
                        <span>入金日：{s.paymentDate ? formatDate(s.paymentDate) : <span className="text-danger">未入金</span>}</span>
                      </>
                    )}
                  </div>
                  <div className="small">
                    按分：
                    {s.shares.map((sh) => `${staffName(staff, sh.staffId)} ${formatYen(sh.amount)}`).join(" ／ ")}
                  </div>
                  {s.memo && <div className="small muted">{s.memo}</div>}
                  <div className="button-row">
                    <button
                      type="button"
                      className="button secondary small"
                      onClick={() => setEditing(s)}
                      disabled={editing !== null}
                    >
                      編集
                    </button>
                    <button type="button" className="link-button small" onClick={() => remove(s)}>
                      削除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
